import "./style.css";
import "./hub.css";
import { createHub } from "./hub.js";
import { locale, translate } from "./translate.js";
import { createWorld, modes } from "./world-ui.js";
import {
  initial,
  annual,
  consolidate,
  presets,
  limits,
  project,
  defaults,
  validateProjects,
  saveState,
  restoreState,
  quote,
  refi,
  demo,
  cure,
  termsFor,
  compareOffers,
} from "./model.js";
import { columns, readFleet, number } from "../investment/portfolio.js";
import { currencies, annualSheet, excel, saveFile } from "../investment/files.js";
import { sites, question } from "./cases.js";
import { icon } from "./art.js";
import { types } from "./plant-model.js";
import { plants, plantName, picture } from "./plants.js";
import { bidi } from "./bidi.js";
import { workbook } from "./workbook.js";
import { memo } from "./memo.js";
import { buildStudy, study, readStress, shareLink } from "./studies.js";
import { insights } from "./insights.js";
import { installGuide, installFinance } from "./install.js";
import "./executive.css";
let year=2019;
const params = new URLSearchParams(location.search);
if (
  !import.meta.env.WATTLAS_NATIVE &&
  [
    "run",
    "city",
    "studio",
    "play",
    "perf",
    "league",
    "map",
    "join",
    "safe",
    "geribildirim",
    "tapdebug",
    "overlays",
    "gl3d",
    "fps",
  ].some((k) => params.has(k))
)
  location.replace("play.html" + location.search + location.hash);
const $ = (s) => document.querySelector(s),
  desk = $("#desk"),
  sheet = $("#sheet");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let language = locale(params.get("lang"));
const lang = () => language;
const L = (a, b) => (language === "tr" ? a : translate(b, language));
let view = "portfolio",
  index = 1,
  mask = false,
  active = "demo",
  own = null,
  noticeTimer;
const fresh = () => ({
  assets: [],
  currency: "USD",
  holding: { opening: 0, costs: 0 },
  shock: { ...presets.downside },
});
let state = { ...fresh(), assets: initial() };
const label = (a, i) => (mask ? "SPV " + String(i + 1).padStart(2, "0") : a.project);
const num = (v, d = 0) =>
  v == null ? "—" : v.toLocaleString(lang(), { minimumFractionDigits: d, maximumFractionDigits: d });
const cash = (n, d = 0) =>
  n == null
    ? "—"
    : new Intl.NumberFormat(lang(), {
        style: "currency",
        currency: state.currency,
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      }).format(n);
const ratio = (v) => (v == null ? "—" : num(v, 3) + "×");
const price = (v) => (v == null ? "—" : num(v, 2));
const ceil = (v) => (v == null ? null : Math.ceil(v * 100 - 1e-7) / 100);
const country = (code) => (code ? new Intl.DisplayNames([lang()], { type: "region" }).of(code) : "");
const total = () => consolidate(state.assets, state.shock, state.holding);
const risk = (k) =>
  ({
    breach: L("Test eşiği altında", "Below covenant"),
    support: L("Destek gerekli", "Support needed"),
    locked: L("Dağıtım kısıtlı", "Restricted"),
    pass: L("Eşikler sağlandı", "Clear"),
  })[k];
const pill = (k) => `<span class="pill ${k}"><i></i>${risk(k)}</span>`;
const titles = () => ({
  world: L("Dünya", "World"),
  portfolio: L("Portföy", "Portfolio"),
  plants: L("Santraller","Power plants"),
  options: L("Finansman", "Deal analysis"),
  cases: L("Vakalar", "Case library"),
  method: L("Yöntem", "Method"),
});
const btn = (id, name, cls = "", symbol = "") =>
  `<button type="button" class="${cls}" data-act="${id}">${symbol ? icon(symbol) : ""}${name}</button>`;
function toast(text) {
  const n = $("#notice");
  n.textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (n.textContent = ""), 4500);
}
function modal(title, body, style = "") {
  sheet.className = style;
  sheet.innerHTML = `<div class="dialogTitle"><h2 id="sheetTitle">${title}</h2><button data-act="close" aria-label="${L("Kapat", "Close")}">${icon("close", 21)}</button></div><div class="inside">${body}<p id="error" role="alert"></p></div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function err(e) {
  const map = {
    name: L("Geçerli bir proje adı girin.", "Enter a valid project alias."),
    duplicate: L("Proje adları benzersiz olmalı.", "Use unique asset names."),
    schedule: L(
      "12 aylık ödemelerin toplamı yıllık borç servisine eşit olmalı. Değişken faiz için ödeme gerekir.",
      "Enter 12 non-negative payments adding up to annual service. Floating loans require service.",
    ),
    country: L("İki harfli ülke kodu kullanın.", "Use a two-letter country code."),
    energy: L("Satış, tesisin enerji kapasitesini aşıyor.", "Energy exceeds nameplate capacity."),
    terms: L(
      "Dağıtım eşiği kredi eşiğinden düşük olamaz. Rezerv ve payı kontrol edin.",
      "Distribution threshold must be at least the covenant level. Check reserve and ownership.",
    ),
    unlevered: L(
      "Borçsuz projede rezerv hedefi, DSRA ve faiz bakiyesi sıfır olmalı.",
      "Clear DSRA, target months and floating debt for debt-free projects.",
    ),
    count: L(
      "1–100 proje kullanın. CSV ve XLSX en çok 3 MB.",
      "Use 1–100 projects. Limit CSV and XLSX to 3 MB.",
    ),
    xlsx: L("Şablona tek sayfa, yalnızca değerler yapıştırın.", "Use a single sheet with values only."),
    header: L("Sütunları şablonla karşılaştırın.", "Check columns against the template."),
    weights: L("Aylık paylar toplamı %100 olmalı.", "Monthly shares must total 100%."),
    snapshot: L("Energy Finance oturum dosyasını kontrol edin.", "Check the Finance session file."),
  };
  const note =
    (e.line ? L("Satır ", "Row ") + e.line + " · " : "") +
    (map[e.message] ||
      L(
        "Girdileri kontrol edin. Binlik ayırıcı kullanmayın.",
        "Check your inputs. Omit thousands separators.",
      ));
  if (sheet.open) $("#error").textContent = note;
  else toast(note);
}
const lab=plants({L,num,ratio,lang,btn,desk,modal,excel,
  choose(k){lab.set(k);view="plants";render(true)},
  add(seed){
    if(active==="own" && state.currency==="USD" && confirm(L("Mevcut USD portföyüne eklensin mi? İptal ile yeni bir portföy hazırlanır.","Add to the current USD portfolio? Cancel to prepare a new portfolio."))){
      pending=null;
    }else pending={...fresh(),shock:{...presets.base},illustrative:true};
    form(-1,seed);
  }
});
const board = insights({L,lang,num,cash,ratio,btn,esc,label,price,ceil});
const name = () => study(active) ? (mask ? "SPV 01" : study(active).name)+" · "+year+" · "+L("Örnek","Illustrative") :
  state.world?.company
    ? mask
      ? "VIRTENS"
      : state.world.company
    : active === "demo"
      ? L("Örnek portföy", "Sample portfolio")
      : active === "own"
        ? state.illustrative
          ? L("Düzenlenmiş örnek", "Edited sample")
          : L("Portföyüm", "My portfolio")
        : sites.find((s) => s.id === active)?.name + L(" · Örnek vaka", " · Case study");
function render(scroll = false) {
  document.documentElement.lang = lang();
  const rtl = language === "ar";
  if (rtl !== (document.documentElement.dir === "rtl") || !document.documentElement.dir) bidi(rtl);
  document.documentElement.dir = rtl ? "rtl" : "ltr";
  document.title = "VIRTENS Energy Finance · " + titles()[view];
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("lang", lang());
  url.hash =
    view === "world"
      ? world.role()
      : view === "portfolio" && (study(active) || sites.some((c) => c.id === active))
        ? active
        : view;
  if(view==="plants")url.hash=lab.selected();
  if(study(active) && view==="portfolio" && year===2018) url.searchParams.set("year","2018");
  history.replaceState(null, "", url);
  document.body.dataset.page=view;
  const tr=lang()==="tr"?"tr":"en";
  const home="https://virtens.com/"+tr;
  const inWorld=view==="world";
  $("#top").innerHTML =
    `<div class="wrap nav"><a href="./?lang=${lang()}" data-act="portfolio" class="brand"><img src="${import.meta.env.BASE_URL}icons/logo-64.png" alt="" width="38" height="38"><span>VIRTENS <b>Energy Finance</b><small>${L("Enerji projeleri için finansman stres testi","Renewable project finance stress testing")}</small></span></a>
 <nav>${Object.entries(titles()).filter(([id])=>inWorld||id!=="world")
   .map(([id, v]) => btn(id, v, id === view ? "on" : ""))
   .join("")}</nav>
 <div class="tools"><span class="secure">${icon("shield", 16)}${L("Cihazda işlenir", "Local processing")}</span>${btn("lang", lang().toUpperCase(), "lang", "globe")}</div></div>`;
  $("#bottom").innerHTML =
    `<div class="wrap footer"><span><a href="${home}" target="_blank" rel="noreferrer">VIRTENS Energy Finance</a> · Yunus Emre Soykan</span><span>
 <a href="${home}/research#wattlas" target="_blank" rel="noreferrer">VIRTENS Research ↗</a>
 <a href="mailto:contact@virtens.com?subject=VIRTENS%20Energy%20Finance%20pilot">${L("Pilot talebi","Request a pilot")}</a>
 ${btn("install",L("Ana ekrana ekle","Add to Home Screen"),"plain")}
 <button class="plain" data-hub="policy">${L("Gizlilik","Privacy")}</button>
 ${!inWorld ? btn("world","Wattlas Academy","plain","globe") : ""}</span></div>
 <div class="wrap footer secondary"><span>${L("Ek araçlar","More tools")}</span><span><a href="investment/?lang=${lang()}" target="_blank" rel="noopener">${L("Üretim profilleri", "Interval analysis")} ↗</a><a href="investment/?lang=${lang()}#capital" target="_blank" rel="noopener">${L("Yatırım", "Capital")} ↗</a><a href="play.html?studio=1&lang=${lang()}" target="_blank" rel="noopener">Studio ↗</a><a href="play.html?lang=${lang()}" target="_blank" rel="noopener">Wattlas Play ↗</a></span></div>`;
  desk.className = "wrap";
  if (view === "world") world.render();
  else if (view === "plants") lab.render();
  else if (view === "portfolio") portfolio();
  else if (view === "options") options();
  else if (view === "cases") library();
  else method();
  if (import.meta.env.WATTLAS_NATIVE)
    document
      .querySelectorAll('a[href^="investment/"],a[href^="play.html"],[data-w=legacy]')
      .forEach((n) => n.remove());
  hub.draw(inWorld);
  if (scroll) window.scrollTo(0, 0);
}
const metric = (title, value, foot = "") =>
  `<div class="metric"><small>${title}</small><b>${value}</b>${foot ? `<span>${foot}</span>` : ""}</div>`;
const pair = (k, v, cls = "") => `<div class="pair ${cls}"><span>${k}</span><strong>${v}</strong></div>`;
const band = (title) => `<div class="eyebrow">${title}</div>`;
function heading(title, extra = "") {
  return `<div class="heading"><div><div class="eyebrow accent">${esc(name())} &nbsp; / &nbsp; ${state.currency} &nbsp; / &nbsp; ${L("12 ay", "12 months")}</div><h1>${title}</h1></div><div class="actions">${extra}</div></div>`;
}
const presetName = (k) =>
  ({ base: L("Baz", "Base"), downside: L("Olumsuz", "Downside"), severe: L("Ağır stres", "Severe") })[k];
const same = (k) => Object.keys(limits).every((v) => presets[k][v] === state.shock[v]);

function controls() {
  const labs = [
    L("Piyasa fiyatı", "Power price"),
    L("Üretim", "Generation"),
    L("Nakit gider", "Cash costs"),
    L("Faiz · bp", "Interest · bp"),
    L("Döviz kuru", "FX rate"),
  ];
  return `<section class="card controls">
 <div class="section"><h2>${icon("gear")}${L("Stres senaryosu", "Stress scenario")}</h2>
 <div class="pills">${Object.keys(presets)
   .map((k) => btn("preset-" + k, presetName(k), same(k) ? "selected" : ""))
   .join("")}</div></div>
 <div class="sliders">${Object.entries(limits)
   .map(
     ([k, [min, max]], i) =>
       `<label>${labs[i]}<output id="o-${k}"></output><input type="range" data-shock="${k}" min="${min}" max="${max}" step="${k === "rate" ? 25 : 1}" value="${state.shock[k]}"></label>`,
   )
   .join("")}</div>
 <p class="hint" id="exposure"></p></section>`;
}
function caseBrief() {
  if (!sites.some((site) => site.id === active)) return "";
  const source =
    active === "fr"
      ? L("ENGIE türbin ölçümleri", "ENGIE turbine readings")
      : L("NASA POWER verisiyle modellenmiş üretim", "Modeled output using NASA POWER data");
  return `<aside class="brief"><div><strong>${question(active, L)}</strong><p class="hint">${source}. ${L("Fiyat ve finansman varsayımsaldır.", "Illustrative price and debt terms.")}</p></div>${btn("options", L("Finansmanı incele", "Review financing"), "tiny", "arrow")}</aside>`;
}
function portfolio() {
  desk.innerHTML = `<div id="portfolio">${heading(L("Portföy stres testi", "Portfolio stress test"), btn("manage", L("Projelerim", "My projects"), "", "folder") + btn("xlsx", "Excel", "", "download") + btn("memo", L("Komite raporu", "Committee memo"), "primary", "doc"))}
 <div id="evidence"></div>${caseBrief()}<section class="hero">${lab.photo(state.assets.length===1?state.assets[0].kind:"hybrid")}<div id="signal" aria-live="polite"></div></section>
 <section id="decision"></section>
 ${controls()}
 <div class="utility"><span>${icon("shield",16)} ${L("Cihazda işlenir","Local processing")}</span>
 <div class="actions">
 ${btn("share",active==="own"?L("Örnek bağlantısı","Sample link"):L("Vakayı paylaş","Share case"),"plain","upload")}
 <button type="button" class="plain" data-hub="vault">${icon("shield",16)} ${L("Kasa","Vault")}</button>
 <button class="plain" data-w="projection">${L("25 yıllık analiz","25-year analysis")}${icon("arrow",16)}</button>
 </div></div>
 <div class="split"><section class="card ledger"><div class="section"><h2>${L("Proje şirketleri", "Project companies")}<span class="count">${state.assets.length}</span></h2>
 <div class="actions">${btn("mask", mask ? L("Adları göster", "Show names") : L("Gizle", "Mask names"), "plain")}${btn("add", L("Ekle", "Add"), "tiny", "add")}</div></div>
 <div id="rows"></div><p class="hint">${L("Rezerv, ödeme takvimi ve dağıtım koşulları için bir proje seçin.", "Select a project to inspect its debt schedule, reserves and distribution tests.")}</p>
 </section><section class="card gridcard"><h2>${L("Nakit açığı haritası", "Shortfall map")}</h2><p class="hint">${L("Borç sonrası açık veren tesis sayısı", "Projects with negative cash after debt")}</p><div id="heat"></div></section></div>
 <section class="card" id="holding"></section>
 <div class="section explore"><h2>${L("Santral simülatörü","Power plant simulator")}</h2>${btn("plants",L("Santraller","Power plants"),"tiny","arrow")}</div>
 ${lab.strip()}
 <div class="bridgeLinks"><a target="_blank" rel="noreferrer" href="https://virtens.com/${lang()==="tr"?"tr":"en"}/research#wattlas">VIRTENS Research ↗</a>
 ${btn("cases",L("Uluslararası vakalar","International cases"),"tiny","arrow")}
 ${btn("new",L("Yeni portföy","New portfolio"),"primary","add")}</div>
 <p class="fine">${icon("shield", 17)}${L("Ön değerlendirme. Test eşikleri, yasal temerrüt veya temettü kararı oluşturmaz. Yenilemeden önce kendi dosyanızı kaydedin.", "Screening only. Thresholds do not establish legal default or dividend permission. Save your private file before refreshing.")}</p></div>`;
  update();
}
function update() {
  hub.persist();
  const t = total(),
    s = state.shock;
  for (const k of Object.keys(limits)) {
    $("#o-" + k).textContent = (s[k] > 0 ? "+" : "") + s[k] + (k === "rate" ? "" : "%");
    const input = $('[data-shock="' + k + '"]');
    input.value = s[k];
    input.style.setProperty("--pct", (100 * (s[k] - Number(input.min))) / (input.max - input.min) + "%");
  }
  document
    .querySelectorAll("[data-act^=preset-]")
    .forEach((b) => b.classList.toggle("selected", same(b.dataset.act.slice(7))));
  const noFX = s.fx && !state.assets.some((a) => a.fx),
    noRate = s.rate && !state.assets.some((a) => a.floating);
  $("#exposure").textContent = [
    noFX ? L("Döviz payı girilmedi.", "No FX exposure entered.") : "",
    noRate ? L("Değişken faizli bakiye yok.", "No floating balance entered.") : "",
    L(
      "Fiyat yalnızca açık satışlara uygulanır. Faiz ve kur riskini proje kartında ayarlayın.",
      "Prices affect merchant sales. Set floating debt and FX exposure in each project.",
    ),
  ].join(" ");
  $("#evidence").innerHTML = mask?"":board.evidence(active,year,s);
  $("#decision").innerHTML=board.headline(t,active);
  $("#signal").innerHTML =
    `<div class="heroTag"><i></i>${L("Borç sonrası portföy nakdi", "Portfolio cash after debt")}</div>
 <div class="big">${cash(t.cash)}</div>
 <div class="herometrics">${metric("DSCR", ratio(t.dscr))}${metric(L("Kredi eşiği altında", "Below covenant"), t.breaches + " / " + t.rows.length)}${metric(L("Kısıtlı nakit", "Cash retained"), cash(t.retained))}</div>
 <div class="signalText">${icon("shield",16)}${L("Yıl içi ihtiyaç","Interim shortfall")} <strong>${cash(t.bridge)}</strong></div>`;
  $("#rows").innerHTML =
    `<div class="row hd"><span>${L("Proje", "Asset")}</span><span>DSCR</span><span>${L("Net nakit", "After debt")}</span><span>${L("Durum", "Status")}</span></div>` +
    t.rows
      .map(
        (r, i) =>
          `<button data-act="detail-${i}" class="row"><span class="identity"><img class="assetThumb" src="${picture(r.a.kind,true)}" width="54" height="42" alt=""><span>${esc(label(r.a, i))}<small>${mask ? "" : esc(r.a.country) + " "}${num(r.a.mw_ac, 2)} MW</small></span></span><strong>${ratio(r.dscr)}</strong><b class="${r.cash < 0 ? "neg" : ""}">${cash(r.cash)}</b>${pill(r.status)}${icon("right", 15)}</button>`,
      )
      .join("");
  const ps = [0, -10, -20, -30, -40],
    os = [0, -5, -10, -15, -20];
  $("#heat").innerHTML =
    `<div class="axes">${L("Üretim ↓  ·  Piyasa fiyatı →", "Output ↓  ·  Price →")}</div><div class="heat"><span></span>${ps.map((p) => `<span>${p}%</span>`).join("")}
 ${os
   .map(
     (o, i) =>
       `<span>${o}%</span>` +
       ps
         .map((p, j) => {
           const short = t.rows.filter(
             (r) =>
               r.a.net_mwh *
                 (1 + o / 100) *
                 ((r.a.ppa_price * r.a.ppa_pct) / 100 +
                   r.a.merchant_price * (1 + p / 100) * (1 - r.a.ppa_pct / 100)) -
                 r.costs -
                 r.debt <
               -1e-6,
           ).length;
           return `<button aria-label="${o}% / ${p}% · ${short}" aria-pressed="${s.output === o && s.price === p}" class="h${short === 0 ? 0 : short === t.rows.length ? 3 : short / t.rows.length <= 0.5 ? 1 : 2}" data-act="tile-${5 * i + j}">${short}</button>`;
         })
         .join(""),
   )
   .join("")}</div>`;
  $("#holding").innerHTML =
    `<div class="section"><h2>${icon("bank")}${L("Holding likiditesi", "Holding company liquidity")}</h2>${btn("hold", L("Varsayımlar", "Assumptions"), "tiny", "edit")}</div>
 <div class="hold">${metric(L("Dağıtım payı", "Dividend share"), cash(t.upstream))}${metric(L("Ortak desteği", "Sponsor funding"), cash(t.contribution))}${metric(L("Yıl içi ihtiyaç", "Interim shortfall"), cash(t.bridge))}${metric(L("Kapanış nakdi", "Closing cash"), cash(t.end))}</div>
 <p class="hint">${L("Pay oranları uygulanır. Destek ve holding giderleri, yıl sonu dağıtımından önce ödenir. Kapanış nakdi ek köprü finansmanı içermez.", "Ownership shares apply. Support and parent costs precede year-end distributions. Closing cash excludes new bridge funding.")}</p>${board.liquidity(t,state)}`;
}
function detail(i) {
  index = i;
  const r = annual(state.assets[i], state.shock),
    a = r.a;
  const title = esc(label(a, i));
  modal(
    title,
    `<div class="detailPhoto">${lab.photo(a.kind)}</div><div class="section">${pill(r.status)}<div class="actions">${btn("edit-" + i, L("Düzenle", "Edit"), "", "edit")}${btn("options", L("Teklifleri test et", "Test offers"), "primary", "arrow")}</div></div>
 <div class="duo">${metric("DSCR", ratio(r.dscr))}${metric(L("Borç sonrası", "After debt"), cash(r.cash))}</div>
 ${a.plan ? world.siteSummary(a.plan) : ""}
 <h3>${L("Sözleşme testleri", "Covenant tests")}</h3>
 ${pair(L("Kredi eşiği", "Covenant floor"), ratio(a.test))}${pair(L("Dağıtım eşiği", "Distribution floor"), ratio(a.lock))}
 ${pair(L("Kredi eşiğine kalan CFADS açığı", "CFADS gap to covenant"), cash(r.testGap))}
 ${pair(L("Dağıtım eşiğine kalan CFADS açığı", "CFADS gap to distribution"), cash(r.lockGap))}
 <p class="hint">${L("Sözleşme özkaynak katkısını CFADS’a bire bir eklemeye izin verirse ilk açık teorik düzeltme tutarıdır. Ödeme desteğiyle toplamayın. Rezerv kullanımı DSCR’yi değiştirmez.", "If the agreement permits a dollar-for-dollar CFADS cure, the first gap is the illustrative cure amount. Do not add it to payment support. Reserve draws do not change DSCR.")}</p>
 <h3>${L("Nakit akışı", "Cash waterfall")}</h3>
 ${pair(L("Satış · MWh", "Sales · MWh"), num(r.sales, 2))}${pair(L("Gelir", "Revenue"), cash(r.revenue, 2))}${pair(L("Nakit giderler", "Cash costs"), cash(r.costs, 2))}${pair("CFADS", cash(r.cfads, 2))}${pair(L("Yıllık borç servisi", "Debt service"), cash(r.debt, 2))}
 ${pair(L("Başabaş piyasa fiyatı / MWh", "Break-even spot / MWh"), price(r.servicePrice))}
 ${pair(L("Dağıtım için piyasa fiyatı / MWh", "Spot at distribution floor / MWh"), price(r.lockPrice))}
 <h3>${L("Borç ödeme rezervi ve dağıtım", "Debt service reserve & distribution")}</h3>
 ${pair(L("DSRA açılış / hedef", "Opening DSRA / target"), cash(a.dsra) + " / " + cash(r.target))}
 ${pair(L("Çekim / tamamlama", "Draws / replenishment"), cash(r.draw) + " / " + cash(r.recharge))}
 ${pair(L("Kapanış DSRA / eksik", "Ending DSRA / shortfall"), cash(r.restricted) + " / " + cash(r.shortReserve))}
 ${pair(L("Gereken özkaynak desteği", "Required sponsor cash"), cash(r.support, 2))}
 ${pair(L("İlk destek ayı", "First funding month"), r.firstNeed || "—")}
 ${pair(L("Dağıtıma kapalı nakit", "Restricted cash"), cash(r.retained))}
 ${pair(L("Dağıtılabilir nakit tahmini", "Potential distribution"), cash(r.dividend))}
 ${pair(L("Holding payı", "Parent receipt"), cash(r.upstream), "strong")}
 <p class="hint">${L("Varsayımsal ödeme desteği sonrası, testler ve rezerv hedefine göre yıl sonu dağıtımı. Diğer sözleşme şartlarını kontrol edin.", "Year-end distribution after assumed sponsor funding, subject to the modeled tests and reserve target. Check all other obligations.")}</p>
 <details><summary>${L("12 aylık ödeme takvimi", "12-month schedule")}</summary><div class="tablebox"><table><thead><tr>${[L("Ay", "Month"), "CFADS", L("Ödeme", "Service"), L("Çekim", "Draw"), L("Destek", "Funding"), "DSRA", L("Serbest", "Free")].map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${r.monthly.map((m, j) => `<tr><td>${j + 1}</td>${[m.flow, m.service, m.draw, m.support, m.restricted, m.free].map((v) => `<td>${num(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>
 ${state.assets.length > 1 ? btn("remove-" + i, L("Projeyi çıkar", "Remove project"), "danger", "clear") : ""}`,
  );
}
const input = (k, title, v, opts = "") =>
  `<label>${title}<input name="${k}" type="text" inputmode="decimal" required value="${esc(v)}" ${opts}></label>`;
const curSelect = () =>
  `<label>${L("Para birimi", "Currency")}<select id="currency">${currencies.map((c) => `<option ${c === state.currency ? "selected" : ""}>${c}</option>`).join("")}</select></label>`;
function form(i,seed) {
  const a = state.assets[i] || (seed && {...defaults,...seed}) || { ...defaults, net_mwh: "", ppa_pct: 0, ppa_price: 0, debt_service: 0 };
  modal(
    i < 0 ? L("Proje ekle", "Add project") : L("Projeyi düzenle", "Edit project"),
    `<form id="asset" data-i="${i}" autocomplete="off">
 <p class="hint">${L("Tek dönemin yıllık tutarları. Binlik ayırıcı kullanmayın.", "Annual amounts for a single period. Omit thousands separators.")} · ${(pending || state).currency}</p>
 <div class="fields"><label class="full">${L("Proje kodu veya adı", "Project alias or name")}<input name="project" required maxlength="75" value="${esc(a.project)}"></label>
 <label>${L("Ülke kodu", "Country code")}<input name="country" maxlength="2" placeholder="US" value="${esc(a.country)}"></label>
 <label>${L("Teknoloji", "Technology")}<select name="kind">${[...types,"other"].map(v=>`<option value="${v}" ${(a.kind||"other")===v?"selected":""}>${plantName(v,lang())}</option>`).join("")}</select></label>
 ${[
   ["mw_ac", L("Kurulu güç · MW AC", "Capacity · MW AC")],
   ["net_mwh", L("Net satış · MWh", "Net sales · MWh")],
   ["ppa_pct", L("Sabit fiyatlı pay · %", "Contracted share · %")],
   ["ppa_price", "PPA / MWh"],
   ["merchant_price", L("Piyasa fiyatı / MWh", "Captured price / MWh")],
   ["cash_costs", L("Nakit giderler", "Cash costs")],
   ["debt_service", L("Anapara ve faiz", "Principal + interest")],
   ["ownership", L("Holding payı · %", "Parent stake · %")],
   ["test", L("Kredi eşiği · ×", "Covenant DSCR · ×")],
   ["lock", L("Dağıtım eşiği · ×", "Distribution DSCR · ×")],
   ["reserve", L("Açılış serbest nakit", "Opening free cash")],
   ["dsra", L("Açılış DSRA", "Opening DSRA")],
   ["months", L("DSRA hedefi · ay", "DSRA target · months")],
   ["floating", L("Değişken faizli anapara", "Floating principal")],
   ["fx", L("Döviz borç servisi · %", "FX debt service · %")],
 ]
   .map(([k, v]) => input(k, v, a[k]))
   .join("")}
 <label>${L("Enlem · isteğe bağlı", "Latitude · optional")}<input name="lat" placeholder="37.90" value="${esc(a.lat)}"></label>
 <label>${L("Boylam · isteğe bağlı", "Longitude · optional")}<input name="lon" placeholder="32.42" value="${esc(a.lon)}"></label>
 ${input("term", L("Kalan kredi yılı", "Debt years remaining"), a.term || 12)}
 ${input("contractYears", L("Kalan PPA yılı", "PPA years remaining"), a.contractYears || 10)}
 <label class="full">${L("Aylık ödemeler · isteğe bağlı", "Monthly payments · optional")}<input name="schedule" placeholder="0;0;50000;…" value="${a.schedule?.join(";") || ""}"></label>
 <label class="full">${L("Aylık üretim payları · %", "Monthly production shares · %")}<input name="weights" placeholder="8;8;9;…" value="${a.profile?.map((v) => (v * 100).toFixed(7)).join(";") || ""}"></label>
 </div>
 <p class="hint">${L("Ocak–Aralık için noktalı virgülle ayrılmış 12 değer girin. Boşsa aylara eşit dağıtılır. Giderlere işletme, nakit vergi, bakım ve işletme sermayesini dahil edin. Eşikler örnektir.", "Enter 12 semicolon-separated values from January. Blank means equal allocation. Include operating costs, cash tax, maintenance and working capital. Thresholds are illustrative.")}</p>
 <button class="primary" type="submit">${L("Kaydet ve hesapla", "Save and calculate")}</button></form>`,
  );
}
function hold() {
  modal(
    L("Holding varsayımları", "Holding assumptions"),
    `<form id="parent" autocomplete="off"><div class="fields">${input("opening", L("Başlangıç nakdi", "Opening cash"), state.holding.opening)}${input("costs", L("Yıllık nakit çıkışı", "Annual outflows"), state.holding.costs)}</div>
 <p class="hint">${L("Holdingin kendi gider ve kredi ödemelerini girin. Her projeyi payı oranında desteklediğini varsayıyoruz.", "Include the parent's own costs and debt service. The parent funds each project in proportion to its stake.")}</p><button class="primary">${L("Uygula", "Apply")}</button></form>`,
  );
}
function manage() {
  const upload = (id, name, accept) =>
    `<label class="upload">${icon("upload")}${name}<input id="${id}" type="file" accept="${accept}"></label>`;
  modal(
    L("Projelerim", "My projects"),
    `<p class="privacy">${icon("shield", 21)}${L("Projeler bu sekmede hesaplanır. Özel kayıtlar için kasayı açın. İndirilen dosyalar şifresizdir.", "Projects run locally. Use Vault to save privately. Downloads are unencrypted.")}</p>
 <h3>${L("Kendi portföyüm", "Private portfolio")}</h3>
 <div class="actions">${own?.assets.length && active !== "own" ? btn("own", L("Portföyüme dön", "Resume my portfolio"), "primary", "folder") : ""}
 ${btn("new", L("Yeni portföy", "New portfolio"), "", "add")}${upload("restore", L("Kaydı aç", "Open session"), ".json")}</div>
 <h3>${esc(name())} · ${state.assets.length} ${L("proje", "assets")}</h3>
 <div class="actions">${btn("add", L("Ekle", "Add asset"), "", "add")}${btn("save", L("Portföy · JSON", "Save portfolio JSON"), "", "download")}${btn("demo", L("Örneği aç", "Load sample"))}</div>
 <h3>${L("Tablodan ekle", "Add from spreadsheet")}</h3><p class="hint">${L("Yalnızca yıllık değerler. Her proje ayrı satırda. Şablondaki örnekleri değiştirin. Mevcut listeye eklenir. DSRA, pay ve eşikleri proje kartından ayarlayın.", "Annual values only. Replace sample rows. Import appends to this list. Set reserves, ownership and thresholds on each project.")} · ${state.currency}</p>
 <div class="actions">${btn("template", L("Excel şablonu", "Excel template"))}${upload("bulk", "CSV / XLSX", ".csv,.xlsx")}</div>
 <p class="hint">${L("Farklı para birimi için yeni portföy açın. Kur dönüşümü yapılmaz.", "Start a new portfolio to choose another currency. No currency conversion.")}</p>`,
  );
}
function newPortfolio() {
  modal(
    L("Yeni portföy", "New portfolio"),
    `<p class="hint">${L("Bir para birimi ve ortak 12 aylık dönem kullanın. Faiz ve kur farkları yalnızca tanımladığınız risklere uygulanır.", "Use one currency and the same twelve months. Rate and FX changes affect only the exposures you enter.")}</p>${curSelect()}<div class="actions">${btn("first", L("İlk projeyi gir", "Enter first project"), "primary", "add")}${btn("bulkstart", L("Excel veya CSV", "Excel or CSV"), "", "upload")}</div>`,
  );
}
const dealInputs = new WeakMap();
function options() {
  const a = state.assets[index],
    r = annual(a, state.shock);
  const fixed = a.ppa_pct === 100,
    lev = r.debt > 0;
  const v = dealInputs.get(a) ?? termsFor(r);
  desk.innerHTML = `${heading(L("Finansman seçenekleri", "Deal analysis"), btn("portfolio", L("Portföye dön", "Back to portfolio")) + btn("dealsheet", L("Teklifler · Excel", "Offers · Excel"), "primary", "download"))}
 <section class="card pick"><label>${L("Proje şirketi", "Project company")}<select id="choose">${state.assets.map((x, i) => `<option value="${i}" ${i === index ? "selected" : ""}>${esc(label(x, i))}</option>`).join("")}</select></label>
 ${metric(L("Mevcut DSCR", "Current DSCR"), ratio(r.dscr))}${metric(L("Dağıtım eşiği", "Distribution floor"), ratio(a.lock))}${metric(L("Piyasa fiyatı", "Merchant price"), price(r.price) + " / MWh")}</section>
 <div class="deals"><div class="stack"><section class="card"><h2>${L("Ek sabit fiyatlı satış", "Incremental PPA")}</h2>
 <p class="hint">${L("Mevcut sözleşmenin koşulları korunur. Teklif yalnızca yeni hacme uygulanır.", "Existing contract terms stay fixed. The bid applies only to additional volume.")}</p>
 <div class="fields">${input("cover", L("Hedef toplam pay · %", "Total target share · %"), v.cover, fixed ? "disabled" : "")}${input("offer", L("Yeni fiyat / MWh", "New price / MWh"), v.offer, fixed ? "disabled" : "")}</div>
 <div id="ppaResult" aria-live="polite"></div>${fixed ? "" : btn("execute-ppa", L("Senaryoya uygula", "Apply to scenario"), "primary", "tick")}</section>
 ${
   lev
     ? `<section class="card"><h2>${L("Özkaynakla düzeltme", "Equity cure")}</h2>
 <p class="hint">${L("Kredi sözleşmesi izin veriyorsa, ödenen desteğin kabul edilen payını ve yeni katkı bütçesini girin.", "If permitted by the loan, enter the eligible share of support already paid and a budget for additional equity.")}</p>
 <div class="fields">${input("eligible", L("Sayılabilen destek · %", "Eligible support · %"), v.eligible)}${input("newCash", L("Ek katkı bütçesi", "New equity budget"), v.newCash)}</div>
 <div id="cureResult" aria-live="polite"></div></section>`
     : ""
 }</div>
 <section class="card"><h2>${L("Yeniden finansman", "Refinancing")}</h2>
 ${
   lev
     ? `<p class="hint">${L("Başlangıç tutarları örnek. Gerçek bakiyeyi ve kalan vadeyi girin.", "Illustrative inputs. Enter the actual outstanding principal and remaining term.")}</p>
 <div class="fields">${input("balance", L("Kalan anapara", "Balance"), v.balance)}${input("remaining", L("Kalan yıl", "Years left"), v.remaining)}${input("disc", L("İskonto · %", "Discount · %"), v.disc)}</div>
 ${[0, 1].map((i) => `<h4>${L("Teklif", "Offer")} ${"AB"[i]}</h4><div class="fields triple">${input("rate" + i, L("Faiz · %", "Rate · %"), v["rate" + i])}${input("term" + i, L("Yıl", "Years"), v["term" + i])}${input("fee" + i, L("Masraf", "Fee"), v["fee" + i])}</div>`).join("")}
 <div id="refiResult" aria-live="polite"></div><div class="actions">${[0, 1].map((i) => btn("execute-" + i, L("Kabul et · ", "Accept · ") + "AB"[i], "tiny", "tick")).join("")}</div>`
     : `<p class="hint">${L("Bu tesiste borç yok.", "This project is debt-free.")}</p>`
 }</section></div>
 <p class="fine">${L("Teklifleri ayrı incele. Onayladığın teklif tüm modlarda geçerli olur.", "Compare alternatives separately. A confirmed offer applies across all modes.")}</p>`;
  recalc();
}
function getDealInputs() {
  return Object.fromEntries(
    Array.from(document.querySelectorAll(".deals input"), (el) => [el.name, el.value]),
  );
}
function recalc() {
  const r = annual(state.assets[index], state.shock),
    a = r.a;
  const get = (k) => number($('[name="' + k + '"]').value);
  const bad = L("Girdileri kontrol edin.", "Check the inputs.");
  try {
    const q = quote(r, get("cover"), get("offer"));
    const floor = (t) => price(ceil(quote(r, get("cover"), get("offer"), t).floor));
    $("#ppaResult").innerHTML =
      `<div class="duo">${metric(L("Ek satış · MWh", "Additional MWh"), num(q.volume, 1))}${metric(L("Yeni DSCR", "New DSCR"), ratio(q.result.dscr))}</div>
 ${pair(L("Mevcut PPA payı", "Existing share"), num(a.ppa_pct, 2) + "%")}
 ${pair(L("Borç için taban fiyat", "Price to cover debt"), floor(1))}
 ${pair(L("Kredi eşiği için", "Price for covenant"), floor(a.test))}
 ${pair(L("Dağıtım için taban fiyat", "Price for distribution floor"), floor(a.lock), "strong")}
 ${pair(L("Bu fiyatta gereken toplam pay", "Total share needed at bid"), q.minShare == null ? L("Uygulanamaz", "Not feasible / N/A") : num(ceil(q.minShare), 2) + "%")}
 ${pair(L("Net gelir farkı", "Revenue change"), cash(q.delta))}
 ${pair(L("Borç sonrası nakit", "Cash after debt"), cash(q.result.cash))}
 ${pair(L("Holding net payı", "Net to parent"), cash(q.result.net))}
 <p class="hint">${L("Fiyatlar / MWh, yukarı yuvarlanır. Hedef pay mevcut pay ile %100 arasında olmalı. DSCR eşiği geçilse bile rezerv gerekliliği dağıtımı engelleyebilir.", "Prices per MWh round up to the next cent. Set a share between the current level and 100%. Reserve requirements may still block distributions.")}</p>`;
  } catch {
    $("#ppaResult").textContent = bad + " " + L("Hedef pay", "Target share") + " " + a.ppa_pct + "–100%";
  }
  if (!r.debt) return;
  try {
    const c = cure(r, get("eligible"), get("newCash"));
    $("#cureResult").innerHTML =
      `<div class="duo">${metric(L("Test sonrası DSCR", "Adjusted test DSCR"), ratio(c.ratio))}${metric(L("Kalan açık", "Remaining gap"), cash(c.remaining))}</div>
 ${pair(L("Ödeme desteği", "Payment support"), cash(r.support))}
 ${pair(L("Bunun kabul edilen kısmı", "Credited toward cure"), cash(c.credited))}
 ${pair(L("Gereken ek katkı", "Required new equity"), cash(c.extra))}
 ${pair(L("Bütçeden kullanılan", "Budget used"), cash(c.applied))}
 ${pair(L("Holdingin ek katkısı", "Additional parent share"), cash(c.parent), "strong")}
 <p class="hint">${L("Kredi eşiğine kadar bire bir CFADS düzeltmesi varsayılır. Dağıtım kısıtı, işletme DSCR’si ve portföy nakdi bu ayrı denemeyle değişmez.", "Assumes one-for-one CFADS credit up to the covenant only. This separate test leaves distribution restrictions, operating DSCR and portfolio cash unchanged.")}</p>`;
  } catch {
    $("#cureResult").textContent = bad + " 0–100%";
  }

  try {
    const results = refi(
      r,
      get("balance"),
      get("remaining"),
      get("disc"),
      [0, 1].map((i) => ({ years: get("term" + i), fee: get("fee" + i), rate: get("rate" + i) })),
    );
    $("#refiResult").innerHTML =
      `<div class="duo">${results.map((p, i) => metric("DSCR · " + "AB"[i], ratio(p.result.dscr), L("NBD farkı ", "NPV gain ") + cash(p.npv))).join("")}</div>
 ${results.map((p, i) => pair("AB"[i] + " · " + L("Yıllık ödeme", "Annual payment"), cash(p.service)) + pair(L("Yıllık tasarruf", "Annual saving"), cash(p.saving)) + pair(L("Toplam faiz", "Total interest"), cash(p.interest))).join("")}
 <p class="hint">${L("Mevcut stres ödemesi vade sonuna dek sabit. Alternatifler yerel sabit faizli eşit yıllık ödemelerdir. NBD farkı, eski ve yeni ödemelerin bugünkü değer farkından peşin masrafı düşer. Vergi etkisi hariç.", "Existing stressed service stays level to maturity. Offers use local fixed-rate annual annuities. NPV gain is the present value of old payments less new payments and upfront fees. Tax effects excluded.")}</p>`;
  } catch {
    $("#refiResult").textContent = bad + " " + L("Vade 1–50 yıl.", "Term 1–50 years.");
  }
}
function library() {
  desk.innerHTML = `${heading(L("Uluslararası vakalar", "International cases"), btn("demo", L("Üç projeli örnek", "Three-project demo"), "primary"))}
 <p class="intro">${L("Üretim verileri açık kaynaklardan gelir. Fiyatlar, finansman ve şebeke sınırları varsayımsaldır. Şirketlerin mali durumuna ilişkin bir tahmin içermez.", "Public inputs with illustrative prices, financing and grid limits. No company financials are inferred.")}</p>
 ${board.shelf()}<div class="gallery">${sites
   .map(({ id, name, country: code, plant: a, currency: cur }, i) => {
     const max = Math.max(...a.profile);
     return `<article class="card case"><div class="section"><span class="kind ${a.kind}">${icon(a.kind, 23)}</span>${band(country(code) + " · " + cur)}</div>
 <h2>${name}</h2><p>${question(id, L)}</p>
 <div class="bars" aria-label="${L("Aylık üretim", "Monthly energy")}">${a.profile.map((v, m) => `<i title="${m + 1} · ${num(a.net_mwh * v)} MWh" style="height:${(v / max) * 100}%"></i>`).join("")}</div>
 <div class="section"><b>${num(a.net_mwh, 1)} MWh</b><span>${num(a.mw_ac, 1)} MW AC</span></div>
 <p class="hint">${i ? L("NASA POWER tipik yılı · 2013–20, modellenmiş 10 MWp sabit GES", "NASA POWER typical year · 2013–20, modeled 10 MWp fixed PV") : L("ENGIE · 2015, 10 dakikalık ölçümlere 4 MW sınır", "ENGIE · 2015, 10-minute readings capped at 4 MW")}</p>
 ${btn("load-" + id, L("Vakayı incele", "Explore case"), "primary", "arrow")}</article>`;
   })
   .join("")}</div><div class="card source"><h2>${L("Veri ve yöntem", "Provenance")}</h2>
 <p>${L("Fransa için dört türbinin pozitif güç toplamı, eksikler sıfır ve türbin başına üst sınır 2.050 kW. 10 dakikalık aralıkta önce sınır uygulanır. Kurulu kapasite 8,2 MW. Diğer sahalarda NASA POWER saatlik ışınım ve sıcaklığıyla Wattlas Studio A tasarımının üretimi modellenir. Aylık paylar nakit takvimini belirler.", "France uses four turbine records, missing readings set to zero and power clipped to 0–2,050 kW each. A hypothetical 4 MW limit applies before aggregation. Elsewhere Wattlas Studio design A uses hourly NASA POWER solar resource and temperature. The monthly output shares drive the cash schedule.")}</p>
 <a href="https://github.com/NatLabRockies/OpenOA/tree/develop/examples/data" target="_blank" rel="noreferrer">ENGIE / OpenOA · 2019-10-09 · Licence Ouverte 2.0 ↗</a>
 <a href="https://power.larc.nasa.gov/" target="_blank" rel="noreferrer">NASA POWER · CERES / MERRA-2 ↗</a>
 <a href="investment/?lang=${lang()}#field" target="_blank" rel="noreferrer">${L("Fransa ölçümlerini karşılaştır", "Compare French metering intervals")} ↗</a></div>`;
}
function method() {
  const cards = [
    [
      L("Kapsam", "Scope"),
      L(
        "Tek para biriminde, ortak 12 aylık dönem. Her satırın bağımsız borçlanan bir proje şirketi olduğunu varsayıyoruz. Portföyün toplam nakdi şirketler arasında otomatik aktarılmaz. Örnek eşikleri kendi sözleşmenize göre değiştirin.",
        "One currency and one 12-month period. Each row represents a ring-fenced project company. Portfolio cash is never automatically shared between companies. Replace illustrative thresholds with your own agreement terms.",
      ),
    ],
    [
      L("Karşılama oranı", "Coverage"),
      L(
        "Teslim edilen enerjinin sözleşmeli kısmı sabit fiyatla, kalanı gerçekleşen piyasa fiyatıyla satılır. Fiyat şoku işaretli piyasa fiyatını çarpar. CFADS = gelir − borç öncesi nakit giderleri. DSCR = CFADS / yıllık anapara ve faiz. Portföy oranı toplamların bölümüdür. Kredi ve dağıtım testleri yıl sonundadır.",
        "Pay-as-produced PPA volumes earn a fixed price. Remaining exports earn the captured price. The shock multiplies the signed market price. CFADS equals revenue less pre-debt cash costs. DSCR divides CFADS by principal and interest. Portfolio coverage divides totals. Annual tests run at year-end.",
      ),
    ],
    [
      L("Rezerv ve destek", "Reserves & support"),
      L(
        "Giderler aylara eşit bölünür. Aylık üretim ve taksitler yoksa eşit paylar kullanılır. Serbest nakit önce giderleri ve borcu öder. DSRA yalnızca borç için çekilir. Kalan açık ortak nakdiyle kapanır. Fazla nakit önce rezervi tamamlar. Hedef = stres borç servisi × ay / 12.",
        "Costs are uniform. Energy and payments default to equal monthly shares. Free cash pays costs and service first. The debt service reserve account (DSRA) can cover service only. Sponsor funding meets the remaining gap. Surplus first restores the reserve to stressed annual service × months / 12.",
      ),
    ],
    [
      L("Dağıtım ve temerrüt", "Distribution & default"),
      L(
        "DSCR dağıtım eşiğinin altındaysa veya DSRA eksikse kalan nakit projede tutulur. Aksi halde serbest nakit yıl sonunda dağıtılabilir varsayılır. Kredi eşiği uyarısı hukuki temerrüt anlamına gelmez. Ortak desteği ve rezerv çekimi işletme CFADS’ına dahil edilmez.",
        "Cash stays in the project if DSCR is below the distribution floor or the reserve is underfunded. Otherwise year-end free cash is treated as potentially distributable. A breach flag cannot establish legal default. Funding and reserve draws do not increase operating CFADS.",
      ),
    ],
    [
      L("Finansman koşulları", "Financing terms"),
      L(
        "Değişken bakiye × baz puan / 10.000 ek faizdir. Kur şoku, ek faiz dahil ödemenin döviz payını etkiler. Girdi tutarları aynı para birimine önceden çevrilmelidir. Düzeltme hakkı, feragat, vergi etkisi ve dönem içi kredi koşulları ayrıca incelenmelidir.",
        "Incremental interest equals floating principal × basis points / 10,000. FX changes apply to the exposed share of service including incremental interest. Convert inputs beforehand. Review cure rights, waivers, taxes and intra-year tests separately.",
      ),
    ],
    [
      L("Veri güvenliği", "Data handling"),
      L(
        "Dosya ve proje hesapları bu sekmede çalışır. Kasa özel projeleri şifreleyerek kaydeder. Raporlar ve JSON şifresizdir. Maskeleme, proje adını raporlarda gizler. Oturum kaydı gerçek adları saklar. Ayrı teklif denemeleri oturum dosyasına eklenmez. Tanımlayıcı bilgileri paylaşmadan önce kontrol edin.",
        "This tab processes your files. Vault enables encrypted autosave for private projects. Reports and session files are unencrypted. Masking affects project labels in reports. JSON retains original names and excludes separate offer experiments. Review identifiers before sharing.",
      ),
    ],
  ];
  desk.innerHTML =
    heading(
      L("Hesaplama yöntemi", "Model guide"),
      btn("xlsx", L("Hesapları incele", "Inspect formulas"), "primary", "download"),
    ) +
    `<div class="gallery guide">${cards.map(([h, b], i) => `<article class="card">${band("0" + (i + 1))}<h2>${h}</h2><p>${b}</p></article>`).join("")}</div>`;
}
let pending = null;
function switchTo(k,shared,period=2019) {
  world.reset();
  if (active === "own") {
    own = state;
    own.masked = mask;
  }
  year=period;
  if (k === "own") state = own;
  else if (study(k)) state=buildStudy(study(k),year);
  else if (k === "demo") state = { ...fresh(), assets: initial() };
  else {
    const c = sites.find((x) => x.id === k);
    if (!c) return;
    state = { ...fresh(), assets: [{ ...c.plant }], currency: c.currency, shock: { ...presets.base } };
    if (k === "losangeles") state.shock.rate = 300;
    if (k === "capetown") state.shock.fx = 30;
  }
  if (shared && k!=="own") state.shock={...shared};
  index = k === "demo" ? 1 : 0;
  active = k;
  mask = k === "own" && !!state.masked;
  view = "portfolio";
  render(true);
}
function authorizeNew() {
  return (
    !own?.assets.length ||
    confirm(
      L(
        "Kaydedilmemiş özel portföy değiştirilecek. Devam edilsin mi?",
        "Replace the current private portfolio, including unsaved changes?",
      ),
    )
  );
}
function takeOver(next) {
  if (!authorizeNew()) return false;
  world.reset();
  own = state = next;
  active = "own";
  index = 0;
  mask = !!next.masked;
  return true;
}
function replaceAssets(assets) {
  world.invalidate();
  if (pending) return takeOver({ ...pending, assets });
  if (active !== "own") return takeOver({ ...state, assets, illustrative: true, masked: mask });
  state.assets = assets;
  return true;
}
function reportInputs() {
  return {
    study: !mask && study(active),
    year,
    t: total(),
    s: state.shock,
    holding: state.holding,
    currency: state.currency,
    title: mask ? "VIRTENS" : name(),
    labels: state.assets.map(label),
    L,
    num,
    cash,
    ratio,
    risk,
    illustrative: active !== "own" || state.illustrative,
  };
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  e.preventDefault();
  const [k, id] = b.dataset.act.split("-"),
    i = Number(id);
  if (Object.hasOwn(titles(), k)) {
    sheet.close();
    view = k;
    render(true);
    return;
  }
  const navigate = () => {
    sheet.close();
    view = "portfolio";
    render(true);
  };
  switch (k) {
    case "year":
      switchTo(active, state.shock, i);
      break;
    case "decision":
      index=i;
      if(!dealInputs.has(state.assets[i]) && active==="demo" && i===1){
        dealInputs.set(state.assets[i], {...termsFor(total().rows[i]),offer:70});
      }
      view="options";
      render(true);
      break;
    case "share": {
      const link=shareLink(location.href,lang(),active,state.shock,year,sites.map(c=>c.id));
      modal(L("Vakayı paylaş","Share case"),`<p>${active==="own"?L("Yalnızca kurgusal örnek paylaşılır. Özel verileriniz bağlantıda yer almaz.","Only the fictional demo is shared. Private data is excluded."):L("Yalnızca açık vaka ve stres ayarları paylaşılır.","Only the public case and stress settings are shared.")}</p>
        <input readonly id="publicLink" aria-label="URL" dir="ltr" value="${esc(link)}">
        <div class="actions">${btn("copy",L("Bağlantıyı kopyala","Copy link"),"primary")}</div>`);
      break;
    }
    case "copy": {
      const link=$("#publicLink");
      link.select();
      try {
        await navigator.clipboard.writeText(link.value);
        b.textContent=L("Kopyalandı","Copied");
      } catch { $("#error").textContent=L("Seçili metni kopyalayın.","Copy the selected text."); }
      break;
    }
    case "install":
      await installGuide(L,modal);
      break;
    case "lang":
      hub.languages();
      break;
    case "close":
      sheet.close();
      break;
    case "preset":
      world.invalidate();
      state.shock = { ...presets[id] };
      update();
      break;
    case "tile":
      world.invalidate();
      state.shock.price = -(i % 5) * 10;
      state.shock.output = -Math.floor(i / 5) * 5;
      update();
      $('[data-act="tile-' + i + '"]').focus({ preventScroll: true });
      break;
    case "mask":
      mask = !mask;
      if (view === "world") {
        render();
        break;
      }
      update();
      b.textContent = mask ? L("Adları göster", "Show names") : L("Gizle", "Mask names");
      break;
    case "detail":
      detail(i);
      break;
    case "hold":
      hold();
      break;
    case "manage":
      manage();
      break;
    case "new":
      newPortfolio();
      break;
    case "first":
    case "bulkstart": {
      pending = { ...fresh(), shock: { ...presets.base }, currency: $("#currency").value };
      if (k === "first") form(-1);
      else
        modal(
          L("Portföy yükle", "Import portfolio"),
          `<p class="hint">${L("Yıllık değerler", "Annual inputs")} · ${pending.currency} · 1–100 SPV</p><div class="actions">${btn("template", L("Excel şablonu", "Excel template"))}<label class="upload">CSV / XLSX<input type="file" id="bulk" accept=".csv,.xlsx"></label></div>`,
        );
      break;
    }
    case "add":
      pending = null;
      form(-1);
      break;
    case "edit":
      pending = null;
      form(i);
      break;
    case "remove":
      if (
        state.assets.length > 1 &&
        confirm(L("Projeyi çıkarmak istiyor musunuz?", "Remove this project?"))
      ) {
        if (replaceAssets(state.assets.filter((_, j) => i !== j))) {
          index = 0;
          navigate();
        }
      }
      break;
    case "template":
      excel("VIRTENS-annual-" + (pending || state).currency, { Assets: [columns, ...demo] });
      break;
    case "save":
      if (
        mask &&
        !confirm(
          L(
            "Portföy dosyası gerçek proje adlarını içerir. İndirilsin mi?",
            "Portfolio JSON includes real project names. Download it?",
          ),
        )
      )
        break;
      saveFile("VIRTENS-private.json", saveState(state), "application/json");
      break;
    case "demo":
    case "own":
      sheet.close();
      switchTo(k);
      break;
    case "load":
      switchTo(id);
      break;
    case "execute": {
      try {
        const r = total().rows[index],
          v = Object.fromEntries(Object.entries(getDealInputs()).map(([k, v]) => [k, number(v)]));
        if (state.world?.distressed) throw Error("closed");
        let next,
          fee = 0;
        if (id === "ppa") {
          const q = quote(r, v.cover, v.offer);
          if (!(q.volume > 0)) throw Error("quote");
          next = { ...q.result.a, contractYears: r.a.ppa_pct ? r.a.contractYears || 10 : 10 };
        } else {
          const loan = refi(r, v.balance, v.remaining, v.disc, [
            { rate: v["rate" + id], fee: v["fee" + id], years: v["term" + id] },
          ])[0];
          next = { ...loan.result.a, term: loan.years };
          fee = (loan.fee * r.a.ownership) / 100;
          if (fee > state.holding.opening) {
            toast(L("Masraf için holding nakdi yetersiz.", "Insufficient parent cash for fees."));
            break;
          }
        }
        const warning =
          id === "ppa"
            ? L(
                "Yeni fiyat, mevcut satışlarla harmanlanır. Vade (yıl) ",
                "New price blends with existing offtake. Term in years ",
              ) + next.contractYears
            : L("Peşin masraf ", "Upfront fee ") + cash(fee);
        if (!confirm(warning + " · " + L("Tüm modlara uygula?", "Apply in all modes?"))) break;
        const selected = index;
        const assets = state.assets.slice();
        assets[index] = project(next);
        if (!replaceAssets(assets)) break;
        state.holding = { ...state.holding, opening: state.holding.opening - fee };
        index = selected;
        view = "portfolio";
        render(true);
      } catch {
        toast(L("Teklif koşullarını kontrol et.", "Check offer terms."));
      }
      break;
    }
    case "dealsheet": {
      try {
        const values = Object.fromEntries(Object.entries(getDealInputs()).map(([k, v]) => [k, number(v)]));
        const report = reportInputs(),
          r = report.t.rows[index];
        report.deal = { index, values, ...compareOffers(r, values) };
        saveFile(
          "VIRTENS-Offers-" + state.currency + ".xlsx",
          workbook(report),
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
      } catch {
        toast(L("Teklif girdilerini kontrol edin.", "Check all offer inputs."));
      }
      break;
    }
    case "xlsx":
      saveFile(
        "VIRTENS-Energy-Finance-" + state.currency + ".xlsx",
        workbook(reportInputs()),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      break;
    case "memo":
      b.disabled = true;
      try {
        saveFile("VIRTENS-IC-" + state.currency + ".pdf", await memo(reportInputs()), "application/pdf");
      } catch {
        toast(L("PDF oluşturulamadı.", "Could not create PDF."));
      } finally {
        b.disabled = false;
      }
      break;
  }
});
sheet.addEventListener("close", () => {
  // A confirmation can synchronously replace the sheet before the close event fires.
  if (sheet.open) return;
  pending = null;
  sheet.innerHTML = "";
});
sheet.addEventListener("submit", (e) => {
  e.preventDefault();
  if (world.submit(e)) return;
  try {
    const f = Object.fromEntries(new FormData(e.target));
    if (e.target.id === "parent") {
      const opening = number(f.opening),
        costs = number(f.costs);
      if (opening < 0 || costs < 0) throw Error("range");
      world.invalidate();
      state.holding = { opening, costs };
    } else {
      const i = Number(e.target.dataset.i),
        next = (pending || state).assets.slice();
      if (f.lat.trim() || f.lon.trim()) {
        f.lat = number(f.lat);
        f.lon = number(f.lon);
      } else {
        delete f.lat;
        delete f.lon;
      }
      f.term = number(f.term);
      f.contractYears = number(f.contractYears);
      if (f.term < 1 || f.contractYears < 1) throw Error("terms");
      if (i >= 0 && next[i].plan) f.plan = next[i].plan;
      if (f.weights) f.profile = f.weights.split(";").map((x) => number(x) / 100);
      if (i < 0) next.push(f);
      else next[i] = f;
      const assets = validateProjects(next);
      if (!replaceAssets(assets)) return;
      index = i < 0 ? assets.length - 1 : i;
    }
    sheet.close();
    view = "portfolio";
    render(true);
  } catch (ex) {
    err(ex);
  }
});
sheet.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 3 * 1024 ** 2) throw Error("count");
    if (e.target.id === "restore") {
      const next = restoreState(await file.text(), currencies);
      if (!e.target.isConnected || !takeOver(next)) return;
    } else {
      const txt = /\.xlsx$/i.test(file.name) ? annualSheet(await file.arrayBuffer()) : await file.text();
      if (!e.target.isConnected) return;
      const assets = validateProjects([...(pending || state).assets, ...readFleet(txt)]);
      if (!replaceAssets(assets)) return;
      index = 0;
    }
    view = "portfolio";
    sheet.close();
    render(true);
  } catch (ex) {
    if (e.target.isConnected) err(ex);
  } finally {
    e.target.value = "";
  }
});
desk.addEventListener("input", (e) => {
  const k = e.target.dataset.shock;
  if (k) {
    world.invalidate();
    state.shock[k] = +e.target.value;
    update();
  } else if (view === "options" && e.target.name) {
    dealInputs.set(state.assets[index], getDealInputs());
    recalc();
  }
});
desk.addEventListener("change", (e) => {
  if (e.target.id === "choose") {
    index = +e.target.value;
    options();
  }
});
const hub = createHub({
  get: () => ({ s: state, private: active === "own" }),
  accept(next) {
    if (!takeOver(next)) return false;
    view = "portfolio";
    queueMicrotask(() => render(true));
    return true;
  },
  leave() {
    own = pending = null;
    active = "demo";
    state = { ...fresh(), assets: initial() };
    index = 1;
    mask = false;
    view = "portfolio";
    sheet.replaceChildren();
    toast("");
    world.reset();
    render(true);
  },
  L,
  lang,
  modal,
  toast,
  num,
  choose(k) {
    language = locale(k);
    try {
      localStorage.setItem("wattlas.language", language);
    } catch {}
    render();
  },
});
const world = createWorld({
  hub,
  get: () => ({ s: state, mask, title: name(), demo: active === "demo" }),
  commit(next, i) {
    if (active !== "own" && !authorizeNew()) return false;
    if (active !== "own" && !next.world?.company) next.illustrative = true;
    active = "own";
    own = state = next;
    index = Math.min(i, state.assets.length - 1);
    return true;
  },
  go(v, scroll = true) {
    view = v;
    render(scroll);
  },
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
});
function route() {
  const id=location.hash.slice(1);
  const q=new URLSearchParams(location.search);
  const shock=readStress(q.get("stress"));
  if(types.includes(id)){lab.set(id);view="plants";render(true)}
  else if(study(id) || sites.some(c=>c.id===id))switchTo(id,shock,q.get("year")==="2018"?2018:2019);
  else if(id==="bergama")switchTo("demo",shock);
  else {
    if(modes.includes(id))world.setMode(id);
    view=modes.includes(id)||q.has("match")?"world":Object.hasOwn(titles(),id)?id:"portfolio";
    render(true);
    if(id==="privacy")hub.privacy();
  }
}
window.addEventListener("hashchange",route);
route();
world.invite(params.get("match"));
installFinance();
