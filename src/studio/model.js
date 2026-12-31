// --- Fizibilite stüdyosu: saatlik üretim + batarya + bağlantı sınırı + proje finansmanı. DOM yok, Node'da sınanır ---
// Oyun çarpanı içermez. Para reel ABD doları değil, nominaldir (enflasyon ayrı girdidir).
import { simulatePV, PV_DEFAULT, MODULES } from "../core/solar.js";
import { simulateWind, TURBINES } from "../core/wind.js";
import { makeBattery, battStep, planDay, canCharge, canDischarge, health, cycles, capacity, BATT_DEFAULT } from "../core/storage.js";
import { project, monteCarlo, exceedance, npv, FIN_DEFAULT } from "../core/finance.js";
import { monthOf } from "../core/weather.js";
import { normal, seed } from "../core/rng.js";
export const MODEL="1.0.0";
const {min,max,abs,sqrt}=Math,sum=a=>a.reduce((x,y)=>x+y,0);
// Maliyet: IRENA "Renewable Power Generation Costs in 2024" küresel ortalamaları (ikincil kaynaktan; src/finance.js).
// Bataryada toplam 192 $/kWh (2 saatlik sistem); enerji/güç ayrımı ve izleyici farkı varsayımdır.
export const COST={pv:691,track:60,wind:1041,battE:160,battP:64,pvO:12,windO:40,battO:4,extra:0,repl:.6};
export const ASSUME={...COST,years:25,infl:.02,priceG:.02,disc:.08,re:.12,tax:.25,dep:10,debt:.7,rd:.075,tenor:12,dscr:1.3,decom:.02,degrW:.005,fore:.9,co2:null,negCut:true,gridCharge:false,uRes:.05,uWind:.12,uModel:.035,sPrice:.15,sCapex:.08,sOpex:.1};
export const VARIANTS=[
  {id:"A",pv:{mwdc:10,mwac:8,track:false},wind:null,batt:null,conn:8},
  {id:"B",pv:{mwdc:10,mwac:8,track:false},wind:null,batt:{mw:2.5,mwh:5},conn:8},
  {id:"C",pv:{mwdc:8,mwac:6.4,track:false},wind:{n:1,turbine:"t2"},batt:null,conn:8.4},
  {id:"D",pv:{mwdc:10,mwac:8,track:true},wind:null,batt:null,conn:8}
];
export const optTilt=lat=>Math.round(min(40,max(10,abs(lat)*.76+3.1))); // yıllık en iyiye yakın eğim, kaba kural
const pvOf=(v,wx)=>({...PV_DEFAULT,tilt:optTilt(wx.lat),az:wx.lat<0?0:180,...v.pv,limit:Infinity});

export function capexOf(v,a){const o={pv:0,wind:0,batt:0,extra:a.extra||0};if(v.pv)o.pv=v.pv.mwdc*1e3*(a.pv+(v.pv.track?a.track:0));if(v.wind)o.wind=v.wind.n*TURBINES[v.wind.turbine].mw*1e3*a.wind;if(v.batt)o.batt=v.batt.mwh*1e3*a.battE+v.batt.mw*1e3*a.battP;o.total=o.pv+o.wind+o.batt+o.extra;return o;}
export const opexOf=(v,a)=>(v.pv?v.pv.mwdc*1e3*a.pvO:0)+(v.wind?v.wind.n*TURBINES[v.wind.turbine].mw*1e3*a.windO:0)+(v.batt?v.batt.mwh*1e3*a.battO:0);

// Saatlik işletme. gen: santral çıkışı (bağlantı sınırından önce). Batarya 36 saat ilerisini bilir: üst sınırdır, bu yüzden
// bataryanın ek geliri a.fore ile çarpılır.
export function operate(gen,price,v,a){
  const n=gen.length,ex=new Float64Array(n),bp=new Float64Array(n),so=new Float64Array(n),L=v.conn,t={gen:0,exp:0,cur:0,ch:0,dis:0,loss:0,rev:0,rev0:0,imp:0};
  const sell=i=>price[i]<0&&a.negCut?0:min(gen[i],L);for(let i=0;i<n;i++){t.gen+=gen[i];t.rev0+=sell(i)*price[i];}
  const b=v.batt&&v.batt.mw>0&&v.batt.mwh>0?makeBattery({mw:v.batt.mw,mwh:v.batt.mwh,aux:0},.05):null,e0=b?b.e:0,H=36;let both=0;
  for(let i=0;i<n;i+=24){let plan=null;
    if(b){const m=min(H,n-i),pr=Array.from({length:m},(_,h)=>price[i+h]),su=pr.map((_,h)=>gen[i+h]),cap=pr.map((_,h)=>max(0,L-sell(i+h))),free=pr.map((_,h)=>gen[i+h]-sell(i+h));plan=planDay(b,pr,{steps:20,buy:a.gridCharge?pr:pr.map(()=>1e5),surplus:su,cap,free});}
    for(let h=0;h<24&&i+h<n;h++){const k=i+h,g=gen[k];let out=sell(k),imp=0;
      if(b){let p=plan[h];if(p<0){p=-min(-p,canCharge(b),a.gridCharge?Infinity:g);}else p=min(p,max(0,L-out),canDischarge(b));const r=battStep(b,p);if(r.ch>1e-9&&r.dis>1e-9)both++;
        const fr=g-out,own=min(r.ch,g);if(own>fr)out-=own-fr;imp=max(0,r.ch-g);out+=r.dis;bp[k]=r.dis-r.ch;so[k]=b.e/capacity(b);t.ch+=r.ch;t.dis+=r.dis;t.loss+=r.loss;t.cur+=max(0,fr-own);}else t.cur+=g-out;
      ex[k]=out;t.exp+=out;t.imp+=imp;t.rev+=out*price[k]-imp*price[k];}}
  t.dE=b?b.e-e0:0;t.cyc=b?cycles(b):0;t.both=both;return {ex,bp,so,t,b};
}
export function evaluate(v,wx,price,a0={}){
  const a={...ASSUME,...a0},pv=v.pv?simulatePV(pvOf(v,wx),wx):null,wd=v.wind?simulateWind({n:v.wind.n,turbine:v.wind.turbine,alt:wx.alt||0,gain:v.wind.gain||1},wx):null,n=wx.n,gen=new Float64Array(n);
  for(let i=0;i<n;i++)gen[i]=(pv?pv.mw[i]:0)+(wd?wd.mw[i]:0);
  const op=operate(gen,price,v,a),t=op.t,cx=capexOf(v,a),ox=opexOf(v,a),mod=MODULES[v.pv?.module||"mono"],sP=pv&&t.gen?pv.mwh/t.gen:0,dg=y=>sP*(1-mod.degr)**(y-1)+(1-sP)*(1-a.degrW)**(y-1);
  // batarya: ilk yılın çevrimiyle sağlık; ömür sonunda yenilenir
  const add=max(0,t.rev-t.rev0)*a.fore,H=[],repl={};if(op.b){const c=op.b.c,yr=t.cyc;let age=0;for(let y=1;y<=a.years;y++){const q={c,thr:2*c.mwh*yr*(age+.5),days:365*(age+.5)};let s=health(q);if(s<c.eol&&age>0){if(y<=a.years-3){repl[y]=cx.batt*a.repl;age=0;s=health({c,thr:c.mwh*yr,days:182});}}H.push(s);age++;}}
  const rev=y=>(t.rev0*dg(y)+add*(H[y-1]||0))*(1+a.priceG)**(y-1),cap0=t.gen?t.exp/t.gen:0,energy=y=>(t.exp-t.dis)*dg(y)+t.dis*(H[y-1]||0);
  const F={...FIN_DEFAULT,years:a.years,infl:a.infl,priceG:a.priceG,disc:a.disc,re:a.re,tax:a.tax,dep:a.dep,debt:a.debt,rd:a.rd,tenor:a.tenor,dscr:a.dscr,decom:a.decom},inp={capex:cx.total,opex:ox,rev,energy,replace:repl},fin=project(inp,F);
  const s1=wx.sd?.ghi??.03,s2=(wx.sd?.ws??.04)*2,uP=sqrt(s1*s1+a.uRes**2+a.uModel**2),uW=sqrt(s2*s2+a.uWind**2+a.uModel**2),sig=sP*uP+(1-sP)*uW; // toplamsal: güneş ve rüzgâr hatası tam ilişkili sayılır (temkinli)
  const mon=k=>{const m=Array(12).fill(0);for(let i=0;i<n;i++)m[monthOf(i/24|0)]+=k(i);return m;};
  return {v,a,pv,wd,gen,price,...op,capex:cx,opex:ox,fin,F,inp,health:H,repl,sigma:sig,uP,uW,
    kpi:{mwh:energy(1),gen:t.gen,cf:energy(1)/(v.conn*n),capture:t.exp?(t.rev0+add)/energy(1):0,cur:t.gen?t.cur/t.gen:0,rev1:rev(1),capex:cx.total,opex:ox,npv:fin.npv,irr:fin.irr,eirr:fin.eirr,lcoe:fin.lcoe,payback:fin.payback,dscr:fin.dscrMin,debt:fin.debt,cyc:t.cyc,p75:exceedance(energy(1),sig,75),p90:exceedance(energy(1),sig,90),p99:exceedance(energy(1),sig,99),co2:a.co2?energy(1)*a.co2:null},
    months:{pv:mon(i=>pv?pv.mw[i]:0),wind:mon(i=>wd?wd.mw[i]:0),exp:mon(i=>op.ex[i])},cap0};
}
// Ayın ortalama günü: saat başına MW
export function dayProfile(r,m){const k=["pv","wind","batt","exp"],o=Object.fromEntries(k.map(x=>[x,Array(24).fill(0)]));let c=0;for(let d=0;d<365;d++){if(m!=null&&monthOf(d)!==m)continue;c++;for(let h=0;h<24;h++){const i=d*24+h;o.pv[h]+=r.pv?.mw[i]||0;o.wind[h]+=r.wd?.mw[i]||0;o.batt[h]+=r.bp[i];o.exp[h]+=r.ex[i];}}for(const x of k)o[x]=o[x].map(v=>v/c);return o;}
// Tek tek ±: NPV değişimi, büyükten küçüğe
export function sensitivity(r,d=.2){const f=(i,F)=>project({...r.inp,...i},{...r.F,...F}).npv,b=r.fin.npv,I=r.inp,S=[["price",k=>f({rev:y=>I.rev(y)*k})],["energy",k=>f({rev:y=>I.rev(y)*k,energy:y=>I.energy(y)*k})],["capex",k=>f({capex:I.capex*k})],["opex",k=>f({opex:I.opex*k})],["disc",k=>f({},{disc:r.F.disc*k})],["rd",k=>f({},{rd:r.F.rd*k})]].slice(0,5);return S.filter(x=>x[0]!=="energy").map(([k,g])=>({k,lo:g(1-d)-b,hi:g(1+d)-b})).sort((x,y)=>max(abs(y.lo),abs(y.hi))-max(abs(x.lo),abs(x.hi)));}
// Borç yapısı baz senaryoda kurulur; NPV ve IRR borçtan önce hesaplandığı için dağılımda borç yoktur
export const risk=(r,n=600)=>{const s=seed(20260101);return monteCarlo(r.inp,{...r.F,debt:0},{n,sEnergy:r.sigma,sPrice:r.a.sPrice,sCapex:r.a.sCapex,sOpex:r.a.sOpex,rng:()=>normal(s)});};
// Aynı hesap parça parça: arayüz donmasın diye adım adım ilerler, sonuç risk() ile aynıdır
export function* riskSteps(r,n=600,k=40){const s=seed(20260101),rng=()=>normal(s),all=[];for(let i=0;i<n;i+=k){all.push(...monteCarlo(r.inp,{...r.F,debt:0},{n:min(k,n-i),sEnergy:r.sigma,sPrice:r.a.sPrice,sCapex:r.a.sCapex,sOpex:r.a.sOpex,rng}).all);yield i/n;}
  const v=all.map(x=>x.npv).sort((a,b)=>a-b),q=p=>v[min(v.length-1,Math.floor(p*v.length))];return {n,all,lossProb:v.filter(x=>x<0).length/n,npv:{p10:q(.1),p50:q(.5),p90:q(.9)}};}
// NPV'yi sıfırlayan sabit fiyat çarpanı → başabaş ortalama satış fiyatı ($/MWh, 1. yıl)
export function breakeven(r){let lo=0,hi=10;const f=k=>project({...r.inp,rev:y=>r.inp.rev(y)*k},r.F).npv;if(f(hi)<0)return null;for(let i=0;i<50;i++){const m=(lo+hi)/2;f(m)<0?lo=m:hi=m;}return r.kpi.capture*hi;}
export const best=R=>R.reduce((a,b)=>b.fin.npv>a.fin.npv?b:a);
export {capacity,BATT_DEFAULT,npv};
