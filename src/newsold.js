// --- Eski kayıtlardaki tek dilli haberler ---
// 15 Aralık 2026'dan önceki kayıtlarda haber yalnızca yazıldığı dilde saklanırdı (n.t). Haber bandı (ui/ticker.js) böyle bir
// haberi ilk gösterişte bilinen şablonlarla öbür dile çevirir ve n.tr/n.en yazar. Tanınmayan haber (ör. olay kartı seçimi:
// seçenek adı karta göre değişir) yazıldığı dilde kalır ve n.x ile işaretlenir.
// Şablon: {Xn} olduğu gibi, {F} sayı (ondalık/binlik ayırıcı), {$} para (fmt$), {M} piyasa, {K} teknoloji, {C} şehir, {Y} ülke,
// {P} yer adı (placeName), {D} tarih, {S} mevsim, {N} mevsim notu, {R} gerçek dünya haberi, {W} hidroloji metni, {H} tatil,
// {L} unvan, {O} lig oyuncusu. Metinler kaynaklarındaki şablonların aynısı (sim, rivals, grid, yekdem, daytype, yeka, league, news).
import { both } from "./i18n.js";
import { REG, TECH } from "./config.js";
import { placeName, cityName, countryName, cityTr, countryTr } from "./world.js";
import { fmtDate, seasonOf, SEASON_P, AY_TR, AY_EN } from "./calendar.js";
import { REAL_NEWS } from "./data/realnews.js";
import { hydText } from "./hydro.js";
import { FIXED, FIXED_EN, BAY } from "./daytype.js";
import { TITLES } from "./profile.js";

const RULES=[
  ["Gerçek dünyadan ({D1}): {R1}","From the real world ({D1}): {R1}"],
  ["{S1} geldi. {N1}","{S1} has arrived. {N1}"],
  ["Hidroloji {X1}: {W1}","Hydrology {X1}: {W1}"],
  ["Fırtına uyarısı: {P1} için saat {X1}:00 civarı {X2} m/s rüzgâr bekleniyor, türbinler durabilir.","Storm warning: winds of {X2} m/s expected {P1} around {X1}:00; turbines may stop."],
  ["Kar uyarısı: {P1} için kar bekleniyor, paneller örtülebilir.","Snow warning: snow expected {P1}; panels may get covered."],
  // 15 Aralık 2026 öncesi İngilizce metin ("expected at near …"): yalnızca İngilizceden Türkçeye
  ["Fırtına uyarısı: {P1} için saat {X1}:00 civarı {X2} m/s rüzgâr bekleniyor, türbinler durabilir.","Storm warning: winds of {X2} m/s expected at {P1} around {X1}:00; turbines may stop."],
  ["Kar uyarısı: {P1} için kar bekleniyor, paneller örtülebilir.","Snow warning: snow expected at {P1}; panels may get covered."],
  ["{M1} piyasasında rekor: saat {X1}:00 için {X2} $/MWh.","Record in the {M1} market: {X2} $/MWh for {X1}:00."],
  ["{M1} piyasasında fiyat eksiye indi ({X1}): üreten para öder. GES ve RES bu saatlerde üretmez; batarya ve elektrolizör şebekeden elektrik alırken para kazanır.",
    "The price in the {M1} market went negative ({X1}): generators pay to produce. Solar and wind plants do not generate in these hours; batteries and electrolysers earn money while drawing power from the grid."],
  ["{M1} piyasasında öğle fiyatı yine eksiye iniyor ({X1}): güneş ve rüzgâr arzı talebi aşıyor.","The midday price in the {M1} market is going negative again ({X1}): solar and wind supply exceeds demand."],
  ["{M1} piyasasında öğle fiyatı sıfıra iniyor: güneş arzı talebi aşıyor.","The midday price in the {M1} market is dropping to zero: solar supply exceeds demand."],
  ["{X1}, {C1} yakınında ({Y1}) {X2} MW {K1} inşaatına başladı.","{X1} started building a {X2} MW {K1} plant near {C1} ({Y1})."],
  ["{X1}: {C1} yakınındaki {X2} MW {K1} devreye girdi.","{X1}: the {X2} MW {K1} plant near {C1} is now online."],
  ["{X1}, {C1} sahasını {X2} MW'a büyüttü.","{X1} expanded its {C1} site to {X2} MW."],
  ["Bağlantı kapasitesi {X1}: Türkiye'de yeni RES ve GES için {X2} MW serbest kontenjanın var ({X3} Eylül'e kadar). Fazlası için sahaya aynı güçte batarya kur ya da YEKA'ya gir.",
    "Grid connection capacity {X1}: you have a free connection quota of {X2} MW for new wind and solar in Türkiye (until {X3} September). For more, build a battery of the same capacity on the site or enter YEKA."],
  ["Bağlantı kapasitesi {X1}: serbest kontenjan kapandı ({X2} MW kullandın). Yıl sonuna kadar Türkiye'de yeni RES ve GES ancak depolamalı ya da YEKA ile kurulur.",
    "Grid connection capacity {X1}: the free quota has closed (you used {X2} MW). Until the end of the year, new wind and solar in Türkiye can only be built with storage or through YEKA."],
  ["YEKDEM {X1}: Türkiye'deki 1 sahan yıl boyunca {F1} $/MWh sabit fiyattan satıyor.","YEKDEM {X1}: your site in Türkiye sells at a fixed {F1} $/MWh all year."],
  ["YEKDEM {X1}: Türkiye'deki {X2} sahan yıl boyunca {F1} $/MWh sabit fiyattan satıyor.","YEKDEM {X1}: your {X2} sites in Türkiye sell at a fixed {F1} $/MWh all year."],
  ["YEKDEM {X1} başvuruları 30 Kasım'a kadar: Türkiye'deki 1 sahan için saha panelinden karar ver (sabit {F1} $/MWh ya da piyasa fiyatı).",
    "YEKDEM {X1} applications are open until 30 November: decide for your site in Türkiye in the site panel (fixed {F1} $/MWh or the market price)."],
  ["YEKDEM {X1} başvuruları 30 Kasım'a kadar: Türkiye'deki {X2} sahan için saha panelinden karar ver (sabit {F1} $/MWh ya da piyasa fiyatı).",
    "YEKDEM {X1} applications are open until 30 November: decide for your {X2} sites in Türkiye in the site panel (fixed {F1} $/MWh or the market price)."],
  ["{H1}: Türkiye'de talep düşük, gündüz fiyatları birkaç gün sıfıra yakın.","{H1}: demand is low in Türkiye, daytime prices close to zero for a few days."],
  ["{H1}: Türkiye'de talep düşük, gündüz fiyatları hafta sonu gibi düşük.","{H1}: demand is low in Türkiye, daytime prices as low as at a weekend."],
  ["{X1}: yarışmayı kazandın ({X2} bin €/MW). {X3} MW'lık sahanın izni hazır.","{X1}: you won the tender ({X2} thousand €/MW). The permit for the {X3} MW site is ready."],
  ["{X1}: yarışmayı {X2} bin €/MW katkı payıyla bir rakip kazandı.","{X1}: a rival won the tender with a contribution fee of {X2} thousand €/MW."],
  ["{O1} lige katıldı ({X1} MW).","{O1} joined the league ({X1} MW)."],
  ["{O1} {X1} MW kurulu güce ulaştı.","{O1} reached {X1} MW of installed capacity."],
  ["{O1} portföy değerini {$1}'a çıkardı.","{O1} raised their portfolio value to {$1}."],
  ["{O1} {$1} hedefine ulaştı!","{O1} reached the {$1} goal!"],
  ['{O1} artık "{L1}".','{O1} is now "{L1}".']
];

const TOK=/\{([A-Z$])(\d)\}/g;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
function compile(tpl){const names=[];let re="^",last=0;
  for(const m of tpl.matchAll(TOK)){re+=esc(tpl.slice(last,m.index))+"(.+?)";names.push(m[1]+m[2]);last=m.index+m[0].length;}
  return {re:new RegExp(re+esc(tpl.slice(last))+"$"),names};}
let C=null;
const compiled=()=>C||(C=RULES.map(([tr,en])=>({tr,en,a:compile(tr),b:compile(en)})));

// iki dilli ad listesinde ara: [{tr,en}] → öbür dildeki ad
const pairOf=(list,v,toEN)=>{const p=list.find(x=>(toEN?x.tr:x.en)===v);return p?(toEN?p.en:p.tr):null;};
const swapSep=s=>s.replace(/[.,]/g,c=>c==="."?",":".");
let L=null;
function lists(){if(L)return L;
  L={M:Object.keys(REG).map(k=>both(()=>REG[k].n)),K:Object.keys(TECH).map(k=>both(()=>TECH[k].n)),
    S:[3,6,9,0].map(m=>both(()=>seasonOf(new Date(Date.UTC(2026,m,15))).n)),
    N:Object.keys(SEASON_P[0]).map(k=>({tr:SEASON_P[0][k],en:SEASON_P[1][k]})),
    R:REAL_NEWS.map(n=>({tr:n.t,en:n.en||n.t})),
    H:[...Object.keys(FIXED).map(k=>({tr:FIXED[k],en:FIXED_EN[k]||FIXED[k]})),...Object.values(BAY).map(b=>both(()=>b.n))],
    T:TITLES.map(t=>both(()=>t[1])),O:[{tr:"Bir oyuncu",en:"A player"}]};
  return L;}
function place(v,toEN){
  const m=toEN?v.match(/^(.+?) (açıkları|yakını)(?:(?: \((.+)\))|(?:, (.+)))?$/):v.match(/^(off|near) (.+?)(?:(?: \((.+)\))|(?:, (.+)))?$/);
  if(!m)return null;
  const sea=toEN?m[2]==="açıkları":m[1]==="off",ci=toEN?m[1]:m[2],co=m[3]||m[4];
  const t=toEN?{city:ci,country:co||ci,sea}:{city:cityTr(ci),country:co?countryTr(co):cityTr(ci),sea};
  const b=both(()=>placeName(t));return toEN?b.en:b.tr;}
function conv(type,v,toEN,p){const l=lists();
  switch(type){
    case "X":return v;
    case "F":return swapSep(v);
    case "$":return swapSep(v).replace(toEN?/ b\$$/:/ k\$$/,toEN?" k$":" b$");
    case "M":case "K":case "S":case "N":case "R":case "H":return pairOf(l[type],v,toEN);
    case "L":return pairOf(l.T,v,toEN);
    case "O":return pairOf(l.O,v,toEN)??v;
    case "C":return toEN?both(()=>cityName(v)).en:cityTr(v);
    case "Y":return toEN?both(()=>countryName(v)).en:countryTr(v);
    case "P":return place(v,toEN);
    case "D":{const m=v.match(/^(\d{1,2}) (\S+) (\d{4})$/);if(!m)return null;const i=(toEN?AY_TR:AY_EN).indexOf(m[2]);
      return i<0?null:both(()=>fmtDate(new Date(Date.UTC(+m[3],i,+m[1]))))[toEN?"en":"tr"];}
    case "W":{const y=+p.X1;if(!y)return null;const b=both(()=>hydText(y)?.t);return (toEN?b.tr:b.en)===v?(toEN?b.en:b.tr):null;}
  }
  return null;}

// tek dilli haber metni → {tr,en} (tanınmazsa null)
export function oldNews(t){
  if(typeof t!=="string")return null;
  for(const r of compiled())for(const toEN of [true,false]){
    const src=toEN?r.a:r.b,m=t.match(src.re);if(!m)continue;
    const p={};src.names.forEach((n,i)=>p[n]=m[i+1]);
    const out={};let ok=true;
    for(const n of src.names){const v=conv(n[0],p[n],toEN,p);if(v==null){ok=false;break;}out[n]=v;}
    if(!ok)continue;
    const other=(toEN?r.en:r.tr).replace(TOK,(_,a,b)=>out[a+b]);
    return toEN?{tr:t,en:other}:{tr:other,en:t};
  }
  return null;}
// haberi yerinde iki dilli yap (n.tr/n.en); tanınmazsa n.x=1 (bir daha denenmez)
export function fixOldNews(n){
  if(!n||n.tr!=null||n.en!=null||n.x)return n;
  let r=null;try{r=oldNews(n.t);}catch(e){r=null;}
  if(r){n.tr=r.tr;n.en=r.en;}else n.x=1;
  return n;}
