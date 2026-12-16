// --- Durum ---
// S: kalıcı oyun durumu (localStorage), D: günlük simülasyon verisi (kaydedilmez).
// ES modül bağlamaları dışarıdan yeniden atanamadığı için atamalar setS/setD ile yapılır.
// S.sites: satın alınan sahalar (id -> konum, arazi bilgisi, izin durumu); S.sel: seçili nokta {id, lat, lon}.
import { SAVE_KEY, REG, MARKETS, START_MONEY, START_TOPUP, GELIR_K, FIT } from "./config.js";
import { CAPEX_YEAR, ECON_YEAR, rescaleLoan } from "./loans.js";
import { describe, placeName } from "./world.js";
import { landTR, coastKmTR, nearestValid, SHORE_KM } from "./coasttr.js";
import { renderLog } from "./ui/hud.js";
import { freshStats } from "./profile.js";
import { dec, T } from "./i18n.js";

export let S, D={};
export function setS(v){S=v;}
export function setD(v){D=v;}

// Türkçe şehir adı düzeltmeleri: eski ad -> yeni ad (Baicheng satırı aslında Baise, Wuzhong satırı Suzhou)
const CITY_RENAME={"Bükreș":"Bükreş","Yaș":"Yaş","Baicheng":"Baise","Wuzhong":"Suzhou"};
export function fresh(){const m={};MARKETS.forEach(k=>m[k]=REG[k].s0);return{mktV:3,money:START_MONEY,topup1:1,dayNo:1,hour:0,sites:{},nextId:1,plants:[],mSolar:m,hist:[],last:null,log:[],won:false,sel:{id:null,lat:38.6,lon:33.3},stats:freshStats(),ach:[],mi:0,evDone:0,evCool:0,evHist:[],mods:[],debt:0,tut:3,resV:3,coastV:1,loans:[],mv:4,ms:0,ob:{},econV:1};}
export function load(){try{const r=localStorage.getItem(SAVE_KEY);if(r){const o=JSON.parse(r);if(o&&o.plants&&o.sites)return migrate(o);}}catch(e){}return fresh();}
// Ekipman ve profil öncesi kayıtlar: santraller standart kademe sayılır, istatistikler sıfırdan başlar
// (görev numarası boş bırakılır; main.js tamamlanmış görevleri ödülsüz geçer)
// Başlangıç nakdi artırılmadan önceki kayıtlara fark bir kez eklenir
function migrate(o){o.plants.forEach(p=>{if(!p.q)p.q="std";});if(!o.topup1){o.money+=START_TOPUP;o.topup1=1;}if(!o.stats)o.stats=freshStats();if(!o.ach)o.ach=[];if(!o.mods)o.mods=[];if(o.debt==null)o.debt=0;if(!o.loans)o.loans=[];if(o.tut==null)o.tut=Object.keys(o.sites).length?3:0;
  // kaynak modeli v2 (NASA POWER verisi): eski kayıtlardaki sahaların güneş/rüzgâr puanları bir kez yeniden hesaplanır
  if((o.resV||1)<2){Object.values(o.sites).forEach(t=>{const d=describe(t.lat,t.lon);if(!t.sea)t.solar=d.solar;if(d.wind!=null)t.wind=d.wind;});
    if(Object.keys(o.sites).length)o.log=[T(`Gün ${o.dayNo}: Güneş ve rüzgâr kaynakları gerçek iklim verisine (NASA POWER) göre güncellendi; sahalarının puanları değişmiş olabilir.`,`Day ${o.dayNo}: Solar and wind resources were updated to real climate data (NASA POWER); your sites' ratings may have changed.`),...(o.log||[])].slice(0,8);}
  // rüzgâr modeli v3 (güç eğrisi ve TEİAŞ / ENTSO-E 2025 kalibrasyonu): sahaların rüzgâr puanı bir kez yeniden hesaplanır
  if((o.resV||1)<3){const v2=(o.resV||1)===2;Object.values(o.sites).forEach(t=>{const d=describe(t.lat,t.lon);if(d.wind!=null)t.wind=d.wind;if(d.a3)t.a3=d.a3;});
    if(v2&&Object.keys(o.sites).length)o.log=[T(`Gün ${o.dayNo}: Rüzgâr üretimi gerçek filo verisine (TEİAŞ, ENTSO-E 2025) göre kalibre edildi; sahalarının rüzgâr değerleri değişmiş olabilir.`,`Day ${o.dayNo}: Wind generation was calibrated to real fleet data (TEİAŞ, ENTSO-E 2025); your sites' wind values may have changed.`),...(o.log||[])].slice(0,8);}
  // şehir adı düzeltmesi (scripts/build_geo.py TR_FIX): eski kayıtlarda yanlış ya da Rumence ș'li Türkçe ad; ad değişmeyince bir şey yapmaz
  Object.values(o.sites).forEach(t=>{const n=CITY_RENAME[t.city];if(n)t.city=n;});
  // görev zinciri v2 (tutorial.js): eğitim 8 göreve çıktı. Eski görev numarası yeni zincire çevrilir; tamamlanmış
  // eğitim adımları ödülsüz işaretlenir (ödül tekrar alınmaz)
  if((o.mv||1)<2){const m=o.mi;if(m!=null)o.mi=m<=0?0:m===1?2:m<=3?3:m+4;o.ob=o.ob||{};
    if(Object.keys(o.sites).length)Object.assign(o.ob,{pick:1,g:1});
    if(o.plants.length)Object.assign(o.ob,{tech:1,prod:1,sale:1,repReady:1,rep:1,card:1});o.mv=2;}
  // görev zinciri v3: eğitimden sonra "İlk kredili bloğunu kur" eklendi (9. sıra); alım garantisi yalnızca yeni projelere
  if(o.mv<3){if(o.mi!=null&&o.mi>=9)o.mi++;if(o.plants.length)o.fitDone=1;o.mv=3;}
  // 4: portföy görevleri (500 b$, 1 M$; eski 15. ve 18. sıra) kademeli hedeflere taşındı (config.js MILESTONES); sıra kayar
  if(o.mv<4){if(o.mi!=null)o.mi-=(o.mi>15?1:0)+(o.mi>18?1:0);o.mv=4;}
  // kıyı v1 (coasttr.js): Türkiye çevresinde ayrıntılı kıyı. Kaba kıyı yüzünden yanlış tarafta (denizdeki saha karada,
  // karadaki saha denizde) ya da kıyı şeridinde kalan sahalar en yakın uygun noktaya bir kez taşınır; rakip sahaları da
  if((o.coastV||0)<1){const moved=[];
    Object.values(o.sites).forEach(t=>{const l=landTR(t.lon,t.lat);if(l===null)return;
      if(l===!t.sea&&coastKmTR(t.lon,t.lat,SHORE_KM+1)>=SHORE_KM)return;const n=nearestValid(t.lon,t.lat,!!t.sea);if(!n)return;
      t.lat=n.lat;t.lon=n.lon;delete t.slope;if(t.sea){const k=coastKmTR(n.lon,n.lat);if(k!=null&&k!==Infinity)t.coastKm=+k.toFixed(1);}
      moved.push(`${placeName(t)} ${dec(n.km,2)} km`);});
    if(o.rivals)Object.values(o.rivals).forEach(r=>(r.sites||[]).forEach(s=>{const l=landTR(s.lon,s.lat);if(l===null)return;
      if(l&&coastKmTR(s.lon,s.lat,SHORE_KM+1)>=SHORE_KM)return;const n=nearestValid(s.lon,s.lat,false);if(n){s.lat=n.lat;s.lon=n.lon;}}));
    if(moved.length)o.log=[T(`Gün ${o.dayNo}: Türkiye kıyıları ayrıntılı kıyı verisine geçti; yanlış tarafta ya da kıyı şeridinde kalan sahaların taşındı: ${moved.join(", ")}.`,`Day ${o.dayNo}: Türkiye's coastline switched to detailed coast data; your sites on the wrong side or on the shoreline were moved: ${moved.join(", ")}.`),...(o.log||[])].slice(0,8);
    o.coastV=1;}
  // piyasa v1 (11.11.2026): İspanya ve Portekiz Avrupa'dan ayrılıp İberya piyasası (I) oldu (gerçekte de ortak fiyat bölgesi,
  // MIBEL). Bu ülkelerdeki ve kıyılarındaki sahalar, santraller ve rakip sahaları bir kez taşınır; yeni piyasanın güneş
  // doygunluğu başlangıç değerinden başlar
  if(o.mSolar)MARKETS.forEach(k=>{if(o.mSolar[k]==null)o.mSolar[k]=REG[k].s0;});
  if((o.mktV||0)<1){const isI=(lat,lon)=>{const d=describe(lat,lon);return !!d&&d.mreg==="I";};let n=0;
    Object.values(o.sites).forEach(t=>{if(t.mreg==="E"&&isI(t.lat,t.lon)){t.mreg="I";if(t.reg==="E")t.reg="I";n++;}});
    o.plants.forEach(p=>{const t=o.sites[p.t];if(t&&t.mreg==="I"&&p.m==="E")p.m="I";});
    if(o.rivals)Object.values(o.rivals).forEach(r=>(r.sites||[]).forEach(s=>{if(s.mreg==="E"&&isI(s.lat,s.lon))s.mreg="I";}));
    if(n)o.log=[T(`Gün ${o.dayNo}: İspanya ve Portekiz ayrı bir piyasa oldu (İberya); bu ülkelerdeki ${n} sahan artık İberya fiyatından satar.`,`Day ${o.dayNo}: Spain and Portugal became a separate market (Iberia); your ${n===1?"site":`${n} sites`} in these countries now ${n===1?"sells":"sell"} at the Iberian price.`),...(o.log||[])].slice(0,8);
    o.mktV=1;}
  // piyasa v2 (12.11.2026): Fransa (R), İtalya (L) ve İskandinavya (K) Avrupa'dan ayrıldı. Bu ülkelerdeki ve kıyılarındaki
  // sahalar, santraller ve rakip sahaları bir kez taşınır
  if(o.mktV<2){const NEW=new Set(["R","L","K"]),to=(lat,lon)=>{const d=describe(lat,lon);return d&&NEW.has(d.mreg)?d.mreg:null;};const n={R:0,L:0,K:0};
    Object.values(o.sites).forEach(t=>{if(t.mreg!=="E")return;const m=to(t.lat,t.lon);if(m){t.mreg=m;if(t.reg==="E")t.reg=m;n[m]++;}});
    o.plants.forEach(p=>{const t=o.sites[p.t];if(t&&NEW.has(t.mreg)&&p.m==="E")p.m=t.mreg;});
    if(o.rivals)Object.values(o.rivals).forEach(r=>(r.sites||[]).forEach(s=>{if(s.mreg!=="E")return;const m=to(s.lat,s.lon);if(m)s.mreg=m;}));
    const msg=[["R","Fransa","France"],["L","İtalya","Italy"],["K","İskandinavya","Scandinavia"]].filter(([k])=>n[k]).map(([k,nm,en])=>T(`${nm}'da ${n[k]}`,`${n[k]} in ${en}`)).join(", ");
    if(msg)o.log=[T(`Gün ${o.dayNo}: Fransa, İtalya ve İskandinavya ayrı piyasalar oldu; ${msg} sahan artık o piyasanın fiyatından satar.`,`Day ${o.dayNo}: France, Italy and Scandinavia became separate markets; your sites (${msg}) now sell at that market's price.`),...(o.log||[])].slice(0,8);
    o.mktV=2;}
  // piyasa v3 (12.11.2026): İskandinavya'nın kara rüzgâr katsayısı İsveç filosuna göre ayarlandı (world.js LAND_K.K); bu
  // piyasadaki kara sahalarının rüzgâr puanı bir kez yeniden hesaplanır
  if(o.mktV<3){let n=0;Object.values(o.sites).forEach(t=>{if(t.mreg!=="K"||t.sea)return;const d=describe(t.lat,t.lon);if(d&&d.wind!=null&&d.wind!==t.wind){t.wind=d.wind;n++;}});
    if(n)o.log=[T(`Gün ${o.dayNo}: İskandinavya'da rüzgâr üretimi gerçek filo verisine (İsveç, ENTSO-E 2025) göre ayarlandı; ${n} sahanın rüzgâr değeri arttı.`,`Day ${o.dayNo}: Wind generation in Scandinavia was adjusted to real fleet data (Sweden, ENTSO-E 2025); the wind value of ${n===1?"1 site":`${n} sites`} went up.`),...(o.log||[])].slice(0,8);
    o.mktV=3;}
  // ekonomi v1 (15.12.2026): gelir çarpanı (balance.js GELIR_K): bir oyun günü 1,75 günlük üretim ve gelir, ekonomik yıl
  // ~5,8 yerine ~3,3 oyun günü. Ekonomik yılla ölçülen kalan süreler (fark sözleşmesi, piyasa primi, hidrojen desteği, YEKA)
  // aynı sayıda ekonomik yıl kalacak şekilde kısalır, krediler yeni faiz ve vadeye çevrilir (kalan anapara aynı); ilk projenin
  // alım garantisi yeni kurala geçer (kurulumdan itibaren 10 ekonomik yıl; eskisi 5 yıl)
  if((o.econV||0)<1){const d=o.dayNo,f=GELIR_K,rs=u=>u>=d?d+Math.round((u-d)/f):u;let n=0,fit=0;
    o.plants.forEach(p=>{for(const k of ["cfd","eeg","h2s"])if(p[k]&&p[k].until!=null){p[k].until=rs(p[k].until);n++;}});
    Object.values(o.sites).forEach(t=>{
      if(t.fit){const from=t.fit.from??t.fit.until-Math.round(5*CAPEX_YEAR);t.fit={p:t.fit.p,from,until:from+Math.round(FIT.years*ECON_YEAR)};n++;if(t.fit.until>=d)fit=1;}
      if(t.yeka){t.yeka.from=rs(t.yeka.from);t.yeka.until=rs(t.yeka.until);n++;}});
    (o.loans||[]).forEach(x=>{rescaleLoan(x,f);n++;});
    if(o.nh)o.nh=o.nh.map(v=>v*f); // son 7 günün neti (görev ödülü) yeni ölçekte
    if(n||o.plants.length)o.log=[T(`Gün ${d}: Oyun temposu değişti: bir oyun günü artık ${dec(f,2)} günlük üretim ve gelir sayılıyor. Destek ve kredi süreleri yeni ölçeğe çevrildi${fit?`; ilk projenin alım garantisi ${FIT.years} ekonomik yıla uzadı`:""}.`,`Day ${d}: The game pace changed: one game day now counts as ${dec(f,2)} days of generation and revenue. Support and loan terms were converted to the new scale${fit?`; your first project's feed-in tariff was extended to ${FIT.years} economic years`:""}.`),...(o.log||[])].slice(0,8);
    o.econV=1;}
  o.resV=3;return o;}
let frozen=false;
// Kayıt dosyası yüklenirken sayfa yenilenene kadar mevcut durum kaydın üzerine yazılmaz
export function freezeSave(){frozen=true;}
export function save(){if(frozen)return;try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));}catch(e){}}
export function addLog(msg){S.log.unshift(T("Gün ","Day ")+S.dayNo+": "+msg);S.log=S.log.slice(0,8);renderLog();}

// Seçili noktanın bilgisi: satın alınmış sahaysa kayıtlı bilgi, değilse anlık hesap (önbellekli)
let cacheKey=null, cacheVal=null;
// yerleşim alanı verisi geç yüklenince seçili noktanın bilgisi yeniden hesaplanır
export function clearSelCache(){cacheKey=null;}
export function selSite(){
  const s=S.sel;if(s.id&&S.sites[s.id])return S.sites[s.id];
  const k=s.lat.toFixed(4)+","+s.lon.toFixed(4);if(k!==cacheKey){cacheKey=k;cacheVal=describe(s.lat,s.lon);}return cacheVal;
}
