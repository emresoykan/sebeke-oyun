// Reproduce the source-backed monthly outputs. No API or credentials at runtime.
import { readFileSync, writeFileSync } from "node:fs";
import { decode, monthOf } from "../src/core/weather.js";
import { evaluate, VARIANTS } from "../src/studio/model.js";
import { compareWind, unpack } from "../investment/field.js";
const sites = JSON.parse(readFileSync("public/data/wx/index.json")).sites;
const cases = {};
const wind = compareWind(unpack(readFileSync("investment/data/wind-2015.bin").toString("base64")), {
  year: 2015,
  grid: 4,
  cost: 250000,
  debt: 520000,
  price: 65,
  target: 1.2,
});
cases.fr = wind.months.map((m) => m.t);
for (const id of ["madrid", "losangeles", "dubai", "capetown", "sidney"]) {
  const file = readFileSync("public/data/wx/" + id + ".bin");
  const w = decode(Uint8Array.from(file).buffer, { ...sites[id], id });
  const model = evaluate(VARIANTS[0], w, new Float64Array(8760).fill(60), { debt: 0 });
  const months = Array(12).fill(0);
  for (let i = 0; i < 8760; i++) months[monthOf(Math.floor(i / 24))] += model.ex[i];
  cases[id === "sidney" ? "sydney" : id] = months;
}
writeFileSync("finance/yield.json", JSON.stringify(cases, null, 2) + "\n");
for (const [k, v] of Object.entries(cases))
  console.log(
    k,
    v.reduce((n, x) => n + x, 0),
  );
