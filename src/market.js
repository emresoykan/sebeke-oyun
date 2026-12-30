// --- Gün öncesi piyasası (GÖP) ve dengesizlik ---
// Gün başında her santral için o günün saatlik üretim tahmini yapılır. Tahmin gerçek üretimden sapar: hata rüzgârda
// güç eğrisinin dik bölgesinde (5-11 m/s) ve fırtınada, güneşte parçalı bulutlu havada büyür ve saatler arasında
// ilişkilidir. Oyuncu tahmini, teklif oranını, tahmin servisini ve bataryanın görevini GÖP masasında seçer; santraller
// teklif ettikleri miktarı (taahhüt) GÖP fiyatından satar. Gerçekleşen üretim taahhütten saparsa fark dengesizlik
// fiyatından kapanır: eksik üretim için PTF'nin %35 fazlası ödenir, fazla üretim PTF'nin %30 altından satılır.
// (Gerçek piyasada dengesizlik fiyatı PTF ile SMF'den türetilir; oran oyun dengesi için temsilîdir.)
import { variableMWh, imbalance } from "./economy.js";
import { S, D } from "./state.js";
import { fillRes } from "./world.js";
import { clamp, gauss, shape } from "./utils.js";
import { eqOf } from "./equipment.js";
import { factor, salePrice } from "./mods.js";
import { siteWx } from "./wxsite.js";
import { sunRel, sunRelRaw, powerCurve } from "./weather.js";
import { CAL, noonAmp } from "./calendar.js";
import { spec } from "./profile.js";
import { PV_GAIN, PV_K, CSP } from "./config.js";
import { T } from "./i18n.js";

export const K_SHORT=0.35, K_SURP=0.30;
export const RENEW=["ges","res","off","flo","mar","fpv","spv"];
// Güneş paneli (öğle fiyatı sıfırsa kısılır, GÖP'te o saat teklif edilmez)
export const PV=["ges","fpv","spv"];
export const FC_FEE=4; // premium tahmin servisi: yenilenebilir MW başına günlük ücret ($)
export const deskDefaults=()=>({ratio:1,fc:"std",batt:"arb",auto:false});

// Bir santralin o saatteki gerçek üretimi (MWh), hava ve olay etkileriyle; tahmin ve tick aynı formülü kullanır
export function production(p,h){
  if(p.down)return {e:0,w:siteWx(S.sites[p.t],h)};
  return productionAt(S.sites[p.t],p,h);
}
export function productionAt(t,p,h){
  const q=eqOf(p),of=factor("out",t.mreg,p.k,h),w=siteWx(t,h);
  if(PV.includes(p.k))return {e:variableMWh(p.mw,(t.solar||0)*shape(h)*noonAmp(t.lat,CAL.decl)*sunRel(w,w.base)*PV_K*(t.snowDays>0?0.25:1)*(PV_GAIN[p.k]||1),q.perf,of,false),w};
  if(p.k==="res"||p.k==="off"||p.k==="flo")return {e:variableMWh(p.mw,powerCurve(w.hub),q.perf,of,true),w,v:w.hub};
  if(p.k==="mar"){const m=marine(t,h,w);return {e:p.mw*clamp((m.tide+m.wave)*q.perf*of,0,1),w,tide:m.tide,wave:m.wave};}
  return {e:0,w};
}
// Deniz enerjisi: gelgit akıntısı günde iki kez güçlenip durulur (12,42 saatlik döngü, kıyıya göre faz farkı); hesaplanabilir
// olduğu için tahmini kolaydır. Dalga dönüştürücü rüzgârla büyüyen dalgadan üretir ve havaya bağlıdır.
export function marine(t,h,w){
  fillRes(t);const hr=S.dayNo*24+h,ph=(t.lon/360)*12.42;
  const tide=0.6*t.tide*Math.abs(Math.sin(Math.PI*(hr+ph)/6.21)),wave=0.25*clamp((w.hub-4)/14,0,1)**1.4;
  return {tide,wave};
}
// CSP: heliostat alanının o saatte topladığı ısının elektrik karşılığı (MWh). Güneş çarpanı CSP.sm: alan türbin gücünün
// sm katı ısı toplar. Yoğunlaştırıcı yalnızca doğrudan ışınımı kullanır; bulut ve pus onu küresel ışınımdan hızlı düşürür
// (sunRel^1,5: temsilî). CSP güneş çarpanı (CSP.sm) hava modelinin ham açıklığıyla ayarlandığı için yerel düzeltme yok (sunRelRaw)
export function cspHeat(p,h){
  const t=S.sites[p.t],w=siteWx(t,h);
  return p.mw*CSP.sm*(t.solar||0)*shape(h)*noonAmp(t.lat,CAL.decl)*sunRelRaw(w,w.base)**1.5*eqOf(p).perf*factor("out",t.mreg,p.k,h);
}
// Saatlik tahmin hatası belirsizliği (σ, oran): rüzgârda güç eğrisinin dik bölgesi ve fırtına, güneşte parçalı bulut
function sigma(p,w,h){
  if(PV.includes(p.k))return 0.05+0.55*w.c*(1-w.c);
  if(p.k==="mar"){const m=marine(S.sites[p.t],h,w);return 0.04+0.3*m.wave/Math.max(0.05,m.tide+m.wave);}
  const v=w.hub;return 0.12+(v>4.5&&v<11.5?0.16:0.05)+0.25*w.storm;
}

// tahmin hatasının genlik çarpanı: premium servis yarıya, tüccar uzmanlığı %35 azaltır
const fcK=(desk=S.desk)=>(desk.fc==="pre"?0.5:1)*(spec()==="trd"?0.65:1);
export const hasRenew=()=>S.plants.some(p=>RENEW.includes(p.k)&&p.fc);

// Gün başı: her yenilenebilir santral için gerçek üretim (gizli), tahmin ve belirsizlik; ardından teklif
export function dayAhead(){
  if(!S.desk)S.desk=deskDefaults();
  D.unc={};
  S.plants.forEach(p=>{
    if(!RENEW.includes(p.k))return;
    // hatanın şekli (ilişkili gürültü) gün başında bir kez çekilir; tahmin servisi yalnızca genliğini değiştirir
    p.fz=[];let z=0;for(let h=0;h<24;h++){z=0.75*z+0.66*gauss();p.fz.push(z);}
    p.sg=[];for(let h=0;h<24;h++)p.sg.push(sigma(p,production(p,h).w,h)*(0.75+0.5*h/23));
  });
  applyDesk();
}
// Teklif ayarlarını uygula: tahmin = gerçek × (1 + hata), taahhüt = tahmin × teklif oranı (sıfır fiyatlı GES saatleri hariç)
function plantBid(p,desk,k,from){
  const fc=p.fc?.slice()??Array(24).fill(0),cm=p.cm?.slice()??Array(24).fill(0);
  const m=S.sites[p.t].mreg;
  for(let h=from;h<24;h++){
    const e=production(p,h).e;
    fc[h]=clamp(e*(1+k*p.sg[h]*p.fz[h]),0,p.mw);
    const sp=salePrice(m,p.k,h,D[m].price[h]);
    cm[h]=sp<0||(PV.includes(p.k)&&sp<=0)?0:fc[h]*desk.ratio;
  }
  return {fc,cm};
}
export function applyDesk(from=0){
  const k=fcK();
  S.plants.forEach(p=>{
    if(!RENEW.includes(p.k)){p.fc=p.cm=null;return;}
    if(!p.fz)return; // Gün ortasında kurulan santralin henüz taahhüdü yok.
    Object.assign(p,plantBid(p,S.desk,k,from));
  });
}
// Taslak yalnızca önizleme içindir. Onaylanana kadar kayıt ve saatlik uzlaştırma değişmez.
export function deskSummary(draft,from=0){
  const fc=Array(24).fill(0),cm=Array(24).fill(0),band=Array(24).fill(0),pw=Array(24).fill(0);let rev=0,mw=0,su=0,n=0;
  const k=fcK(draft);
  S.plants.forEach(p=>{if(!RENEW.includes(p.k)||!p.fc)return;mw+=p.mw;const t=S.sites[p.t],M=D[t.mreg];
    const bid=draft&&p.fz?plantBid(p,draft,k,from):p;
    for(let h=0;h<24;h++){fc[h]+=bid.fc[h];cm[h]+=bid.cm[h];band[h]+=bid.fc[h]*p.sg[h]*k;pw[h]+=p.mw*M.price[h];
      rev+=bid.cm[h]*salePrice(t.mreg,p.k,h,M.price[h]);if(bid.fc[h]>0.05){su+=p.sg[h]*k;n++;}}});
  // fiyat: santrallerin kurulu gücüyle ağırlıklı ortalama piyasa fiyatı
  const price=pw.map(v=>mw?v/mw:0);
  return {fc,cm,band,price,rev,mw,unc:n?su/n:0,fee:Math.round(mw*FC_FEE)};
}
export const uncLabel=u=>u<0.1?T("Düşük","Low"):u<0.2?T("Orta","Medium"):T("Yüksek","High");
// Saatlik uzlaştırma: piyasa başına sapma (gerçek − taahhüt); dengeleme modundaki batarya sapmayı kapatır
export function settle(m,dev,pr,batts,st){
  let x=dev;
  if(S.desk&&S.desk.batt==="bal")for(const b of batts){const cap=b.mw*2,r=eqOf(b).rte||0.88;b.soc=b.soc||0;
    if(x<0){const e=Math.min(b.mw,b.soc*r,-x);b.soc-=e/r;x+=e;st.bBal+=e;}
    else if(x>0){const e=Math.min(b.mw,cap-b.soc,x);b.soc+=e;x-=e;st.bBal+=e;}}
  // fazla PTF'nin K_SURP altından satılır, eksik K_SHORT üstünden alınır; negatif fiyatta da sapma sapanın aleyhine işler
  const cash=imbalance(x,pr,K_SHORT,K_SURP);
  if(x>0)st.surp+=x;else st.short-=x;
  return cash;
}
