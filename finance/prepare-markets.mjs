import { readFileSync, writeFileSync } from "node:fs";
import { decode, monthOf } from "../src/core/weather.js";
import { evaluate, VARIANTS } from "../src/studio/model.js";
const { sites } = JSON.parse(readFileSync("public/data/wx/index.json"));
const markets = [];
const regions =
  "TR TR TR FI TR TR TR TR DE NL ES NO GB AE EG KE IN JP KR CN AU US US CA BR CL ZA IS SG".split(" ");
// Illustrative bid curves in USD, not live prices.
const prices = [
  74, 70, 82, 93, 78, 89, 76, 83, 97, 88, 69, 80, 102, 57, 60, 91, 61, 117, 104, 77, 81, 92, 102, 84, 73,
  65, 89, 74, 111,
];
for (const [id, s] of Object.entries(sites)) {
  const w = decode(Uint8Array.from(readFileSync("public/data/wx/" + id + ".bin")).buffer, { ...s, id });
  const profile = (v) => {
    const r = evaluate(v, w, new Float64Array(8760).fill(60), { debt: 0 }),
      m = Array(12).fill(0);
    for (let i = 0; i < 8760; ++i) m[monthOf(Math.floor(i / 24))] += r.ex[i] / v.conn;
    return m.map((n) => +n.toFixed(3));
  };
  const { n, en, lat, lon } = s;
  markets.push({
    id,
    n,
    en,
    lat,
    lon,
    country: regions[markets.length],
    price: prices[markets.length],
    solar: profile(VARIANTS[0]),
    wind: profile({ id: "W", wind: { n: 1, turbine: "t2" }, pv: null, batt: null, conn: 2 }),
  });
}
writeFileSync("finance/markets.json", JSON.stringify(markets, null, 1) + "\n");
console.log(
  markets
    .map((m) => [m.en, ...["solar", "wind"].map((k) => Math.round(m[k].reduce((x, y) => x + y)))].join(" "))
    .join("\n"),
);
