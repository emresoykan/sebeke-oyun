import { types } from "./plant-model.js";
// Annual pay-as-produced contracts. Ring-fenced SPVs with monthly debt service,
// a restricted DSRA, an annual covenant test and a single year-end distribution.
import { asset, columns, readFleet, csv, number } from "../investment/portfolio.js";
import { locationTerms, readWorld } from "./world-schema.js";
import { annuity } from "../src/core/finance.js";

export const presets = {
  base: { price: 0, output: 0, cost: 0, rate: 0, fx: 0 },
  downside: { price: -20, output: -10, cost: 5, rate: 0, fx: 0 },
  severe: { price: -40, output: -20, cost: 15, rate: 300, fx: 20 },
};
export const demo = [
  ["Konya Solar", 10, 16500, 65, 80, 66, 280000, 690000],
  ["Bergama Wind", 22, 62000, 15, 85, 73, 1210000, 2450000],
  ["Çorum Solar", 15, 22900, 90, 89, 78, 380000, 970000],
];
export const initial = () =>
  readFleet(csv([columns, ...demo])).map((a, i) =>
    project({ ...a, kind: i === 1 ? "wind" : "solar", country: "TR" }),
  );
export const defaults = {
  test: 1.05,
  lock: 1.15,
  dsra: 0,
  months: 0,
  reserve: 0,
  ownership: 100,
  fx: 0,
  floating: 0,
};
const eps = 1e-6;
export const clip = (v) => (v < eps ? 0 : v);
export function project(input) {
  const a = asset(input);
  locationTerms(input, a);
  a.country = String(input.country || "").toUpperCase();
  if (a.country && !/^[A-Z]{2}$/.test(a.country)) throw Error("country");
  a.kind = types.includes(input.kind) ? input.kind : "other";
  for (const [k, v] of Object.entries(defaults)) a[k] = number(input[k] ?? v);
  if (
    a.test < 0 ||
    a.test > 5 ||
    a.lock < a.test ||
    a.lock > 5 ||
    a.dsra < 0 ||
    a.months < 0 ||
    a.months > 12 ||
    a.ownership < 0 ||
    a.ownership > 100 ||
    a.contract !== "share"
  )
    throw Error("terms");
  if (!a.debt_service && (a.dsra || a.months || a.floating)) throw Error("unlevered");
  if (input.schedule != null && input.schedule !== "" && !a.schedule) throw Error("schedule");
  if (a.schedule && Math.abs(a.schedule.reduce((n, v) => n + v, 0) - a.debt_service) > eps)
    throw Error("schedule");
  if (input.profile) {
    const v = input.profile;
    if (
      !Array.isArray(v) ||
      v.length !== 12 ||
      v.some((x) => typeof x !== "number" || !Number.isFinite(x) || x < 0) ||
      Math.abs(v.reduce((s, x) => s + x, 0) - 1) > 1e-6
    )
      throw Error("weights");
    const total = v.reduce((s, x) => s + x, 0);
    a.profile = v.map((x) => x / total);
  }
  return a;
}
export function validateProjects(items) {
  if (!Array.isArray(items) || !items.length || items.length > 100) throw Error("count");
  const list = items.map(project);
  if (new Set(list.map((a) => a.project.toLowerCase())).size !== list.length) throw Error("duplicate");
  return list;
}
// Cash needed for operations cannot be funded from the restricted debt reserve.
// Positive cash replenishes that reserve before a year-end distribution.
export function annual(a, s = presets.base) {
  const sales = a.net_mwh * (1 + s.output / 100),
    price = a.merchant_price * (1 + s.price / 100);
  const hedged = (sales * a.ppa_pct) / 100,
    exposure = sales - hedged;
  const revenue = hedged * a.ppa_price + exposure * price;
  const costs = a.cash_costs * (1 + s.cost / 100);
  const cfads = revenue - costs;
  const interest = (a.floating * s.rate) / 10000,
    fx = 1 + (a.fx * s.fx) / 10000;
  const debt = (a.debt_service + interest) * fx,
    dscr = debt ? cfads / debt : null;
  const cash = cfads - debt,
    target = (debt * a.months) / 12;
  let free = a.reserve,
    restricted = a.dsra;
  const monthly = Array.from({ length: 12 }, (_, m) => {
    const opening = free,
      before = restricted;
    const weight = a.profile?.[m] ?? 1 / 12;
    const flow = revenue * weight - costs / 12;
    const service = ((a.schedule?.[m] ?? a.debt_service / 12) + interest / 12) * fx;
    const balance = free + flow - service;
    const draw = Math.min(restricted, service, clip(-balance));
    const support = clip(-balance - draw);
    const recharge = Math.min(clip(balance), clip(target - restricted + draw));
    free = clip(balance + draw + support - recharge);
    restricted = clip(restricted - draw + recharge);
    return { opening, before, flow, service, draw, support, recharge, free, restricted, weight };
  });
  const sum = (k) => monthly.reduce((t, r) => t + r[k], 0);
  const draw = sum("draw"),
    support = sum("support"),
    recharge = sum("recharge");
  const firstNeed = monthly.findIndex((m) => m.support > 0) + 1;
  const breach = debt > 0 && cfads < debt * a.test - eps;
  const below = debt > 0 && cfads < debt * a.lock - eps;
  const shortReserve = clip(target - restricted);
  const blocked = below || shortReserve > 0;
  const retained = blocked ? free : 0;
  const dividend = blocked ? 0 : free;
  const share = a.ownership / 100;
  const status = breach ? "breach" : support > 0 ? "support" : blocked ? "locked" : "pass";
  const threshold = (t) => (exposure > eps ? (costs + t * debt - hedged * a.ppa_price) / exposure : null);
  return {
    a,
    s,
    sales,
    price,
    hedged,
    exposure,
    revenue,
    costs,
    cfads,
    debt,
    dscr,
    cash,
    target,
    draw,
    support,
    recharge,
    monthly,
    firstNeed,
    free,
    restricted,
    shortReserve,
    breach,
    below,
    blocked,
    retained,
    dividend,
    status,
    upstream: dividend * share,
    contribution: support * share,
    net: (dividend - support) * share,
    servicePrice: threshold(1),
    lockPrice: debt ? threshold(a.lock) : null,
    testGap: debt ? clip(debt * a.test - cfads) : 0,
    lockGap: debt ? clip(debt * a.lock - cfads) : 0,
  };
}
export function consolidate(list, s, holding = { opening: 0, costs: 0 }) {
  const rows = list.map((a) => annual(a, s));
  const t = { rows };
  for (const k of [
    "revenue",
    "cfads",
    "debt",
    "cash",
    "draw",
    "support",
    "retained",
    "upstream",
    "contribution",
    "net",
    "shortReserve",
    "sales",
    "testGap",
  ])
    t[k] = rows.reduce((n, r) => n + r[k], 0);
  t.dscr = t.debt ? t.cfads / t.debt : null;
  t.breaches = rows.filter((r) => r.breach).length;
  t.blocked = rows.filter((r) => r.blocked).length;
  t.short = rows.filter((r) => r.cash < -eps).length;
  t.end = holding.opening + t.net - holding.costs;
  // Receipts come only at year end. Do not finance one plant's interim deficit with another's year-end surplus.
  t.bridge = clip(t.contribution + holding.costs - holding.opening);
  return t;
}
// Keep the old PPA intact. Only previously merchant volume is eligible.
export function quote(r, pct, offer, threshold = r.a.lock) {
  const a = r.a;
  if (![pct, offer, threshold].every(Number.isFinite) || pct < a.ppa_pct || pct > 100 || threshold < 0)
    throw Error("quote");
  const added = (pct - a.ppa_pct) / 100,
    volume = r.sales * added;
  const delta = volume * (offer - r.price);
  const needed = threshold * r.debt - r.cfads;
  const floor = volume > eps && r.debt ? r.price + needed / volume : null;
  const spread = offer - r.price;
  const minShare = !r.debt
    ? null
    : needed <= eps
      ? a.ppa_pct
      : spread > 0 && r.exposure * spread >= needed - eps
        ? Math.min(100, a.ppa_pct + (100 * needed) / (r.sales * spread))
        : null;
  const blended = pct > 0 ? (a.ppa_pct * a.ppa_price + (pct - a.ppa_pct) * offer) / pct : a.ppa_price;
  return {
    volume,
    delta,
    floor,
    minShare,
    blended,
    result: annual({ ...a, ppa_pct: pct, ppa_price: blended }, r.s),
  };
}
export function refi(r, balance, remaining, discount, options) {
  if (
    !r.debt ||
    !(balance > 0) ||
    discount < 0 ||
    discount > 100 ||
    !Number.isInteger(remaining) ||
    remaining < 1 ||
    remaining > 50
  )
    throw Error("refi");
  const pv = (v, n) =>
    Array.from({ length: n }, (_, i) => v / (1 + discount / 100) ** (i + 1)).reduce((a, b) => a + b, 0);
  return options.map(({ rate, years, fee }) => {
    if (
      ![rate, years, fee, balance, discount].every(Number.isFinite) ||
      rate < 0 ||
      rate > 100 ||
      !Number.isInteger(years) ||
      years < 1 ||
      years > 50 ||
      fee < 0
    )
      throw Error("refi");
    const service = annuity(balance, rate / 100, years);
    const result = annual({ ...r.a, debt_service: service, schedule: null, fx: 0, floating: 0 }, r.s);
    return {
      service,
      fee,
      rate,
      years,
      interest: service * years - balance,
      saving: r.debt - service,
      npv: pv(r.debt, remaining) - pv(service, years) - fee,
      result,
    };
  });
}
// Illustrative CFADS cure only. Previously paid eligible cash is counted once.
// No implied cure rights, no distribution release and no change to operating DSCR.
export function cure(r, eligiblePct, newCash) {
  if (
    ![eligiblePct, newCash].every(Number.isFinite) ||
    eligiblePct < 0 ||
    eligiblePct > 100 ||
    newCash < 0 ||
    !r.debt
  )
    throw Error("cure");
  const credited = Math.min(r.testGap, (r.support * eligiblePct) / 100);
  const extra = clip(r.testGap - credited);
  const applied = Math.min(extra, newCash);
  return {
    credited,
    extra,
    applied,
    remaining: clip(extra - applied),
    ratio: (r.cfads + credited + applied) / r.debt,
    parent: (applied * r.a.ownership) / 100,
  };
}
export function termsFor(r) {
  const a = r.a;
  return {
    cover: Math.max(70, a.ppa_pct),
    offer: a.ppa_price > 0 ? a.ppa_price : a.merchant_price,
    eligible: 0,
    newCash: 0,
    balance: Math.max(1, Math.round(6 * r.debt)),
    remaining: 8,
    disc: 8,
    rate0: 6.5,
    term0: 8,
    fee0: Math.round(0.08 * r.debt),
    rate1: 7.5,
    term1: 12,
    fee1: Math.round(0.12 * r.debt),
  };
}
export function compareOffers(r, v) {
  const q = quote(r, v.cover, v.offer);
  if (!r.debt) return { q };
  const c = cure(r, v.eligible, v.newCash);
  const loans = refi(
    r,
    v.balance,
    v.remaining,
    v.disc,
    [0, 1].map((i) => ({ years: v["term" + i], fee: v["fee" + i], rate: v["rate" + i] })),
  );
  return { q, c, loans };
}
export function saveState(state) {
  const { assets, currency, shock, holding } = state;
  return JSON.stringify({
    version: 2,
    world: state.world,
    assets,
    currency,
    shock,
    holding,
    illustrative: !!state.illustrative,
  });
}
export function restoreState(raw, currencies) {
  const data = JSON.parse(raw);
  if (data.version !== 2 || !currencies.includes(data.currency)) throw Error("snapshot");
  const shock = {};
  for (const [k, [min, max]] of Object.entries(limits)) {
    const v = number(data.shock[k]);
    if (!Number.isInteger(v) || v < min || v > max) throw Error("snapshot");
    shock[k] = v;
  }
  const holding = { opening: number(data.holding.opening), costs: number(data.holding.costs) };
  if (holding.opening < 0 || holding.costs < 0) throw Error("snapshot");
  return {
    ...(data.world ? { world: readWorld(data.world) } : {}),
    assets: validateProjects(data.assets),
    currency: data.currency,
    shock,
    holding,
    illustrative: !!data.illustrative,
  };
}
export const limits = {
  price: [-100, 80],
  output: [-100, 0],
  cost: [-40, 100],
  rate: [0, 1000],
  fx: [-50, 100],
};
