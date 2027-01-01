import "./world.css";
import { scorecard } from "./score.js";
import {
  markets,
  point,
  portfolioTotal,
  company,
  seedCompany,
  proposal,
  commission,
  quickPlan,
  emptyPlan,
  draw,
  adjacent,
  gate,
  plant,
  grid,
  issue,
  canList,
  forecast,
  settle,
  contest,
  resolveCrisis,
  weekIndex,
  legacyProjects,
} from "./world.js";
import { number } from "../investment/portfolio.js";
import { excel } from "../investment/files.js";
import { icon } from "./art.js";
import { atlas } from "./globe.js";

export const modes = ["career", "professional", "ceo"];
export function createWorld({
  hub,
  get,
  commit,
  go,
  L,
  lang,
  esc,
  cash,
  num,
  ratio,
  modal,
  toast,
  btn,
  label,
}) {
  const $ = (s) => document.querySelector(s),
    sheet = $("#sheet"),
    desk = $("#desk");
  let mode = "professional",
    market = 0,
    focus = -2,
    undo = null,
    draft = null,
    match = null,
    trial = null;
  const modeName = () => [
    L("Kariyer", "Career"),
    L("Profesyonel", "Professional"),
    L("CEO mücadelesi", "CEO Challenge"),
  ];
  const money = (n) => cash(n);
  const action = (key, name, cls = "", symbol = "") =>
    `<button type="button" data-w="${key}" class="${cls}">${symbol ? icon(symbol) : ""}${name}</button>`;
  const tag = (t) => `<div class="eyebrow">${t}</div>`;
  const stat = (k, v) => `<div class="datum"><small>${k}</small><b>${v}</b></div>`;
  const field = (k, name, v) =>
    `<label>${name}<input name="${k}" type="text" inputmode="decimal" value="${esc(v)}" required></label>`;
  const read = (k) => number(sheet.querySelector(`[name="${k}"]`).value);
  const mark = (k) => markets[k];
  const place = (k) => L(mark(k).n, mark(k).en);
  const code = () => get().s.currency;
  const role = () => mode;
  const marketList = () =>
    markets
      .map(
        (m, i) =>
          `<option value="${i}" ${market === i ? "selected" : ""}>${esc(place(i))} · ${m.country}</option>`,
      )
      .join("");
  const name = () => (get().mask ? "Wattlas" : company(get().s).company || get().title);
  const caption = () => [
    L("Piyasa daralması", "Power price crash"),
    L("Düşük üretim", "Resource drought"),
    L("Faiz ve kur baskısı", "Credit squeeze"),
  ];
  const locLabels = () => [
    L("Piyasa", "Price"),
    L("Üretim", "Output"),
    L("Gider", "Costs"),
    L("Faiz", "Rates"),
    L("Kur", "FX"),
  ];
  const driver = (s) =>
    ["price", "output", "cost", "rate", "fx"]
      .map((k, i) =>
        s[k] ? locLabels()[i] + " " + (s[k] > 0 ? "+" : "") + s[k] + (i === 3 ? " " + L("bp", "bp") : "%") : "",
      )
      .filter(Boolean)
      .join("  ·  ") || L("Baz senaryo", "Base case");
  const notify = (msg) => {
    if (sheet.open) $("#error").textContent = msg;
    else toast(msg);
  };
  const fail = (e) =>
    notify(
      {
        cash: L(
          "Nakit yetersiz veya yatırım sınırı aşıldı.",
          "Insufficient cash or investment limit exceeded.",
        ),
        closed: L("Bu şirket için dönem kapandı.", "This company has closed."),
        path: L(
          "Yol, elektrik hattı ve tüm konut bağlantılarını tamamla.",
          "Complete both routes and connect every neighborhood.",
        ),
        empty: L(
          "Kayıtta işletmedeki güneş veya rüzgâr santrali bulunamadı.",
          "No operating solar or wind plants in this save.",
        ),
      }[e.message] ||
        L("Tutarları ve izin verilen aralıkları kontrol et.", "Check the amounts and permitted ranges."),
    );
  const reset = () => {
    draft = null;
    focus = -2;
    undo = null;
    match = null;
    trial = null;
  };
  const close = () => {
    if (sheet.open) sheet.close();
  };
  function select(id, i) {
    if (id === "site") {
      market = i;
      focus = -1;
    } else focus = i;
    render();
  }
  function setMode(v) {
    mode = modes.includes(v) ? v : "professional";
  }
  function update(s, i = 0, keep = true) {
    const old = get().s;
    if (!commit(s, i)) return false;
    undo = keep ? { s: old, after: s } : null;
    close();
    go(document.body.dataset.page==="portfolio" ? "portfolio" : "world", false);
    return true;
  }
  function selectMap() {
    const { s } = get();
    const map = $("#scene");
    if (!map) return;
    atlas(map, { s, focus, market, L, label, esc, select });
  }
  const ro = new ResizeObserver(() => selectMap());
  function chart(data) {
    const vs = [get().s.holding.opening, ...data.map((r) => r.end)];
    const a = Math.min(0, ...vs),
      b = Math.max(1, ...vs),
      y = (v) => +(88 - (80 * (v - a)) / (b - a)).toFixed(2);
    const line = vs.map((v, i) => `${i * 12},${y(v)}`).join(" ");
    return `<svg viewBox="-2 0 304 96" role="img" aria-label="${L("25 yıllık kapanış nakdi", "25-year closing cash")}"><defs><linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2bb599" stop-opacity=".40"/><stop offset="1" stop-color="#2bb599" stop-opacity=".02"/></linearGradient></defs>
 <path d="M0 25H300 M0 55H300 M0 85H300" stroke="#dcece7" stroke-dasharray="3 4"/><polygon points="0,88 ${line} 300,88" fill="url(#liquid)"/><path d="M0 ${y(0)}H300" stroke="#789c90"/><polyline points="${line}" fill="none" stroke="#07846c" stroke-width="2.5" stroke-linejoin="round"/>${vs.map((v, i) => (i % 5 ? "" : `<circle cx="${i * 12}" cy="${y(v)}" r="2.8" fill="${v < 0 ? "#bc4730" : "#076353"}"/>`)).join("")}</svg>`;
  }
  function pro(s) {
    const data = forecast(s);
    const peak = Math.max(...data.map((r) => r.bridge));
    return `${tag(L("25 yıllık projeksiyon", "25-year outlook"))}<h2>${L("Holding nakdi", "Parent liquidity")}</h2>
 <div class="outlook">${money(data.at(-1).end)}</div>
 <div class="projection">${chart(data)}<div><small>${L("Bugün", "Now")}</small><small>${L("Yıl 25", "Year 25")}</small></div></div>
 <div class="caseFacts">${stat(L("Bugünkü değer¹", "PV of net flows¹"), money(data.at(-1).npv))}${stat(L("En yüksek ihtiyaç", "Peak shortfall"), money(peak))}</div>
 <p class="hint">¹ ${L("Mevcut stres sürerse, net holding akışları. İlk yatırım hariç.", "Net parent flows under persistent stress. Initial investment excluded.")}</p>
 ${action("projection", L("25 yılı incele", "Explore 25 years"), "primary", "arrow")}
 <div class="quick">${btn("manage", L("Projelerim", "My projects"), "", "folder")}${btn("portfolio", L("Stres testi", "Stress test"), "", "gear")}</div>`;
  }
  function career(s, t) {
    const w = company(s),
      mw = s.assets.reduce((n, a) => a.mw_ac + n, 0),
      countries = new Set(s.assets.map((a) => a.country).filter(Boolean)).size;
    const goals = [
      [mw >= 5, L("5 MW kur", "Operate 5 MW")],
      [countries >= 2, L("İki ülkede üret", "Produce in 2 countries")],
      [w.listed, L("Halka açıl", "Go public")],
      [mw >= 50 && !t.breaches, L("50 MW ve kredi uyumu", "50 MW within covenants")],
    ];
    return `${tag(L("Şirketini büyüt", "Grow your company"))}<h2>${w.distressed ? L("Ödeme güçlüğü", "Insolvent") : goals.every((g) => g[0]) ? L("Küresel üretici", "Global producer") : L("Yıl", "Year") + " " + (w.years.length + 1)}</h2>
 <div class="caseFacts">${stat(L("Yatırım nakdi", "Available cash"), money(s.holding.opening))}${stat(L("Kurucu payı", "Founder stake"), num(w.share, 1) + "%")}</div>
 <div class="goals">${goals.map(([ok, k]) => `<span class="${ok ? "done" : ""}">${ok ? icon("tick", 16) : "<i></i>"}${k}</span>`).join("")}</div>
 <p class="hint">${w.distressed ? L("Yılı geri al veya yeni şirket kur.", "Undo the year or start a company.") : L("Yıl sonunda tahmini nakit ", "Projected closing cash ") + money(t.end)}</p>
 ${!w.distressed ? action("year", L("Yılı kapat", "Close year"), "primary", "arrow") : ""}
 <div class="quick">${action("start", L("Şirket kur", "New company"), "", "add")}${!w.distressed ? action("capital", L("Sermaye", "Capital"), "", "bank") : ""}</div>`;
  }
  function ceo(s) {
    const n = company(s).years.filter((y) => y.mode === "ceo").length;
    const k = n % 3,
      finished = trial?.s === s && (!k || company(s).distressed);
    return `${tag(L("Yönetim kurulu", "Boardroom"))}
 <h2>${finished ? L("Sonuçlar", "Results") : caption()[k]}</h2>
 <div class="rounds">${caption()
   .map(
     (c, i) =>
       `<div class="${i === k && !finished ? "current" : ""}">${icon(["down", "solar", "bank"][i], 20)}<span>${c}</span></div>`,
   )
   .join("")}</div>
 <p>${finished ? L("Son kararın nakit etkisi ", "Your last decision changed cash by ") + money(trial.change) : L("Aynı şirket, üç kriz. Her turda bir yıl geçer. Önce etkileri karşılaştır.", "Three crises at your company. Compare interventions before committing one year per round.")}</p>
 ${!company(s).distressed ? action("crisis", L("Kararı incele", "Review decision"), "primary", "arrow") : ""}
 ${action("weekly", L("Haftalık dünya düellosu", "Weekly world duel"), "", "globe")}
 <small class="hint">${L("Düelloda herkes aynı örnek şirketle başlar.", "Every duel starts with the same sample company.")}</small>`;
  }
  function region(s) {
    const a = s.assets[focus];
    const start = get().demo && s.holding.opening === 0;
    const m = mark(market),
      site = a ? point(a) : m;
    const location = site
      ? num(site.lat, 2) + "° / " + num(site.lon, 2) + "°"
      : L("Konum gir", "Set coordinates");
    return `<div class="spot">
 <div class="spotIcon">${icon(a?.kind || "globe", 22)}</div>
 <div class="where"><b>${esc(a ? label(a, focus) : place(market))}</b><small>${get().mask && a ? "" : location}</small></div>
 ${a ? btn("detail-" + focus, L("İncele", "Inspect"), "", "arrow") : action(start ? "start" : "build", start ? L("Başla", "Start") : L("İnşa et", "Build"), "gold", "add")}</div>`;
  }
  function render() {
    ro.disconnect();
    const { s } = get(),
      t = portfolioTotal(s),
      w = company(s);
    if (focus >= s.assets.length) focus = -2;
    const unmapped = s.assets.filter((a) => !point(a)).length;
    const history = w.years;

    desk.innerHTML = `<section id="world">
 <div class="worldHead"><div>${tag(L("Enerji dünyası", "Energy world") + "  /  " + code() + "  /  " + L("Yıl ", "Year ") + (history.length + 1))}<h1>${esc(name())}</h1></div>
 <div class="tabs">${modes.map((id, i) => `<button data-w="mode:${id}" aria-pressed="${id === mode}">${icon(["solar", "bank", "globe"][i], 19)}${modeName()[i]}</button>`).join("")}</div></div>
 <div class="worldMain"><div class="place">
 <div id="scene"><div class="surface"></div>
 <div class="viewportButtons"><button data-zoom="1" aria-label="${L("Yaklaş", "Zoom in")}">+</button><button data-zoom="-1" aria-label="${L("Uzaklaş", "Zoom out")}">−</button><button data-zoom="0" aria-label="${L("Dünya", "Reset view")}">${icon("globe", 18)}</button></div>
 <div class="mapKey"><i></i>${L("Proje", "Asset")}<i></i>${L("Pazar", "Market")}</div><span class="credit">Natural Earth</span>
 </div>
 <div class="worldBar"><select aria-label="${L("Pazar seç", "Select market")}" id="market">${marketList()}</select>${region(s)}</div>
 </div>
 <section class="card mission">${mode === "professional" ? pro(s) : mode === "career" ? career(s, t) : ceo(s)}</section></div>
 <div class="dashboard">${stat(
   L("Kurulu güç", "Capacity"),
   num(
     s.assets.reduce((x, a) => x + a.mw_ac, 0),
     1,
   ) + " MW",
 )}${stat(L("Yıllık satış", "Energy sold"), num(t.sales) + " MWh")}${stat("DSCR", ratio(t.dscr))}${stat(L("Borç sonrası", "After debt"), money(t.cash))}${stat(L("Holding kapanışı", "Parent closing"), money(t.end))}</div>
 <div class="drivers"><div>${icon("gear", 17)} <span>${driver(s.shock)}</span></div>${btn("portfolio", L("Stres ayarları", "Adjust stress"), "tiny")}</div>
 <section class="card fleet"><div class="section"><h2>${L("Santraller", "Power plants")} <span class="count">${s.assets.length}</span></h2><div class="actions">${btn("mask", get().mask ? L("Adları göster", "Show names") : L("Gizle", "Mask names"), "plain")}${btn("add", L("Proje ekle", "Add project"), "tiny", "add")}</div></div>
 ${unmapped ? `<p class="hint">${unmapped} · ${L("Haritada görünmesi için projeye koordinat ekle.", "Add coordinates to display missing sites.")}</p>` : ""}
 <div class="sites">${t.rows.map((r, i) => `<article class="${i === focus ? "lit" : ""}"><div class="identity"><i class="kind ${r.a.kind}">${icon(r.a.kind, 20)}</i><span>${esc(label(r.a, i))}<small>${get().mask ? "" : esc(r.a.country)} ${num(r.a.mw_ac, 1)} MW · ${ratio(r.dscr)}</small></span></div><b class="${r.cash < 0 ? "neg" : ""}">${money(r.cash)}</b><div>${point(r.a) ? action("asset:" + i, L("Harita", "Locate"), "tiny", "globe") : btn("edit-" + i, L("Konum", "Locate"), "tiny", "edit")}${btn("detail-" + i, L("Detay", "Details"), "tiny", "right")}</div></article>`).join("")}</div></section>
 <div class="toolbox">
 ${action("timeline", L("Geçmiş", "History") + " · " + history.length, "", "doc")}${undo?.after === s ? action("undo", L("Geri al", "Undo")) : ""}
 ${btn("save", L("Dünyayı kaydet", "Save world"), "", "download")}${btn("manage", L("Projelerim", "My projects"), "", "folder")}${action("legacy", L("Play ve şehir kayıtları", "Play & city saves"), "", "globe")}${btn("memo", L("Komite raporu", "Committee memo"), "", "doc")}</div>
 <p class="fine">${icon("shield", 17)}${L("Üç mod aynı şirketi kullanır. Özel projelerde otomatik kayıt için kasayı aç veya JSON indir. Sonuçlar varsayımsaldır.", "All three modes use this company. Use Vault for private autosaves or export JSON. Results are illustrative.")}</p>
 </section>`;
    const node = $("#scene");
    selectMap();
    ro.observe(node);
    $("#market").onchange = (e) => select("site", +e.target.value);
  }
  const hint = (t) => `<p class="hint">${t}</p>`;
  const tip = (key, v) => `<div class="pair"><span>${key}</span><strong>${v}</strong></div>`;
  function builder(acquire = false, starter = null) {
    const s = starter || get().s;
    draft = { s, acquire, starter, tool: "road", plan: quickPlan(), market };
    modal(
      acquire
        ? L("Faaliyetteki tesisi al", "Buy an operating plant")
        : L("Saha geliştirme", "Site development"),
      `<form id="buildForm">
 <div class="section"><span class="eyebrow">${L("Sermaye", "Cash")} · ${starter ? "USD " + num(s.holding.opening) : money(s.holding.opening)}</span>${starter ? "" : action(acquire ? "build" : "buy", acquire ? L("Yeni inşaat", "New build") : L("Rakip tesisi al", "Acquire rival"), "tiny")}</div>
 <div class="actions packages">${action("package:safe", L("Banka A · %55 borç", "Bank A · 55% debt"), "tiny", "bank")}${action("package:growth", L("Banka B · %75 borç", "Bank B · 75% debt"), "tiny", "bank")}</div>
 ${hint(L("Örnek teklifler kredi, vade ve enerji alım koşullarını birlikte değiştirir. Rakamları düzenleyebilirsin.", "Sample offers change the loan, term and power contract together. You can edit each input."))}
 <div class="fields">
 <label>${L("Pazar", "Market")}<select id="sitepick">${marketList()}</select></label>
 <label>${L("Teknoloji", "Technology")}<select name="kind"><option value="solar">${L("Güneş", "Solar")}</option><option value="wind">${L("Rüzgâr", "Wind")}</option></select></label>
 ${field("mw", "MW AC", 5)}${field("coverage", "PPA · %", 60)}${field("price", "PPA · USD/MWh", mark(market).price)}
 ${field("leverage", L("Kredi oranı · %", "Debt share · %"), 65)}${field("rate", L("Sabit faiz · %", "Fixed rate · %"), 7)}${field("term", L("Vade · yıl", "Term · years"), 12)}
 ${s.currency !== "USD" ? field("fx", s.currency + " / USD", "") : ""}
 </div>
 ${
   acquire
     ? hint(
         L(
           "Rakip varlık, inşaat maliyetinin %13 üzerinde ve hazır şebekeyle satılıyor.",
           "The rival asset includes a ready grid at a 13% premium over build cost.",
         ),
       )
     : `
 <h3>${L("Bağlantını tasarla", "Plan your connection")}</h3>
 <div class="drawTools">${["road", "line", "houses", "clear", "auto"].map((k, i) => action("tool:" + k, L(["Yol", "Hat", "Konut", "Temizle", "Otomatik"][i], ["Road", "Line", "Homes", "Reset drawing", "Auto"][i]), "tiny")).join("")}</div>
 <div id="district"></div>
 ${hint(L("Temizle ile başla. Yolu sol alttaki kapıdan, hattı sağ üstteki şebekeden santrale çiz. Bitişik karelere dokun veya sürükle. Konutlar hem yola hem hatta komşu olmalı.", "Clear to design your own. Trace the road from the lower left gate and the line from the top right grid to the plant. Tap or drag across adjacent tiles. Homes must touch both routes."))}`
 }
 <div id="estimate" aria-live="polite"></div>
 ${hint(L("0,1–100 MW, %0–85 borç, %0–30 faiz, 1–30 yıl. USD teklif ve maliyetler örnektir. Aylık profil NASA POWER verisiyle modellenir. Sabit satış 10 yıl, rezerv iki ay.", "0.1–100 MW, 0–85% debt, 0–30% rate, 1–30 years. Illustrative USD terms. Monthly profile modeled from NASA POWER. Ten-year offtake and two months of reserve."))}
 <button class="primary" type="submit">${acquire ? L("Satın al", "Acquire plant") : L("Araziyi al ve kur", "Buy land and commission")}</button></form>`,
      "wide",
    );
    $("#buildForm").oninput = () => estimate();
    $("#sitepick").onchange = (e) => {
      draft.market = +e.target.value;
      sheet.querySelector('[name="price"]').value = mark(draft.market).price;
      estimate();
    };
    if (!acquire) {
      const district = $("#district");
      let down = false;
      const tile = (e) => {
        const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-cell]");
        if (cell) applyTile(+cell.dataset.cell);
      };
      district.onpointerdown = (e) => {
        down = true;
        district.setPointerCapture(e.pointerId);
        tile(e);
      };
      district.onpointermove = (e) => {
        if (down && draft.tool !== "houses") tile(e);
      };
      district.onpointerup = district.onpointercancel = () => (down = false);
      district.onclick = (e) => {
        const b = e.target.closest("[data-cell]");
        if (!e.detail && b) applyTile(+b.dataset.cell);
      };
      paintDistrict();
    }
    estimate();
  }
  function applyTile(n) {
    const next = draw(draft.plan, draft.tool, n);
    if (next === draft.plan) return;
    draft.plan = next;
    paintDistrict();
    estimate();
  }
  function paintDistrict() {
    const { tool, plan: p } = draft;
    sheet
      .querySelectorAll(".drawTools button")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.w.endsWith(":" + tool)));
    const coords = (n) => [(n % 9) * 10 + 5, Math.floor(n / 9) * 10 + 5].join(",");
    $("#district").innerHTML =
      `<svg viewBox="0 0 90 60" preserveAspectRatio="none"><polyline points="${p.road.map(coords).join(" ")}" stroke="#79634e" stroke-width="3"/><polyline points="${p.road.map(coords).join(" ")}" stroke="#fff1b0" stroke-dasharray="2 1.7" stroke-width=".5"/><polyline points="${p.line.map(coords).join(" ")}" stroke="#007270" stroke-width="1.6"/><polyline points="${p.line.map(coords).join(" ")}" stroke="#fcff9e" stroke-dasharray="1 3" stroke-width=".65"/></svg>
 ${Array.from({ length: 54 }, (_, i) => {
   const text =
     i === plant
       ? icon($("#buildForm").elements.kind.value, 21)
       : i === gate
         ? "A"
         : i === grid
           ? "⚡"
           : p.houses.includes(i)
             ? icon("bank", 18)
             : "";
   const available = tool !== "houses" && adjacent(p[tool].at(-1)).includes(i) && p[tool].at(-1) !== plant;
   return `<button type="button" aria-label="${i + 1}" class="${available ? "target" : ""} ${text ? "structure" : ""}" data-cell="${i}">${text}</button>`;
 }).join("")}`;
  }
  function cost() {
    const { s, market: m, plan, acquire } = draft;
    const v = Object.fromEntries(new FormData($("#buildForm")));
    return proposal(
      s,
      mark(m),
      {
        ...Object.fromEntries(
          Object.keys(v)
            .filter((k) => k !== "kind")
            .map((k) => [k, number(v[k])]),
        ),
        kind: v.kind,
        fx: s.currency === "USD" ? 1 : read("fx"),
      },
      plan,
      acquire,
    );
  }
  function estimate() {
    const box = $("#estimate");
    if (!box) return;
    $("#error").textContent = "";
    const bp = $("#buildForm");
    if (!draft.acquire) bp.querySelector('[data-cell="20"]').innerHTML = icon(bp.elements.kind.value, 21);
    const fmt = (n) => (draft.starter ? "$" + num(n) : money(n));
    try {
      const p = cost(),
        a = p.a;
      box.innerHTML = `<div class="duo">${stat(L("Özkaynak + rezerv", "Equity + reserve"), fmt(p.equity))}${stat(L("Kalan nakit", "Cash left"), fmt(p.opening))}</div>
 ${tip(L("Arazi / toplam alım", "Land / purchase"), fmt(p.land) + " / " + fmt(p.purchase))}
 ${tip(L("Hat kaybı", "Line losses"), num(p.net.loss * 100, 1) + "%")}
 ${tip(L("Bağlı konut alanı / satış", "Districts / offtake"), p.net.served + " / " + num(p.local) + " MWh")}
 ${tip(L("Kredi / yıllık ödeme", "Loan / annual service"), fmt(p.principal) + " / " + fmt(p.service))}
 ${tip(L("Üretim / piyasa", "Output / market"), num(a.net_mwh) + " MWh · " + fmt(a.merchant_price) + "/MWh")}
 ${tip("DSCR · " + L("Borç sonrası", "After debt"), ratio(p.result.dscr) + " · " + fmt(p.result.cash))}`;
    } catch {
      box.textContent = L(
        "Pozitif kur ve geçerli yatırım koşulları girin.",
        "Enter valid financing terms and a positive exchange rate.",
      );
    }
  }
  function projection() {
    const s = get().s,
      w = company(s);
    modal(
      L("25 yıllık simülasyon", "25-year simulation"),
      `<form id="trajectory"><div class="fields">
 ${field("inflation", L("Gider artışı · %", "Cost growth · %"), w.inflation)}${field("growth", L("Piyasa fiyatı artışı · %", "Market growth · %"), w.growth)}${field("decay", L("Üretim kaybı · %", "Degradation · %"), w.decay)}${field("discount", L("İskonto · %", "Discount rate · %"), w.discount)}</div>
 ${hint(L("Yıllık oranlar. Fiyat ve gider −10 ile %25, kayıp %0–10, iskonto %0–25. Bugünkü stres tüm dönemlerde sabittir. Kredi ve PPA vadesi proje kartında düzenlenir.", "Annual rates. Price and cost −10 to 25%, degradation 0–10%, discount 0–25%. Current stress persists. Change loan and PPA terms in each project."))}
 <div id="years"></div>
 <div class="actions"><button class="primary">${L("Varsayımları uygula", "Apply assumptions")}</button>${action("export", L("25 yıl · Excel", "25 years · Excel"), "", "download")}</div>
 ${hint(L("Kredi ödemesi vade sonuna dek sabit, son rezerv ertesi yıla serbest geçer. PPA bitince satış piyasaya döner. Nakit açığı taşınır. Yeni kredi, satış değeri ve vergi değişimi dahil değil.", "Debt service stays level through maturity. Final reserve passes to next year's free cash. Expired contracts become merchant sales. Negative balances carry forward without new funding, exit value or tax changes."))}</form>`,
      "wide",
    );
    $("#trajectory").oninput = projectTable;
    projectTable();
  }
  function inputs() {
    const s = get().s,
      w = { ...company(s) };
    for (const k of ["inflation", "growth", "decay", "discount"]) {
      const v = read(k);
      if (v < (k === "growth" || k === "inflation" ? -10 : 0) || v > (k === "decay" ? 10 : 25))
        throw Error("terms");
      w[k] = v;
    }
    return { ...s, world: w };
  }
  function projectTable() {
    try {
      const data = forecast(inputs());
      $("#years").innerHTML =
        `<div class="duo">${stat(L("25. yıl nakdi", "Year 25 cash"), money(data.at(-1).end))}${stat(L("Net akışların BD’si", "PV of flows"), money(data.at(-1).npv))}</div>
 <div class="tablebox"><table><thead><tr>${[L("Yıl", "Year"), "MWh", "DSCR", L("Borç", "Service"), L("Destek", "Support"), L("Nakit", "Cash")].map((h) => `<th>${h}</th>`).join("")}</tr></thead>
 <tbody>${data.map((r) => `<tr><td>${r.year}</td><td>${num(r.sales)}</td><td>${ratio(r.dscr)}</td><td>${num(r.debt)}</td><td>${num(r.support)}</td><td class="${r.end < 0 ? "neg" : ""}">${num(r.end)}</td></tr>`).join("")}</tbody></table></div>`;
    } catch {
      $("#years").textContent = L("Oranları kontrol et.", "Check rates.");
    }
  }
  function round(s) {
    return company(s).years.filter((y) => y.mode === "ceo").length % 3;
  }
  function crisis(weekly = false) {
    const n = weekly ? match.path.length : round(get().s);
    const week = weekly ? match.week : 0;
    const s = weekly ? contest(week, match.path).s : get().s;
    const setup = resolveCrisis(s, n, 0, week);
    const options = [
      L("Sözleşmeleri koru", "Stay the course"),
      L("Açık hacmi koru", "Lock a price"),
      L("Gider ve kredi riski", "Cut costs & hedge debt"),
    ];
    const explains = [
      L("Yeni masraf yok. Açık satışlar piyasaya bağlı.", "No fee. Uncontracted volume stays exposed."),
      L(
        "Açık üretimin %65’ini baz fiyatın %94’ünden mevcut PPA sonuna kadar sabitle. PPA yoksa 10 yıl.",
        "Fix 65% of open volume at 94% of baseline price through current PPA expiry or ten years.",
      ),
      L(
        "Giderleri kalıcı %12 düşür, faiz ve kur riskini sabitle. Ücret bu yıl ödenir.",
        "Permanently cut costs 12% and fix FX and interest exposure. Fee paid this year.",
      ),
    ];
    const fmt = (v) => (weekly ? "$" + num(v) : money(v));
    modal(
      (weekly ? L("Dünya düellosu", "World duel") : "CEO") + " · " + (n + 1) + " / 3",
      `${tag(weekly ? "Wattlas · USD · #" + week : esc(name()))}<h2>${caption()[(n + week) % 3]}</h2>
 <p class="hint">${driver(setup.before.rows[0].s)}</p>
 <div class="crisis">${options
   .map((k, i) => {
     const x = resolveCrisis(s, n, i, week);
     return `<button data-w="${weekly ? "match" : "decide"}:${i}"><b>${k} ${icon("arrow", 18)}</b><small>${explains[i]}</small><small>${L("Masraf", "Fee")} ${fmt(x.fee)} · ${L("Eşik altı", "Breaches")} ${x.t.breaches} · DSCR ${ratio(x.t.dscr)}</small><strong class="${x.t.end < 0 ? "neg" : ""}">${L("Kapanış", "Closing")} ${fmt(x.t.end)}</strong></button>`;
   })
   .join("")}</div>
 ${hint(weekly ? L("Seçim yılı kapatır. Düello örnek şirketi kullanır. Özel portföy korunur. Puan, kapanış nakdinin binde biri + yıl başına 300 − ihlal başına 180.", "Select to settle a year in a separate sample company. Score is closing cash in thousands plus 300 per year less 180 per breach.") : L("Bir kart seçerek şirketinin yılını kapat. Ekside kapanış iflasla sonuçlanır. Kararı geri alabilirsin.", "Pick a card to close your company's year. Negative closing cash triggers bankruptcy. You can undo the decision."))}`,
    );
  }
  function results() {
    const { week, path, against } = match;
    hub.record(week, path);
    const { s, points } = contest(week, path);
    const rival = against ? contest(week, against).points : null;
    const text = "Wattlas CEO Challenge · " + points + " pts · " + path.length + "/3 · #" + week;
    const url = new URL(
      import.meta.env.WATTLAS_NATIVE
        ? "https://emresoykan.github.io/sebeke-oyun/"
        : location.origin + location.pathname,
    );
    url.searchParams.set("match", week + "." + path);
    url.hash = "ceo";
    modal(
      L("Düello sonuçları", "Duel results"),
      `${tag("#" + week + " · USD")}<h2>${num(points)} ${L("puan", "points")}</h2>
 ${rival != null ? tip(L("Rakip", "Opponent"), num(rival)) : ""}
 ${s.world.years.map((t, i) => tip(caption()[(i + week) % 3], "$" + num(t.cash))).join("")}
 ${hint(L("Bağlantıda yalnızca hafta ve örnek şirketteki seçimler var. Başka bir oyuncu aynı koşullarda skorunu geçmeye çalışabilir.", "The link encodes only the week and sample decisions. Invite someone to beat your score under identical conditions."))}
 <label>${L("Davet", "Invite")}<input id="invite" type="text" readonly value="${esc(text + " " + url.href)}"></label>
 <div class="actions">${action("copy", L("Davet metnini kopyala", "Copy invitation"), "primary")}${action("card", L("Skor kartı · PNG", "Scorecard · PNG"), "", "download")}${action("replay", L("Tekrar oyna", "Play again"))}</div>
 ${hint(L("Eşzamansız, doğrulanmamış arkadaş düellosu. Sezon puanın ayrı tutulur.", "Asynchronous, unverified peer duel. Season points are separate."))}`,
    );
  }
  const week = () => weekIndex();
  function invite(raw) {
    const m = /^([1-9]\d{0,4})\.([012]{1,3})$/.exec(raw || "");
    if (!m) return;
    match = { week: +m[1], path: "", against: m[2] };
    modal(
      L("CEO düello daveti", "CEO duel invitation"),
      `<h2>${num(contest(match.week, match.against).points)} ${L("puan", "points")}</h2>${hint(L("Üç kriz. Aynı koşullar. Arkadaşının kararlarına karşı oyna.", "Three crises under identical conditions. Compete against your friend's decisions."))}${action("weekly", L("Düelloya gir", "Accept challenge"), "primary", "arrow")}`,
    );
  }
  function timeline() {
    const w = company(get().s);
    modal(
      L("Şirket geçmişi", "Company history"),
      `${tip(L("Yatırılan özkaynak", "Equity invested"), money(w.spent))}${tip(L("Yeni sermaye", "New capital"), money(w.raised))}${w.years.length ? `<div class="tablebox"><table><thead><tr><th>#</th><th>${L("Mod", "Mode")}</th><th>MWh</th><th>DSCR</th><th>${L("Nakit", "Cash")}</th></tr></thead><tbody>${w.years.map((y, i) => `<tr><td>${i + 1}</td><td>${modeName()[modes.indexOf(y.mode)]}</td><td>${num(y.sales)}</td><td>${ratio(y.dscr)}</td><td>${money(y.cash)}</td></tr>`).join("")}</tbody></table></div>` : hint(L("İlk yılı Kariyer veya CEO modunda kapat.", "Close your first year in Career or CEO mode."))}`,
    );
  }
  function legacy() {
    const saves = [];
    try {
      const game = JSON.parse(localStorage.getItem("sebeke-world-v3"));
      if (game) saves.push({ title: "Wattlas Play", game });
      for (const id of ["konya", "balikesir", "helsinki", "izmir", "istanbul"]) {
        const raw = JSON.parse(localStorage.getItem("wattlas-city-v2:" + id + ":auto"));
        if (raw?.s) saves.push({ title: "City · " + id, game: JSON.parse(raw.s), city: true });
      }
    } catch {}
    modal(
      L("Haritadan aktar", "Import from Play"),
      `${hint(L("Yalnızca bu cihazdaki güneş ve rüzgâr santrallerinin konum ve kapasitesi kopyalanır. En yakın hava profili ve örnek satış koşulları kullanılır. Oyun kaydı değişmez.", "Copy solar and wind capacity and location from local saves. Nearest weather profile and illustrative sales terms apply. Game saves stay intact."))}
 <div class="actions">${saves.map((v, i) => `<button data-source="${i}">${esc(v.title)}</button>`).join("")}</div>
 <div class="actions"><a href="play.html?lang=${lang()}" target="_blank" rel="noopener">Wattlas Play ↗</a><a href="play.html?city=1&amp;lang=${lang()}" target="_blank" rel="noopener">${L("Şehir kur", "Build a city")} ↗</a></div>`,
    );
    sheet.querySelectorAll("[data-source]").forEach(
      (b) =>
        (b.onclick = () => {
          try {
            const item = saves[+b.dataset.source];
            const s = legacyProjects(item.game, item.city);
            if (
              confirm(
                L(
                  "Mevcut dünyayı bu oyun şirketiyle değiştir?",
                  "Replace the current world with these assets?",
                ),
              )
            ) {
              focus = 0;
              update(s);
            }
          } catch (e) {
            fail(e);
          }
        }),
    );
  }
  function capital() {
    const s = get().s,
      w = company(s);
    modal(
      L("Sermaye piyasası", "Capital markets"),
      `<form id="capital">${field("amount", L("Yeni sermaye", "New capital") + " · " + code(), Math.max(1000000, Math.round(portfolioTotal(s).bridge)))}
 ${hint(L("Örnek şirket değeri, nakit ve yıllık CFADS’ın altı katı. Yeni paylar kurucu payını azaltır. Halka arz %3 masraflıdır. İki yıl, iki proje, pozitif kapanış ve kredi uyumu gerekir.", "Illustrative valuation is cash plus six times CFADS. New equity dilutes founders. An IPO costs 3% and requires two years, two projects, positive closing cash and no breaches."))}
 <div class="actions"><button class="primary">${L("Özel yatırım al", "Raise equity")}</button>${!w.listed ? `<button name="ipo" ${canList(s) ? "" : "disabled"}>${L("Halka açıl", "Launch IPO")}</button>` : ""}</div></form>`,
    );
  }
  function year() {
    const { t } = settle(get().s, "career");
    modal(
      L("Yıl sonu tahmini", "Year-end preview"),
      `${hint(driver(get().s.shock))}${tip("DSCR", ratio(t.dscr))}${tip(L("Yıl içi finansman ihtiyacı", "Interim funding need"), money(t.bridge))}${tip(L("Ortak katkısı", "Sponsor cash"), money(t.contribution))}${tip(L("Holding tahsilatı", "Parent receipts"), money(t.upstream))}${tip(L("Kapanış", "Closing"), money(t.end))}
 ${hint(L("Yıl içi açığın faizsiz kapatıldığı varsayılır. Negatif kapanışta şirket iflas eder. Sonraki yıl yeni piyasa koşulları gelir.", "Assumes a zero-cost interim bridge. A negative closing balance triggers insolvency. Market conditions change next year."))}
 ${action("settle", t.end < 0 ? L("İflasla kapat", "Close insolvent") : L("Onayla ve ilerle", "Confirm & advance"), "primary", "arrow")}`,
    );
  }
  function recap(t, change) {
    modal(
      L("Dönem sonucu", "Year settled"),
      `${tag(esc(name()))}<h2>${money(t.end)}</h2>${tip("DSCR", ratio(t.dscr))}${tip(L("Eşik altı proje", "Projects below covenant"), t.breaches)}
 ${change != null ? tip(L("Kararın nakit etkisi", "Cash impact vs no action"), money(change)) : ""}
 ${hint(t.end < 0 ? L("Nakit tükendi. Son hamleyi geri alabilirsin.", "Cash ran out. You can undo the last move.") : L("Veriler diğer iki modda da güncellendi.", "The same results now apply across all three modes."))}
 <div class="actions">${btn("close", L("Dünyaya dön", "Return to world"), "primary")}${action("undo", L("Geri al", "Undo"))}</div>`,
    );
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-w]");
    if (!b) return;
    e.preventDefault();
    const [k, arg] = b.dataset.w.split(":"),
      s = get().s;
    try {
      switch (k) {
        case "mode":
          setMode(arg);
          go("world", false);
          break;
        case "asset":
          select("asset", +arg);
          $("#scene").scrollIntoView({ block: "center" });
          break;
        case "timeline":
          timeline();
          break;
        case "legacy":
          legacy();
          break;
        case "projection":
          projection();
          break;
        case "export": {
          const scenario = inputs(),
            rows = forecast(scenario);
          excel("VIRTENS-25Y-" + code(), {
            Projection: [Object.keys(rows[0]), ...rows.map(Object.values)],
            Scenario: [
              ["Currency", code()],
              ...Object.entries(scenario.shock),
              ...["growth", "inflation", "decay", "discount"].map((k) => [k, scenario.world[k]]),
            ],
          });
          break;
        }
        case "start":
          modal(
            L("Yeni şirket", "New company"),
            `<form id="launch"><label>${L("Şirket adı", "Company name")}<input name="company" required maxlength="48" value="Helio Energy"></label>${field("capital", L("Başlangıç sermayesi · USD", "Starting equity · USD"), 3000000)}${hint(L("İlk araziyi alana kadar mevcut şirket korunur. Farklı dünyalar için önce JSON kaydet.", "Your current company stays intact until you buy the first site. Save a JSON copy to keep separate worlds."))}<button class="primary">${L("İlk sahamı seç", "Choose first site")}</button></form>`,
          );
          break;
        case "build":
        case "buy":
          if (company(s).distressed) throw Error("closed");
          builder(k === "buy");
          break;
        case "package": {
          const m = mark(draft.market),
            low = arg === "safe";
          const proposal = low
            ? { leverage: 55, rate: 5.8, term: 10, coverage: 35, price: Math.round(m.price * 0.99) }
            : { leverage: 75, rate: 7.5, term: 15, coverage: 85, price: Math.round(m.price * 0.92) };
          for (const [k, v] of Object.entries(proposal)) $("#buildForm").elements[k].value = v;
          estimate();
          break;
        }
        case "tool":
          if (arg === "auto" || arg === "clear") {
            draft.plan = arg === "auto" ? quickPlan() : emptyPlan();
            draft.tool = "road";
          } else draft.tool = arg;
          paintDistrict();
          estimate();
          break;
        case "capital":
          capital();
          break;
        case "year":
          year();
          break;
        case "settle": {
          const { next, t } = settle(s, "career");
          if (update(next)) recap(t);
          break;
        }
        case "undo":
          if (undo?.after === s) {
            trial = null;
            focus = -2;
            update(undo.s, 0, false);
          }
          break;
        case "crisis":
          crisis();
          break;
        case "decide": {
          const { next, t, before } = resolveCrisis(s, round(s), +arg);
          if (update(next)) {
            trial = { s: next, change: t.end - before.end };
            recap(t, trial.change);
          }
          break;
        }
        case "weekly":
          if (!match) match = { week: week(), path: "" };
          if (match.path.length === 3 || contest(match.week, match.path).s.world.distressed) results();
          else crisis(true);
          break;
        case "match":
          match.path += arg;
          if (match.path.length === 3 || contest(match.week, match.path).s.world.distressed) results();
          else crisis(true);
          break;
        case "replay":
          match.path = "";
          crisis(true);
          break;
        case "card":
          await scorecard(match.week, match.path, L);
          break;
        case "copy": {
          const field = $("#invite");
          field.select();
          try {
            await navigator.clipboard.writeText(field.value);
            notify(L("Kopyalandı", "Copied"));
          } catch {
            notify(L("Seçili metni kopyala.", "Copy the selected text."));
          }
          break;
        }
      }
    } catch (error) {
      fail(error);
    }
  });
  function submit(e) {
    const id = e.target.id;
    if (!["trajectory", "capital", "buildForm", "launch"].includes(id)) return false;
    try {
      if (id === "launch") {
        const amount = read("capital"),
          name = e.target.elements.company.value.trim();
        if (!name || amount <= 0 || amount > 1e12) throw Error("terms");
        builder(false, seedCompany(name, amount));
      } else if (id === "buildForm") {
        const next = commission(draft.s, cost());
        if (
          draft.starter &&
          !confirm(
            L(
              "İlk santrali kurup bu şirkete geçilsin mi?",
              "Commission the first asset and switch company?",
            ),
          )
        )
          return true;
        market = draft.market;
        focus = next.assets.length - 1;
        if (draft.starter) mode = "career";
        if (update(next, focus)) toast(L("Santral devrede.", "Plant commissioned."));
      } else if (id === "capital") update(issue(get().s, read("amount"), e.submitter?.name === "ipo"));
      else update(inputs());
    } catch (error) {
      fail(error);
    }
    return true;
  }
  function siteSummary(plan) {
    const pos = (i) => [(i % 9) * 10 + 5, Math.floor(i / 9) * 10 + 5].join(",");
    return `<div class="gridSummary"><svg viewBox="0 0 90 60" aria-hidden="true"><polyline points="${plan.road.map(pos).join(" ")}" stroke="#946d48" stroke-width="3"/><polyline points="${plan.line.map(pos).join(" ")}" stroke="#016357" stroke-width="1.6"/><circle cx="25" cy="25" r="5" fill="#ffcd50" stroke="#245f54"/>${plan.houses.map((n) => `<rect x="${(n % 9) * 10 + 2}" y="${Math.floor(n / 9) * 10 + 2}" width="6" height="6" fill="#cc733f"/>`).join("")}</svg>
 <b>${L("Saha planı", "Site layout")}</b><span>${L("Yol", "Road")} · ${plan.road.length - 1}</span><span>${L("Hat", "Line")} · ${plan.line.length - 1}</span><span>${L("Mahalle", "Districts")} · ${plan.houses.length}</span></div>`;
  }
  return {
    role,
    reset,
    render,
    submit,
    setMode,
    invite,
    siteSummary,
    invalidate: () => {
      undo = null;
      trial = null;
    },
  };
}
