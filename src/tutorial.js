// --- İlk oturum eğitimi ---
// Görev zincirinin ilk TUT_N görevi (missions.js) oyuncuyu yer seçiminden ilk satışa ve ilk günlük rapora götürür.
// S.ob eğitimin kalıcı durumudur (kayda girer, sayfa yenilenince kaldığı yerden sürer):
//   pick: iyi bir yer seçildi • tech: izinli sahada teknoloji sekmesi seçildi • prod / sale: ilk üretim ve ilk satış
//   rep: ilk günlük rapor açıldı • g: ilk izin kolaylığı kullanıldı • first: ilk satış saatinin özeti (sonuç kartı)
//   card: sonuç kartı gösterildi
// İleri düzey araçlar aşamalı açılır: kredi, proje ekonomisi (LCOE, NPV, IRR, PPA) ve capture oranı ilk satıştan sonra;
// Gün öncesi masası ve olay kartlarının kendiliğinden açılması eğitim bitince.
import { S } from "./state.js";
import { allowed, permitProb } from "./rules.js";
import { rivalNear } from "./rivals.js";
import { expectedCF, windSpeedOf, windClass, wxLabel } from "./weather.js";
import { fillRes } from "./world.js";
import { siteWx } from "./wxsite.js";
import { shape } from "./utils.js";
import { T } from "./i18n.js";

export const TUT_N=8;
export const ob=()=>S.ob||(S.ob={});
export const inTutorial=()=>(S.mi||0)<TUT_N;
export const proOn=()=>!!ob().sale;
export const fullOn=()=>!inTutorial();

// İlk proje için uygun yer mi: karada, kurulabilir GES ya da RES, izin ihtimali en az orta (ova, çöl, dağ) ve güneşi
// ya da rüzgârı en az ●●● (Türkiye ortalaması düzeyi). owned: satın alınmış saha (rakip yakınlığına bakılmaz)
export function spotCheck(t,owned=false){
  if(!t||t.reg==="X"||t.reg==="G"||!t.mreg)return {ok:false,why:T("Burada santral kurulamaz.","You can't build a plant here.")};
  if(t.sea)return {ok:false,why:T("Deniz projeleri pahalıdır ve izni zor çıkar; ilk projen için karada bir yer seç.","Offshore projects are expensive and hard to permit; choose a spot on land for your first project.")};
  if(t.urban)return {ok:false,why:T("Yerleşim alanında arazi satılmaz; şehrin dışına bak.","Land isn't sold in built-up areas; look outside the city.")};
  if(!owned&&rivalNear(t.lat,t.lon))return {ok:false,why:T("Rakip bir sahaya çok yakın.","Too close to a rival site.")};
  fillRes(t);const ks=allowed(t);
  if(!ks.includes("ges")&&!ks.includes("res"))return {ok:false,why:T("Arazi GES ve RES için fazla eğimli.","The land is too steep for solar and wind.")};
  if(permitProb(t)<0.6)return {ok:false,low:true,why:t.ter==="p"?T("Korunan alan: burada izin neredeyse hiç verilmez.","Protected area: permits are almost never granted here."):t.ter==="f"?T("Orman alanı: izin ihtimali düşük, başvurun reddedilebilir.","Forest area: the chance of a permit is low and your application may be rejected."):T("İzin ihtimali düşük.","Low chance of a permit.")};
  const sun=ks.includes("ges")&&t.solar>=0.5,wind=ks.includes("res")&&windClass(expectedCF(windSpeedOf(t)))>=3;
  if(!sun&&!wind)return {ok:false,why:T("Güneş ve rüzgâr burada zayıf: en az ●●● olan bir yer ara.","Sun and wind are weak here: look for a spot with at least ●●●.")};
  return {ok:true,sun,wind};
}
// İlk izin kolaylığı: ilk santral kurulana kadar, uygun ilk sahanın ilk başvurusu onaylanır (oyuncuya söylenmez)
export const easyPermit=t=>!ob().g&&(S.mi||0)<5&&spotCheck(t,true).ok;

// Saatlik tick sonrası (sim.js): ilk üretim ve ilk satış kaydı. live: saha başına son saatin üretimi ve geliri (sim.js LIVE).
// Yeni bir ilk gerçekleştiyse true döner (görevler denetlensin)
export function noteHour(h,live){
  const o=ob();if(o.sale)return false;
  let best=null,mw=0,r=0;
  for(const id in live){const x=live[id];if(x.mw>0){mw+=x.mw;r+=x.r;if(!best||x.mw>live[best].mw)best=id;}}
  if(mw<0.05)return false;
  const was=o.prod;o.prod=1;
  if(r>0.5){o.sale=1;o.first=summary(best,h,mw,r,live[best].mw);}
  return !was||o.sale;
}
// İlk satış saatinin özeti: üretim, fiyat, gelir ve havanın etkisi (üretimin en çok olduğu sahadan)
function summary(id,h,mw,r,own){
  const t=S.sites[id],ps=S.plants.filter(p=>p.t===id&&!p.down),w=siteWx(t,h),night=shape(h)===0,l=wxLabel(w,night);
  const gen=ps.filter(p=>!["batt","phs","h2"].includes(p.k)).reduce((a,p)=>a+p.mw,0)||1,f=Math.round(Math.min(1,own/gen)*100);
  const ks=new Set(ps.map(p=>p.k));let fx;
  if(ks.has("res")||ks.has("off"))fx=T(`Türbin yüksekliğinde rüzgâr ${w.hub.toFixed(0)} m/s esti: santral kapasitesinin %${f} kadarıyla üretti. Rüzgâr hızlandıkça üretim artar, 25 m/s üstünde türbinler durur.`,`The wind at hub height blew at ${w.hub.toFixed(0)} m/s: the plant generated at about ${f}% of its capacity. Generation rises as the wind picks up; above 25 m/s the turbines stop.`);
  else if(ks.has("ges"))fx=T(`${l.t}: paneller kapasitenin %${f} kadarıyla üretti. ${w.c>0.4?"Bulutlar ışığı azaltıp üretimi düşürdü; açık havada daha çok üretir.":(h<12?"Güneş yükseldikçe üretim öğleye kadar artar.":"Güneş alçaldıkça üretim akşama doğru azalır.")}`,`${l.t}: the panels generated at about ${f}% of capacity. ${w.c>0.4?"Clouds cut the light and lowered generation; it generates more in clear weather.":(h<12?"Generation rises until midday as the sun climbs.":"Generation falls towards evening as the sun gets lower.")}`);
  else fx=T(`${l.t}: santral kapasitesinin %${f} kadarıyla üretti.`,`${l.t}: the plant generated at about ${f}% of its capacity.`);
  return {id,h,mwh:+mw.toFixed(2),price:Math.round(r/mw),rev:Math.round(r),wx:`${l.i} ${l.t}`,fx};
}
