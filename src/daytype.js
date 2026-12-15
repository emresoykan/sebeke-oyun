// --- Gün tipi (Türkiye): iş günü, cumartesi, pazar, resmî tatil, bayram ---
// Gerçekte: talep hafta sonu ve tatilde gündüz düşer; fiyat gece ve akşam neredeyse aynı kalırken gündüz derin iner.
// EPİAŞ 2024–2025 saatlik PTF, aynı ayın iş günlerine göre (docs/kalibrasyon.md "Hafta sonu ve tatil"): cumartesi gün
// ortalaması 0,93 (öğle 10–15: 0,77), pazar 0,78 (0,40), tek günlük resmî tatil 0,85 (0,61), Ramazan ve Kurban Bayramı
// arife dahil 0,52 (0,08).
// Bayram tarihleri: 2024–2026 gerçek (EPİAŞ fiyat düşüşüyle de doğrulandı), 2027 Diyanet takvimi (Ağustos 2026'da açıklandı;
// haberlerden). Sonraki yıllar ay hesabından: kavuşum (yeni ay) 12:00 UTC'den önceyse hicri ay ertesi gün, sonraysa iki gün
// sonra başlar. Bu kural 2024–2027'nin 12 ay başının (Ramazan, Şevval, Zilhicce) 11'ini tutturur; gerçek tarihten ±1 gün
// sapabilir. Ramazan Bayramı 3, Kurban Bayramı 4 gün; ikisinin de arifesi bayram sayılır.
import { T as TL, L2, bi } from "./i18n.js";
const FIXED={"01-01":"Yılbaşı","04-23":"23 Nisan","05-01":"1 Mayıs","05-19":"19 Mayıs","07-15":"15 Temmuz","08-30":"30 Ağustos",
  "10-29":"Cumhuriyet Bayramı"};
// İngilizce adlar (gösterim); haber anahtarı (dayNews) Türkçe addan kurulur, dil değişse de aynı tatil iki kez haber olmaz
const FIXED_EN={"01-01":"New Year's Day","04-23":"Children's Day","05-01":"Labour Day","05-19":"Youth Day","07-15":"Democracy Day",
  "08-30":"Victory Day","10-29":"Republic Day"};
const KNOWN={2024:{r:"04-10",k:"06-16"},2025:{r:"03-30",k:"06-06"},2026:{r:"03-20",k:"05-27"},2027:{r:"03-09",k:"05-16"}};
const DAY=864e5;
const jdn=(y,m,d)=>{const a=Math.floor((14-m)/12),Y=y+4800-a,M=m+12*a-3;
  return d+Math.floor((153*M+2)/5)+365*Y+Math.floor(Y/4)-Math.floor(Y/100)+Math.floor(Y/400)-32045;};
// tablolu (aritmetik) hicri takvim: Jülyen gün numarasından hicri ay ve gün (yalnızca ayı bulmak için; gerçekten 0–1 gün geç)
function hijri(J){const z=J-1948440+10632,n=Math.floor((z-1)/10631),z2=z-10631*n+354;
  const j=Math.floor((10985-z2)/5316)*Math.floor((50*z2)/17719)+Math.floor(z2/5670)*Math.floor((43*z2)/15238);
  const z3=z2-Math.floor((30-j)/15)*Math.floor((17719*j)/50)-Math.floor(j/16)*Math.floor((15238*j)/43)+29;
  const m=Math.floor((24*z3)/709);return {m,d:z3-Math.floor((709*m)/24)};}
// yeni ay (kavuşum) anı, ms UTC: Meeus, Astronomical Algorithms, 49. bölüm (birkaç dakika hassas)
const RAD=Math.PI/180;
function newMoon(k){const T=k/1236.85,E=1-0.002516*T-0.0000074*T*T,s=Math.sin;
  const M=(2.5534+29.1053567*k-0.0000014*T*T)*RAD,Mp=(201.5643+385.81693528*k+0.0107582*T*T)*RAD,
    F=(160.7108+390.67050284*k-0.0016118*T*T)*RAD,O=(124.7746-1.56375588*k+0.0020672*T*T)*RAD;
  const J=2451550.09766+29.530588861*k+0.00015437*T*T-0.00000015*T**3+0.00000000073*T**4
    -0.40720*s(Mp)+0.17241*E*s(M)+0.01608*s(2*Mp)+0.01039*s(2*F)+0.00739*E*s(Mp-M)-0.00514*E*s(Mp+M)+0.00208*E*E*s(2*M)
    -0.00111*s(Mp-2*F)-0.00057*s(Mp+2*F)+0.00056*E*s(2*Mp+M)-0.00042*s(3*Mp)+0.00042*E*s(M+2*F)+0.00038*E*s(M-2*F)
    -0.00024*E*s(2*Mp-M)-0.00017*s(O)-0.00007*s(Mp+2*M);
  return (J-2440587.5)*DAY;}
// hicri ayın ilk günü (UTC gece yarısı): t0'dan (tablolu tahmin) önceki 4 gün içindeki kavuşumdan
export function monthStart(t0){
  const k0=Math.round((t0/DAY-10957.5)/29.530588861);
  for(const k of [k0-1,k0,k0+1]){const c=newMoon(k);if(c>t0-4*DAY&&c<t0+DAY){
    const d=new Date(c),c0=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());return c0+(d.getUTCHours()<12?1:2)*DAY;}}
  return t0;
}
const cache={};
// bir takvim yılında başlayan bayramlar: [{k:"r"|"k", t: ilk günün zamanı (ms, UTC gece yarısı)}]
function starts(y){
  if(cache[y])return cache[y];
  return cache[y]=KNOWN[y]?["r","k"].map(k=>{const [m,d]=KNOWN[y][k].split("-").map(Number);return {k,t:Date.UTC(y,m-1,d)};}):calcStarts(y);
}
// hesapla (KNOWN'a bakmadan; test bilinen yıllarla karşılaştırır)
export function calcStarts(y){const out=[];
  for(let t=Date.UTC(y,0,1);t<Date.UTC(y+1,0,1);t+=DAY){const x=new Date(t),h=hijri(jdn(y,x.getUTCMonth()+1,x.getUTCDate()));
    if(h.m===10&&h.d===1)out.push({k:"r",t:monthStart(t)});else if(h.m===12&&h.d===1)out.push({k:"k",t:monthStart(t)+9*DAY});}
  return out;
}
export {KNOWN,FIXED,FIXED_EN};
export const BAY={r:{n:L2("Ramazan Bayramı","Eid al-Fitr"),len:3},k:{n:L2("Kurban Bayramı","Eid al-Adha"),len:4}};
Object.values(BAY).forEach(b=>bi(b,"n")); // ad iki dilli okunur (haber bandı iki dilde yazılır)
// tarih bir bayramın arifesi ya da günüyse {k, n, arife}
export function bayramOf(d){
  const t=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
  for(const y of [d.getUTCFullYear()-1,d.getUTCFullYear(),d.getUTCFullYear()+1])for(const s of starts(y)){
    const o=Math.round((t-s.t)/DAY);if(o>=-1&&o<BAY[s.k].len)return {k:s.k,n:BAY[s.k].n,arife:o===-1};}
  return null;
}
const GUN=TL(["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"],["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]),
  GUN3=TL(["Paz","Pzt","Sal","Çar","Per","Cum","Cmt"],["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]);
// gün tipi: bay (bayram, arife dahil) > hol (resmî tatil) > sun > sat > wd
export function dayType(d){
  const b=bayramOf(d),g=GUN[d.getUTCDay()],g3=GUN3[d.getUTCDay()];
  if(b)return {k:"bay",n:b.arife?TL(`${b.n} arifesi`,`Eve of ${b.n}`):b.n,g,g3,bk:b.k,arife:b.arife};
  const md=String(d.getUTCMonth()+1).padStart(2,"0")+"-"+String(d.getUTCDate()).padStart(2,"0"),f=FIXED[md];
  if(f)return {k:"hol",n:TL(f,FIXED_EN[md]),id:f,g,g3}; // id: Türkçe ad (haber anahtarı)
  const w=d.getUTCDay();return {k:w===0?"sun":w===6?"sat":"wd",n:null,g,g3};
}
// Gün başı (sim.js newDay): bayramın ilk oyun günü ve resmî tatil haber bandında (fiyat neden düştü)
export function dayNews(d,S,news){
  const t=dayType(d);if(t.k!=="bay"&&t.k!=="hol")return;
  const key=t.k==="bay"?`${d.getUTCFullYear()}-${t.bk}`:`${d.getUTCFullYear()}-${t.id}`;if((S.dtNews||(S.dtNews=[])).includes(key))return;
  S.dtNews.push(key);if(S.dtNews.length>20)S.dtNews.shift();
  const nmOf=()=>{const z=dayType(d);return z.k==="bay"?BAY[z.bk].n:z.n;}; // bayram adı (arife eki olmadan), üretildiği dilde
  news("🎉",()=>{const nm=nmOf();return TL(`${nm}: Türkiye'de talep düşük, gündüz fiyatları ${t.k==="bay"?"birkaç gün sıfıra yakın":"hafta sonu gibi düşük"}.`,`${nm}: demand is low in Türkiye, daytime prices ${t.k==="bay"?"close to zero for a few days":"as low as at a weekend"}.`);},"price");
}
// fiyattaki talep teriminin saatlik çarpanı (config.js REG.T.dt): a × (1 − d × w[saat]); iş gününde 1
export function dayFactor(d,dt){
  const x=dt&&dt[dayType(d).k];if(!x)return null;
  return dt.w.map(w=>(x.a??1)*(1-(x.d??0)*w));
}
