import { unzipSync, strFromU8 } from "fflate";
import { xlsx } from "../src/core/workbook.js";
import { asset, csv, readSeries, hourlyColumns, bounds, number, columns } from "./portfolio.js";

export const currencies = [
  "USD",
  "EUR",
  "TRY",
  "GBP",
  "CAD",
  "AUD",
  "BRL",
  "INR",
  "JPY",
  "CNY",
  "AED",
  "SAR",
  "ZAR",
  "PLN",
];
export function saveFile(name, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export function excel(name, tabs) {
  saveFile(
    name + ".xlsx",
    xlsx(
      Object.entries(tabs).map(([n, r]) => ({
        n,
        r,
        w: r[0].map((k, i) => (i ? Math.max(17, String(k).length + 3) : 32)),
      })),
    ),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}
function invalid() {
  throw Error("xlsx");
}
// Accept a single values-only annual worksheet. Never evaluate formulas, links or macros.
export function annualSheet(buffer) {
  let size = 0;
  const files = unzipSync(new Uint8Array(buffer), {
    filter(e) {
      if (!/^xl\/(?:worksheets\/sheet1|sharedStrings|workbook)\.xml$/.test(e.name)) return false;
      size += e.originalSize;
      if (size > 1024 * 1024) invalid();
      return true;
    },
  });
  function xml(key, tag) {
    if (!files[key]) invalid();
    const src = strFromU8(files[key]);
    if (/<!DOCTYPE|<!ENTITY/i.test(src)) invalid();
    const doc = new DOMParser().parseFromString(src, "application/xml");
    if (doc.querySelector("parsererror,f")) invalid();
    return [...doc.getElementsByTagNameNS("*", tag)];
  }
  if (xml("xl/workbook.xml", "sheet").length !== 1) invalid();
  const strings = files["xl/sharedStrings.xml"]
    ? xml("xl/sharedStrings.xml", "si").map((s) => s.textContent)
    : [];
  const rows = xml("xl/worksheets/sheet1.xml", "row")
    .map((r) => {
      const cells = Array(columns.length).fill("");
      for (const c of r.children) {
        const key = c.getAttribute("r") || "";
        const t = c.getAttribute("t") || "n";
        const raw = c.textContent.trim();
        if (!raw) continue;
        if (
          !/^[A-H]\d+$/.test(key) ||
          !["s", "n", "inlineStr", "str"].includes(t) ||
          c.getElementsByTagNameNS("*", "f").length
        )
          invalid();
        const v = t === "s" ? strings[Number(raw)] : raw;
        if (v == null || /[\r\n]/.test(v)) invalid();
        cells[key.charCodeAt(0) - 65] = v;
      }
      return cells;
    })
    .filter((r) => r.some((v) => v !== ""));
  return csv(rows);
}

export function snapshot(projects, currency, shock, target) {
  const data = projects.map(({ series, ...a }) =>
    series
      ? {
          ...a,
          series: { year: series.year, energy: Array.from(series.energy), price: Array.from(series.price) },
        }
      : a,
  );
  return JSON.stringify({ format: "Wattlas-1", projects: data, currency, shock, target });
}
export function restore(text) {
  const file = JSON.parse(text);
  if (
    file.format !== "Wattlas-1" ||
    !currencies.includes(file.currency) ||
    !Array.isArray(file.projects) ||
    !file.projects.length ||
    file.projects.length > 100
  )
    throw Error("header");
  const target = number(file.target);
  if (target < 1 || target > 2) throw Error("range");
  const shock = {};
  for (const [k, [min, max]] of Object.entries(bounds)) {
    const v = number(file.shock[k]);
    if (!Number.isInteger(v) || v < min || v > max) throw Error("range");
    shock[k] = v;
  }
  const projects = file.projects.map((a) => {
    if (!a.series) return asset(a);
    const { year, energy, price } = a.series;
    if (
      !Number.isInteger(year) ||
      !Array.isArray(energy) ||
      !Array.isArray(price) ||
      price.length !== energy.length ||
      energy.length > 52704
    )
      throw Error("hours");
    const start = Date.UTC(year, 0, 1),
      step = (Date.UTC(year + 1, 0, 1) - start) / energy.length;
    return asset(
      a,
      readSeries(
        csv([
          hourlyColumns,
          ...energy.map((q, i) => [new Date(start + i * step).toISOString().slice(0, 16), q, price[i]]),
        ]),
      ),
    );
  });
  return { projects, currency: file.currency, shock, target };
}
