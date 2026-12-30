import { draw } from "./random.js";
// Kare bazlı kurallar: izinli teknolojiler, arazi/izin maliyeti ve olasılıkları
import { REG, EU, MAR_UNLOCK, FLO_UNLOCK, SITE_LIMIT, SPV_KM } from "./config.js";
import { spec } from "./profile.js";
import { S } from "./state.js";
import { fillRes } from "./world.js";
import { slopeCached } from "./slope.js";
import { gridBlock } from "./grid.js";
import { permitOf } from "./country.js";
import { T } from "./i18n.js";

// Arazi eğimi sınırları (%, sahanın 250 m çevresinin ortalaması). Mevzuatta tek bir sayı yok; yaygın saha geliştirme
// pratiğine göre yaklaşık değerler: sabit eğimli GES düz araziye (≤%10) kurulur, güneye bakan yamaçta ~%15'e kadar
// kabul edilir (sıralar birbirini gölgelemez, hafriyat makul kalır). Batarya, biyokütle ve jeotermal santral binası düz
// parsel ister. Rüzgâr türbinleri sırtlara kurulur: yol ve platform yapılabilecek ~%40'a kadar. HES vadide kurulur: sınır yok.
export const SLOPE={flat:10,south:15,res:40};
export const slopeOfSite=t=>t.slope!==undefined?t.slope:slopeCached(t.lat,t.lon);
// eğim nedeniyle kurulamayan teknoloji mi (ölçülmediyse veya ölçülemediyse kısıt yok)
export function tooSteep(k,t){
  const s=slopeOfSite(t);if(!s||t.sea)return false;
  if(k==="ges")return s.mean>(s.south?SLOPE.south:SLOPE.flat);
  if(k==="batt"||k==="bes"||k==="jes"||k==="h2"||k==="csp")return s.mean>SLOPE.flat;
  if(k==="res")return s.mean>SLOPE.res;
  return false;
}

// İzinli teknolojiler: HES, yüzer GES (baraj gölüne) ve pompaj HES dağlık bölgede, JES jeotermal kuşakta, BES hammaddesi
// olan karada, CSP çölde ya da güneşi çok güçlü yerde, deniz enerjisi sığ denizde, deniz üstü GES sığ denizde kıyıya yakın
// (SPV_KM); elektrolizör ve batarya her karada.
// Arazi eğimi ölçüldüyse fazla eğimli yerde düz arazi isteyen teknolojiler çıkar
export const allowed=t=>baseAllowed(t).filter(k=>!tooSteep(k,t));
// eğim kuralı uygulanmadan önceki liste (panelde hangi teknolojinin eğim yüzünden düştüğünü söylemek için)
export function baseAllowed(t){
  fillRes(t);
  if(t.urban||t.shore)return[];if(t.sea)return t.shallow?["off",...(t.coastKm<=SPV_KM?["spv"]:[]),"flo","mar"]:t.deep?["flo"]:[];if(!t.mreg)return[];
  const a=["ges","res"];if(t.ter==="m")a.push("hes","fpv","phs");if(t.geo>=0.3)a.push("jes");if(t.bio>=0.4)a.push("bes");
  if(cspOk(t))a.push("csp");a.push("batt","h2");return a;
}
// CSP doğrudan güneş ışınımı ister (bulut ve pus onu küresel ışınımdan çok düşürür): çöl ya da yıllık ortalama küresel ışınım
// ~5 kWh/m²/gün üstü (güneş puanı = ışınım ÷ 9). Doğrudan ışınım verisi yok: eşik yaklaşık, CSP santrallerinin bulunduğu
// güney İspanya düzeyine göre seçildi (varsayım)
export const CSP_SUN=0.55;
export const cspOk=t=>!t.sea&&(t.ter==="d"||(t.solar||0)>=CSP_SUN);
// Yüzer GES baraj gölüne kurulur ve HES'in şebeke bağlantısını paylaşır (hibrit): sahada önce HES olmalı ("lake"), gücü
// HES'in kurulu gücünü aşamaz ("lakefull"); buna karşılık saha sınırına (SITE_LIMIT) sayılmaz: arazi kullanmaz, güneş
// öğlen, HES suyunu akşam pahalı saatlerde kullanır (sade kural; bağlantının saatlik kapasitesi ayrıca denetlenmez)
const mwOn=(id,k)=>S.plants.reduce((a,p)=>a+(p.t===id&&p.k===k?p.mw:0),0);
// "grid": Türkiye'de bağlantı kapasitesi yok (grid.js: kontenjan bitti, sahada yetecek batarya yok)
export const siteBlock=(id,k)=>k!=="fpv"?gridBlock(id,k):!mwOn(id,"hes")?"lake":mwOn(id,"fpv")+5>mwOn(id,"hes")?"lakefull":null;
// saha sınırına sayılan güç (yüzer GES hariç) ve bir bloğun sınıra sığıp sığmadığı
export const capMW=id=>S.plants.reduce((a,p)=>a+(p.t===id&&p.k!=="fpv"?p.mw:0),0);
export const fits=(id,k,mw=5)=>k==="fpv"||capMW(id)+mw<=siteCap(S.sites[id]);
// Deniz enerjisi gelişmekte olan bir teknoloji: yeterli deneyim (kurulu güç) olmadan yatırım yapılamaz
export const totalMW=()=>S.plants.reduce((a,p)=>a+p.mw,0);
export const locked=k=>(k==="mar"&&totalMW()<MAR_UNLOCK)||(k==="flo"&&totalMW()<FLO_UNLOCK);
export function landCost(t){return t.sea?30000:REG[t.reg].land;}
export function permitFee(t){return t.sea?10000:5000;}
// küçültülmüş projede (Projeyi küçült seçeneği, t.cap) etki alanı daralır, onay ihtimali artar
export function permitProb(t){let p=t.sea?0.6:({p:0.03,f:0.3,m:0.7,d:0.95,pl:0.85})[t.ter];if(EU.has(t.mreg))p*=0.9;if(spec()==="reg"&&t.ter!=="p")p=Math.min(0.98,p+0.1);if(t.cap)p=Math.min(0.97,p*1.2+0.05);if(t.boost)p=Math.min(0.98,Math.max(0.01,p+t.boost));return p;}
// inceleme süresi aralığı (gün): 3–6 gün, ormanda, Avrupa'da ve denizde daha uzun
export function permitRange(t){const e=(t.ter==="f"?3:0)+(EU.has(t.mreg)?2:0)+(t.sea?2:0)-(spec()==="reg"?1:0);return [3+e,6+e];}
export function permitDays(t,[a,b]=permitRange(t)){return a+Math.floor(draw("operations")*(b-a+1));}
// Sahanın kurulu güç sınırı (küçültülmüş projede SHRINK_MW)
export const SHRINK_MW=20;
export const siteCap=t=>t&&t.cap?t.cap:SITE_LIMIT;
// İzin reddinden sonra başvuru yolları: maliyet, süre aralığı ve onay ihtimali başvurudan önce görünür.
// Ek ÇED dosyayı güçlendirir (pahalı, biraz uzun); küçültme saha sınırını SHRINK_MW'a indirir; yerel ortak incelemeyi kısaltır.
export function permitOptions(t){
  const fee=permitFee(t),r=permitRange(t),p=permitProb(t),o=[
    {k:"n",l:T("Normal başvuru","Standard application"),sub:T("Aynı dosyayla yeniden başvur.","Reapply with the same file."),fee,d:r,p}];
  o.push({k:"ced",l:T("Ek ÇED çalışması","Additional EIA (ÇED) study"),sub:T("Kuş, su ve toprak etüdüyle dosyayı güçlendir.","Strengthen the file with bird, water and soil surveys."),fee:fee*3,d:[r[0]+2,r[1]+2],p:optProb(t,"ced")});
  if(!t.cap)o.push({k:"small",l:T("Projeyi küçült","Downsize the project"),sub:T(`Saha sınırı ${SHRINK_MW} MW'a iner; daha az arazi ve çevre etkisi.`,`The site limit drops to ${SHRINK_MW} MW; less land use and environmental impact.`),fee,d:r,p:permitProb({...t,cap:SHRINK_MW})});
  o.push({k:"local",l:T("Yerel ortakla çalış","Work with a local partner"),sub:T("Yerel bir ortak dosyayı takip eder; inceleme kısalır, ihtimal değişmez.","A local partner follows up on the file; the review is shorter, the odds stay the same."),fee:fee+10000,d:[Math.max(1,r[0]-2),Math.max(1,r[1]-3)],p});
  return o;
}
// başvuru sonuçlanırken onay ihtimali (inceleme sürerken olay kartlarının etkisi de girer)
export function optProb(t,k){const p=permitProb(t);return k==="ced"?Math.min(0.97,p*1.35+0.05):p;}
// İzin reddi gerekçesi (sahaya o.why olarak yazılır, yazıldığı anki dilde). Gösterirken whyText geçerli dile çevirir:
// kayıttaki metin bu kümedeki bir gerekçeyse (Türkçe ya da İngilizce) karşılığı, değilse (eski sürüm metni) olduğu gibi
const WHY_SEA=["kuş göç yolu ve balıkçılık alanı gerekçesiyle","on the grounds of a bird migration route and fishing grounds"],
  WHY={p:["korunan alan olduğu için ÇED olumsuz bulundu","the EIA (ÇED) was negative because it is a protected area"],f:["orman alanında ağaç kesimine izin verilmedi","tree felling in the forest was not allowed"],m:["su kaynakları ve yaban hayatı gerekçesiyle","on the grounds of water resources and wildlife"]},
  WHY_X=["ÇED raporu yetersiz bulundu","the EIA (ÇED) report was found insufficient"],WHY_ALL=[WHY_SEA,...Object.values(WHY),WHY_X];
export function rejectWhy(t){const w=t.sea?WHY_SEA:WHY[t.ter]||WHY_X;return T(w[0],w[1]);}
export function whyText(o){const w=o&&o.why,p=w&&WHY_ALL.find(x=>x.includes(w));return p?T(p[0],p[1]):w;}
export function oddsTxt(p){return p>=0.85?T("Yüksek","High"):p>=0.6?T("Orta","Medium"):p>=0.25?T("Düşük","Low"):T("Çok düşük","Very low");}
// izin makamı ve izin adı, ülkeye göre (country.js)
export const ministry=t=>permitOf(t);
