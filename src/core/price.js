// --- Sentetik saatlik elektrik fiyatı ---
// Gerçek piyasa kaydı DEĞİLDİR. Saat ve ay biçimi, öğle güneş çukuru ve gün gün ilişkili oynaklık; yıl ortalaması verilen
// değere tam eşitlenir. Aynı tohum aynı seriyi verir. Biçimler oyunun Türkiye ve Finlandiya kalibrasyonundan gelir.
import { normal, seed } from "./rng.js";
import { monthOf } from "./weather.js";
const norm=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return a.map(x=>x/m);};
export const SHAPES={
  T:{hr:norm([2600,2450,2350,2300,2300,2400,2700,2950,3050,3000,2900,2850,2800,2800,2850,2950,3100,3300,3400,3400,3300,3150,2950,2750]),mon:[.954,.951,.995,.916,1.025,.979,1.132,1.141,1.052,1.012,.999,.951],dip:.3,vol:.1,min:0},
  F:{hr:norm([.72,.68,.66,.66,.7,.85,1.12,1.35,1.4,1.25,1.12,1.02,.96,.9,.88,.92,1.05,1.25,1.4,1.38,1.2,1.02,.88,.78]),mon:[1.5,1.6,1.05,.75,.7,.55,.6,.8,.95,1.05,1.15,1.35],dip:.35,vol:.38,min:-20}
};
// Dönüş: 8760 $/MWh. south: güney yarımkürede mevsim altı ay kayar
export function priceYear({shape="T",mean=60,seedNo=1,south=false,n=8760}={}){
  const k=SHAPES[shape]||SHAPES.T,r=seed(seedNo),out=new Float64Array(n);let ar=0,sum=0;
  for(let d=0;d<n/24;d++){const m=(monthOf(d%365)+(south?6:0))%12;ar=.55*ar+k.vol*normal(r);
    for(let h=0;h<24;h++){const sun=Math.max(0,Math.sin((h-6)/12*Math.PI)),v=Math.max(k.min/60,k.mon[m]*k.hr[h]*(1-k.dip*sun*(m>1&&m<9?1.15:.55))*(1+ar+k.vol*.35*normal(r)));sum+=out[d*24+h]=v;}}
  const f=mean/(sum/n);for(let i=0;i<n;i++)out[i]*=f;return out;
}
export function importPrices(text){const rows=text.trim().split(/\r?\n/).filter(x=>x&&x[0]!=="#");const v=[];let bad=0;for(const r of rows){const c=r.split(/[;\t]/).length>1?r.split(/[;\t]/):r.split(",").length>2||!/^-?\d+,\d+$/.test(r.trim())?r.split(","):[r],s=c.at(-1).trim(),x=+(/^-?\d+,\d+$/.test(s)?s.replace(",","."):s);if(s===""||!isFinite(x)){bad++;continue;}v.push(x);}
  return v.length===8760&&bad<=1?{ok:true,data:Float64Array.from(v)}:{ok:false,n:v.length,bad};}
