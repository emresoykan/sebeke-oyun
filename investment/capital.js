import { project, annuity, npv, irr, payback } from "../src/core/finance.js";
import { excel } from "./files.js";

const defaults = [
  [7000000, 16800, 78, 185000, 0],
  [9200000, 24500, 74, 380000, 0],
  [3200000, 5300, 185, 90000, 290000],
  [5800000, 17500, 72, 280000, 0],
];
const initial = () => ({
  offers: defaults.map(([capex, energy, price, opex, charging]) => ({
    capex,
    energy,
    price,
    opex,
    charging,
  })),
  discount: 8,
  tax: 25,
  loan: 55,
  rate: 7.5,
  term: 12,
  life: 25,
  delay: 0,
  overrun: 0,
  balance: 4000000,
  old: 9,
  newRate: 6.5,
  fee: 75000,
  prepay: 1000000,
});
let state = initial(),
  selected = 0;
export function evaluatePlan(x) {
  const { life, term, discount, tax, loan, rate, delay, overrun } = x;
  const r = discount / 100;
  const bids = x.offers.map((a, i) => {
    const cost = a.capex * (1 + overrun / 100);
    const p = project(
      { capex: cost, energy: a.energy, rev: a.energy * a.price, opex: a.opex + a.charging },
      {
        years: life,
        tenor: term,
        disc: r,
        tax: tax / 100,
        debt: loan / 100,
        rd: rate / 100,
        dscr: 0,
        dep: Math.min(10, life),
        infl: 0,
        degr: 0,
        priceG: 0,
        decom: 0,
      },
    );
    // Upfront capital remains at t=0. A delayed bid shifts all operating years and debt service.
    const delayed = (cf) => [cf[0], ...Array(delay).fill(0), ...cf.slice(1)];
    const cf = delayed(p.pcf),
      ecf = delayed(p.ecf);
    const energyPV = npv(r, delayed([0, ...p.rows.map((b) => b.mwh)]));
    return {
      cf,
      ecf,
      rows: p.rows,
      npv: npv(r, cf),
      irr: irr(cf),
      equityIRR: irr(ecf),
      cash: p.rows[0].equity,
      dscr: p.dscrMin,
      ebitda: p.rows[0].ebitda,
      payback: payback(cf),
      unit: (cost + npv(r, delayed([0, ...p.rows.map((b) => b.opex)]))) / energyPV,
    };
  });
  const payment = (amount, rate) => annuity(amount, rate / 100, term);
  const annual = payment(x.balance, x.old);
  const debt = [
    [x.fee, payment(x.balance, x.newRate)],
    [x.prepay, payment(x.balance - x.prepay, x.old)],
  ].map(([fee, service]) => {
    const cf = [-fee, ...Array(term).fill(annual - service)];
    return { cost: fee, saved: annual - service, npv: npv(r, cf), service, cf };
  });
  return { bids, debt };
}

export function capitalNotes(L) {
  return L(
    "Tüm teklifler USD. Yatırım bugün ödenir. Gelir ve gider nominal olarak sabittir. Doğrusal amortisman en çok 10 yıl, zarar devri ve yıllık eşit kredi taksiti kullanılır. Gecikme tüm operasyonu ve borç ödemelerini öteler. İnşaat dönemi faizi, yenileme, kalıntı değer ve teşvik yok. Batarya için şarj gideri ve yıllık deşarj hacmini gir. Birim maliyet vergi öncesidir. Borç seçeneklerinde kalan vade değişmez ve vergi etkisi yoktur.",
    "USD, upfront spend today. Flat nominal revenue and costs. Straight-line depreciation up to ten years, loss carryforward, level annual debt service. Delay shifts operations and debt service. No construction interest, replacements, residual or incentives. For storage enter charging cost and annual discharge. Unit costs are pre-tax. Debt options preserve remaining tenor, ignoring tax effects.",
  );
}

export function renderCapital(app, { L, num }) {
  const q = (s) => app.querySelector(s);
  const names = [
    L("Güneş", "Solar"),
    L("Rüzgâr", "Wind"),
    L("Batarya", "Storage"),
    L("Satın alma", "Acquisition"),
  ];
  const money = (n) => (n < 0 ? "−" : "") + "$" + num(Math.abs(n));
  const pct = (n) => (n == null ? "—" : num(n * 100, 2) + "%");
  const input = (k, l, v = state, min = 0, max = 1e12, step = "any") =>
    `<label>${l}<input type="number" name="${k}" step="${step}" min="${min}" max="${max}" required value="${v[k]}"></label>`;
  const header = [
    "Option",
    "Project NPV",
    "Project IRR",
    "Equity IRR",
    "Min DSCR",
    "Payback",
    "LCOE or LCOS",
    "Yr 1 EBITDA",
    "Yr 1 equity cash",
  ];
  let result;
  function show() {
    const a = state.offers[selected];
    app.innerHTML = `<section class="capital">
    <div class="sectionhead top"><div><div class="eyebrow">${L("Yatırım komitesi", "Investment committee")} · USD</div>
    <h1 tabindex="-1">${L("Sermayeyi nereye ayırmalı?", "Where should capital go?")}</h1></div>
    <button class="soft" data-cap="reset">${L("Örnekleri sıfırla", "Reset examples")}</button></div>
    <div class="paper"><form id="capForm" autocomplete="off">
    <div class="capitalgrid"><div>
    <h2>${L("Teklifleri düzenle", "Edit proposals")}</h2>
    <div class="actions chips">${names.map((n, i) => `<button type="button" class="minor" data-cap="${i}" aria-pressed="${i === selected}">${n}</button>`).join("")}</div>
    <div class="fields">
    ${input("capex", L("Yatırım · $", "Upfront · $"), a, 1)}
    ${input("energy", selected === 2 ? L("Deşarj · MWh/yıl", "Discharge · MWh/y") : L("Satış · MWh/yıl", "Sales · MWh/y"), a, 1)}
    ${input("price", L("Fiyat · $/MWh", "Price · $/MWh"), a, -10000, 10000)}
    ${input("opex", L("Gider · $/yıl", "OPEX · $/y"), a)}
    ${selected === 2 ? input("charging", L("Şarj · $/yıl", "Charging · $/y"), a) : ""}
    </div>
    <details class="imports"><summary>${L("Finansman ve vergi", "Financing & tax")}</summary><div class="fields">
    ${input("life", L("Ömür · yıl", "Life · years"), state, 1, 40, 1)}${input("term", L("Vade · yıl", "Tenor · years"), state, 1, 40, 1)}
    ${input("discount", L("İskonto · %", "Discount · %"), state, 0, 90)}${input("tax", L("Vergi · %", "Tax · %"), state, 0, 100)}
    ${input("loan", L("Kredi payı · %", "Debt share · %"), state, 0, 99)}${input("rate", L("Faiz · %", "Interest · %"), state, 0, 90)}</div></details>
    <div class="actions chips"><button type="button" class="minor" data-cap="delay" aria-pressed="${!!state.delay}">+12 ${L("ay", "months")}</button><button type="button" class="minor" data-cap="overrun" aria-pressed="${!!state.overrun}">CAPEX +25%</button></div>
    </div>
    <div><div id="ranking" aria-live="polite"></div>
    <p class="micro">${L("Proje NBD’si tüm sermayenin vergi sonrası nakdini kullanır. Depolamada LCOS, diğerlerinde LCOE. Tekil iç verim oranı bulunamazsa çizgi gösterilir.", "Project NPV uses after-tax unlevered cash. LCOS for storage, LCOE otherwise. A dash indicates no unique IRR or unavailable metric.")}</p></div></div>
    <div class="borrow"><h2>${L("Krediyi yeniden yapılandır", "Restructure existing debt")}</h2>
    <p class="micro">${L("Ayrı bir kredi için mevcut ve yeni yıllık taksitleri aynı vadede karşılaştır.", "Compare payments for a separate existing loan at the same remaining tenor.")}</p>
    <div class="fields">
    ${input("balance", L("Anapara", "Balance"), state, 1)}${input("old", L("Mevcut faiz · %", "Old rate · %"), state, 0, 90)}
    ${input("newRate", L("Yeni faiz · %", "New rate · %"), state, 0, 90)}${input("fee", L("Refinansman gideri", "Refinancing fee"))}
    ${input("prepay", L("Erken ödeme", "Prepayment"))}</div>
    <div id="finance"></div></div></form>
    <div class="actions"><button class="primary" data-cap="excel">${L("Yıllık model · Excel", "Annual model · Excel")}</button><button class="minor" data-cap="pdf">PDF</button></div>
    <p class="micro">${capitalNotes(L)}</p></div></section>`;
    update();
  }
  function update() {
    const valid = q("form").checkValidity() && state.term <= state.life && state.prepay <= state.balance;
    for (const b of app.querySelectorAll("[data-cap]:not([data-cap=reset])")) b.disabled = !valid;
    if (!valid) {
      q("#ranking").innerHTML = q("#finance").innerHTML =
        `<p role="alert" class="callout risk">${L("Tüm değerleri kontrol et. Vade ömrü, erken ödeme anaparayı aşamaz.", "Check all values. Tenor cannot exceed life. Prepayment cannot exceed balance.")}</p>`;
      return;
    }
    result = evaluatePlan(state);
    const { bids, debt } = result;
    const choice = bids[selected],
      max = Math.max(1, ...bids.map((b) => Math.abs(b.npv)));
    const best = bids.findIndex((b) => b.npv === Math.max(...bids.map((v) => v.npv)));
    const term = num(state.term) + " " + L("yıl", "years");
    q("#ranking").innerHTML =
      `<div class="eyebrow">${num(state.life)} ${L("yıl", "years")} · ${num(state.discount, 2)}% · ${L("Net bugünkü değer", "Net present value")}</div>
    <h2>${bids[best].npv > 0 ? names[best] + " · " + money(bids[best].npv) : L("Pozitif NBD yok", "No positive NPV")}</h2>
    <div class="comparebars">${bids.map((b, i) => `<button type="button" data-cap="${i}"><span>${names[i]}</span><b>${money(b.npv)}</b><i style="width:${(100 * Math.abs(b.npv)) / max}%;background:${b.npv < 0 ? "#d58357" : "#11846c"}"></i></button>`).join("")}</div>
    <h3>${names[selected]}</h3><div class="covenant">
    ${[
      ["IRR", pct(choice.irr)],
      [L("Özkaynak IRR", "Equity IRR"), pct(choice.equityIRR)],
      ["Min DSCR", choice.dscr == null ? "—" : num(choice.dscr, 2) + "×"],
      [L("Geri ödeme · yıl", "Payback · years"), choice.payback ? num(choice.payback, 1) : "—"],
      [(selected === 2 ? "LCOS" : "LCOE") + " · $/MWh", num(choice.unit, 2)],
      ["EBITDA", money(choice.ebitda)],
    ]
      .map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`)
      .join("")}</div>`;
    q("#finance").innerHTML =
      `<div class="duo">${debt.map((d, i) => `<div class="${d.npv < 0 ? "warn" : ""}"><span>${i ? L("Erken ödeme", "Prepay") : L("Refinansman", "Refinance")} · ${term} · NPV</span><b>${money(d.npv)}</b><small>${L("Taksit", "Payment")} ${money(d.service)} · Δ ${money(d.saved)}/${L("yıl", "yr")}</small></div>`).join("")}</div>`;
  }
  app.onsubmit = (e) => e.preventDefault();
  app.oninput = (e) => {
    const k = e.target.name;
    if (!k) return;
    (Object.hasOwn(state.offers[selected], k) ? state.offers[selected] : state)[k] = +e.target.value;
    update();
  };
  app.onclick = (e) => {
    const k = e.target.closest("[data-cap]")?.dataset.cap;
    if (k == null) return;
    if (k === "pdf") return window.print();
    if (k === "excel")
      return excel("Wattlas-Investment-USD", {
        Summary: [
          header,
          ...result.bids.map((b, i) => [
            names[i],
            b.npv,
            b.irr,
            b.equityIRR,
            b.dscr,
            b.payback,
            b.unit,
            b.ebitda,
            b.cash,
          ]),
        ],
        Inputs: [
          ["Parameter", "Value"],
          ...Object.entries(state).filter(([k]) => k !== "offers"),
          ["Project", ...Object.keys(state.offers[0])],
          ...state.offers.map((a, i) => [names[i], ...Object.values(a)]),
        ],
        Cash: [
          [
            "Option",
            "Year",
            "Project cash",
            "Equity cash",
            "Revenue",
            "OPEX",
            "Tax (levered)",
            "Debt service",
            "DSCR",
          ],
          ...result.bids.flatMap((b, i) =>
            b.cf.map((v, t) => {
              const r = b.rows[t - 1 - state.delay];
              return [names[i], t, v, b.ecf[t], r?.rev, r?.opex, r?.tax, r?.service, r?.dscr];
            }),
          ),
        ],
        Debt: [
          ["Option", "Upfront", "Annual saving", "Payment", "NPV"],
          ...result.debt.map((d, i) => [i ? "Prepay" : "Refinance", d.cost, d.saved, d.service, d.npv]),
        ],
      });
    if (k === "reset") {
      state = initial();
      selected = 0;
    } else if (k === "overrun" || k === "delay") state[k] = state[k] ? 0 : k === "delay" ? 1 : 25;
    else selected = +k;
    show();
  };
  show();
}
