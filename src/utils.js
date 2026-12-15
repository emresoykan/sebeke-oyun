// Matematik, profil ve biçimlendirme yardımcıları
import { CAL, TR_LAT } from "./calendar.js";
import { isEN, loc } from "./i18n.js";
export const rnd=()=>Math.random(), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)); // rnd her çağrıda Math.random'a gider: testler sabitleyebilir
export function gauss(){let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
// Güneş eğrisi (0-1): gün doğumu ve batımı mevsime göre değişir (Türkiye enlemi; takvim calendar.js'te).
// Üretimde 1,24 katsayısı: mevsimli eğrinin yıllık ortalaması eski sabit 13 saatlik eğriye denk gelsin diye
export const shape=h=>{const t=(h+0.5-CAL.rise)/CAL.len;return t>0&&t<1?Math.sin(Math.PI*t):0;};
export const prof=h=>0.8+0.25*Math.cos(Math.PI*(h-3)/12);
// b$ = bin dolar, M$ = milyon dolar (İngilizcede k$); Nakit kutusunun title'ı ve Sözlük açıklar
export const fmt$=x=>{const s=x<0?"−":"";x=Math.abs(x);return s+(x>=1e6?(x/1e6).toLocaleString(loc(),{maximumFractionDigits:2})+" M$":x>=1e3?(x/1e3).toLocaleString(loc(),{maximumFractionDigits:1})+(isEN()?" k$":" b$"):Math.round(x)+" $");};
export const fmtP=x=>{const r=Math.round(x);return (r<0?"−"+(-r):String(r))+" $/MWh";};
// CSS değişkeni (renkler): okunan değer saklanır; her okuma stil hesabı yaptırıyordu (grafik her saatte ~170 kez okur).
// Açık/koyu tema değişince (sistem ayarı ya da data-theme) saklananlar silinir.
let CSSV=new Map();
if(typeof window!=="undefined"){const clr=()=>{CSSV=new Map();};
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change",clr);
  if(typeof MutationObserver!=="undefined")new MutationObserver(clr).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme","style","class"]});}
export const cssv=n=>{let v=CSSV.get(n);if(v==null){v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();if(v)CSSV.set(n,v);}return v;};
// teknoloji renkli zemin (düğme, sekme, rozet): --c teknoloji rengi; yazılı zeminde kontrastlı ton (--X-f) ve yazı rengi (--X-on), yoksa aynısı
export const techVars=c=>`--c:var(${c});--cf:var(${c}-f,var(${c}));--co:var(${c}-on,var(--on-c))`;
export const dots=v=>{const n=Math.round(v*5);return "●".repeat(n)+"○".repeat(5-n);};
// Gün ışığı (0 gece – 1 tam gündüz): doğum/batım ve öğle yüksekliği mevsime göre; 3D sahne ve harita ortak kullanır
export const sunElevation=h=>{const t=(h+0.5-CAL.rise)/CAL.len;return t<0||t>1?-0.2:Math.sin(Math.PI*t)*(90-Math.abs(TR_LAT-CAL.decl))*Math.PI/180;};
export const daylight=h=>clamp((Math.sin(sunElevation(h))+0.05)/0.35,0,1);
