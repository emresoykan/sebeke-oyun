import test from "node:test";
import assert from "node:assert/strict";
import {
  markets,
  proposal,
  network,
  emptyPlan,
  quickPlan,
  draw,
  commission,
  issue,
  canList,
  company,
  forecast,
  settle,
  portfolioTotal,
  contest,
  resolveCrisis,
  seedCompany,
  legacyProjects,
} from "./world.js";
import { initial, presets, project, saveState, restoreState } from "./model.js";
const near = (a, b, t = 0.0001) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);
const base = seedCompany("A", 3e6);
const terms = { kind: "solar", mw: 5, leverage: 65, rate: 7, term: 12, coverage: 60, price: 75, fx: 1 };
const plant = proposal(base, markets[0], terms, quickPlan());
const s = commission(base, plant);
const demo = { ...base, assets: initial(), shock: presets.downside };
test("Market distributions come from the dispatch models, conserving annual production", () => {
  assert.equal(markets.length, 29);
  for (const m of markets)
    for (const kind of ["solar", "wind"]) {
      const p = proposal(base, m, { ...terms, kind }, quickPlan());
      near(p.result.sales, m[kind].reduce((x, y) => x + y) * terms.mw * (1 - p.net.loss));
      assert.ok(p.a.net_mwh <= 8784 * p.a.mw_ac);
      p.result.monthly.forEach((v, i) => near(v.weight * p.result.sales, m[kind][i] * terms.mw * 0.984));
    }
});
test("District routes must be continuous, reach the plant, and serve every home", () => {
  let p = emptyPlan();
  assert.equal(draw(p, "road", 1), p);
  for (const k of ["road", "line"]) for (const n of quickPlan()[k].slice(1)) p = draw(p, k, n);
  p = draw(p, "houses", 30);
  assert.deepEqual(p, quickPlan());
  assert.equal(network(p).served, 1);
  assert.equal(network(draw(p, "line", 25)).line, false);
  for (const bad of [emptyPlan(), draw(p, "houses", 51)]) {
    assert.throws(() => commission(base, proposal(base, markets[0], terms, bad)), /path/);
  }
  assert.throws(() => network({ ...p, road: [45, 20] }));
  const noHomes = proposal(base, markets[0], terms, { ...p, houses: [] });
  assert.ok(noHomes.equity < plant.equity && noHomes.result.revenue < plant.result.revenue);
});
test("Build draws equity once, purchase costs a premium, loans and reserves are passed to Finance", () => {
  near(s.holding.opening, 3e6 - plant.purchase + plant.principal - plant.service / 6);
  near(s.assets[0].dsra, plant.service / 6);
  near(portfolioTotal(s).cfads, plant.result.cfads);
  near(proposal(base, markets[0], terms, quickPlan(), true).purchase, plant.purchase * 1.13);
  assert.throws(() => commission(seedCompany("B", 10), plant));
  assert.throws(() => proposal(base, markets[0], { ...terms, leverage: 99 }, quickPlan()));
  assert.equal(base.assets.length, 0);
});
test("Same SPVs, same cash across modes and the first forecast year", () => {
  const t = portfolioTotal(demo);
  for (const mode of ["professional", "career", "ceo"]) {
    const x = settle(demo, mode);
    near(t.end, x.turn.cash);
    near(x.next.assets[0].reserve, 62628);
    near(x.next.assets[2].reserve, 0);
    near(x.next.holding.opening, t.end);
  }
  const rows = forecast(demo);
  near(rows[0].end, t.end);
  near(rows[0].npv, t.net / 1.08);
  assert.equal(rows.length, 25);
  near(rows[12].debt, 0);
  assert.equal(demo.assets[0].reserve, 0);
});
test("Maturities release DSRA once and PPA volume reverts to spot", () => {
  const a = project({ ...s.assets[0], term: 1, contractYears: 1 });
  const { next, t } = settle({ ...s, assets: [a] });
  const b = next.assets[0];
  near(b.ppa_pct, 0);
  near(b.debt_service, 0);
  near(b.dsra, 0);
  near(b.reserve, t.rows[0].restricted + t.rows[0].retained);
  near(b.net_mwh, a.net_mwh * 0.995);
  assert.equal(forecast(next)[0].dscr, null);
});
test("Liquidity distress closes the career and forecast reports unfunded needs", () => {
  const loss = { ...s, holding: { opening: 0, costs: 5e6 } };
  const z = settle(loss, "career");
  assert.ok(z.next.world.distressed);
  assert.throws(() => settle(z.next));
  assert.throws(() => issue(z.next, 1e6));
  assert.ok(forecast(loss).at(-1).end < 0);
});
test("IPO gate requires two projects and history, respects float fee and dilution", () => {
  assert.equal(canList(s), false);
  let a = issue(s, 3e6);
  a = commission(a, proposal(a, markets[10], terms, quickPlan()));
  a = settle(settle(a).next).next;
  assert.ok(canList(a));
  const b = issue(a, 1e6, true);
  near(b.holding.opening, a.holding.opening + 970000);
  assert.ok(b.world.share < a.world.share);
  assert.throws(() => issue(b, 1e6, true));
});
test("CEO decisions are real cash flows, persist across roles and serialize", () => {
  const { next, t, fee } = resolveCrisis(s, 0, 2);
  assert.ok(fee > 0);
  near(next.holding.costs, s.holding.costs);
  near(next.assets[0].cash_costs, s.assets[0].cash_costs * 0.88 * 1.02);
  near(company(next).years[0].cash, t.end);
  const loaded = restoreState(saveState(next), ["USD"]);
  assert.deepEqual(loaded.world, next.world);
  assert.deepEqual(loaded.assets[0].plan, quickPlan());
  near(portfolioTotal(loaded).end, portfolioTotal(next).end);
  assert.ok(resolveCrisis(s, 0, 1).next.assets[0].ppa_pct > s.assets[0].ppa_pct);
});
test("Replay scores derive exclusively from week and valid choices", () => {
  for (const p of ["000", "122", "212", "011"]) assert.deepEqual(contest(2950, p), contest(2950, p));
  assert.notEqual(contest(2950, "122").points, contest(2950, "011").points);
  for (const p of ["333", "<b>", "0101", "A"]) assert.throws(() => contest(2950, p));
});
test("Imported sessions reject invalid location, term, or history data", () => {
  for (const x of [{ lat: 91, lon: 2 }, { lat: 30 }, { term: -1 }, { contractYears: 2.2 }])
    assert.throws(() => project({ ...initial()[0], ...x }));
  const copy = JSON.parse(saveState(s));
  copy.world.share = -10;
  assert.throws(() => restoreState(JSON.stringify(copy), ["USD"]));
});
test("Play and City import live renewable capacity without changing the source", () => {
  const game = {
    sites: { s1: { lat: 37.9, lon: 32.42 } },
    plants: [
      { k: "ges", mw: 5, t: "s1" },
      { k: "batt", mw: 5, t: "s1" },
    ],
  };
  const a = legacyProjects(game);
  assert.equal(a.assets.length, 1);
  near(a.assets[0].mw_ac, 5);
  const city = {
    ch: "konya",
    t: 5,
    e: { a: { k: "pv", d: 1, o: "p" }, b: { k: "wt", d: 6, o: "p" }, c: { k: "wt", d: 1, o: "r" } },
  };
  const b = legacyProjects(city, true);
  assert.equal(b.assets.length, 1);
  near(b.assets[0].mw_ac, 2.6);
  assert.equal(game.plants.length, 2);
});
