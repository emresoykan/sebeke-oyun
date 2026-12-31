// --- Saatlik hava verisi ---
// Dört kaynak türü ayrı etiketlenir: "tmy" (NASA POWER 2013–2020'den seçilmiş tipik yıl), "synthetic" (aylık iklim ortalamasından
// üretilmiş), "import" (kullanıcı dosyası), "forecast" (yakın saatlerin hatalı tahmini). Ölçüm verisi değildir: uydu + yeniden analiz.
import { sunPosition, extraterrestrial, erbs } from "./solar.js";
import { seed, normal, hash } from "./rng.js";
export const HOURS=8760,MDAYS=[31,28,31,30,31,30,31,31,30,31,30,31],MSTART=MDAYS.reduce((a,d)=>(a.push(a[a.length-1]+d),a),[0]);
export const LABEL={tmy:["Tipik yıl (NASA POWER 2013–2020)","Typical year (NASA POWER 2013–2020)"],synthetic:["Sentetik yıl (NASA POWER aylık iklim ortalamasından)","Synthetic year (from NASA POWER monthly climate)"],import:["Kullanıcı verisi","User data"],forecast:["Tahmin","Forecast"]};
export const monthOf=doy=>{let m=0;while(m<11&&doy>=MSTART[m+1])m++;return m;}; // doy 0'dan başlar
const F=n=>new Float32Array(n);
export function decode(buf,site){
  const u=new Uint16Array(buf),n=HOURS,o={id:site.id,kind:"tmy",n,lat:site.lat,lon:site.lon,tz:site.tz,alt:site.alt,site,ghi:F(n),dni:F(n),dhi:F(n),t:F(n),ws50:F(n)};
  if(u.length!==5*n)throw Error("hava dosyası boyutu yanlış");
  for(let i=0;i<n;i++){o.ghi[i]=u[i]/10;o.dni[i]=u[n+i]/10;o.dhi[i]=u[2*n+i]/10;o.t[i]=u[3*n+i]/100-80;o.ws50[i]=u[4*n+i]/100;}
  return o;
}
const cache=new Map();
export async function loadIndex(base){return cache.get("i")||cache.set("i",fetch(base+"data/wx/index.json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();})).get("i");}
export async function loadSite(id,base){
  if(cache.has(id))return cache.get(id);const p=(async()=>{const ix=await loadIndex(base),s=ix.sites[id];if(!s)throw Error("saha yok: "+id);const r=await fetch(`${base}data/wx/${id}.bin`);if(!r.ok)throw Error("hava verisi alınamadı");return decode(await r.arrayBuffer(),{...s,id});})();
  cache.set(id,p);p.catch(()=>cache.delete(id));return p;
}
export async function loadClimate(base){return cache.get("c")||cache.set("c",fetch(base+"data/wx/climate.bin").then(async r=>{if(!r.ok)throw Error(r.status);return new Uint8Array(await r.arrayBuffer());})).get("c");}
// 2°'lik aylık iklim ızgarasından çift doğrusal okuma: {ghi W/m², t °C, ws50 m/s}[12]
export function climateAt(c,lat,lon){
  const fy=Math.min(66.999,Math.max(0,(lat+59)/2)),fx=(((lon+179)/2)%180+180)%180,y=fy|0,x=fx|0,ay=fy-y,ax=fx-x,x1=(x+1)%180;
  const g=(v,m)=>{const o=(v*12+m)*68*180,q=(r,k)=>c[o+r*180+k];return (q(y,x)*(1-ax)+q(y,x1)*ax)*(1-ay)+(q(y+1,x)*(1-ax)+q(y+1,x1)*ax)*ay;};
  return Array.from({length:12},(_,m)=>({ghi:g(0,m)*1.6,t:g(1,m)*.5-70,ws50:g(2,m)*.08}));
}
// Sentetik yıl: günlük açıklık AR(1) (Graham vd. 1988'in sadeleştirilmiş hali), gün içi biçim atmosfer dışı ışınımla,
// aylık ortalama tam korunur. Sıcaklık: açıklığa bağlı günlük genlik. Rüzgâr: Weibull k=2, saatlik AR(1).
export function synthetic(lat,lon,clim,{tz=Math.round(lon/15),alt=0,seedKey=""}={}){
  const n=HOURS,o={kind:"synthetic",n,lat,lon,tz,alt,ghi:F(n),dni:F(n),dhi:F(n),t:F(n),ws50:F(n)},r=seed(hash(`${lat.toFixed(2)},${lon.toFixed(2)},${seedKey}`)),t0=Date.UTC(2019,0,1)-tz*36e5+18e5,z=F(n),g0=F(n);
  for(let i=0;i<n;i++){const s=sunPosition(t0+i*36e5,lat,lon);z[i]=s.app;g0[i]=s.zen<90?extraterrestrial((i/24|0)+1)*Math.cos(s.zen*Math.PI/180):0;}
  let xd=0,xw=0,xt=0;
  for(let m=0;m<12;m++){const a=MSTART[m]*24,b=MSTART[m+1]*24,c=clim[m];let ext=0;for(let i=a;i<b;i++)ext+=g0[i];const K=ext?Math.min(.78,c.ghi*(b-a)/ext):0,sd=.16*Math.sin(Math.PI*Math.min(1,K/.8))+.03;let tot=0,ws=0;
    for(let d=MSTART[m];d<MSTART[m+1];d++){xd=.35*xd+Math.sqrt(1-.35**2)*normal(r);xt=.8*xt+.6*normal(r);const kd=Math.min(.8,Math.max(.04,K+sd*xd));
      for(let h=0;h<24;h++){const i=d*24+h;xw=.94*xw+Math.sqrt(1-.94**2)*normal(r);const cl=Math.min(.82,Math.max(.02,kd*(1+.06*normal(r))));o.ghi[i]=g0[i]*cl;tot+=o.ghi[i];const u=Math.min(.9995,Math.max(.0005,.5*(1+erf(xw/Math.SQRT2))));o.ws50[i]=Math.sqrt(-Math.log(1-u));ws+=o.ws50[i];
        o.t[i]=c.t+1.8*xt+(3+9*kd)*.55*Math.sin((h-9)/24*2*Math.PI);}}
    const kg=tot?c.ghi*(b-a)/tot:0,kw=ws?c.ws50*(b-a)/ws:0;for(let i=a;i<b;i++){o.ghi[i]*=kg;o.ws50[i]*=kw;if(o.ghi[i]>0){const e=erbs(o.ghi[i],z[i],(i/24|0)+1);o.dni[i]=Math.min(1050,e.dni);o.dhi[i]=o.ghi[i]-o.dni[i]*Math.max(0,Math.cos(z[i]*Math.PI/180));}}}
  return o;
}
function erf(x){const t=1/(1+.3275911*Math.abs(x)),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x);return x<0?-y:y;}
export function annual(o){let g=0,w=0,t=0;for(let i=0;i<o.n;i++){g+=o.ghi[i];w+=o.ws50[i];t+=o.t[i];}return {ghi:g/1000,ws50:w/o.n,t:t/o.n};}
export const nearestSite=(sites,lat,lon)=>Object.entries(sites).map(([id,s])=>({id,...s,km:distance(lat,lon,s.lat,s.lon)})).sort((a,b)=>a.km-b.km)[0];
export function distance(a,b,c,d){const r=Math.PI/180,h=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(h));}
// CSV içe aktarma: başlıkta ghi zorunlu; dni,dhi,t,ws50 (ya da ws10) isteğe bağlı. 8760 satır beklenir
export function importCSV(text,meta){
  const rows=text.trim().split(/\r?\n/).filter(x=>x&&x[0]!=="#"),sep=rows[0].includes(";")?";":rows[0].includes("\t")?"\t":",",head=rows[0].toLowerCase().split(sep).map(x=>x.trim().replace(/[^a-z0-9]/g,"")),col=(...k)=>head.findIndex(h=>k.includes(h));
  const c={ghi:col("ghi","globalhorizontal","gh"),dni:col("dni","dn"),dhi:col("dhi","dh"),t:col("t","temp","t2m","tair","temperature"),w50:col("ws50","ws50m"),w10:col("ws10","ws","ws10m","windspeed")};
  const num=(r,i)=>{const s=r[i]?.trim();return s==null||s===""?NaN:+(sep===";"?s.replace(",","."):s);},n=rows.length-1,errors=[];
  if(c.ghi<0)errors.push("ghi");if(n!==HOURS)errors.push("rows:"+n);if(errors.length)return {ok:false,errors};
  const o={kind:"import",n,lat:meta.lat,lon:meta.lon,tz:meta.tz??Math.round(meta.lon/15),alt:meta.alt||0,ghi:F(n),dni:F(n),dhi:F(n),t:F(n),ws50:F(n)},t0=Date.UTC(2019,0,1)-o.tz*36e5+18e5;let bad=0,neg=0;
  for(let i=0;i<n;i++){const r=rows[i+1].split(sep);let g=num(r,c.ghi);if(!isFinite(g)||g>1500){bad++;g=0;}if(g<0){neg++;g=0;}o.ghi[i]=g;const s=sunPosition(t0+i*36e5,o.lat,o.lon);
    if(c.dni>=0&&c.dhi>=0){o.dni[i]=Math.max(0,num(r,c.dni)||0);o.dhi[i]=Math.max(0,num(r,c.dhi)||0);}else if(g>0){const e=erbs(g,s.app,(i/24|0)+1);o.dni[i]=e.dni;o.dhi[i]=e.dhi;}
    const t=c.t>=0?num(r,c.t):15;o.t[i]=isFinite(t)?t:15;const w=c.w50>=0?num(r,c.w50):c.w10>=0?num(r,c.w10)*1.2527:0;o.ws50[i]=isFinite(w)?Math.max(0,w):0;}
  return {ok:bad<n*.02,data:o,quality:{bad,neg,missing:Object.entries(c).filter(([,v])=>v<0).map(([k])=>k)}};
}
