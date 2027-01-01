import { renderBoard } from "./board.js";
import { renderField, fieldNotes } from "./field.js";
import { renderCapital, capitalNotes } from "./capital.js";
import { landscape } from "./landscape.js";
import { caseModel, LIMITS, PREMIUM, evening } from "./case.js";
import { csv } from "./portfolio.js";
import { renderFleet } from "./projects.js";
const data = __WATTLAS_DATA__;
const run = caseModel(Uint8Array.from(atob(data.wx), (x) => x.charCodeAt(0)).buffer, data.site);
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  info = $("#info");
const params = new URLSearchParams(location.search);
let en = params.has("lang") ? params.get("lang") !== "tr" : !navigator.language.startsWith("tr");
const L = (tr, eng) => (en ? eng : tr);
const num = (v, p = 0) =>
  v.toLocaleString(en ? "en-US" : "tr-TR", { minimumFractionDigits: p, maximumFractionDigits: p });
const million = (v) => "$" + num(v / 1e6, 2) + L(" mn", "M");
const signed = (v) => (v < 0 ? "−" : "") + "$" + num(Math.abs(v / 1e6), 2) + L(" mn", "M");
const dollars = (v) => "$" + num(Math.abs(v));
const name = (i) =>
  [
    L("Güneş takip sistemi", "Solar trackers"),
    L("Sabit panel + batarya", "Fixed solar + battery"),
    L("Yatırımı ertele", "Defer investment"),
  ][i];
const arrow =
  '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>';
const art = landscape();
const route = () =>
  ({ "#challenge": "case", "#board": "board", "#field": "field", "#capital": "capital" })[location.hash] ||
  "fleet";
let page = route(),
  round = 0,
  picks = [],
  cap = 4,
  bonus = PREMIUM;
let report,
  queued = 0;
function download(filename, rows) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const ctx = { L, num, download, arrow, art, language: () => (en ? "en" : "tr") };
function shade() {
  const game = `../play.html?lang=${ctx.language()}`;
  const external = /^https?:$/.test(location.protocol);
  document.documentElement.lang = ctx.language();
  $("#mast").innerHTML =
    `<div class="brand"><img width="36" height="36" src="${data.logo}" alt="">Wattlas <small>Investment Lab</small></div>
    <nav>${[
      ["fleet", L("Portföyüm", "Portfolio")],
      ["field", L("Saha", "Field case")],
      ["capital", L("Yatırım", "Capital")],
      ["case", L("Komite", "Challenge")],
    ]
      .map(
        ([k, l]) =>
          `<button data-go="${k}" aria-pressed="${page === k || (page === "board" && k === "case")}">${l}</button>`,
      )
      .join("")}</nav>
    <div class="util"><button data-go="info" class="why">${L("Yöntem", "Method")}</button><button data-go="lang" class="lang" aria-label="${L("Switch to English", "Türkçeye geç")}">${L("EN", "TR")}</button></div>`;
  $("#foot").innerHTML =
    `<span>Wattlas · Yunus Emre Soykan</span>${external ? `<a href="../?lang=${ctx.language()}" target="_blank" rel="noopener">VIRTENS Energy Finance ↗</a> <a href="${game}" target="_blank" rel="noopener">${L("Dünya haritası ve oyun", "Atlas & game")} ↗</a> <a href="${game}&studio=1" target="_blank" rel="noopener">${L("Fizibilite stüdyosu", "Feasibility studio")} ↗</a>` : ""}<button data-go="info">${L("Kaynaklar ve varsayımlar", "Data & assumptions")} ↗</button>`;
}
function choose() {
  const reset = round === 1,
    r = run(LIMITS[round]);
  const options = r.bids
    .map(
      (b, i) => `<button class="offer" data-bid="${i}">
    <span class="tile">${i ? "B" : "A"}</span>
    <span class="opt"><strong>${name(i)}</strong><small>${i ? L("2,5 MW / 5 MWh depolama", "2.5 MW / 5 MWh storage") : L("Tek eksenli · depolama yok", "Single-axis · no storage")}</small></span>
    <span class="bid">${million(b.capex)}</span>${arrow}</button>`,
    )
    .join("");
  app.innerHTML = `<section class="scene">
    <div class="art">${art}<div class="place"><div class="eyebrow"><i></i> KONYA · TÜRKİYE</div><small>37.90° N &nbsp; 32.42° E</small></div>
      <div class="stamp"><span>${L("Şebekeye satış sınırı", "Grid export limit")}</span><strong>${reset ? "<s>6</s>" : " "}${r.conn} <em>MW</em></strong></div>
    </div>
    <article class="brief">
      <div class="step"><span class="eyebrow">${L("Yatırım komitesi", "Investment committee")} · 0${round + 1} / 02</span><i class="${reset ? "complete" : ""}"></i></div>
      <h1 tabindex="-1">${reset ? L("Bağlantı 4 MW’a düştü. Kararın değişir mi?", "Your grid offer drops to 4 MW. Still in?") : L("8 milyon doları nasıl yatırırsın?", "How would you invest $8 million?")}</h1>
      <p>${reset ? L("İlk seçimin " + name(picks[0]) + ". Henüz imza atmadın. Sadece şebekeye satabileceğin güç değişti.", "You chose " + name(picks[0]).toLowerCase() + ". Nothing is signed. Only the export limit has changed.") : L("Konya’da aynı 10 MWp saha için iki teklif var. 25 yılda hangi proje daha fazla net bugünkü değer yaratır?", "Two bids for the same 10 MWp solar site in Konya. Which delivers the higher net present value over 25 years?")}</p>
      <div class="terms"><div><span>${L("Şebeke sınırı", "Grid limit")}</span><b>${r.conn} MW</b></div>
      <div><span>${L("Baz fiyat ort.", "Mean base price")}</span><b>$74/MWh</b></div>
      <div><span>18:00–22:00</span><b>+$110/MWh</b></div></div>
      <p class="micro">${L("Senaryo fiyatları · Akşam primi iki projeye de uygulanır.", "Illustrative prices · Both bids earn the evening premium.")}</p>
      <div class="offers">${options}</div>
      <button class="minor ceoplay" data-go="board">${L("10 yıl CEO olarak oyna", "Play 10 years as CEO")} ${arrow}</button>
      <button class="textlink" data-go="fleet">${L("Kendi projemi simüle et", "Run my own project")} ${arrow}</button>
    </article></section>`;
}
function chart(data) {
  const vals = data.bids.map((b) => b.profile);
  const max = Math.ceil(Math.max(...vals.flat()));
  const x = (i) => 36 + i * 25,
    y = (v) => 169 - (140 * v) / max;
  return `<svg viewBox="0 0 658 202" class="plot" role="img" aria-label="${L("Saatlik ortalama satış, MW", "Mean hourly exports, MW")}">
  <rect x="${x(18)}" y="17" width="100" height="152" rx="6" fill="#fde9b9"/>
  ${[0, 0.5, 1].map((f) => `<path d="M36 ${y(f * max)}H636" stroke="#c7d7ce"/><text x="26" text-anchor="end" y="${y(f * max) + 5}">${num(f * max, (f * max) % 1 ? 1 : 0)}</text>`).join("")}
  ${[0, 4, 8, 12, 16, 20, 24].map((h) => `<text x="${x(h)}" y="193" text-anchor="middle">${String(h).padStart(2, "0")}</text>`).join("")}
  ${vals.map((list, j) => `<path fill="none" stroke="${j ? "#b75a23" : "#08705d"}" stroke-width="4.5" stroke-linejoin="round" ${j ? 'stroke-dasharray="10 5"' : ""} d="M36 ${y(list[0])}${list.map((v, i) => `V${y(v)}H${x(i + 1)}`).join("")}"/>`).join("")}
  </svg>`;
}
function showReport() {
  const result = LIMITS.map((n) => run(n));
  const [a, b] = result[1].bids,
    delta = num(a.rawSale - b.rawSale),
    eveningDelta = num(b.peak - a.peak);
  const detail = result
    .map(
      (r, i) => `<div class="verdict">
    <span class="eyebrow">${r.conn} MW · ${L("Seçimin", "Your call")} ${picks[i] ? "B" : "A"}</span>
    <h3>${name(r.winner)}</h3>
    <p>${L(dollars(r.gap) + " daha yüksek NBD", dollars(r.gap) + " higher NPV")}</p></div>`,
    )
    .join("");
  app.innerHTML = `<section class="result"><div class="insight"><div>
    <div class="eyebrow">${L("Komite sonucu", "Investment verdict")} · KONYA</div>
    <h1 tabindex="-1">${L("Sınır değişti. Kazanan da.", "A tighter grid flips the decision.")}</h1>
    <p>${L("4 MW sınırında bataryalı proje yılda yaklaşık " + delta + " MWh daha az elektrik satıyor. Ama yüksek fiyatlı akşam saatlerinde yaklaşık " + eveningDelta + " MWh daha fazla satıyor.", "At 4 MW, storage sells about " + delta + " MWh less per year overall, yet delivers about " + eveningDelta + " MWh more during premium evening hours.")}</p>
    <button class="textlink" data-go="again">↺ &nbsp; ${L("Yeniden dene", "Try again")}</button>
    </div><div class="verdicts">${detail}</div></div>
    <div class="paper">
      <div class="sectionhead"><h2>${L("Kararın nerede değişiyor?", "Find your tipping point")}</h2>
      <button class="minor" data-go="reset">${L("Değerleri sıfırla", "Reset inputs")}</button></div>
      <div class="sliders">
        <label>${L("Şebeke satış sınırı", "Export limit")} <output id="gridval"></output><input type="range" id="grid" min="3" max="8" step=".25" value="${cap}"></label>
        <label>${L("Akşam primi", "Evening premium")} <output id="peakval"></output><input type="range" id="peak" min="0" max="180" step="5" value="${bonus}"></label>
      </div><div id="dynamic" aria-live="polite"></div>
      <div class="actions"><button class="primary" data-go="fleet">${L("Kendi projemi test et", "Test my own project")} ${arrow}</button>
        <button class="minor" data-go="board">${L("10 yıl CEO olarak oyna", "Play 10 years as CEO")}</button>
        <button class="minor" data-go="hourly">${L("8.760 saat · CSV", "8,760 hours · CSV")}</button>
        <button class="minor" data-go="cash">${L("Nakit akışı · CSV", "Cash flow · CSV")}</button>
        <button class="minor" data-go="print">${L("Rapor / PDF", "Report / PDF")}</button></div>
      <p class="micro">${L("NASA POWER tipik yılı · Sentetik tarife · %8 iskonto · Yatırım tavsiyesi değildir.", "NASA POWER typical year · Synthetic tariff · 8% discount rate · Illustrative, not investment advice.")}</p>
    </div></section>`;
  update();
}
function update() {
  if (!$("#dynamic")) return;
  report = run(cap, bonus);
  const { bids, winner, gap } = report;
  const fields = [
    [L("Proje NBD", "Project NPV"), (b) => signed(b.npv)],
    [L("İç verim oranı", "Project IRR"), (b) => (b.irr == null ? "—" : num(b.irr * 100, 2) + "%")],
    [L("En düşük DSCR", "Min. DSCR"), (b) => num(b.dscr, 2) + "×"],
    [L("Satış · MWh/yıl", "Export · MWh/yr"), (b) => num(b.rawSale)],
    [L("Akşam · MWh/yıl", "Evening · MWh/yr"), (b) => num(b.peak)],
    [L("Kısıntı · MWh/yıl", "Curtailed · MWh/yr"), (b) => num(b.clipped)],
  ];
  $("#dynamic").innerHTML =
    `<div class="callout">${winner === 2 ? L("İki projenin de NBD’si negatif. Yeniden müzakere et.", "Both NPVs are negative. Renegotiate before investing.") : L(name(winner) + " önde · NBD farkı " + dollars(gap), name(winner) + " leads by " + dollars(gap) + " in NPV")}</div>
    <div class="pair"><div><p class="eyebrow">${L("Ortalama günlük satış · MW", "Average daily export profile · MW")}</p>
      ${chart(report)}
      <div class="legend"><b>A</b> ${name(0)} <b>B</b> ${name(1)}</div></div>
      <table><thead><tr><th>${L("Gösterge", "Metric")}</th><th>A</th><th>B</th></tr></thead><tbody>
      ${fields.map(([label, f]) => `<tr><th>${label}</th>${bids.map((b) => `<td>${f(b)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  $("#gridval").textContent = num(cap, 2) + " MW";
  $("#peakval").textContent = "+$" + bonus + "/MWh";
  app.removeAttribute("aria-busy");
}
function setPage(target, focus = true) {
  clearTimeout(queued);
  page = target;
  app.onclick = app.oninput = app.onchange = app.onsubmit = null;
  if (/^https?:$/.test(location.protocol)) {
    const url = new URL(location.href);
    url.searchParams.set("lang", ctx.language());
    url.hash = page === "case" ? "challenge" : page === "fleet" ? "" : page;
    history.replaceState(null, "", url);
  }
  app.removeAttribute("aria-busy");
  shade();
  if (page === "fleet") renderFleet(app, ctx);
  else if (page === "board") renderBoard(app, ctx);
  else if (page === "field") renderField(app, ctx, data.wind);
  else if (page === "capital") renderCapital(app, ctx);
  else if (round === 2) showReport();
  else choose();
  if (focus) {
    window.scrollTo(0, 0);
    app.querySelector("h1")?.focus({ preventScroll: true });
  }
}
function method() {
  info.innerHTML = `<div class="sectionhead"><h2 id="infoTitle">${L("Hesaplama yöntemi", "Behind the numbers")}</h2><button class="minor" data-go="close">${L("Kapat", "Close")}</button></div>
 ${
   page === "board"
     ? L(
         "<p>Her yılki son nakit, açılış nakdi ve satış gelirinin toplamından yatırım, işletme giderleri ve borç ödemeleri çıkarılarak bulunur. Vergi ve şirketin dönem sonu piyasa değeri hesaba katılmaz. Rakamlar kurgusaldır.</p>",
         "<p>Closing cash equals opening cash plus sales less upfront spend, expenses and debt service. Taxes and terminal business value are excluded. All game values are fictional.</p>",
       )
     : page === "field"
       ? `<p>${fieldNotes(L)}</p>`
       : page === "capital"
         ? `<p>${capitalNotes(L)}</p>`
         : page === "case"
           ? L(
               `
 <p>Bu örnekteki teklifler ve sözleşme koşulları kurgusaldır. Aynı 10 MWp, 8 MW AC tasarım için önce 6 MW, imzadan önce 4 MW şebeke satışı denenir. Karar ölçütü 8 milyon dolar tavanının altında en yüksek pozitif, vergiden sonraki proje net bugünkü değeridir (NBD). Tavanın harcanmayan kısmı serbesttir.</p>
 <h3>Enerji ve fiyat</h3><p>Konya için 2013–2020 NASA POWER CERES / MERRA-2 verilerinden seçilmiş 8.760 saatlik tipik yıl. Sabit paneller güneye bakar, eğim 32°. Diğer seçenek tek eksenli takip. Saatlik sentetik baz fiyat Türkiye tipi profil, tohum 7 ve ortalama 74 USD/MWh kullanır. Her gün 18.00–22.00 (UTC+3) arasında iki projeye de aynı ek prim ödenir. Bu bir EPİAŞ tarifesi değildir.</p>
 <p>Batarya yalnızca kendi üretiminden şarj olur. 2,5 MW / 5 MWh, %5–95 şarj aralığı, her yönde %95 verim. 36 saat ileriyi gören plan gerçek işletmeden iyimser olabilir. Model ek batarya gelirinin %90’ını dikkate alır, yaşlanma ve yenilemeyi yaklaşık hesaplar. Grafikte ilk fiziksel yılın 365 günlük ortalaması gösterilir.</p>
 <h3>Finans</h3><p>Nominal USD. 25 yıl, %8 iskonto, %25 vergi, 10 yıl doğrusal amortisman, fiyat ve işletme giderlerinde yılda %2 artış. İlk yatırım 691 USD/kWp, takip farkı 60 USD/kWp, batarya 160 USD/kWh + 64 USD/kW. Asgari borç servisi karşılama oranı (DSCR) için %55 kredi, %7,5 yıllık faiz ve 12 yıl eşit yıllık servis. NBD kredi öncesi nakit akışlarını kullanır. Maliyetler örnek varsayımlardır. Proje teklifi veya yatırım tavsiyesi değildir.</p>`,
               `<p>Illustrative bids for one 10 MWp, 8 MW AC site. Start with 6 MW export rights, then re-bid at 4 MW before signing. Maximize positive after-tax project net present value (NPV) under an $8M cap. Unspent budget remains available.</p>
 <h3>Energy and price</h3><p>8,760 hours for Konya from a typical meteorological year assembled from NASA POWER CERES / MERRA-2, 2013–2020. Single-axis tracking versus south-facing fixed tilt at 32°. Synthetic Turkish-shaped price curve, seed 7, mean $74/MWh before premium. Both bids earn the same extra payment from 18:00 to 22:00 daily, UTC+3. No actual tariff is implied.</p>
 <p>PV-only charging, 2.5 MW / 5 MWh storage, 5–95% state of charge, 95% efficiency each way. A 36-hour look-ahead can overstate performance. The model credits 90% of incremental storage revenue with approximate ageing and replacement. Chart shows average hourly delivery across 365 days in year one.</p>
 <h3>Finance</h3><p>Nominal USD. 25 years, 8% discount, 25% tax, 10-year straight-line depreciation, 2% yearly escalation on prices and operating costs. Solar $691/kWp, tracker uplift $60/kWp, battery $160/kWh + $64/kW. Minimum debt service coverage ratio (DSCR) assumes 55% debt, 7.5% interest and 12 annual level payments. NPV is unlevered. Illustrative costs, not a quotation or investment advice.</p>`,
             )
           : L(
               `<h3>İşletmedeki tesisler</h3><p>Aynı 12 aylık dönem ve para birimi kullan. Yıllık girişte satılan net MWh’ı ve açık pozisyon için üretim ağırlıklı gerçekleşen fiyatı gir. Profil girişinde şebeke sınırından önceki kullanılabilir AC üretim ve birim piyasa fiyatı gerekir. Tesis kayıpları, bakım ve hava veriye zaten yansımış olmalı. Sınır üstündeki enerji satılmaz. Üretim profili olmadan ek şebeke kısıntısı hesaplanmaz.</p>
 <p>Sözleşme, teslim edilen her MWh’ın sabit bir yüzdesini sabit fiyatla satar. Kalan enerji, işaretli fiyatın stres çarpanıyla çarpıldığı piyasa fiyatından satılır. Negatif fiyatlar da aynı katsayıyla çarpılır. Sabit hacim seçildiğinde sözleşmeli miktar, her aralıkta baz satışın belirtilen payıdır. Eksikler piyasa fiyatından alınır. Başabaş fiyatı net piyasa hacmine dayanır. Net alıcı olduğunda düşük fiyat avantaj sağlar. Faiz artışı değişken bakiyeye basit yıllık faiz olarak uygulanır. Kur artışı, ek faiz dahil borç servisinin döviz payını etkiler. Dağıtım eşiği, seçtiğin tarama düzeyidir. Nakit giderler aylara eşit bölünür. Vergi yeniden hesaplanmaz.</p>
 <h3>Nakit ve risk</h3><p>CFADS tahmini = satış − borç öncesi nakit çıkışları. Giderlere işletme, nakit vergi, bakım yatırımı ve işletme sermayesi etkisini dahil et. DSCR = CFADS / yıllık anapara ve faiz. 1,00 altı nakit açığıdır. Portföy oranı toplamların bölümüdür. Bir tesisin nakdi diğerine otomatik aktarılamaz. Başabaş fiyatı, borç ödemesinden sonra nakdi sıfırlayan açık piyasa fiyatıdır.</p>`,
               `<h3>Operating assets</h3><p>Use one currency and the same 12 months for all projects. Annual input takes net sales and the realized volume-weighted merchant price. Interval input takes available AC generation before the grid cap and a market price, net of plant losses, downtime and actual weather. Output above the limit cannot be sold. Only interval profiles can be re-curtailed.</p>
 <p>A pay-as-produced PPA covers a fixed share of each MWh delivered. The rest earns the signed merchant price times the stress multiplier, including negative prices. With fixed volume, the contracted share of base exports is held constant in each interval. Buy shortfalls at market. Threshold prices use net merchant volume. Net buyers benefit from lower prices. Simple additional interest applies to the floating balance. FX applies to the selected share of debt service including extra interest. The distribution threshold is a screening assumption. Spread annual costs evenly across months without recalculating taxes.</p>
 <h3>Cash and risk</h3><p>Estimated CFADS = revenue minus pre-debt cash costs. Include operating costs, cash taxes, maintenance capex and working capital movements. DSCR = CFADS / annual principal and interest. Below 1.00 implies a funding gap. Portfolio coverage uses sums. Cash is not assumed transferable between projects. The break-even merchant price leaves zero cash after debt service.</p>`,
             )
 }
 <p class="micro">${L("Hesaplar bu sekmede yapılır. Dışarıya veri gönderilmez. Rapor ve CSV dosyalarını paylaşmadan önce hassas bilgileri kontrol et.", "Calculations stay in this tab. Nothing is uploaded. Check reports and CSV files for sensitive data before sharing.")}</p>`;
  info.showModal();
  info.scrollTop = 0;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.hasAttribute("data-bid")) {
    picks[round++] = Number(b.dataset.bid);
    setPage("case");
    return;
  }
  switch (b.dataset.go) {
    case "board":
    case "capital":
    case "field":
    case "case":
    case "fleet":
      if (page !== b.dataset.go) setPage(b.dataset.go);
      break;
    case "again":
      round = 0;
      picks = [];
      cap = 4;
      bonus = PREMIUM;
      setPage("case");
      break;
    case "lang":
      en = !en;
      setPage(page, false);
      break;
    case "info":
      method();
      break;
    case "close":
      info.close();
      break;
    case "reset":
      cap = 4;
      bonus = PREMIUM;
      showReport();
      break;
    case "print":
      update();
      window.print();
      break;
    case "hourly":
      update();
      download("Wattlas-Konya-hourly.csv", [
        [
          "hour_utc_plus_3",
          "synthetic_usd_mwh",
          "premium_hour",
          "A_ac_mwh",
          "A_export_mwh",
          "B_ac_mwh",
          "B_export_mwh",
          "B_discharge_net_mwh",
          "B_soc_fraction",
          "grid_mw",
          "premium_usd_mwh",
        ],
        ...Array.from(report.price, (p, i) => [
          i,
          p,
          +evening(i),
          ...report.bids.flatMap((b) => [b.gen[i], b.ex[i]]),
          report.bids[1].power[i],
          report.bids[1].soc[i],
          cap,
          bonus,
        ]),
      ]);
      break;
    case "cash":
      update();
      download("Wattlas-Konya-finance.csv", [
        [
          "year",
          "A_project_cf_usd",
          "B_project_cf_usd",
          "A_dscr",
          "B_dscr",
          "grid_mw",
          "premium_usd_mwh",
          "discount",
        ],
        ...report.bids[0].cash.map((v, i) => [
          i,
          v,
          report.bids[1].cash[i],
          ...report.bids.map((b) => b.annual[i - 1]?.dscr),
          cap,
          bonus,
          0.08,
        ]),
      ]);
      break;
  }
});
app.addEventListener("input", (e) => {
  if (!["grid", "peak"].includes(e.target.id)) return;
  cap = +$("#grid").value;
  bonus = +$("#peak").value;
  $("#gridval").textContent = num(cap, 2) + " MW";
  $("#peakval").textContent = "+$" + bonus + "/MWh";
  app.setAttribute("aria-busy", "true");
  clearTimeout(queued);
  queued = setTimeout(update, 90);
});
setPage(page, false);
window.addEventListener("hashchange", () => setPage(route()));
