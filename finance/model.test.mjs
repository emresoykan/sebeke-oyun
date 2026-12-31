import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import {
  annual,
  consolidate,
  project,
  initial,
  presets,
  quote,
  refi,
  cure,
  termsFor,
  compareOffers,
  restoreState,
  saveState,
  validateProjects,
} from "./model.js";
import { sites } from "./cases.js";
import { workbook } from "./workbook.js";
const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
const { base, downside, severe } = presets;
const assets = initial(),
  [sun, wind] = assets;
const holding = { opening: 0, costs: 0 };
const total = consolidate(assets, downside);
const r = total.rows[1];
test("Finance: positive portfolio cash masks one covenant breach and one locked SPV", () => {
  close(total.cash, 233957.4);
  close(total.dscr, 1.05692394);
  assert.equal(total.breaches, 1);
  assert.equal(total.blocked, 2);
  assert.equal(total.short, 1);
  assert.deepEqual(
    total.rows.map((a) => a.status),
    ["locked", "breach", "pass"],
  );
  close(total.retained, 62628);
  close(r.cash, -239138);
  close(r.testGap, 361638);
  close(r.support, 239138);
  close(total.upstream, 410467.4);
  close(total.bridge, 239138);
  close(total.end, 171329.4);
});
test("Finance: interim need precedes distributions and respects the stake", () => {
  const t = consolidate([project({ ...wind, ownership: 50 }), assets[2]], downside, {
    opening: 50000,
    costs: 15000,
  });
  close(t.bridge, 84569);
  close(t.end, 410467.4 - 84569);
});
test("Finance: debt-only draws and operating shortfalls are separate even with excess reserve", () => {
  const a = project({ ...sun, net_mwh: 0, cash_costs: 120, debt_service: 600, dsra: 640, months: 0 });
  const p = annual(a);
  close(p.draw, 600);
  close(p.support, 120);
  close(p.restricted, 40);
  close(p.dscr, -0.2);
  assert.equal(p.firstNeed, 1);
  assert.ok(p.breach);
});
test("Finance: seasonal bullet amortization creates liquidity needs despite positive coverage", () => {
  const a = project({
    ...sun,
    dsra: 120000,
    months: 2,
    schedule: [690000, ...Array(11).fill(0)],
    profile: [0, ...Array(11).fill(1 / 11)],
  });
  const p = annual(a);
  assert.ok(p.dscr > 1.15);
  close(p.draw, 120000);
  close(p.support, 570000 + 280000 / 12);
  close(p.recharge, 115000);
  close(p.shortReserve, 0);
  assert.ok(p.dividend > 0);
  assert.equal(p.firstNeed, 1);
});
test("Finance: reserve test can block distributions with DSCR above threshold", () => {
  const p = annual(project({ ...sun, months: 12 }));
  assert.ok(p.blocked && !p.below && p.shortReserve > 0);
  close(p.dividend, 0);
});
test("Finance: equal threshold passes, operating deficit without debt needs cash with no DSCR", () => {
  const a = project({
    ...sun,
    net_mwh: 1200,
    ppa_pct: 100,
    ppa_price: 1,
    cash_costs: 0,
    debt_service: 1000,
    lock: 1.2,
    test: 1.2,
  });
  const p = annual(a);
  assert.equal(p.status, "pass");
  close(p.dividend, 200);
  const unlev = annual(project({ ...a, debt_service: 0, ppa_price: -1 }));
  assert.equal(unlev.dscr, null);
  assert.equal(unlev.breach, false);
  close(unlev.support, 1200);
  assert.equal(quote(unlev, 100, 30).floor, null);
});
test("Finance: rate and exchange shocks compound on exposed service only", () => {
  const p = annual(project({ ...sun, floating: 5e6, fx: 25 }), severe);
  close(p.debt, (690000 + 150000) * 1.05);
  close(
    p.monthly.reduce((t, m) => t + m.service, 0),
    p.debt,
  );
});
test("Finance: funding credited to a cure once, capped at covenant without changing actual cash", () => {
  const c = cure(r, 100, 2e6);
  close(c.extra, 122500);
  close(c.applied, 122500);
  close(c.ratio, 1.05);
  close(cure(r, 0, 25000).remaining, 336638);
  close(r.cash, -239138);
  assert.ok(r.breach);
  assert.throws(() => cure(r, 101, 0));
});
test("Finance: PPA quote preserves current coverage and solves the minimum share at the proposed price", () => {
  const q = quote(r, 70, 75);
  close(q.result.cash, 270316);
  close(q.floor, 78.16663408);
  close(q.minShare, 80.49185991);
  close(quote(r, 70, q.floor).result.dscr, 1.15);
  close(quote(r, q.minShare, 75).result.dscr, 1.15);
  assert.equal(quote(r, 15, 85).floor, null);
  assert.equal(quote(r, 90, 50).minShare, null);
  assert.throws(() => quote(r, 10, 80));
  assert.throws(() => quote(r, 101, 80));
});
test("Finance: refinancing discounts payments and charges fees at closing", () => {
  const [p] = refi(r, 12000000, 6, 0, [{ rate: 0, years: 10, fee: 30000 }]);
  close(p.service, 1200000);
  close(p.interest, 0);
  close(p.npv, 2670000);
  assert.throws(() => refi(r, 12, 5, 8, [{ rate: 6, years: 0, fee: 0 }]));
});
test("Finance: all six public cases conserve monthly cash in all presets", () => {
  assert.equal(sites.length, 6);
  for (const { plant: a } of sites) {
    assert.ok(a.net_mwh > 0);
    close(
      a.profile.reduce((t, m) => t + m, 0),
      1,
    );
    for (const s of [base, downside, severe]) {
      const p = annual(a, s);
      close(
        p.monthly.reduce((v, m) => v + m.flow, 0),
        p.cfads,
      );
      close(p.free + p.restricted, a.reserve + a.dsra + p.cfads + p.support - p.debt);
      for (const m of p.monthly) {
        assert.ok(m.draw <= m.service && m.draw <= m.before && m.free >= 0 && m.restricted >= 0);
        close(m.free + m.restricted, m.opening + m.before + m.flow - m.service + m.support);
      }
    }
  }
});
test("Finance: session validation rejects inconsistent schedules, assumptions and names", () => {
  for (const invalid of [
    { reserve: -1 },
    { fx: 110 },
    { profile: [0] },
    { test: 2, lock: 1.4 },
    { ownership: 110 },
    { project: "=1+1" },
    { months: 13 },
    { schedule: Array(12).fill(1) },
    { dsra: 1, debt_service: 0 },
  ]) {
    assert.throws(() => project({ ...wind, ...invalid }));
  }
  assert.throws(() => validateProjects([wind, wind]));
  const snapshot = { currency: "USD", assets, holding, shock: severe };
  const copy = restoreState(saveState(snapshot), ["USD"]);
  assert.deepEqual(copy.assets, assets);
  assert.throws(() => restoreState(saveState(snapshot), ["EUR"]));
  assert.throws(() => restoreState(saveState({ ...snapshot, shock: { ...base, price: 500 } }), ["USD"]));
});
test("Finance: masked workbook includes linked formulas and independent offer analysis", () => {
  const values = termsFor(r);
  const buf = workbook({
    t: total,
    s: downside,
    holding,
    currency: "USD",
    title: "Test",
    labels: ["SPV 01", "SPV 02", "SPV 03"],
    deal: { index: 1, values, ...compareOffers(r, values) },
  });
  const tabs = unzipSync(buf);
  const xml = Object.entries(tabs)
    .filter(([k]) => k.endsWith(".xml"))
    .map(([, v]) => strFromU8(v))
    .join("");
  assert.ok(!xml.includes("Bergama") && !xml.includes("Konya"));
  for (const term of [
    "<f>",
    "Tests!I3",
    "Scenario!B3",
    "Monthly!M25",
    "Distribution!I3",
    "Offers",
    "NPV gain",
    "SPV 03",
  ])
    assert.ok(xml.includes(term), term);
});
