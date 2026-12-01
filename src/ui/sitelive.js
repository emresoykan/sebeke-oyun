// --- Yakında saha sınırı ve canlı üretim (Apple haritası ve MapLibre ortak) ---
// Sınır, 40 MW'lık bir sahanın kabaca kapladığı alandır: sitemodel.js'te tam dolu RES dizilimi (8 türbin, iki sıra)
// ~1,6 × 0,7 km, 40 MW GES ~0,7 km kare tutar. Boş sahada bu varsayılan dikdörtgen çizilir; tesis görüntüsü daha
// genişse sınır onu içine alacak kadar büyür.
import { LOC, T } from "../i18n.js";
import { S, D } from "../state.js";
import { SITE_LIMIT, BLOCK } from "../config.js";
import { LIVE } from "../sim.js";
import { cityOf } from "../world.js";

export const BND=[-900,900,-500,500]; // doğu en az/en çok, kuzey en az/en çok (metre, saha koordinatına göre)
export function bndOf(img){
  const [e0,e1,n0,n1]=BND;if(!img)return BND;
  return [Math.min(e0,img.east[0]-40),Math.max(e1,img.east[1]+40),Math.min(n0,img.north[0]-40),Math.max(n1,img.north[1]+40)];
}
export const occText=(mw,cap=SITE_LIMIT)=>`${mw}/${cap} MW • ${mw?(mw<cap?T(`${cap-mw} MW boş`,`${cap-mw} MW free`):T("dolu","full")):T("boş saha","empty site")}`;
const f1=v=>v.toLocaleString(LOC,{maximumFractionDigits:1,minimumFractionDigits:v>0&&v<10?1:0});
// Son oyun saatinde sahanın ürettiği güç ve ortalama satış fiyatı (sim.js LIVE); santral yoksa boş metin
export function liveText(id){
  if(!S.plants.some(p=>p.t===id))return "";
  const o=LIVE[id];
  if(!o||Math.abs(o.mw)<0.05){const t=S.sites[id],M=t&&D[t.mreg],h=(S.hour+23)%24;return M?T(`Şu an üretim yok • piyasa ${Math.round(M.price[h])} $/MWh`,`No generation right now • market ${Math.round(M.price[h])} $/MWh`):T("Şu an üretim yok","No generation right now");}
  if(o.mw<0)return T(`Şarj ediyor ${f1(-o.mw)} MW • ${Math.round(o.r/o.mw)} $/MWh`,`Charging ${f1(-o.mw)} MW • ${Math.round(o.r/o.mw)} $/MWh`);
  return T(`Şu an ${f1(o.mw)} MW üretiyor • ${Math.round(o.r/o.mw)} $/MWh`,`Generating ${f1(o.mw)} MW now • ${Math.round(o.r/o.mw)} $/MWh`);
}
// Haritadaki işaret (iki harita ortak): üstteki kutuda sahanın son oyun saatindeki gücü (şarj eden batarya eksi),
// altta çalışan/toplam ünite (5 MW'lık blok). İkisi de aynı saatin simülasyonundan (sim.js LIVE): o saatte üreten, şarj/deşarj
// eden ya da elektrik çeken santralin blokları çalışıyor, arızalı ya da duran santralinkiler durmuş sayılır
export function powerText(id){
  if(!S.plants.some(p=>p.t===id))return "";
  const v=(LIVE[id]&&LIVE[id].mw)||0;return `${Math.abs(v)<0.05?"0":f1(v)} MW`;
}
export function unitsOf(id){
  let tot=0;for(const p of S.plants)if(p.t===id)tot+=Math.max(1,Math.round(p.mw/BLOCK));
  return {run:Math.min(tot,(LIVE[id]&&LIVE[id].u)||0),tot};
}
// sahadaki teknolojiler, kurulu güce göre büyükten küçüğe (aynı teknolojinin ekipman kademeleri toplanır): işaretin ana
// simgesi en büyüğü, hibrit sahada köşedeki rozet ikincisi
export function techMix(id){
  const m={};for(const p of S.plants)if(p.t===id)m[p.k]=(m[p.k]||0)+p.mw;
  return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,mw])=>({k,mw}));
}
// işaretin altındaki kısa ad: en yakın şehir (denizde "… açıkları")
export const shortName=o=>{const c=cityOf(o);return o.sea?T(`${o.city} açıkları`,`off ${c}`):c||"";};
// Batarya şarj çubuğu (plantStatus().batt: soc 0–1, chg şarj, dis deşarj): canlı kutuda metnin altında; yoksa boş
export function battHtml(b){
  if(!b)return "";const p=Math.round(b.soc*100),s=b.down?T("arızalı","broken down"):b.chg?T("şarj oluyor","charging"):b.dis?T("deşarj ediyor","discharging"):T("beklemede","idle");
  return `<span class="mk-batt ${b.chg?"chg":b.dis?"dis":""}" role="img" aria-label="${T(`Batarya yüzde ${p} dolu, ${s}`,`Battery ${p} percent full, ${s}`)}"><i style="width:${p}%"></i></span><small class="mk-battl">${T(`Batarya %${p} • ${s}`,`Battery ${p}% • ${s}`)}</small>`;
}
// düz harita (MapLibre) için yazı biçimi
export const battText=b=>{if(!b)return "";const p=Math.round(b.soc*100);return ` • 🔋 ${T("%"+p,p+"%")}${b.chg?" ↑":b.dis?" ↓":""}`;};
