import { evaluate, VARIANTS } from "../src/studio/model.js";
import { priceYear } from "../src/core/price.js";
import { decode } from "../src/core/weather.js";

// One investment decision revisited BEFORE signing. Capex is a ceiling, not a sunk cost.
// Fixed leverage keeps the debt coverage comparison meaningful across both bids.
export const LIMITS = [6, 4];
export const PREMIUM = 110;
export const OPTIONS = ["D", "B"]; // single-axis, fixed + battery
export const COST_LIMIT = 8e6;
export const CREDIT = { debt: 0.55, dscr: 0, gridCharge: false };
export const tariff = { mean: 74, seedNo: 7 };
export const evening = (h) => h % 24 >= 18 && h % 24 < 22;

export function caseModel(bytes, site) {
  const weather = decode(bytes, { ...site, id: "konya" });
  const reference = priceYear(tariff);
  const cache = new Map();
  return (conn, premium = PREMIUM) => {
    if (
      !Number.isFinite(conn) ||
      conn < 3 ||
      conn > 8 ||
      !Number.isFinite(premium) ||
      premium < 0 ||
      premium > 180
    )
      throw new RangeError("Outside scenario bounds");
    const key = [conn, premium].join("/");
    if (cache.has(key)) return cache.get(key);
    const price = reference.map((p, i) => p + (evening(i) ? premium : 0));
    const bids = OPTIONS.map((id) => {
      const v = { ...VARIANTS.find((o) => o.id === id), conn };
      const r = evaluate(v, weather, price, CREDIT);
      if (r.capex.total > COST_LIMIT) throw Error("Budget exceeded");
      let peak = 0;
      const profile = Array(24).fill(0);
      for (let i = 0; i < price.length; i++) {
        profile[i % 24] += r.ex[i] / 365;
        if (evening(i)) peak += r.ex[i];
      }
      return {
        ...r.kpi,
        name: id,
        profile,
        peak,
        annual: r.fin.rows,
        cash: r.fin.pcf,
        ex: r.ex,
        gen: r.gen,
        power: r.bp,
        soc: r.so,
        clipped: r.t.cur,
        rawSale: r.t.exp,
      };
    });
    const gap = bids[1].npv - bids[0].npv;
    const best = Math.max(0, ...bids.map((b) => b.npv));
    const winner = best === 0 ? 2 : gap > 0 ? 1 : 0;
    const data = { conn, premium, bids, gap, best, winner, price };
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(key, data);
    return data;
  };
}
