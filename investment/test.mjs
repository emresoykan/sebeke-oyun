import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { caseModel, LIMITS, PREMIUM, COST_LIMIT, evening } from "./case.js";
const read = (n) => readFileSync(new URL("../public/data/wx/" + n, import.meta.url));
const run = caseModel(
  new Uint8Array(read("konya.bin")).buffer,
  JSON.parse(read("index.json")).sites.konya,
);
for (const [cap, premium] of [
  [6, 110],
  [4, 110],
  [3, 0],
  [8, 180],
  [4, 0],
  [6, 180],
  [5.5, 85],
]) {
  const r = run(cap, premium);
  console.table(
    r.bids.map((b) => ({
      cap,
      premium,
      name: b.name,
      npv: Math.round(b.npv),
      capex: b.capex,
      irr: b.irr.toFixed(3),
      dscr: b.dscr.toFixed(2),
      export: Math.round(b.rawSale),
      premiumMWh: Math.round(b.peak),
    })),
  );
  assert.equal(r.price.length, 8760);
  assert.ok(
    Math.abs(r.price.reduce((s, p, i) => s + p - (evening(i) ? premium : 0), 0) / 8760 - 74) < 1e-7,
  );
  for (const b of r.bids) {
    assert.ok(b.capex <= COST_LIMIT);
    assert.equal(b.cash.length, 26);
    assert.ok(b.ex.every((p, i) => p >= -1e-9 && p <= cap + 1e-9 && p <= b.gen[i] + b.power[i] + 1e-9));
    assert.ok(Math.abs(b.profile.reduce((s, x) => s + x) * 365 - b.rawSale) < 1e-6);
    assert.ok(Math.abs(b.cash.reduce((s, x, i) => s + x / 1.08 ** i, 0) - b.npv) < 1e-6);
  }
}
assert.deepEqual(
  LIMITS.map((c) => run(c, PREMIUM).winner),
  [0, 1],
);
assert.throws(() => run(2, 110), RangeError);
