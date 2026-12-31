// A deterministic training exercise. All values are separate from private portfolios.
import { excel } from "./files.js";
const events = [
  ["Sakin başlangıç", "Steady start", 72, 1],
  ["Kurak yıl", "Drought", 98, 0.8],
  ["Ucuz öğle elektriği", "Midday price collapse", 43, 1.08],
  ["Trafo arızası", "Transformer outage", 84, 0.55],
  ["Talep artışı", "Demand growth", 110, 0.95],
  ["Yeni bağlantılar", "New connections", 52, 1.15],
  ["Şebeke kısıntısı", "Grid bottleneck", 82, 0.7],
  ["Yakıt krizi", "Fuel shock", 125, 0.93],
  ["Düşük talep", "Demand slump", 39, 1],
  ["Dengelenme", "Recovery", 78, 1.02],
];
export const startBoard = () => ({ cash: 750000, annual: 16000, debt: 500000, history: [] });
export const moves = [0, 1, 2, 3];
export function advance(s, i) {
  const event = events[s.history.length];
  const spend = [0, 0, 380000, 330000][i];
  if (!event || !moves.includes(i) || s.cash < spend || (i === 3 && s.debt <= 0)) throw Error("ineligible");
  const annual = s.annual + (i === 2 ? 1800 : 0),
    debt = s.debt - (i === 3 ? 50000 : 0);
  const price = i === 1 ? 68 : event[2],
    volume = annual * event[3],
    cost = 220000 + (annual - 16000) * 9;
  const cfads = price * volume - cost,
    cash = s.cash - spend + cfads - debt;
  const record = { year: s.history.length + 1, move: i, spend, volume, price, cfads, debt, cash };
  return { cash, annual, debt, history: [...s.history, record] };
}
let state = startBoard();
export function renderBoard(app, { L, num, arrow }) {
  const money = (v) => (v < 0 ? "−" : "") + "$" + num(Math.abs(v));
  const labels = [
    L("Piyasaya sat", "Sell at spot"),
    L("Fiyatı sabitle", "Fix the price"),
    L("Kapasite ekle", "Expand"),
    L("Borcunu azalt", "Pay down debt"),
  ];
  const notes = [
    L("O yılın piyasa fiyatını al.", "Accept the market clearing price."),
    L("Üretimin tamamını bu yıl 68 $/MWh’a sat.", "Sell all output at $68/MWh this year."),
    L(
      "380.000 $ öde. Her yıl +1.800 MWh ve +16.200 $ gider.",
      "Spend $380,000. Add 1,800 MWh and $16,200 costs each year.",
    ),
    L(
      "330.000 $ öde. Yıllık borç servisini 50.000 $ azalt.",
      "Pay $330,000 now. Cut annual service by $50,000.",
    ),
  ];
  const { cash, annual, debt, history } = state;
  const n = history.length,
    done = n === 10 || cash < 0;
  const last = history[n - 1];
  const title = done
    ? cash < 0
      ? L("Nakit tükendi", "Cash exhausted")
      : L("10 yılı tamamladın", "Ten years complete")
    : L("Bu yıl ne yaparsın?", "What’s your move?");
  const eventName = (i) => L(...events[i].slice(0, 2));
  app.innerHTML = `<section class="board">
  <div class="sectionhead top"><div><div class="eyebrow">${L("CEO simülasyonu", "CEO simulation")} · ${Math.min(n + 1, 10)} / 10</div><h1 tabindex="-1">${title}</h1></div>
  <button class="soft" data-go="case">${L("Konya kararına dön", "Back to Konya")}</button></div>
  <div class="paper"><div class="turns">${events.map((_, i) => `<i class="${i < n ? "past" : ""}"></i>`).join("")}</div>
  <div class="totals">${[
    [L("Nakit", "Cash"), money(cash)],
    [L("Normal yıl", "Normal year"), num(annual) + " MWh"],
    [L("Borç servisi", "Debt service"), money(debt)],
    ["DSCR", last && last.debt ? num(last.cfads / last.debt, 2) + "×" : "—"],
  ]
    .map(([k, v]) => `<div>${k}<b>${v}</b></div>`)
    .join("")}</div>
  ${last ? `<div class="callout ${last.cfads < last.debt ? "risk" : ""}">${n} · ${eventName(n - 1)} · ${labels[last.move]}<p class="micro">${num(last.volume)} MWh × $${num(last.price)} · CFADS ${money(last.cfads)} · Δ ${money(last.cfads - last.debt - last.spend)}</p></div>` : ""}
  <p class="micro">${L("Kurgusal oyun. 10 yılda en yüksek kapanış nakdini hedefle. Her yıl fiyat 39–125 $/MWh, üretim normalin %55–115’i. Gider 220.000 $/yıl ve genişleme masrafları. Fiyat sabitlemezsen piyasaya satarsın. İlk yıl dahil büyüme ve borç kararları hemen işler. Olay sırası her denemede aynıdır.", "Training game. Maximize closing cash over ten years. Prices range from $39–125/MWh and output from 55–115% of normal. Costs are $220,000/year plus expansion expenses. Unhedged output sells at spot. All decisions take effect immediately. Each replay uses the same sequence.")}</p>
  ${done ? "" : `<div class="boardmoves">${moves.map((i) => `<button class="offer" data-move="${i}" ${cash < [0, 0, 380000, 330000][i] || (i === 3 && debt <= 0) ? "disabled" : ""}><span class="tile">${"ABCD"[i]}</span><span class="opt"><strong>${labels[i]}</strong><small>${notes[i]}</small></span>${arrow}</button>`).join("")}</div>`}
  ${n ? `<div class="hscroll"><table><tr><th>${L("Yıl", "Year")}</th><th>${L("Karar", "Decision")}</th><th>CFADS</th><th>${L("Bakiye", "Cash")}</th></tr>${history.map((r) => `<tr><td>${r.year}</td><td>${labels[r.move]}</td><td>${money(r.cfads)}</td><td>${money(r.cash)}</td></tr>`).join("")}</table></div>` : ""}
  <div class="actions">${n ? `<button class="minor" data-move="reset">↺ ${L("Yeniden oyna", "Replay")}</button><button class="minor" data-move="save">Excel</button>` : ""}<button class="primary" data-go="fleet">${L("Kendi portföyümü test et", "Test my portfolio")} ${arrow}</button></div></div></section>`;
  app.onclick = (e) => {
    const k = e.target.closest("[data-move]")?.dataset.move;
    if (!k) return;
    if (k === "save")
      return excel("Wattlas-CEO", {
        Game: [
          ["Year", "Move", "Spend", "MWh", "Price", "CFADS", "Debt", "Cash"],
          ...history.map((r) => [
            r.year,
            labels[r.move],
            r.spend,
            r.volume,
            r.price,
            r.cfads,
            r.debt,
            r.cash,
          ]),
        ],
      });
    state = k === "reset" ? startBoard() : advance(state, +k);
    renderBoard(app, { L, num, arrow });
    app.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };
}
