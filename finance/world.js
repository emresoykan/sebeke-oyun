import markets from "./markets.json" with { type: "json" };
import { annual, project, initial, consolidate, presets, quote } from "./model.js";
import { defaultWorld } from "./world-schema.js";
import { annuity } from "../src/core/finance.js";
export { markets };
export const portfolioTotal = (s) => consolidate(s.assets, s.shock, s.holding);
export const company = (s) => s.world ?? defaultWorld();
export const point = (a) => {
  if (a.lat != null) return a;
  const n = {
    "Konya Solar": [37.9, 32.42],
    "Bergama Wind": [39.12, 27.18],
    "Çorum Solar": [40.55, 34.95],
    "La Haute Borne Wind": [48.43, 5.6],
  }[a.project];
  if (n) return { lat: n[0], lon: n[1] };
  return markets.find((m) => a.project === m.en + " PV");
};
export const seedCompany = (name, cash) => ({
  holding: { opening: cash, costs: 0 },
  assets: [],
  currency: "USD",
  shock: { ...presets.base },
  illustrative: true,
  world: { ...defaultWorld(), company: name },
});
export const plant = 20,
  gate = 45,
  grid = 8;
export const quickPlan = () => ({
  road: [45, 46, 47, 38, 29, 20],
  line: [8, 17, 26, 25, 24, 23, 22, 21, 20],
  houses: [30],
});
export const emptyPlan = () => ({ road: [gate], line: [grid], houses: [] });
export function adjacent(i) {
  return [i - 9, i + 9, ...(i % 9 ? [i - 1] : []), ...(i % 9 < 8 ? [i + 1] : [])].filter(
    (n) => n >= 0 && n < 54,
  );
}
// A contiguous service road is required before commissioning. Only houses served by
// both a local feeder and direct road access qualify for the neighborhood tariff.
export function network(plan) {
  for (const [k, start] of [
    ["road", gate],
    ["line", grid],
  ]) {
    const way = plan[k];
    if (
      way[0] !== start ||
      new Set(way).size !== way.length ||
      way.some(
        (n, i) => !Number.isInteger(n) || n < 0 || n > 53 || (i && !adjacent(n).includes(way[i - 1])),
      )
    )
      throw Error("path");
  }
  const end = (p) => p.at(-1) === plant;
  const road = end(plan.road),
    line = end(plan.line);
  const served = plan.houses.filter(
    (n) => adjacent(n).some((i) => plan.road.includes(i)) && adjacent(n).some((i) => plan.line.includes(i)),
  ).length;
  return {
    road,
    line,
    served,
    loss: 0.002 * (plan.line.length - 1),
    cost: 6000 * (plan.road.length - 1) + 12500 * (plan.line.length - 1) + 36000 * plan.houses.length,
  };
}
export function draw(plan, tool, n) {
  if (!Number.isInteger(n) || n < 0 || n > 53) return plan;
  const b = structuredClone(plan);
  if (tool === "houses") {
    if ([gate, grid, plant, ...plan.line, ...plan.road].includes(n)) return plan;
    b.houses = b.houses.includes(n) ? b.houses.filter((v) => v !== n) : [...b.houses, n];
  } else {
    if (!["line", "road"].includes(tool) || plan.houses.includes(n)) return plan;
    const path = b[tool];
    if (path.includes(n)) b[tool] = path.slice(0, path.indexOf(n) + 1);
    else if (path.at(-1) !== plant && adjacent(path.at(-1)).includes(n)) path.push(n);
    else return plan;
  }
  return b;
}
export function proposal(s, m, terms, plan, acquisition = false) {
  const { kind, mw, leverage, rate, term, coverage, price, fx } = terms;
  if (
    !["solar", "wind"].includes(kind) ||
    ![mw, leverage, rate, term, coverage, price, fx].every(Number.isFinite) ||
    mw < 0.1 ||
    mw > 100 ||
    leverage < 0 ||
    leverage > 85 ||
    rate < 0 ||
    rate > 30 ||
    term < 1 ||
    term > 30 ||
    !Number.isInteger(term) ||
    coverage < 0 ||
    coverage > 100 ||
    price < 0 ||
    price > 1000 ||
    fx <= 0 ||
    fx > 100000
  )
    throw Error("terms");
  const net = network(plan);
  const wind = kind === "wind",
    land = mw * 23000 * fx;
  const capex = land + ((wind ? 1041000 : 691000 / 0.8) * mw + net.cost) * fx;
  const purchase = capex * (acquisition ? 1.13 : 1);
  const principal = (purchase * leverage) / 100;
  const service = annuity(principal, rate / 100, term);
  const target = (service * 2) / 12;
  const equity = purchase - principal + target;
  const profile = m[kind],
    yieldMWh = profile.reduce((a, b) => a + b, 0);
  const sales = yieldMWh * mw * (1 - net.loss);
  const local = Math.min(sales * (1 - coverage / 100), net.served * 660);
  const ppa = coverage + (100 * local) / sales;
  const blended = ppa ? (coverage * price + ((local * 100) / sales) * m.price * 1.24) / ppa : 0;
  const base = m.en + (wind ? " Wind" : " Solar");
  let id = base;
  for (let i = 2; s.assets.some((a) => a.project.toLowerCase() === id.toLowerCase()); i++)
    id = base + " " + i;
  const a = project({
    project: id,
    kind,
    country: m.country,
    lat: m.lat,
    lon: m.lon,
    term: leverage ? term : 0,
    contractYears: 10,
    plan,
    mw_ac: mw,
    net_mwh: sales,
    profile: profile.map((x) => x / yieldMWh),
    ppa_pct: Math.min(100, ppa),
    ppa_price: blended * fx,
    merchant_price: m.price * fx,
    cash_costs: ((wind ? 40000 : 15000) * mw + net.cost * 0.013) * fx,
    debt_service: service,
    dsra: target,
    months: service ? 2 : 0,
  });
  const result = annual(a, s.shock);
  const opening = s.holding.opening - equity;
  return { equity, land, purchase, principal, service, local, result, net, opening, a };
}
export function commission(s, p) {
  if (!p.net.road || !p.net.line || p.net.served !== p.a.plan.houses.length) throw Error("path");
  if (p.equity > s.holding.opening || s.assets.length >= 100) throw Error("cash");
  const w = company(s);
  return {
    ...s,
    world: { ...w, spent: w.spent + p.equity },
    assets: [...s.assets, p.a],
    holding: { ...s.holding, opening: s.holding.opening - p.equity },
  };
}
export function issue(s, amount, ipo = false) {
  const w = company(s);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12 || w.distressed || (ipo && !canList(s)))
    throw Error("cash");
  const value = Math.max(1, s.holding.opening + portfolioTotal(s).cfads * 6);
  const part = amount / (value + amount);
  return {
    ...s,
    world: { ...w, raised: w.raised + amount, listed: w.listed || ipo, share: w.share * (1 - part) },
    holding: { ...s.holding, opening: s.holding.opening + amount * (ipo ? 0.97 : 1) },
  };
}
export function canList(s) {
  const t = portfolioTotal(s),
    w = company(s);
  return !w.listed && w.years.length >= 2 && s.assets.length >= 2 && !t.breaches && t.end > 0;
}
const rounds = [
  { price: -30, output: -6, cost: 6, rate: 0, fx: 0 },
  { price: 10, output: -21, cost: 13, rate: 150, fx: 10 },
  { price: -14, output: -10, cost: 9, rate: 400, fx: 25 },
];
export function eventShock(year, week = 0) {
  const k = (year + week) % 3;
  return { ...rounds[k], price: rounds[k].price - (week % 5), output: rounds[k].output - (week % 4) };
}
export const weekIndex = (day = Date.now()) => Math.floor((day / 86400000 + 3) / 7);
const roundValue = (v) => Math.round(v * 1e7) / 1e7;
// Opening SPV cash is rolled only when trapped. Excess cash distributed at
// year-end leaves the company. A final DSRA is released following the last test.
function roll(r, w) {
  const a = r.a;
  const term = a.debt_service ? Math.max(0, (a.term ?? 12) - 1) : 0;
  const expiry = a.ppa_pct ? Math.max(0, (a.contractYears ?? 10) - 1) : 0;
  return {
    ...a,
    term,
    contractYears: expiry,
    ppa_pct: expiry ? a.ppa_pct : 0,
    net_mwh: roundValue(a.net_mwh * (1 - w.decay / 100)),
    cash_costs: roundValue(a.cash_costs * (1 + w.inflation / 100)),
    merchant_price: roundValue(a.merchant_price * (1 + w.growth / 100)),
    debt_service: term ? a.debt_service : 0,
    schedule: term ? a.schedule : null,
    floating: term ? a.floating : 0,
    months: term ? a.months : 0,
    fx: term ? a.fx : 0,
    reserve: roundValue(r.retained + (term ? 0 : r.restricted)),
    dsra: term ? roundValue(r.restricted) : 0,
  };
}
export function settle(s, mode = "professional", choice = -1, forecast = false) {
  const w = company(s),
    t = portfolioTotal(s);
  if (!forecast && (w.years.length >= 100 || w.distressed || !s.assets.length)) throw Error("closed");
  const turn = { cash: t.end, sales: t.sales, fail: t.breaches, dscr: t.dscr, mode, choice };
  const years = [...w.years, turn];
  const next = {
    ...s,
    assets: t.rows.map((r) => roll(r, w)),
    holding: {
      opening: forecast ? t.end : Math.max(0, t.end),
      costs: roundValue(s.holding.costs * (1 + w.inflation / 100)),
    },
    world: { ...w, years, distressed: !forecast && t.end < -0.005 },
  };
  if (mode === "career") next.shock = eventShock(years.length - 1);
  if (mode === "ceo") next.shock = { ...presets.base };
  return { next, t, turn };
}
export function forecast(s, years = 25) {
  if (!Number.isInteger(years) || years < 1 || years > 50) throw Error("terms");
  let cur = s,
    npv = 0;
  return Array.from({ length: years }, (_, i) => {
    const { t, next } = settle(cur, "professional", -1, true);
    const flow = t.net - cur.holding.costs;
    npv += flow / (1 + company(s).discount / 100) ** (i + 1);
    cur = next;
    return {
      year: i + 1,
      flow,
      npv,
      dscr: t.dscr,
      end: t.end,
      breaches: t.breaches,
      bridge: t.bridge,
      sales: t.sales,
      debt: t.debt,
      retained: t.retained,
      support: t.contribution,
      cfads: t.cfads,
    };
  });
}
// Three alternative interventions, applying the same production, PPA, debt
// and ownership logic as a custom project. No recovery of another SPV's cash.
export function decide(s, k) {
  if (![0, 1, 2].includes(k)) throw Error("decision");
  if (k === 0) return s;
  let fee = 0;
  const assets = s.assets.map((a) => {
    const r = annual(a, s.shock);
    if (k === 1) {
      const share = a.ppa_pct + (100 - a.ppa_pct) * 0.65;
      const bid = Math.max(0, a.merchant_price * 0.94);
      const q = quote(r, share, bid);
      return { ...q.result.a, contractYears: a.ppa_pct ? (a.contractYears ?? 10) : 10 };
    }
    const cost = ((r.costs * 0.1 + r.debt * 0.02) * a.ownership) / 100;
    fee += cost;
    return { ...a, cash_costs: roundValue(a.cash_costs * 0.88), floating: 0, fx: 0 };
  });
  return { ...s, assets, holding: { ...s.holding, costs: s.holding.costs + fee } };
}
export function resolveCrisis(s, round, choice, week = 0) {
  const stressed = { ...s, shock: eventShock(round, week) },
    before = portfolioTotal(stressed);
  const changed = decide(stressed, choice);
  const { next, t, turn } = settle(changed, "ceo", choice);
  // Intervention costs are paid once, not rolled into corporate overhead.
  next.holding.costs = roundValue(s.holding.costs * (1 + company(s).inflation / 100));
  return { next, t, before, turn, fee: changed.holding.costs - s.holding.costs };
}
export function contest(week, path = "") {
  if (!Number.isInteger(week) || week < 1 || week > 99999 || !/^[012]{0,3}$/.test(path))
    throw Error("match");
  let s = {
    ...seedCompany("Wattlas", 1600000),
    assets: initial().map((a, i) => ({ ...a, fx: i === 1 ? 55 : 0, floating: i === 1 ? 8400000 : 0 })),
    holding: { opening: 1600000, costs: 60000 },
  };
  for (const digit of path) {
    if (s.world.distressed) break;
    s = resolveCrisis(s, s.world.years.length, +digit, week).next;
  }
  const t = s.world.years;
  const points = Math.max(
    0,
    Math.round(s.holding.opening / 1000 + t.length * 300 - t.reduce((n, r) => n + r.fail * 180, 0)),
  );
  return { s, points };
}
export function legacyProjects(game, city = false) {
  const units = city
    ? Object.values(game.e || {})
        .filter((e) => e.o === "p" && e.d <= game.t)
        .map((e) => ({ k: e.k, mw: { pv: 2.6, pvs: 0.64, wt: 3.4 }[e.k], t: game.ch }))
    : game.plants || [];
  const s = seedCompany(city ? "Wattlas City" : "Wattlas Play", 0);
  for (const p of units.slice(0, 100)) {
    const kind = ["pv", "pvs", "ges"].includes(p.k)
      ? "solar"
      : ["wt", "res", "off", "flo"].includes(p.k)
        ? "wind"
        : null;
    if (!kind || !(p.mw > 0 && p.mw <= 100)) continue;
    const site = city ? markets.find((m) => m.id === game.ch) : game.sites[p.t];
    if (!site || ![site.lat, site.lon].every(Number.isFinite)) continue;
    const distance = (m) =>
      (m.lat - site.lat) ** 2 + ((m.lon - site.lon) * Math.cos((site.lat * Math.PI) / 180)) ** 2;
    const m = markets.reduce((x, y) => (distance(x) < distance(y) ? x : y));
    const offer = proposal(
      s,
      m,
      { kind, mw: p.mw, leverage: 0, rate: 0, term: 10, coverage: 0, price: 0, fx: 1 },
      quickPlan(),
    );
    const a = offer.a;
    delete a.plan;
    s.assets.push({ ...a, lat: site.lat, lon: site.lon });
  }
  if (!s.assets.length) throw Error("empty");
  return s;
}
