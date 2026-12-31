import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  asset,
  baseShock,
  cashBridge,
  coverage,
  gridDecision,
  readSeries,
  simulate,
  riskMap,
} from "./portfolio.js";
import { compareWind, unpack } from "./field.js";
import { snapshot, restore } from "./files.js";
import { evaluatePlan } from "./capital.js";
import { advance, startBoard } from "./board.js";

const near = (a, b, tol = 1e-5) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
const defaults = {
  project: "ABC",
  mw_ac: 10,
  net_mwh: 12000,
  ppa_pct: 0,
  ppa_price: 70,
  merchant_price: 60,
  cash_costs: 240000,
  debt_service: 360000,
};
const site = (a = {}, s = null) => asset({ ...defaults, ...a }, s);
function doc(interval) {
  const start = Date.UTC(2025, 0, 1);
  return (
    "timestamp,available_mwh,market_price\n" +
    Array.from({ length: (8760 * 60) / interval }, (_, i) =>
      [
        new Date(start + i * interval * 60000).toISOString().slice(0, 19),
        ((i % 2 ? 6 : 0) * interval) / 60,
        60,
      ].join(","),
    ).join("\n")
  );
}
test("10, 15 and 30 minute files conserve energy and apply the MW limit per interval", () => {
  for (const dt of [10, 15, 30]) {
    const profile = readSeries(doc(dt));
    near(profile.max, 6);
    near(profile.total, 26280);
    const a = site({ grid: 4 }, profile),
      b = cashBridge(a);
    near(b.mwh, 17520);
    near(b.spill, 8760);
    const g = gridDecision(a, baseShock, 1.2);
    near(g.aggregation, 8760);
    near(g.extra, 4380 * 60);
    near(g.grid, 4);
    const stressed = { ...baseShock, negative: 500 };
    near(cashBridge(a, stressed).open, b.open - 500 * 4 * 80);
    assert.equal(gridDecision(a, stressed, 1.2).monotone, false);
    assert.throws(() => site({ mw_ac: 5, grid: 4 }, profile), /capacity/);
  }
});
test("Reverse grid stress solves capacity, caps nameplate, and preserves fixed obligations", () => {
  const s = readSeries(doc(30)),
    a = site({ grid: 3, cash_costs: 0, debt_service: 1095000 }, s);
  near(gridDecision(a, baseShock, 1.2).grid, 5);
  assert.equal(gridDecision(a, baseShock, 1.6).grid, null);
  const fixed = site({ contract: "fixed", ppa_pct: 100, grid: 3 }, s);
  near(gridDecision(fixed, baseShock, 1.2).extra, 4380 * 60);
});
test("A fixed PPA buys shortfalls at spot, unlike a variable share of exports", () => {
  const shock = { ...baseShock, output: -50 };
  const a = cashBridge(site({ ppa_pct: 100, contract: "fixed" }), shock);
  near(a.open, -360000);
  near(a.revenue, 480000);
  near(a.exposed, -6000);
  near(cashBridge(site({ ppa_pct: 100 }), shock).revenue, 420000);
  near(a.breakeven, 40);
  const b = cashBridge(site({ ppa_pct: 100, contract: "fixed" }), { ...baseShock, outage: 12 });
  near(b.mwh, 0);
  near(b.revenue, 120000);
});
test("Monthly liquidity can be negative even with a positive annual net", () => {
  const a = site({ reserve: 10000, budget: 100000, schedule: [360000, ...Array(11).fill(0)] });
  const r = simulate([a], baseShock).rows[0];
  near(r.stress.cash, 120000);
  near(r.stress.months[11].balance, 130000);
  near(r.stress.trough, -310000);
  assert.equal(r.stress.lowMonth, 1);
  const c = coverage(r, 1.4);
  near(c.gap, 310000);
  near(c.budgetVariance, 20000);
  near(c.price, 62);
  assert.equal(c.lock, true);
  assert.throws(() => site({ schedule: [1, 2] }), /schedule/);
  assert.throws(() => site({ schedule: Array(12).fill(0) }), /schedule/);
});
test("FX and loan sensitivity use declared debt exposures, preserving risk-map totals", () => {
  const a = site({ floating: 1000000, fx: 50 });
  const s = { ...baseShock, rate: 300, fx: 30, outage: 6 };
  const b = cashBridge(a, s, true);
  near(b.debt, 390000 * 1.15);
  near(b.months[11].balance, b.cash);
  near(b.lost, 6000);
  near(cashBridge(site(), s).debt, 360000);
  for (const c of riskMap([a], s).flat()) {
    near(c.gap, Math.max(0, -cashBridge(a, { ...s, price: c.price, output: c.output }).cash));
  }
});
test("Local session retains subhourly data and assumptions and rejects invalid shocks", () => {
  const a = site({ grid: 3 }, readSeries(doc(15)));
  const text = snapshot([a], "TRY", baseShock, 1.35);
  const r = restore(text);
  assert.equal(r.currency, "TRY");
  assert.equal(r.target, 1.35);
  assert.deepEqual(r.projects[0], a);
  assert.throws(() => restore(text.replace('"output":0', '"output":90')), /range/);
  assert.throws(() => restore(text.replace('"TRY"', '"???"')), /header/);
});
test("Public wind case reproduces independent full-year results at 4 MW", () => {
  for (const [year, net, avg, count] of [
    [2014, 10407.8029, 10476.5605, 553],
    [2015, 11808.3012, 11892.3436, 673],
  ]) {
    const v = unpack(readFileSync(new URL(`./data/wind-${year}.bin`, import.meta.url)).toString("base64"));
    const cfg = { year, grid: 4, price: 65, cost: 250000, debt: 520000, target: 1.2 };
    const r = compareWind(v, cfg);
    near(r.fine.mwh, net, 0.001);
    near(r.hourly.mwh, avg, 0.001);
    assert.equal(r.mixed, count);
    near(
      r.months.reduce((n, x) => n + x.t, 0),
      net,
      0.001,
    );
    if (year === 2015) {
      near(r.fine.cash, -2460.42, 0.01);
      near(r.hourly.cash, 3002.34, 0.01);
      near(r.upside, 49306, 1);
      assert.ok(r.full.dscr < 1.2);
      assert.equal(new Date(Date.UTC(year, 0, 1, r.worst)).toISOString().slice(0, 13), "2015-08-07T15");
    }
    near(compareWind(v, { ...cfg, grid: 8.2 }).diff, 0);
  }
});
test("Investment horizons, refinancing and delayed delivery reconcile", () => {
  const x = {
    life: 10,
    term: 5,
    discount: 10,
    tax: 0,
    loan: 0,
    rate: 7,
    delay: 0,
    overrun: 0,
    offers: [{ capex: 1000, energy: 10, price: 30, opex: 100, charging: 0 }],
    balance: 10000,
    old: 10,
    newRate: 10,
    fee: 100,
    prepay: 500,
  };
  const a = evaluatePlan(x),
    b = evaluatePlan({ ...x, delay: 1, overrun: 25 });
  near(a.bids[0].payback, 5);
  near(a.debt[0].npv, -100);
  near(a.debt[1].npv, 0);
  near(b.bids[0].npv, (a.bids[0].npv + 1000) / 1.1 - 1250);
  near(b.bids[0].cf[1], 0);
  near(b.bids[0].cf.length, 12);
});
test("CEO run conserves cash, rejects unavailable actions and ends on year ten", () => {
  let s = startBoard();
  assert.throws(() => advance({ ...s, cash: 0 }, 2));
  for (let i = 0; i < 10; i++) {
    const t = advance(s, i ? 1 : 2),
      r = t.history[i];
    near(t.cash, s.cash - r.spend + r.cfads - r.debt);
    s = t;
  }
  assert.ok(s.cash > 0);
  assert.throws(() => advance(s, 1));
});
