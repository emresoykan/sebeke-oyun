// --- Gün öncesi piyasası (GÖP) ve dengesizlik ---
// Gün başında her santral için o günün saatlik üretim tahmini yapılır. Tahmin gerçek üretimden sapar: hata rüzgârda
// güç eğrisinin dik bölgesinde (5-11 m/s) ve fırtınada, güneşte parçalı bulutlu havada büyür ve saatler arasında
// ilişkilidir. Oyuncu tahmini, teklif oranını, tahmin servisini ve bataryanın görevini gün öncesi masasında seçer; santraller
// teklif ettikleri miktarı (taahhüt) GÖP fiyatından satar. Gerçekleşen üretim taahhütten saparsa fark dengesizlik
// fiyatından kapanır: eksik üretim için PTF'nin %35 fazlası ödenir, fazla üretim PTF'nin %30 altından satılır.
// (Gerçek piyasada dengesizlik fiyatı PTF ile SMF'den türetilir; oran oyun dengesi için temsilîdir.)
import { S, D } from "./state.js";
import { fillRes } from "./world.js";
import { clamp, gauss, shape } from "./utils.js";
import { eqOf } from "./equipment.js";
import { factor, salePrice } from "./mods.js";
import { siteWx } from "./wxsite.js";
import { sunRel, sunRelRaw, powerCurve } from "./weather.js";
import { CAL, noonAmp } from "./calendar.js";
import { spec } from "./profile.js";
import { PV_GAIN, PV_K, CSP, YEKDEM, GELIR_K } from "./config.js";
import { yekOn, yekYear } from "./yekdem.js";
import { yekaOn } from "./yeka.js";
import { cfdRate, eegOn } from "./support.js";
import { T } from "./i18n.js";

export const K_SHORT=0.35, K_SURP=0.30;
export const RENEW=["ges","res","off","flo","mar","fpv","spv"];
// Güneş paneli (öğle fiyatı sıfırsa kısılır, GÖP'te o saat teklif edilmez; destekli santral hariç: fixed)
export const PV=["ges","fpv","spv"];
// Santral bugün fiyattan bağımsız bir destek alıyor mu: ilk projenin alım garantisi, YEKDEM, YEKA, fark sözleşmesi ya da
// piyasa primi. Destek gerçekleşen üretime ödendiği için böyle bir güneş santrali sıfır fiyatta da üretir (gerçekte de
// sabit fiyatlı santral kısılmadıkça üretir); desteksiz güneş sıfır fiyatta kısılır. Negatif fiyatta herkes kısar
export function fixedPay(p,t,Y=yekYear()){
  if(t.fit&&S.dayNo<=t.fit.until)return true;
  if(YEKDEM.kinds.includes(p.k)&&yekOn(p.t,Y))return true;
  return yekaOn(t,p.k)||cfdRate(p)!=null||eegOn(p);
}
export const curtails=(p,sp,fixed)=>sp<0||(PV.includes(p.k)&&sp<=0&&!fixed);
export const FC_FEE=4; // premium tahmin servisi: yenilenebilir MW başına günlük ücret ($)
export const deskDefaults=()=>({ratio:1,fc:"std",batt:"arb",auto:false});

// Bir santralin o saatteki gerçek üretimi (MWh), hava ve olay etkileriyle; tahmin ve tick aynı formülü kullanır
export function production(p,h){
  if(p.down)return {e:0,w:siteWx(S.sites[p.t],h)};
  const t=S.sites[p.t],q=eqOf(p),of=factor("out",t.mreg,p.k,h),w=siteWx(t,h);
  if(PV.includes(p.k))return {e:p.mw*(t.solar||0)*shape(h)*noonAmp(t.lat,CAL.decl)*sunRel(w,w.base)*PV_K*q.perf*of*(t.snowDays>0?0.25:1)*(PV_GAIN[p.k]||1),w};
  if(p.k==="res"||p.k==="off"||p.k==="flo")return {e:p.mw*clamp(powerCurve(w.hub)*q.perf*of,0,1),w,v:w.hub};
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
const fcK=()=>(S.desk.fc==="pre"?0.5:1)*(spec()==="trd"?0.65:1);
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
export function applyDesk(from=0){
  const d=S.desk,k=fcK();
  S.plants.forEach(p=>{
    if(!RENEW.includes(p.k)){p.fc=p.cm=null;return;}
    if(!p.fz)return; // gün ortasında kurulan santral: taahhüt yok, üretimi tahmin hatasız sayılır
    if(!p.fc)p.fc=Array(24).fill(0),p.cm=Array(24).fill(0);
    const t=S.sites[p.t],M=D[t.mreg],fx=fixedPay(p,t);
    for(let h=from;h<24;h++){const e=production(p,h).e,f=clamp(e*(1+k*p.sg[h]*p.fz[h]),0,p.mw);p.fc[h]=f;
      const sp=salePrice(t.mreg,p.k,h,M.price[h]);p.cm[h]=curtails(p,sp,fx)?0:f*d.ratio;}
  });
}
// Masada gösterilecek özet: toplam tahmin, taahhüt, fiyat (seçili piyasa), beklenen GÖP geliri, belirsizlik. Saatlik
// diziler simüle edilen günün (MW); günlük toplamları (tot), gelir ve servis ücreti oyun gününe çevrilmiş (× GELIR_K)
export function deskSummary(){
  const fc=Array(24).fill(0),cm=Array(24).fill(0),band=Array(24).fill(0),pw=Array(24).fill(0);let rev=0,mw=0,su=0,n=0;
  const k=fcK();
  S.plants.forEach(p=>{if(!RENEW.includes(p.k)||!p.fc)return;mw+=p.mw;const t=S.sites[p.t],M=D[t.mreg];
    for(let h=0;h<24;h++){fc[h]+=p.fc[h];cm[h]+=p.cm[h];band[h]+=p.fc[h]*p.sg[h]*k;pw[h]+=p.mw*M.price[h];
      rev+=p.cm[h]*salePrice(t.mreg,p.k,h,M.price[h]);if(p.fc[h]>0.05){su+=p.sg[h]*k;n++;}}});
  // fiyat: santrallerin kurulu gücüyle ağırlıklı ortalama piyasa fiyatı
  const price=pw.map(v=>mw?v/mw:0);
  return {fc,cm,band,price,rev:rev*GELIR_K,mw,unc:n?su/n:0,fee:Math.round(mw*FC_FEE*GELIR_K),tot:a=>a.reduce((x,y)=>x+y,0)*GELIR_K};
}
export const uncLabel=u=>u<0.1?T("Düşük","Low"):u<0.2?T("Orta","Medium"):T("Yüksek","High");
// Saatlik uzlaştırma: piyasa başına sapma (gerçek − taahhüt); dengeleme modundaki batarya sapmayı kapatır
export function settle(m,dev,pr,batts,st){
  let x=dev;
  if(S.desk&&S.desk.batt==="bal")for(const b of batts){const cap=b.mw*2,r=eqOf(b).rte||0.88;b.soc=b.soc||0;
    if(x<0){const e=Math.min(b.mw,b.soc*r,-x);b.soc-=e/r;x+=e;st.bBal+=e;}
    else if(x>0){const e=Math.min(b.mw,cap-b.soc,x);b.soc+=e;x-=e;st.bBal+=e;}}
  // fazla PTF'nin K_SURP altından satılır, eksik K_SHORT üstünden alınır; negatif fiyatta da sapma sapanın aleyhine işler
  const cash=x>0?x*(pr-K_SURP*Math.abs(pr)):x*(pr+K_SHORT*Math.abs(pr));
  if(x>0)st.surp+=x;else st.short-=x;
  return cash;
}
