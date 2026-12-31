// --- Proje finansmanı (nominal, yıllık) ---
const {pow,abs,max,min,sqrt}=Math;
export const npv=(r,cf)=>cf.reduce((a,c,t)=>a+c/pow(1+r,t),0); // cf[0]: bugün
// İç verim oranı: −%99 … %1000 aralığında tarama + ikiye bölme. Birden çok kök varsa hepsi döner, ilki kullanılmaz (null)
export function irrAll(cf){const g=[];for(let r=-.99;r<10;r+=r<.5?.01:.1)g.push(r);const out=[];for(let i=1;i<g.length;i++){let a=g[i-1],b=g[i],fa=npv(a,cf),fb=npv(b,cf);if(fa===0){out.push(a);continue;}if(fa*fb<0){for(let k=0;k<100;k++){const m=(a+b)/2,f=npv(m,cf);if(fa*f<=0)b=m;else{a=m;fa=f;}}out.push((a+b)/2);}}return out;}
export function irr(cf){const r=irrAll(cf);return r.length===1?r[0]:null;}
export function payback(cf,rate=0){let c=0;for(let t=0;t<cf.length;t++){const d=cf[t]/pow(1+rate,t);if(c<0&&c+d>=0)return t-1+-c/d;c+=d;}return null;}
export const annuity=(p,r,n)=>r?p*r/(1-pow(1+r,-n)):p/n;
export const crf=(r,n)=>r?r/(1-pow(1+r,-n)):1/n;
export function loanSchedule(p,r,n,{grace=0,type="annuity"}={}){let b=p;const m=n-grace,a=annuity(p,r,m);return Array.from({length:n},(_,i)=>{const interest=b*r,principal=i<grace?0:type==="annuity"?a-interest:p/m;b-=principal;return {interest,principal,balance:abs(b)<1e-6*p?0:b,service:interest+principal};});}
export const wacc=({debt,rd,re,tax})=>debt*rd*(1-tax)+(1-debt)*re;
// Seviyelendirilmiş maliyet: Σ gider/(1+r)^t ÷ Σ enerji/(1+r)^t
export function lcoe(capex,opex,mwh,r){let c=capex,e=0;mwh.forEach((m,i)=>{c+=(Array.isArray(opex)?opex[i]:opex)/pow(1+r,i+1);e+=m/pow(1+r,i+1);});return e?c/e:null;}
// Depolama: gider + şarj maliyeti ÷ boşaltılan enerji
export const lcos=(capex,opex,charge,out,r)=>lcoe(capex,out.map((_,i)=>(Array.isArray(opex)?opex[i]:opex)+charge[i]),out,r);
export const Z={50:0,75:.67449,90:1.28155,95:1.64485,99:2.32635};
export const exceedance=(p50,sigma,p)=>p50*(1-Z[p]*sigma);
export const FIN_DEFAULT={years:25,infl:.02,priceG:0,disc:.08,re:.12,tax:.25,dep:10,debt:.7,rd:.075,tenor:12,grace:0,dscr:1.3,degr:.005,vat:0,salvage:0,decom:.02,workingDays:0};
// in: capex ($), opex ($/yıl), rev: yıllık gelir dizisi ya da (y)=>$, energy: yıl 1 MWh. Dönüş: yıllık tablo ve ölçüler
export function project(input,f0={}){
  const f={...FIN_DEFAULT,...f0},N=f.years,rows=[],repl=input.replace||{};let carry=0;
  const rev=y=>typeof input.rev==="function"?input.rev(y):Array.isArray(input.rev)?input.rev[y-1]:input.rev*pow(1-f.degr,y-1)*pow(1+f.priceG,y-1);
  const energy=y=>typeof input.energy==="function"?input.energy(y):(input.energy||0)*pow(1-f.degr,y-1);
  const base=Array.from({length:N},(_,i)=>{const y=i+1,R=rev(y),O=input.opex*pow(1+f.infl,i),ebitda=R-O,cap=repl[y]||0,dep=(y<=f.dep?input.capex/f.dep:0)+Object.entries(repl).reduce((a,[k,v])=>a+(y>+k&&y<=+k+f.dep?v/f.dep:0),0);return {y,rev:R,opex:O,ebitda,dep,capex:cap,mwh:energy(y)};});
  // borç: kaldıraç sınırı ile hedef DSCR'dan küçüğü (vergi kalkanı yinelemeli)
  let debt=f.debt*input.capex;const calc=D=>{const s=D>0?loanSchedule(D,f.rd,f.tenor,{grace:f.grace}):[];carry=0;return base.map((b,i)=>{const l=s[i]||{interest:0,principal:0,balance:0,service:0};let ebt=b.ebitda-b.dep-l.interest;const use=min(carry,max(0,ebt));const taxable=max(0,ebt-use);carry=carry-use+max(0,-ebt);const tax=taxable*f.tax,end=b.y===N?input.capex*(f.salvage-f.decom):0,cfads=b.ebitda-tax-b.capex;return {...b,interest:l.interest,principal:l.principal,balance:l.balance,service:l.service,ebt,tax,net:ebt-tax,cfads,end,equity:cfads-l.service+end,dscr:l.service?cfads/l.service:null};});};
  if(f.debt>0&&f.dscr>0)for(let k=0;k<40;k++){const r=calc(debt).filter(x=>x.dscr!=null),m=min(...r.map(x=>x.dscr));if(!(m>0)){debt=0;break;}if(m>=f.dscr-1e-6)break;debt*=max(.2,m/f.dscr);}
  const t=calc(debt),un=calc(0),eq0=input.capex-debt,pcf=[-input.capex,...un.map(x=>x.cfads+x.end)],ecf=[-eq0,...t.map(x=>x.equity)],pre=[-input.capex,...base.map(b=>b.ebitda-b.capex)];
  const ds=t.filter(x=>x.dscr!=null).map(x=>x.dscr),op=base.map(b=>b.opex+b.capex),en=base.map(b=>b.mwh),pvCF=t.slice(0,f.tenor).reduce((a,x,i)=>a+x.cfads/pow(1+f.rd,i+1),0);
  return {f,rows:t,debt,equity:eq0,npv:npv(f.disc,pcf),irr:irr(pcf),irrPre:irr(pre),eirr:eq0>0?irr(ecf):null,enpv:npv(f.re,ecf),lcoe:input.energy?lcoe(input.capex,op,en,f.disc):null,payback:payback(pcf),dpayback:payback(pcf,f.disc),dscrMin:ds.length?min(...ds):null,dscrAvg:ds.length?ds.reduce((a,b)=>a+b,0)/ds.length:null,llcr:debt?pvCF/debt:null,pcf,ecf,wacc:wacc({debt:debt/input.capex,rd:f.rd,re:f.re,tax:f.tax})};
}
// Monte Carlo: üretim, fiyat, yatırım, gider normal dağılımlı (kesilmiş); aynı tohum aynı sonucu verir
export function monteCarlo(input,f,{n=1000,sEnergy=.06,sPrice=.15,sCapex=.08,sOpex=.1,rng}){
  const out=[],cl=(m,s)=>max(.3,1+s*m);
  for(let i=0;i<n;i++){const e=cl(rng(),sEnergy),p=cl(rng(),sPrice),c=cl(rng(),sCapex),o=cl(rng(),sOpex),rev=y=>(typeof input.rev==="function"?input.rev(y):input.rev*pow(1-(f.degr??FIN_DEFAULT.degr),y-1)*pow(1+(f.priceG||0),y-1))*e*p;
    const r=project({...input,capex:input.capex*c,opex:input.opex*o,rev,energy:(typeof input.energy==="function"?y=>input.energy(y)*e:input.energy*e)},f);out.push({npv:r.npv,irr:r.irr,lcoe:r.lcoe,dscr:r.dscrMin});}
  const q=(k,p)=>{const a=out.map(x=>x[k]).filter(x=>x!=null&&isFinite(x)).sort((x,y)=>x-y);return a.length?a[min(a.length-1,Math.floor(p*a.length))]:null;};
  const stat=k=>({p10:q(k,.1),p50:q(k,.5),p90:q(k,.9)});return {n,npv:stat("npv"),irr:stat("irr"),lcoe:stat("lcoe"),lossProb:out.filter(x=>x.npv<0).length/n,all:out,mean:out.reduce((a,x)=>a+x.npv,0)/n,sd:sqrt(out.reduce((a,x)=>a+x.npv**2,0)/n-(out.reduce((a,x)=>a+x.npv,0)/n)**2)};
}
