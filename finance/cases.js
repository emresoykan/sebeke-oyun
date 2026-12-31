import data from "./yield.json" with { type: "json" };
import { project } from "./model.js";
export const sites = [
  ["fr", "La Haute Borne", "FR", "EUR", 0, 0, 65, 250000, 520000, 65000, 3],
  ["madrid", "Madrid", "ES", "EUR", 35, 68, 54, 185000, 600000, 90000, 3],
  ["losangeles", "Los Angeles", "US", "USD", 65, 76, 55, 260000, 830000, 100000, 2],
  ["dubai", "Dubai", "AE", "AED", 80, 192, 161, 530000, 2060000, 250000, 3],
  ["capetown", "Cape Town", "ZA", "ZAR", 48, 1400, 1110, 4800000, 12400000, 1100000, 3],
  ["sydney", "Sydney", "AU", "AUD", 20, 109, 86, 335000, 850000, 150000, 3],
].map(
  (
    [
      id,
      name,
      country,
      currency,
      ppa_pct,
      ppa_price,
      merchant_price,
      cash_costs,
      debt_service,
      dsra,
      months,
    ],
    i,
  ) => {
    const net_mwh = data[id].reduce((n, v) => n + v, 0);
    return {
      id,
      name,
      country,
      currency,
      plant: project({
        project: name + (i ? " PV" : " Wind"),
        kind: i ? "solar" : "wind",
        country,
        mw_ac: i ? 8 : 8.2,
        net_mwh,
        ppa_pct,
        ppa_price,
        merchant_price,
        cash_costs,
        debt_service,
        dsra,
        months,
        profile: data[id].map((v) => v / net_mwh),
        floating: i === 2 ? 4500000 : 0,
        fx: i === 4 ? 60 : 0,
      }),
    };
  },
);
export function question(id, L) {
  return {
    fr: L(
      "4 MW bağlantı sınırında borç ödenebiliyor mu?",
      "Does a 4 MW grid cap leave enough for debt service?",
    ),
    madrid: L(
      "Düşük kış üretimi rezervi nasıl etkiler?",
      "How far does winter production draw down reserves?",
    ),
    losangeles: L("Faiz 300 baz puan artarsa ne olur?", "What if borrowing rates rise 300 basis points?"),
    dubai: L("Yüksek PPA payı dağıtımı korur mu?", "Can a high contracted share protect distributions?"),
    capetown: L(
      "Kur şoku borç ödemelerini nasıl değiştirir?",
      "What does a currency shock do to debt payments?",
    ),
    sydney: L("Ek sabit satış için en düşük fiyat nedir?", "What price would a new power contract need?"),
  }[id];
}
