import { test } from "node:test";
import assert from "node:assert/strict";
import {
  asset,
  cashBridge,
  baseShock,
  columns,
  csv,
  hourlyColumns,
  readFleet,
  readSeries,
  simulate,
  riskMap,
} from "./portfolio.js";
const defaults = {
  project: "Solar",
  mw_ac: 2,
  net_mwh: 3000,
  ppa_pct: 60,
  ppa_price: 80,
  merchant_price: 50,
  cash_costs: 40000,
  debt_service: 100000,
};
const site = (values = {}) => asset({ ...defaults, ...values });
const shock = { price: -20, output: -10, cost: 5, limit: -20 };
const approx = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, actual + " vs " + expected);
function profile(y) {
  const t = Date.UTC(y, 0, 1),
    n = (Date.UTC(y + 1, 0, 1) - t) / 3600000;
  return csv([
    hourlyColumns,
    ...Array.from({ length: n }, (_, i) => [
      new Date(t + 3600000 * i).toISOString().slice(0, 16).replace("T", " "),
      i % 2 ? 2 : 0.5,
      i % 2 ? 20 : 100,
    ]),
  ]);
}
test("Same-period annual cash bridge, PPA, debt and price to cover costs", () => {
  const a = site(),
    b = cashBridge(a),
    s = cashBridge(a, shock);
  assert.equal(b.ppa, 144000);
  assert.equal(b.open, 60000);
  assert.equal(b.cfads, 164000);
  assert.equal(b.dscr, 1.64);
  assert.equal(b.cash, 64000);
  assert.equal(s.ppa, 129600);
  assert.equal(s.open, 43200);
  assert.equal(s.cash, 30800);
  assert.equal(s.spill, null);
  approx(s.breakeven, 12400 / 1080);
  const reset = site({ merchant_price: s.breakeven });
  assert.equal(cashBridge(reset, { ...shock, price: 0 }).cash, 0);
});
test("No debt, full PPA, negative price and no exports have defined behavior", () => {
  const a = cashBridge(site({ debt_service: 0, ppa_pct: 100 }), shock);
  assert.equal(a.dscr, null);
  assert.equal(a.open, 0);
  assert.equal(a.breakeven, null);
  assert.equal(cashBridge(site({ net_mwh: 0 })).breakeven, null);
  const b = cashBridge(site({ merchant_price: -10, ppa_pct: 0 }), shock);
  assert.equal(b.open, -21600);
  assert.equal(simulate([site({ debt_service: 0, net_mwh: 0 })], baseShock).stress.short, 0);
});
test("Portfolio DSCR uses sums and never erases a plant's gap", () => {
  const r = simulate([site(), site({ project: "Wind", debt_service: 180000 })], baseShock);
  approx(r.stress.dscr, 328000 / 280000);
  assert.equal(r.stress.cash, 48000);
  assert.equal(r.stress.short, 1);
  assert.equal(r.rows[1].stress.cash, -16000);
});
test("CSV round-trip keeps local names, quotes, BOM and decimals", () => {
  const a = site({ project: 'Çağrı, "Kuzey"' }),
    doc = csv([columns, columns.map((k) => a[k])]);
  assert.deepEqual(readFleet(doc), [a]);
  assert.equal(
    readFleet(columns.join(";") + "\r\nGöl;2,5;3000;0;0;63,5;40000;0")[0].merchant_price,
    63.5,
  );
  assert.equal(readFleet(columns.join("\t") + "\nGöl\t2\t1000\t0\t0\t-4\t5000\t0")[0].merchant_price, -4);
});
test("Malformed rows, duplicate names, unrealistic inputs and spreadsheet formulas rejected", () => {
  const row = ["XYZ", 2, 3000, 50, 50, 50, 50, 500];
  assert.throws(
    () => readFleet(csv([columns, row, row])),
    (e) => e.line === 3 && e.message === "duplicate",
  );
  assert.throws(() => readFleet(csv([columns, ...Array(101).fill(row)])), /count/);
  assert.throws(() => readFleet(csv([columns, row.slice(1)])), /header/);
  for (const fields of [
    { project: "=cmd" },
    { project: "  -1" },
    { net_mwh: 20000 },
    { merchant_price: "1e309" },
    { ppa_pct: 101 },
    { debt_service: -1 },
    { cash_costs: "" },
    { mw_ac: 0 },
  ]) {
    assert.throws(() => site(fields));
  }
});
test("Hourly clipping is applied after lost output, prices are capture-weighted", () => {
  const series = readSeries(profile(2025));
  assert.equal(series.n, 8760);
  const a = asset({ ...defaults, ppa_pct: 0, grid: 1.5 }, series);
  const b = cashBridge(a),
    s = cashBridge(a, shock);
  approx(b.spill, 0.5 * 4380);
  approx(b.mwh, 2 * 4380);
  approx(b.revenue, 80 * 4380);
  approx(s.mwh, (1.2 + 0.45) * 4380);
  approx(s.spill, 0.6 * 4380);
  approx(s.revenue, (1.2 * 20 + 0.45 * 100) * 4380 * 0.8);
  assert.throws(() => asset({ ...defaults, grid: 1, mw_ac: 1 }, series), /capacity/);
  assert.throws(() => asset({ ...defaults, grid: 3 }, series), /capacity/);
});
test("Leap years, time gaps, duplicate timestamps and invalid output", () => {
  const doc = profile(2024);
  assert.equal(readSeries(doc).n, 8784);
  assert.throws(() => readSeries(doc.split("\r\n").slice(0, -2).join("\n")), /hours/);
  assert.throws(
    () => readSeries(doc.replace("01:00", "00:00")),
    (e) => e.line === 3 && e.message === "date",
  );
  assert.throws(() => readSeries(doc.replace(",0.5,", ",-1,")), /energy/);
});
test("All 25 map cells agree with a full run across hourly and annual projects", () => {
  const assets = [
    site(),
    asset({ ...defaults, project: "B", grid: 1.6 }, readSeries(profile(2025))),
    site({ project: "C", net_mwh: 50, debt_service: 0 }),
  ];
  const cells = riskMap(assets, shock).flat();
  assert.equal(cells.length, 25);
  for (const cell of cells) {
    const rows = simulate(assets, { ...shock, price: cell.price, output: cell.output }).rows;
    assert.equal(rows.filter((r) => r.stress.cash < 0).length, cell.short);
    approx(
      cell.gap,
      rows.reduce((n, r) => n + Math.max(0, -r.stress.cash), 0),
    );
  }
});
