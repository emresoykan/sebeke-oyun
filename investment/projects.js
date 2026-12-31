import {
  asset,
  coverage,
  terms,
  gridDecision,
  number,
  baseShock,
  csv,
  columns,
  hourlyColumns,
  readFleet,
  readSeries,
  simulate,
  riskMap,
  prices,
  outputs,
} from "./portfolio.js";

import { currencies, annualSheet, excel, saveFile, snapshot, restore } from "./files.js";
const demo = [
  ["Konya • PV", 10, 16500, 65, 80, 66, 280000, 690000],
  ["Bergama • Wind", 22, 62000, 15, 85, 73, 1210000, 2450000],
  ["Çorum • PV", 15, 22900, 90, 89, 78, 380000, 970000],
];
const fresh = () => ({
  project: "",
  mw_ac: "",
  net_mwh: "",
  ppa_pct: "0",
  ppa_price: "0",
  merchant_price: "",
  cash_costs: "",
  debt_service: "0",
  grid: "",
  contract: "share",
  schedule: "",
  floating: "",
  fx: "",
  reserve: "",
  budget: "",
  series: null,
});
const defaultShock = { ...baseShock, price: -20, output: -10, cost: 5, limit: 0 };
let currency = "USD",
  target = 1.2,
  projects = [],
  shock = { ...defaultShock },
  draft = fresh(),
  edit = -1,
  form = true,
  example = false,
  focusAsset = -1,
  task = 0;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
const share = (value) => Number(String(value).trim().replace(",", "."));
const fleetFields = (a) => columns.map((k) => a[k]);

export function renderFleet(app, { L, num, download, arrow, art, language }) {
  const q = (sel) => app.querySelector(sel);
  const money = (n, compact = false) =>
    n == null
      ? "—"
      : new Intl.NumberFormat(language(), {
          style: "currency",
          currency,
          maximumFractionDigits: compact && Math.abs(n) >= 1e6 ? 2 : 0,
          notation: compact && Math.abs(n) >= 1e6 ? "compact" : "standard",
        }).format(n);
  const ratio = (n) => (n == null ? "—" : n < 1 && n >= 0.995 ? "<" + num(1, 2) + "×" : num(n, 2) + "×");
  const e = {
    points: L("Oturum başına en çok 1,2 milyon ölçüm.", "1.2 million intervals per session."),
    schedule: L(
      "12 taksiti noktalı virgülle ayır. Toplam, yıllık ödemeye eşit olmalı. Değişken faizli bakiyede yıllık ödeme gerekli.",
      "Separate 12 payments by semicolons. Their sum must equal annual debt service. Floating debt requires a payment.",
    ),
    xlsx: L(
      "Tek sayfalı Excel şablonuna yalnızca değerleri yapıştır. Formül kullanma.",
      "Paste values into the single-sheet Excel template. Remove formulas.",
    ),
    name: L(
      "Proje adı yaz. Özel karakterle başlatma.",
      "Use a project name without a leading special character.",
    ),
    number: L(
      "Sayılarda binlik ayırıcı veya para simgesi kullanma.",
      "Enter numbers without currency or thousands separators.",
    ),
    range: L(
      "Gücü, %0–100 sözleşme payını ve negatif olmayan giderleri kontrol et.",
      "Check capacity, 0–100% PPA share and non-negative costs.",
    ),
    energy: L("Yıllık enerjiyi ve kurulu gücü kontrol et.", "Check energy against nameplate capacity."),
    capacity: L(
      "Ortalama güç ve bağlantı sınırı AC gücü aşamaz.",
      "Interval power or grid limit exceeds AC nameplate.",
    ),
    date: L(
      "1 Ocak 00:00’dan başlayan sıralı ve boşluksuz saatler gerekiyor.",
      "Start at Jan 1, 00:00. Include every hour once in order.",
    ),
    hours: L(
      "Tek takvim yılı için 10, 15, 30 veya 60 dakikalık eksiksiz kayıt yükle.",
      "Include one full year of 10, 15, 30 or 60 minute intervals.",
    ),
    duplicate: L(
      "Bu proje zaten var. Adını değiştir veya kaydı düzenle.",
      "Duplicate name. Edit the project or use a different name.",
    ),
    header: L(
      "CSV başlığını ve sütunları şablonla karşılaştır.",
      "Check column names and separators against the CSV template.",
    ),
    count: L(
      "En fazla 100 proje. CSV ve XLSX 3 MB, oturum 64 MB.",
      "Up to 100 assets. CSV and XLSX 3 MB, session 64 MB.",
    ),
    period: L("Saatlik veriler aynı yıla ait olmalı.", "Use the same year for all hourly profiles."),
  };
  const msg = (error) => {
    if (q("#err"))
      q("#err").textContent =
        (error.line ? L("Satır ", "Row ") + error.line + " · " : "") + (e[error.message] || e.header);
  };
  const act = (id, title, cls = "minor") =>
    `<button type="button" data-act="${id}" class="${cls}">${title}</button>`;
  const field = (k, label, wide = false, disabled = false) => `<label class="${wide ? "wide" : ""}">${label}
 <input name="${k}" value="${esc(draft[k] ?? "")}" ${k === "schedule" ? `placeholder="0;0;5000;…"` : k === "project" ? 'maxlength="75" placeholder="' + L("Ör. Konya GES", "e.g. Konya Solar") + '"' : 'inputmode="decimal" placeholder="—"'} ${disabled ? "disabled" : terms.includes(k) || k === "schedule" ? "" : "required"}></label>`;
  const curr = () =>
    `<select id="currency" aria-label="${L("Para birimi", "Currency")}" ${projects.length ? "disabled" : ""}>${currencies.map((k) => `<option ${k === currency ? "selected" : ""}>${k}</option>`).join("")}</select>`;
  function uploader(id, title) {
    return `<label class="upload minor">${title}<input type="file" accept="${id === "fleetFile" ? ".csv,.xlsx" : id === "restore" ? ".json" : ".csv"}" id="${id}"></label>`;
  }
  function entry() {
    const hourly = !!draft.series;
    return `<section class="paper form"><div class="sectionhead">
     <h2>${edit < 0 ? L("Proje ekle", "Add an asset") : L("Projeyi düzenle", "Edit asset")}</h2>${curr()}</div>
     <p class="intro">${L("Aynı 12 aylık dönemin gerçekleşen tutarlarını gir. Tek para birimi kullan. Binlik ayırıcı kullanma.", "Use actual figures for one 12-month period. Use one currency and no thousands separators.")}</p>
     <form id="assetForm" autocomplete="off" spellcheck="false">
     <div class="fields">
       ${field("project", L("Proje adı veya kodu", "Project name or alias"))}
       ${field("mw_ac", L("Kurulu güç · MW AC", "Nameplate · MW AC"))}
       ${hourly ? field("grid", L("Bağlantı sınırı · MW", "Export limit · MW")) : field("net_mwh", L("Yıllık net satış · MWh", "Annual net sales · MWh"))}
       ${field("ppa_pct", L("Sabit fiyatlı satış payı · %", "PPA share of output · %"))}
       ${field("ppa_price", L("Sözleşme fiyatı", "PPA price") + " · " + currency + "/MWh", false, String(draft.ppa_pct).trim() !== "" && share(draft.ppa_pct) === 0)}
       ${hourly ? `<div class="attached">${draft.series.year} · ${60 * draft.series.dt} ${L("dk", "min")} ${act("detach", L("Profili kaldır", "Remove profile"), "textlink")}</div>` : field("merchant_price", L("Piyasa fiyatı", "Captured market price") + " · " + currency + "/MWh", false, draft.contract !== "fixed" && share(draft.ppa_pct) === 100)}
       ${field("cash_costs", L("Yıllık nakit giderler¹", "Annual cash costs¹") + " · " + currency)}
       ${field("debt_service", L("Yıllık anapara + faiz", "Annual principal + interest") + " · " + currency)}
     </div>
     <p class="micro">${L("¹ Borç hariç. İşletme, nakit vergi, bakım yatırımı ve işletme sermayesi değişimi dahil. Borçsuz tesis için borç ödemesini 0 gir.", "¹ Before debt. Include operations, cash tax, maintenance capex and working capital changes. Enter zero for debt-free assets.")}</p>
     <details class="imports" ${hourly ? "open" : ""}><summary>${L("Üretim ve fiyat CSV’si · 10–60 dk", "Output & prices · 10–60 min CSV")}</summary>
     <p>${L("İsteğe bağlı. 10, 15, 30 veya 60 dakikalık her aralık için şebeke sınırından önceki AC enerjiyi (MWh) ve piyasa fiyatını gir. Sabit saat diliminde 1 Ocak 00:00’dan başla. Bu dosya yıllık satış ve fiyat alanlarının yerini alır.", "Optional. Use available AC energy (MWh) before the grid limit and prices for each 10, 15, 30 or 60 min interval. Start Jan 1 at 00:00 in fixed local time. Replaces annual sales and market price inputs.")}</p>
     <code>timestamp,available_mwh,market_price<br>2025-01-01 00:00,0,65.50</code>
     <div class="actions">${uploader("hours", L("Profil yükle", "Import profile"))}${act("ht", L("Örnek yıl indir", "Example year"))}</div></details>
     <details class="imports"><summary>${L("Sözleşme, kredi takvimi ve rezerv", "Contracts, debt schedule & reserves")}</summary><div class="fields">
     <label class="wide">${L("Sözleşme tipi", "Contract type")}<select name="contract"><option value="share">${L("Gerçekleşen üretimin yüzdesi", "Share of actual output")}</option><option value="fixed" ${draft.contract === "fixed" ? "selected" : ""}>${L("Baz satışa bağlı sabit hacim", "Fixed volume from base exports")}</option></select></label>
     ${field("floating", L("Değişken faizli bakiye", "Floating loan balance"))}
     ${field("fx", L("Döviz borç servisi · %", "FX debt service · %"))}
     ${field("reserve", L("Açılış nakdi", "Opening cash"))}
     ${field("budget", L("Hedef kalan nakit", "Budget after debt"))}
     ${field("schedule", L("Ocak–Aralık ödemeleri · 0;0;5000;...", "Jan–Dec payments · 0;0;5000;..."), true)}
     </div><p class="micro">${L("Sabit hacimde baz satışın sözleşmeli payı her aralıkta korunur. Eksik miktar piyasadan alınır. Taksit girmezsen yıllık borç ödemesi 12 aya eşit bölünür. Tüm tutarları seçilen para birimine çevir.", "Fixed volumes follow the contracted share of each base interval. Buy shortfalls at market. Leave the schedule blank for equal monthly payments. Convert amounts to the chosen currency.")}</p></details>
     <div class="actions"><button type="submit" class="primary">${L("Sonuçları simüle et", "Run stress test")} ${arrow}</button>
     ${projects.length ? act("cancel", L("Vazgeç", "Cancel")) : ""}</div>
     </form>
   </section>`;
  }
  function start() {
    return `<div class="projecthead">${projects.length ? "" : `<div class="art panorama" aria-hidden="true">${art}</div>`}<div class="eyebrow">${L("Şirketim", "My company")} · ${L("Özel oturum", "Private session")}</div>
    <h1 tabindex="-1">${L("Hangi santral nakit açığı verir?", "Which assets face a cash shortfall?")}</h1>
    <p>${L("Fiyat düşüşü, üretim kaybı ve artan giderlerin her tesisin borç ödeme gücünü nasıl etkilediğini kendi verilerinle gör.", "Stress-test your operating portfolio. See how lower prices, lost generation or rising costs affect each project’s ability to service debt.")}</p>
    <div class="privacy">${L("Veriler bu sekmede kalır. Yenilediğinde silinir. Tesis adı yerine kod kullanabilirsin.", "No uploads to a server. Refreshing clears your data. Project aliases are welcome.")}</div>
    ${!projects.length ? `<button class="soft quick" data-act="jump">${L("Kendi projemi gir", "Enter my project")} ${arrow}</button>` : ""}
    ${!projects.length ? act("sample", L("Önce 3 örnek tesisi dene", "Try 3 sample assets first") + " " + arrow, "soft") : ""}
    ${
      edit < 0 && !example
        ? `<div class="bulk"><h3>${L("Portföyünü tek seferde yükle", "Bring a whole portfolio")}</h3>
    <p>${L("Her tesis için bir satır. Yıllık tutarlar, ", "One row per asset. Annual values in ")}${currency}. ${L("Şablondaki örnek satırları değiştir.", "Replace the example rows in the template.")}</p>
    <div class="actions">${act("tpl", L("CSV şablonu", "CSV template"), "soft")}${act("xtpl", L("Excel şablonu", "Excel template"), "soft")}${uploader("fleetFile", L("CSV / XLSX yükle", "Import CSV / XLSX"))}${projects.length ? "" : uploader("restore", L("Kaydı aç · JSON", "Open saved JSON"))}</div></div>`
        : ""
    }
   </div>`;
  }
  function render() {
    app.innerHTML = `<section id="portfolio" class="${form ? "entry" : "results"}">${form ? start() + entry() : dashboard()}</section><p role="alert" id="err"></p>`;
    if (!form) refresh();
  }
  function dashboard() {
    const hourly = projects.some((a) => a.series);
    function slider(k, l, min, max) {
      return `<label>${l} <output id="o-${k}"></output><input type="range" data-shock="${k}" min="${min}" max="${max}" step="1" value="${shock[k]}"></label>`;
    }
    return `<div class="sectionhead top"><div><div class="eyebrow">${example ? L("Örnek veriler", "Illustrative portfolio") : L("Özel oturum · yenilemede silinir", "Private · cleared on refresh")} / ${currency}</div>
     <h1 tabindex="-1">${L("Portföy stres testi", "Portfolio stress test")}</h1></div>
     <div class="actions">${example ? act("empty", L("Verilerimi gir", "Use my data"), "soft") : act("add", L("+ Proje ekle", "+ Add asset"), "soft")}${act("wipe", L("Temizle", "Clear"), "soft")}</div></div>
     <section class="paper report"><div class="sectionhead"><h2>${L("12 aylık senaryo", "12-month scenario")}</h2>
     <div class="actions">${act("base", L("Baz durum", "Base case"))}${act("down", L("Olumsuz", "Downside"))}${act("bear", L("Ağır stres", "Severe"))}</div></div>
     <div id="summary" aria-live="polite"></div><div class="sliders corporate">
       <label>DSCR · ${L("Dağıtım eşiği", "Distribution threshold")} <output id="targetVal"></output><input id="target" type="range" min="1" max="2" step=".05" value="${target}"></label>
       ${slider("price", L("Piyasa fiyatı", "Merchant price"), -70, 50)}
       ${slider("output", L("Üretim", "Generation"), -60, 0)}
       ${slider("cost", L("Nakit giderler", "Cash costs"), -20, 60)}
       ${hourly ? slider("limit", L("Profilli tesislerin bağlantı sınırı", "Profile export limit"), -70, 0) : ""}
     </div>
     <details class="imports" ${shock.rate || shock.fx || shock.negative || shock.outage ? "open" : ""}><summary>${L("Kriz senaryoları · duruş, faiz, kur ve negatif fiyat", "Crisis scenarios · outage, rates, FX & negative prices")}</summary>
     <div class="actions">${act("freeze", L("6 ay duruş", "6-month outage"))}${act("credit", L("Faiz +300 bp · kur +%30", "Rates +300 bp · FX +30%"))}${hourly ? act("gridlock", L("Sınır −%30 · 500 sa. negatif", "Grid −30% · 500 h negative")) : ""}</div>
     <div class="sliders">${slider("outage", L("Ocaktan itibaren duruş · ay", "Outage from January · months"), 0, 12)}
     ${slider("rate", L("Faiz artışı · baz puan", "Rate increase · bp"), 0, 800)}
     ${slider("fx", L("Döviz kuru artışı", "FX appreciation"), 0, 80)}
     ${hourly ? slider("negative", L("−20 / MWh · üretim saati", "−20 / MWh · generating hours"), 0, 500) : ""}</div>
     <p class="micro">${L("Faiz ve kur için proje düzenleme ekranında değişken faizli bakiye ve döviz payını gir. Negatif fiyat ilk üretim saatlerine, fiyat şokundan önce uygulanır. Yalnızca profilli tesisler kısıntı ve negatif fiyat testine girer.", "Set floating balance and FX share in each asset first. Negative prices replace the first generating intervals before price stress. Only profiles use grid and negative price shocks.")}</p></details>
     <div id="stats" aria-live="polite"></div>
     <section class="matrix"><h3>${L("Hangi koşullarda nakit açığı oluşur?", "When does cash run out?")}</h3>
       <p>${L("Her hücre, açığa düşen tesis sayısını gösterir. Birini seçerek o senaryoyu incele. Giderler ve şebeke sınırı seçtiğin düzeyde kalır.", "Each cell counts projects with negative cash after debt. Select one to test that scenario at the current costs and grid limit.")}</p>
       <div id="map"></div><p class="micro" id="mapNote"></p></section>
     <div class="actions">${act("book", L("Kurul raporu · Excel", "Board pack · Excel"), "primary")}${act("export", L("Sonuçları al · CSV", "Results · CSV"))}${!example ? act("snapshot", L("Oturumu kaydet · JSON", "Save session · JSON")) : ""}${act("print", L("Yazdır / PDF", "Print / PDF"))}
     ${!hourly && !projects.some((a) => a.contract === "fixed" || a.schedule || terms.some((k) => a[k])) ? act("save", L("Girdileri sakla · CSV", "Save inputs · CSV")) : ""}</div>
     <p class="micro">${L("Tutarlar yıllıktır. DSCR, tahmini borç öncesi nakdin borç servisine oranıdır. İlk uyarı en yüksek nakit açığını gösterir. Borçsuz projeler DSCR sayımına girmez. Bu bir ön değerlendirmedir.", "Annual estimates. DSCR is cash available for debt service divided by debt payments. The alert flags the largest shortfall. Debt-free assets are excluded from the DSCR count. For screening only.")}</p></section>`;
  }
  function gridSummary(a, z) {
    const g = gridDecision(a, shock, target, z);
    const level =
      g.grid != null
        ? num(g.grid, 3) + " MW"
        : g.monotone
          ? L("Kurulu güç yetersiz", "Beyond nameplate")
          : L("Negatif fiyat · tek eşik yok", "Negative rates · no monotone threshold");
    return `<div class="decision"><strong>${L("Bağlantı kararı", "Grid decision")}</strong>
    <div class="lineitem"><span>${L("Hedef için bağlantı", "Cap for target")}</span><b>${level}</b></div>
    <div class="lineitem"><span>${L("Ek gelir · en çok +1 MW", "Added revenue · up to +1 MW")}</span><b>${money(g.extra)}</b></div>
    ${a.series.dt < 1 ? `<p class="micro">${L("Önce saatlik ortalama alınsaydı satış " + num(g.aggregation, 2) + " MWh fazla görünürdü.", "Averaging first would overstate sales by " + num(g.aggregation, 2) + " MWh.")}</p>` : ""}</div>`;
  }
  function refresh() {
    for (const k in shock)
      if (q("#o-" + k))
        q("#o-" + k).textContent =
          (shock[k] > 0 ? "+" : "") + shock[k] + (["negative", "outage", "rate"].includes(k) ? "" : "%");
    q("#targetVal").textContent = num(target, 2) + "×";
    const { rows, base, stress: s } = simulate(projects, shock);
    const tests = rows.map((r) => coverage(r, target));
    const locked = tests.filter((r) => r.lock).length;
    const cashNeed = tests.reduce((sum, r) => sum + r.gap, 0);
    const risk = rows.filter((r) => r.stress.cash < 0).sort((x, y) => x.stress.cash - y.stress.cash)[0];
    const gap = rows.reduce((sum, r) => sum + Math.max(0, -r.stress.cash), 0);
    const pledged = rows.filter((r) => r.stress.debt > 0).length;
    const warning = risk
      ? esc(risk.asset.project) +
        " · " +
        L(money(-risk.stress.cash) + " açık", money(-risk.stress.cash) + " short") +
        (risk.stress.breakeven == null
          ? ""
          : " · " +
            L("Başabaş piyasa fiyatı ", "Break-even merchant price ") +
            num(risk.stress.breakeven, 2) +
            " " +
            currency +
            "/MWh")
      : L(
          "Bu senaryoda her tesis kendi ödemelerini karşılıyor.",
          "Every asset covers its own payments in this scenario.",
        );
    const label = (r) => (r.cash < 0 ? "risk" : "");
    const kpi = (l, n, b) =>
      `<div><span>${l}</span><b>${n}</b><small>${L("Baz", "Base")} ${b}</small></div>`;
    const list = rows
      .map((r, i) => {
        const a = r.asset,
          z = r.stress,
          c = tests[i];
        return `<div class="asset ${label(z)}"><button class="row" data-act="row-${i}" aria-expanded="${focusAsset === i}">
      <span>${esc(a.project)}${c.lock ? '<em class="lock">' + L("Eşik altı", "Below target") + "</em>" : ""}<small>${num(a.mw_ac, 2)} MW · ${a.series ? 60 * a.series.dt + L(" dk", " min") : L("Yıllık", "Annual")}</small></span>
      <span>${ratio(r.base.dscr)}</span><strong>${ratio(z.dscr)}</strong><span>${money(z.cash)}</span><span>${focusAsset === i ? "−" : "+"}</span></button>
      <div class="more" ${focusAsset === i ? "" : "hidden"}>
      <table><thead><tr><th>${currency}</th><th>${L("Baz", "Base")}</th><th>${L("Senaryo", "Scenario")}</th></tr></thead><tbody>
      ${[
        ["mwh", L("Satış · MWh", "Export · MWh")],
        ...(a.series ? [["spill", L("Kısıntı · MWh", "Curtailed · MWh")]] : []),
        ["lost", L("Duruş kaybı · MWh", "Outage loss · MWh")],
        ["ppa", L("Sözleşme geliri", "PPA revenue")],
        ["open", L("Piyasa geliri", "Merchant revenue")],
        ["revenue", L("Toplam gelir", "Revenue")],
        ["costs", L("Giderler", "Costs")],
        ["cfads", "CFADS"],
        ["debt", L("Borç servisi", "Debt service")],
        ["cash", L("Kalan nakit", "Cash left")],
        ["breakeven", L("Başabaş piyasa fiyatı / MWh", "Break-even / MWh")],
      ]
        .map(
          ([key, txt]) =>
            `<tr><th>${txt}</th>${[r.base, z].map((o) => `<td>${o[key] == null ? "—" : num(o[key], key === "breakeven" ? 2 : 0)}</td>`).join("")}</tr>`,
        )
        .join("")}</tbody></table>
        <div class="covenant">
        ${[
          [L("Eşiğe göre fazla / açık", "Coverage headroom"), money(c.headroom)],
          [L("Azami yıllık ödeme", "Maximum annual service"), money(c.maxService)],
          [
            L("Eşik için net piyasa fiyatı", "Target net market price"),
            c.price == null ? "—" : num(c.price, 2) + " / MWh",
          ],
          [L("Bütçeden fark", "Cash vs budget"), money(c.budgetVariance)],
        ]
          .map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`)
          .join("")}</div>
        ${a.series && focusAsset === i ? gridSummary(a, z) : ""}
        <details class="imports"><summary>${L("Aylık nakit akışı", "Monthly cash flow")} · ${L("En düşük bakiye ", "Lowest balance ")}${money(z.trough)} · ${z.lowMonth ?? L("Açılış", "Opening")}</summary>
        <div class="hscroll"><table><tr>${[L("Ay", "Month"), L("Gelir", "Revenue"), L("Gider", "Costs"), L("Borç", "Debt"), L("Bakiye", "Balance")].map((k) => "<th>" + k + "</th>").join("")}</tr>
        ${z.months.map((m, j) => `<tr><th>${j + 1}</th>${[m.revenue, m.costs, m.debt, m.balance].map((v) => `<td>${num(v)}</td>`).join("")}</tr>`).join("")}</table></div></details>
        <div class="actions">${act("edit-" + i, L("Düzenle", "Edit"))}${act("remove-" + i, L("Projeyi çıkar", "Remove"))}</div>
      </div></div>`;
      })
      .join("");
    q("#summary").innerHTML = `<div class="totals">
    ${kpi(L("Gelir", "Revenue"), money(s.revenue, true), money(base.revenue, true))}
    ${kpi(L("Borç sonrası nakit", "After debt"), money(s.cash, true), money(base.cash, true))}
    ${kpi("DSCR", ratio(s.dscr), ratio(base.dscr))}
    ${kpi(L("DSCR < 1", "DSCR < 1"), pledged ? s.short + " / " + pledged : "—", pledged ? base.short + " / " + pledged : "—")}
   </div><div class="callout ${risk ? "risk" : ""}">${warning}</div>
   <div class="decision"><strong>${L("Kurul özeti", "Board summary")}</strong>
    <p>${L("Dağıtım eşiğinin altında " + locked + " tesis. Aylık en düşük bakiyeleri kapatmak için toplam " + money(cashNeed) + " ek nakit gerekir.", locked + " assets below distribution threshold. Additional liquidity to cover monthly lows totals " + money(cashNeed) + ".")}</p>
    <p class="micro">${L("Tesisler arası transfer ve dağıtım yok. Açılış rezervi dahil. Yıllık üretim ve giderler aylara eşit dağılır. Profiller ve taksitler bu dağılımı değiştirir.", "No cross-funding or distributions. Includes opening reserves. Annual volumes and costs spread evenly unless a production profile is supplied. Debt follows entered payments.")}</p></div>
   `;
    q("#stats").innerHTML =
      `<div class="row head"><span>${L("Proje", "Asset")}</span><span>${L("Baz", "Base")} DSCR</span><span>DSCR</span><span>${L("Kalan nakit", "Cash left")}</span><span></span></div>${list}`;
    const cells = riskMap(projects, shock);
    const fmtPct = (x) => x + "%";
    const heading = L("Üretim ↓  /  Piyasa fiyatı →", "Generation ↓  /  Merchant price →");
    q("#map").innerHTML =
      `<div class="axes">${heading}</div><div class="heat"><span></span>${prices.map((p) => `<span>${fmtPct(p)}</span>`).join("")}
     ${cells
       .map(
         (row, i) =>
           `<span>${fmtPct(outputs[i])}</span>` +
           row
             .map((c, j) => {
               const level = c.short === 0 ? "safe" : c.short === rows.length ? "severe" : "weak";
               const title = [
                 L("Üretim", "Generation") + " " + fmtPct(c.output),
                 L("Fiyat", "Price") + " " + fmtPct(c.price),
                 c.short + " / " + rows.length,
                 L("Açık", "Gap") + " " + money(c.gap),
               ].join(" · ");
               return `<button data-act="cell-${i * prices.length + j}" class="${level}" aria-label="${title}" title="${title}" aria-pressed="${c.output === shock.output && c.price === shock.price}">${c.short}</button>`;
             })
             .join(""),
       )
       .join("")}</div>`;
    q("#mapNote").textContent =
      L("Seçili senaryo", "Current scenario") +
      " · " +
      L("Üretim ", "Generation ") +
      fmtPct(shock.output) +
      " · " +
      L("Fiyat ", "Price ") +
      fmtPct(shock.price) +
      " · " +
      L("Tesisler arası nakit aktarımı olmadan gereken ", "Shortfall before transfers ") +
      money(gap);
  }
  function clear() {
    target = 1.2;
    projects = [];
    draft = fresh();
    focusAsset = edit = -1;
    example = false;
    form = true;
    shock = { ...defaultShock };
    task++;
  }
  function go(showForm) {
    form = showForm;
    render();
    window.scrollTo(0, 0);
    q("h1").focus({ preventScroll: true });
  }
  function validate(list) {
    if (list.reduce((n, a) => n + (a.series?.n || 0), 0) > 1200000) throw Error("points");
    if (list.length > 100) throw Error("count");
    if (new Set(list.map((a) => a.project.toLowerCase())).size !== list.length) throw Error("duplicate");
    if (new Set(list.filter((a) => a.series).map((a) => a.series.year)).size > 1) throw Error("period");
  }
  function submit() {
    const normalized = { ...draft };
    if (number(draft.ppa_pct) === 0) normalized.ppa_price = 0;
    if (draft.contract !== "fixed" && share(draft.ppa_pct) === 100) normalized.merchant_price = 0;
    const a = asset(normalized, draft.series),
      next = projects.slice();
    focusAsset = edit < 0 ? projects.length : edit;
    next[focusAsset] = a;
    validate(next);
    projects = next;
    if (!projects.some((a) => a.series)) {
      shock.limit = 0;
      shock.negative = 0;
    }
    edit = -1;
    draft = fresh();
    go(false);
  }
  function boardBook() {
    const { rows } = simulate(projects, shock);
    const data = [
      "mwh",
      "spill",
      "lost",
      "exposed",
      "ppa",
      "open",
      "revenue",
      "costs",
      "cfads",
      "debt",
      "cash",
      "dscr",
      "breakeven",
      "trough",
      "lowMonth",
      "negativeHours",
    ];
    const metrics = ["headroom", "maxService", "price", "lock", "gap", "budgetVariance"];
    excel("Wattlas-Board-" + currency, {
      Board: [
        ["Project", "Base cash", "Stress cash", "DSCR", ...metrics],
        ...rows.map((r) => {
          const c = coverage(r, target);
          return [
            r.asset.project,
            r.base.cash,
            r.stress.cash,
            r.stress.dscr,
            ...metrics.map((k) => (typeof c[k] === "boolean" ? Number(c[k]) : c[k])),
          ];
        }),
      ],
      Scenario: [
        ["Parameter", "Value"],
        ["Currency", currency],
        ["Distribution DSCR", target],
        ["Illustrative", Number(example)],
        ...Object.entries(shock),
      ],
      Assumptions: [
        [...columns, "grid", "contract", ...terms, "year", "step_min"],
        ...projects.map((a) => [
          ...fleetFields(a),
          a.grid,
          a.contract,
          ...terms.map((k) => a[k]),
          a.series?.year,
          a.series ? 60 * a.series.dt : null,
        ]),
      ],
      Bridge: [
        ["Project", "Scenario", ...data],
        ...rows.flatMap((r) =>
          ["base", "stress"].map((k) => [r.asset.project, k, ...data.map((v) => r[k][v])]),
        ),
      ],
      Liquidity: [
        ["Project", "Case", "Month", "MWh", "Revenue", "Costs", "Debt", "Net", "Closing cash"],
        ...rows.flatMap((r) =>
          ["base", "stress"].flatMap((k) =>
            r[k].months.map((m, i) => [
              r.asset.project,
              k,
              i + 1,
              m.mwh,
              m.revenue,
              m.costs,
              m.debt,
              m.cash,
              m.balance,
            ]),
          ),
        ),
      ],
      Risk: [
        ["Price %", "Output %", "Short assets", "Funding gap"],
        ...riskMap(projects, shock)
          .flat()
          .map((c) => [c.price, c.output, c.short, c.gap]),
      ],
    });
  }
  function exportStress() {
    const keys = [
      "mwh",
      "spill",
      "ppa",
      "open",
      "revenue",
      "costs",
      "cfads",
      "debt",
      "cash",
      "dscr",
      "breakeven",
    ];
    download("Wattlas-scenario-" + currency + ".csv", [
      [
        "project",
        "currency",
        "mw_ac",
        "grid_mw",
        "price_pct",
        "output_pct",
        "cost_pct",
        "grid_pct",
        "rate_bp",
        "fx_pct",
        "outage_months",
        "negative_hours",
        "dscr_target",
        "contract",
        ...keys.map((k) => "base_" + k),
        ...keys.map((k) => "stress_" + k),
      ],
      ...simulate(projects, shock).rows.map(({ asset: a, base, stress }) => [
        a.project,
        currency,
        a.mw_ac,
        a.grid,
        shock.price,
        shock.output,
        shock.cost,
        a.series ? shock.limit : null,
        shock.rate,
        shock.fx,
        shock.outage,
        a.series ? shock.negative : null,
        target,
        a.contract,
        ...keys.map((k) => base[k]),
        ...keys.map((k) => stress[k]),
      ]),
    ]);
  }
  // app is shared with the challenge. Only handle events from this particular portfolio screen.
  const valid = () => Boolean(q("#portfolio"));
  app.onsubmit = (e) => {
    if (!valid()) return;
    e.preventDefault();
    try {
      submit();
    } catch (err) {
      msg(err);
    }
  };
  app.oninput = (e) => {
    if (!valid()) return;
    const t = e.target;
    if (q("#err")) q("#err").textContent = "";
    if (t.id === "target") {
      target = +t.value;
      refresh();
    }
    if (t.dataset.shock) {
      shock[t.dataset.shock] = +t.value;
      refresh();
    }
    if (t.name && columns.concat("grid", "contract", "schedule", terms).includes(t.name)) {
      draft[t.name] = t.value;
      if (q('[name="merchant_price"]'))
        q('[name="merchant_price"]').disabled = draft.contract !== "fixed" && share(draft.ppa_pct) === 100;
      if (t.name === "ppa_pct") {
        q('[name="ppa_price"]').disabled = t.value !== "" && share(t.value) === 0;
      }
    }
  };
  app.onchange = async (e) => {
    if (!valid()) return;
    if (e.target.id === "currency") {
      currency = e.target.value;
      render();
      return;
    }
    if (e.target.name === "contract") {
      draft.contract = e.target.value;
      if (q('[name="merchant_price"]'))
        q('[name="merchant_price"]').disabled = draft.contract !== "fixed" && share(draft.ppa_pct) === 100;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const id = ++task;
    try {
      const isSession = e.target.id === "restore";
      if (file.size > (isSession ? 64 : 3) * 1024 * 1024) throw Error("count");
      const text =
        e.target.id === "fleetFile" && /\.xlsx$/i.test(file.name)
          ? annualSheet(await file.arrayBuffer())
          : await file.text();
      if (id !== task || !e.target.isConnected) return;
      if (isSession) {
        const saved = restore(text);
        validate(saved.projects);
        clear();
        ({ projects, shock, currency, target } = saved);
        go(false);
      } else if (e.target.id === "fleetFile") {
        const list = [...projects, ...readFleet(text)];
        validate(list);
        projects = list;
        draft = fresh();
        edit = -1;
        focusAsset = -1;
        go(false);
      } else {
        draft.series = readSeries(text);
        draft.grid ||= draft.mw_ac;
        render();
      }
    } catch (err) {
      if (id !== task || !e.target.isConnected) return;
      msg(err);
      e.target.value = "";
    }
  };
  app.onclick = (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || !valid()) return;
    const [action, n] = b.dataset.act.split("-"),
      i = Number(n);
    switch (action) {
      case "jump":
        q("#assetForm").scrollIntoView({ block: "center" });
        q("[name=project]").focus({ preventScroll: true });
        break;
      case "xtpl":
        excel("Wattlas-template-" + currency, { Assets: [columns, ...demo] });
        break;
      case "snapshot":
        saveFile("Wattlas-private.json", snapshot(projects, currency, shock, target), "application/json");
        break;
      case "book":
        boardBook();
        break;
      case "credit":
      case "freeze":
      case "gridlock":
        shock = {
          ...baseShock,
          ...(action === "credit"
            ? { rate: 300, fx: 30 }
            : action === "freeze"
              ? { outage: 6 }
              : { negative: 500, limit: -30 }),
        };
        render();
        break;
      case "tpl":
        download("Wattlas-template-" + currency + ".csv", [columns, ...demo]);
        break;
      case "ht":
        download("Wattlas-example-hourly.csv", [
          hourlyColumns,
          ...Array.from({ length: 8760 }, (_, h) => [
            new Date(Date.UTC(2025, 0, 1) + h * 36e5).toISOString().slice(0, 16).replace("T", " "),
            +Math.max(0, 8 * Math.sin((((h % 24) - 6) * Math.PI) / 12)).toFixed(4),
            h % 24 >= 18 && h % 24 < 22 ? 98 : 55,
          ]),
        ]);
        break;
      case "sample":
        clear();
        example = true;
        currency = "USD";
        projects = readFleet(csv([columns, ...demo]));
        go(false);
        break;
      case "cell":
        shock.price = prices[i % prices.length];
        shock.output = outputs[Math.floor(i / prices.length)];
        q('[data-shock="price"]').value = shock.price;
        q('[data-shock="output"]').value = shock.output;
        refresh();
        q('[data-act="cell-' + i + '"]').focus({ preventScroll: true });
        break;
      case "row":
        focusAsset = focusAsset === i ? -1 : i;
        refresh();
        q('[data-act="row-' + i + '"]').focus({ preventScroll: true });
        break;
      case "edit":
        edit = i;
        draft = { ...fresh(), ...projects[i], schedule: projects[i].schedule?.join(";") || "" };
        go(true);
        break;
      case "remove":
        if (
          !confirm(
            L("Bu projeyi oturumdan çıkarmak istiyor musun?", "Remove this project from the session?"),
          )
        )
          return;
        projects.splice(i, 1);
        focusAsset = -1;
        if (!projects.length) clear();
        if (!projects.some((a) => a.series)) {
          shock.limit = 0;
          shock.negative = 0;
        }
        go(!projects.length);
        break;
      case "add":
        edit = -1;
        draft = fresh();
        go(true);
        break;
      case "cancel":
        edit = -1;
        draft = fresh();
        go(false);
        break;
      case "detach":
        draft.series = null;
        render();
        break;
      case "wipe":
        if (
          !example &&
          !confirm(L("Oturumdaki tüm projeler silinsin mi?", "Clear all projects in this session?"))
        )
          return;
      case "empty":
        clear();
        go(true);
        break;
      case "base":
        shock = { ...baseShock };
        render();
        break;
      case "down":
        shock = { ...defaultShock };
        render();
        break;
      case "bear":
        shock = { ...baseShock, price: -40, output: -20, cost: 15, limit: -20 };
        render();
        break;
      case "print":
        window.print();
        break;
      case "export":
        exportStress();
        break;
      case "save":
        download("Wattlas-portfolio-" + currency + ".csv", [columns, ...projects.map(fleetFields)]);
        break;
    }
  };
  render();
}
