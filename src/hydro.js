// --- Hidrolojik yıl (Türkiye) ---
// Gerçekte: HES üretimi yıldan yıla yağışa ve kara göre büyük oynar (TEİAŞ: kapasite faktörü 2015–2025 arasında %20 ile %36).
// Yağışlı yılda bol su, talebin düşük, güneşin güçlü olduğu ilkbaharda fiyatı sıfıra yaklaştırır: 2026 Nisan–Mayıs PTF
// ortalaması 20,7 ve 13,0 $/MWh, HES üretimi 2025'in %58–59 üstünde (EPİAŞ, TEİAŞ). Kurak yılda açığı gaz kapatır; fiyat
// etkisi küçük kalır (2024 ve 2025 ilkbaharı). Yazın ve sonbaharda fazla su fiyatı az etkiler.
// Oyunda: her takvim yılının bir su endeksi var (w, config.js HYDRO). Bilinen gerçek yıllar HYDRO.known; sonraki her yıl
// 1 Ocak'ta TEİAŞ 2015–2025 yıllarından biri rastgele seçilerek belirlenir. Bu yüzden ertesi yılın YEKDEM kararı (30 Kasım)
// hidroloji bilinmeden verilir. Türkiye piyasasında saatlik fiyattan aylık ağırlıkla depth × (w − 1) düşülür (kurak yılda
// dry payıyla eklenir; sıfırın altına inmez); Türkiye'deki HES'lerin su bütçesi w ile çarpılır.
// Saatlik dağılım: yağışlı yılda fazla su gece ve öğle saatlerinin fiyatını düşürür, akşam zirvesinde (19–21) fiyatı yine gaz
// ve barajlı HES belirler. 2026 Mart–Haziran'da TL fiyat geceleri 2025'e göre ~1.150–2.900 TL/MWh düştü, saat 20'de yalnızca
// 210–1.055 (EPİAŞ). Oyunda yağışlı yılın terimi saatlik ağırlıkla (HYDRO.hr) çarpılır; kurak yılda bütün saatlere eşit.
import { S, addLog } from "./state.js";
import { CAL } from "./calendar.js";
import { HYDRO } from "./config.js";
import { rnd } from "./utils.js";
import { news } from "./news.js";
import { mktOn } from "./country.js";
import { T } from "./i18n.js";

const yearNow=()=>CAL.date.getUTCFullYear();
const HIST=Object.entries(HYDRO.hist).map(([y,w])=>({y:+y,w}));
const pct=w=>Math.round(Math.abs(w-1)*100);

// yılın su endeksi: bilinen gerçek yıl, kayıtta duran ya da (yılı gelmişse) şimdi seçilen geçmiş yıl
export function hydOf(y=yearNow()){
  const H=S.hyd||(S.hyd={});if(H[y])return H[y];
  if(HYDRO.known[y]!=null)return H[y]={w:HYDRO.known[y],real:1};
  if(y>yearNow())return null; // gelecek yıl henüz belli değil
  const h=HIST[Math.floor(rnd()*HIST.length)];return H[y]={w:h.w,ref:h.y};
}
export const hydW=(y=yearNow())=>{const h=hydOf(y);return h?h.w:1;};
// sınıf: kurak, normal, yağışlı, çok yağışlı. n Türkçe kalır (hydOdds ve panel.js anahtar olarak kullanır), e İngilizce ad
export function hydClass(w){
  return w<0.9?{k:"dry",n:"kurak",e:"dry",i:"🏜️"}:w<=1.1?{k:"norm",n:"normal",e:"normal",i:"💧"}:w<1.25?{k:"wet",n:"yağışlı",e:"wet",i:"🌧️"}:{k:"vwet",n:"çok yağışlı",e:"very wet",i:"🌊"};
}
// geçmiş yılların sınıf dağılımı (panel: ertesi yılın riski için)
export function hydOdds(){const c={};HIST.forEach(h=>{const n=hydClass(h.w).n;c[n]=(c[n]||0)+1;});return {c,n:HIST.length,first:HIST[0].y,last:HIST[HIST.length-1].y};}

// Türkiye piyasasında h saatinin fiyatından düşülecek tutar ($/MWh, piyasa çarpanından önce; eksi ise fiyat artar).
// h verilmezse saatlik ağırlık 1 (en etkili saat)
export function hydShift(d=CAL.date,h=null){
  const w=hydW(d.getUTCFullYear()),x=w-1,b=HYDRO.depth*HYDRO.mon[d.getUTCMonth()];
  return x<0?b*x*HYDRO.dry:b*x*(h==null?1:HYDRO.hr[h]);
}
// Türkiye'deki HES'lerin su bütçesi çarpanı
export const hydVol=()=>hydW();

// kısa açıklama (haber, panel)
export function hydText(y=yearNow()){
  const h=hydOf(y);if(!h)return null;const c=hydClass(h.w);
  const vol=h.w>=1?T(`ortalamanın %${pct(h.w)} üstünde`,`${pct(h.w)}% above average`):T(`ortalamanın %${pct(h.w)} altında`,`${pct(h.w)}% below average`);
  const src=h.real?T("gerçek yıl, TEİAŞ","real year, TEİAŞ"):T(`${h.ref} gibi`,`like ${h.ref}`);
  const eff=c.k==="dry"?T("ilkbahar fiyatları biraz yüksek","spring prices slightly higher"):c.k==="norm"?T("fiyatlara etkisi küçük","little effect on prices"):T("ilkbaharda Türkiye'de fiyatlar düşük, öğle ve gece saatleri sıfıra yakın; akşam zirvesi yüksek kalır","in spring, prices in Türkiye are low, with midday and night hours close to zero; the evening peak stays high");
  return {c,t:T(`${c.n} bir yıl (${src}). HES'lere ${vol} su gelir; ${eff}.`,`a ${c.e} year (${src}). Hydro inflows are ${vol}; ${eff}.`)};
}

// Gün başı (sim.js newDay): oyunun başında ve her yeni takvim yılında yılın hidrolojisi haber olur. Haber yalnızca Türkiye'de
// sahası olana (ya da henüz hiç sahası olmayana) çıkar; olmayana, yıl içinde Türkiye'de saha açınca. Yılın su endeksi her
// durumda ilk gün başında seçilir (rastgelelik sırası değişmez)
export function hydDay(){
  const y=yearNow();if(S.hydY===y)return;
  const x=hydText(y);if(!mktOn("T"))return;S.hydY=y;if(!x)return;
  news(x.c.i,()=>{const z=hydText(y);return T(`Hidroloji ${y}: ${z.t}`,`Hydrology ${y}: ${z.t}`);});addLog(T(`Hidroloji ${y}: ${x.t}`,`Hydrology ${y}: ${x.t}`));
}
