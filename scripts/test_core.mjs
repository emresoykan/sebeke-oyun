// Mühendislik çekirdeği: bağımsız referanslarla karşılaştırma (scripts/fixtures/core.json; build_core_fixtures.py) ve elle denetlenen senaryolar.
// REPORT=1 ile sapma tablosu docs/model-dogrulama.json dosyasına yazılır.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import * as S from "../src/core/solar.js";
import * as W from "../src/core/wind.js";
import * as H from "../src/core/hydro.js";
import * as B from "../src/core/storage.js";
import * as G from "../src/core/grid.js";
import * as F from "../src/core/finance.js";
import * as L from "../src/core/ledger.js";
import * as E from "../src/core/balance.js";
import {LINES,TRAFOS,current,dropPct,lineLoss} from "../src/core/lines.js";
import {decode,synthetic,climateAt,annual,importCSV} from "../src/core/weather.js";
import {seed,normal,next} from "../src/core/rng.js";
const root=new URL("../",import.meta.url),fx=JSON.parse(readFileSync(new URL("scripts/fixtures/core.json",root))),ix=JSON.parse(readFileSync(new URL("public/data/wx/index.json",root))).sites;
const wxOf=id=>{const b=readFileSync(new URL(`public/data/wx/${id}.bin`,root));return decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),{...ix[id],id});};
const report={versions:fx.versions,rows:[]},rec=(name,ref,unit,max,mean,n)=>report.rows.push({name,ref,unit,max,mean,n});
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,`${m||""} ${a} ≠ ${b} (±${t})`);
const stats=d=>({max:Math.max(...d.map(Math.abs)),mean:d.reduce((a,b)=>a+Math.abs(b),0)/d.length});

test("güneş konumu pvlib SPA ile uyumlu",()=>{
  const z=[],a=[];for(const[ts,lat,lon,zen,app,azi]of fx.sun){const s=S.sunPosition(ts,lat,lon);if(zen<95){z.push(s.zen-zen);if(zen>3&&zen<90)a.push(((s.azi-azi+540)%360-180)*Math.sin(zen*Math.PI/180));if(zen<88)near(s.app,app,.03,"görünür");}}
  const q=stats(z),w=stats(a);rec("Güneş başucu açısı","pvlib SPA","°",q.max,q.mean,z.length);rec("Güneş azimutu (sin z ağırlıklı)","pvlib SPA","°",w.max,w.mean,a.length);assert.ok(q.max<.03&&w.max<.03,JSON.stringify([q,w]));
});
test("ışınım zinciri pvlib ile uyumlu",()=>{
  const d={erbs:[],isotropic:[],haydavies:[],perez:[],iam:[],mask:[],shade:[],trk:[],tc:[]};
  for(const v of fx.poa){const[ghi,zen,azi,tilt,az,doy]=v.inp,e=S.erbs(ghi,zen,doy);d.erbs.push(e.dni-v.dni,e.dhi-v.dhi);
    for(const m of["isotropic","haydavies","perez"])d[m].push(S.planeOfArray({ghi,dni:v.dni,dhi:v.dhi,zen,azi,tilt,az,doy,model:m}).total-v[m]);
    d.iam.push(S.iamPhysical(v.aoi)-v.iam);if(v.mask!=null)d.mask.push(S.maskingLoss(tilt,.4)-v.mask);if(v.shade!=null)d.shade.push(S.rowShade(zen,azi,tilt,az,.4)-v.shade);
    const t=S.trackerAngle(zen,azi);if(v.trk!=null)d.trk.push(t.rot-v.trk);d.tc.push(S.cellFaiman(800*Math.cos(zen*Math.PI/180),20,3)-v.tc);}
  const lim={erbs:.5,isotropic:.05,haydavies:.5,perez:1.5,iam:.001,mask:.002,shade:.002,trk:.02,tc:.01},n={erbs:["Erbs ayrıştırması","W/m²"],isotropic:["Panel düzlemi, izotropik","W/m²"],haydavies:["Panel düzlemi, Hay-Davies","W/m²"],perez:["Panel düzlemi, Perez","W/m²"],iam:["Geliş açısı katsayısı","-"],mask:["Sıra maskesi (Passias)","-"],shade:["Sıra gölgesi","-"],trk:["İzleyici açısı (geri izleme)","°"],tc:["Hücre sıcaklığı (Faiman)","°C"]};
  for(const k in d){const q=stats(d[k]);rec(n[k][0],"pvlib",n[k][1],q.max,q.mean,d[k].length);assert.ok(q.max<lim[k],k+" "+JSON.stringify(q));}
  const q=stats(fx.inv.map(([p,ac])=>S.inverterAC(p,1)-ac));rec("Evirici (PVWatts)","pvlib","pu",q.max,q.mean,fx.inv.length);assert.ok(q.max<1e-5);
});
test("yıllık GES üretimi NREL PVWatts V8 ile ±%3",()=>{
  for(const id in fx.pvwatts){const wx=wxOf(id);for(const k of["fixed","track"]){
    // PVWatts'ın %10 toplam kaybı: aynı toplamı veren kayıp dağılımı
    const r=S.simulatePV({mwdc:1,mwac:.8,track:k==="track",tilt:30,gcr:.4,module:"mono",loss:{soiling:.02,mismatch:.02,wiring:.02,other:.0287,acWiring:0,trafo:0,availability:0}},wx),d=(r.mwh*1000/fx.pvwatts[id][k].kwh-1)*100,p=(r.poa/fx.pvwatts[id][k].poa-1)*100;
    rec(`Yıllık üretim ${ix[id].n} ${k==="track"?"izleyicili":"sabit"}`,"PVWatts V8 (PySAM)","%",d,p,1);assert.ok(Math.abs(d)<3,`${id} ${k}: %${d.toFixed(2)} (ışınım %${p.toFixed(2)})`);}}
});
test("A: 5 MWdc, 800 W/m², 25 °C, %96 evirici → 3,84 MW",()=>near(S.simpleAC({pdc0:5,g:800,tc:25,eta:.96}),3.84,1e-9));
test("kırpma, sıcaklık ve yön beklenen yönde çalışır",()=>{
  assert.equal(S.inverterAC(20,8),8);assert.ok(S.dcPower(1000,60,1)<S.dcPower(1000,25,1));const wx=wxOf("konya"),y=o=>S.simulatePV({mwdc:10,mwac:8,...o},wx);
  const a=y({}),b=y({track:true}),c=y({az:90}),d=y({limit:5});assert.ok(b.mwh>a.mwh*1.08&&c.mwh<a.mwh&&d.mwh<a.mwh&&Math.max(...d.mw)<=5);assert.ok(a.yield>1500&&a.yield<1800,`Konya özgül verim ${a.yield}`);
  let e=0;for(const x of a.mw)e+=x;near(e,a.loss.out,1e-6);
});
test("rüzgâr: yoğunluk, kayma, güç eğrisi windpowerlib ile; iz kaybı fiziksel",()=>{
  for(const[a,t,r]of fx.wind.rho)near(W.airDensity(a,t),r,1e-5);[4,9].flatMap(v=>[85,120].map(h=>W.shearPower(v,50,h,.2))).forEach((x,i)=>near(x,fx.wind.shear[i],1e-5));
  const T={mw:3,d:120,cutIn:0,cutOut:25,curve:fx.wind.curve},q=stats(fx.wind.curve.pts.map(([v,r,p])=>W.turbinePower(T,v,r)-p));rec("Yoğunluk düzeltmeli güç eğrisi","windpowerlib","MW",q.max,q.mean,60);assert.ok(q.max<1e-3,JSON.stringify(q));
  const t=W.TURBINES.t3;near(W.jensen([{x:0,y:0},{x:0,y:-5*t.d}],t,8,0)[1],1-(1-Math.sqrt(.2))/(1+.075*5*2)**2,1e-9,"Jensen elle");assert.equal(W.jensen([{x:0,y:0},{x:0,y:-5*t.d}],t,8,0)[0],1);assert.equal(W.jensen([{x:0,y:0},{x:0,y:-5*t.d}],t,8,90)[1],1);
  assert.equal(W.turbinePower(t,26),0);near(W.turbinePower(t,15),t.mw,.01);let m=0;for(let v=3;v<14;v+=.25){const p=W.turbinePower(t,v);assert.ok(p>=m-1e-9);m=p;assert.ok(p<=.593*.5*1.225*Math.PI*(t.d/2)**2*(v*1.12)**3/1e6+1e-6,"Betz");}
  const r=W.simulateWind({n:4,alt:300},wxOf("balikesir"));assert.ok(r.cf>.2&&r.cf<.5,`kf ${r.cf}`);const w=W.weibull(wxOf("balikesir").ws50);assert.ok(w.k>1.4&&w.k<3);
});
test("hidro: güç formülü ve su korunumu",()=>{
  near(H.hydroPower(10,100,.9),8.829,1e-9);const s={cfg:{vMin:10,vMax:40,hMin:60,hMax:90,qMax:30,mw:22,pipe:{L:400,D:3}},v:20};let q0=20,inn=0,out=0;for(let i=0;i<500;i++){const r=H.reservoirHour(s,{inflow:25+15*Math.sin(i/40),demand:i%24>7?14:4,env:2});assert.ok(r.err<1e-9);inn+=(25+15*Math.sin(i/40))*.0036;out+=(r.q+r.eco+r.spill)*.0036;}near(q0+inn-out,s.v,1e-6);assert.ok(H.headLoss(10,{L:1000,D:2})>H.headLoss(5,{L:1000,D:2}));
});
test("B: 10 MWh + 5 MW × 1 sa × 0,95 → 14,75 MWh; batarya korunumu",()=>{
  const b=B.makeBattery({mw:5,mwh:20},.5);B.battStep(b,-5);near(b.e,14.75,1e-9);
  const c=B.makeBattery({mw:5,mwh:20,self:1e-4},.5),r=seed(3);let ch=0,dis=0,loss=0;const e0=c.e;for(let i=0;i<5000;i++){const s=B.battStep(c,(next(r)-.5)*14);assert.ok(!(s.ch>0&&s.dis>0));ch+=s.ch;dis+=s.dis;loss+=s.loss;assert.ok(c.e>=-1e-9&&c.e<=B.capacity(c)+1e-9);assert.ok(s.ch<=5&&s.dis<=5);}near(ch-dis-loss,c.e-e0,1e-6);assert.ok(c.soh<1&&c.soh>.7);
});
test("batarya planı: fiyat farkı kazancı ve sınırlar",()=>{
  const b=B.makeBattery({mw:5,mwh:10},.05),p=B.planDay(b,[20,20,20,20,90,90,90,90]);let m=0;p.forEach((x,i)=>{const r=B.battStep(b,x);m+=(r.dis-r.ch)*(i<4?20:90);});assert.ok(m>500,"kâr "+m);assert.ok(B.planDay(B.makeBattery({mw:5,mwh:10},.05),[50,50,50,50]).every(x=>Math.abs(x)<1e-9),"düz fiyatta çalışmamalı");
});
test("C ve D: enerji ve gelir",()=>{near(E.energy(4,30),2,1e-12);near(E.revenue(100,50),5000,1e-9);});
test("E: 10 = 8 + 1 + 0,5 + 0,5",()=>{const s=E.split({generation:10,load:8,chargeMax:1,exportMax:.5});assert.deepEqual(s,{load:8,charge:1,exported:.5,curtailed:.5,imported:0});assert.ok(E.balance({generation:10,load:8,charge:1,exported:.5,curtailed:.5}).ok);assert.ok(!E.balance({generation:10,load:8}).ok);});
test("güç akışı pandapower ile uyumlu (radyal, halkalı, DC)",()=>{
  const dv=[],dl=[],dt=[],dd=[];
  for(const{spec,meshed,ref}of fx.nets){const net={buses:spec.buses.map(b=>({...b})),branches:spec.branches.map(b=>({...b}))},nr=G.solve(net,{method:"nr"}),au=G.solve(net),dc=G.solve(net,{method:"dc"});assert.ok(nr.ok&&au.ok&&dc.ok);assert.equal(au.method[0],meshed?"nr":"radial");
    for(const r of[nr,au]){for(const k in ref.nr.v)dv.push(r.bus[k].v-ref.nr.v[k]);for(const k in ref.nr.br){dl.push(r.branch[k].loss-ref.nr.br[k].loss);dt.push(r.branch[k].load-ref.nr.br[k].load);}near(r.slack.hv.p,ref.nr.slack,1e-4);
      let inj=r.slack.hv.p;for(const b of net.buses)inj+=b.p||0;near(inj,r.loss,1e-5,"enerji korunumu");}
    for(const k in ref.dc.br)dd.push(dc.branch[k].p-ref.dc.br[k].p);}
  for(const[n,d,u,l]of[["AC gerilim",dv,"pu",1e-5],["AC dal kaybı",dl,"MW",1e-5],["AC dal yüklenmesi",dt,"pu",2e-4],["DC dal akışı",dd,"MW",.05]]){const q=stats(d);rec(n,"pandapower",u,q.max,q.mean,d.length);assert.ok(q.max<l,n+" "+JSON.stringify(q));}
});
test("çözülemeyen ağ için sonuç uydurulmaz",()=>{
  const net={buses:[{id:"s",kv:34.5,slack:true},{id:"a",kv:34.5,p:-400,q:-200}],branches:[{id:1,a:"s",b:"a",line:LINES.raven,km:30}]};for(const m of["auto","nr"]){const r=G.solve(net,{method:m});assert.equal(r.ok,false);assert.ok(r.reason);assert.equal(r.bus.a.v,0);}
});
test("F: tek besleme açılınca mahalle söner, ikinci hat geri getirir; N-1",()=>{
  const buses=[{id:"tm",kv:34.5,slack:true,v:1.02},{id:"m1",kv:34.5},{id:"mah",kv:.4,p:-.6,q:-.15}],one=[{id:"h1",a:"tm",b:"m1",line:LINES.pigeon,km:3},{id:"t",a:"m1",b:"mah",trafo:TRAFOS.d1000}];
  assert.ok(G.solve({buses,branches:one}).bus.mah.live);const cut=G.solve({buses,branches:one.map(b=>b.id==="h1"?{...b,on:false}:b)});assert.equal(cut.bus.mah.live,false);assert.deepEqual(cut.dead.sort(),["m1","mah"]);
  const two=[...one,{id:"h2",a:"tm",b:"m1",line:LINES.raven,km:4}],r=G.solve({buses,branches:two.map(b=>b.id==="h1"?{...b,on:false}:b)});assert.ok(r.bus.mah.live&&r.bus.mah.v>.9);
  const line=b=>!!b.line;assert.equal(G.nMinus1({buses,branches:one},{only:line})[0].ok,false);assert.ok(G.nMinus1({buses,branches:two},{only:line}).every(x=>x.ok));
});
test("üç faz formülleri ve güvenilirlik endeksleri",()=>{near(current(10,34.5),.16735,1e-4);near(lineLoss(10,5,LINES.pigeon),3*.16735**2*.337*5,1e-3);assert.ok(dropPct(5,1,10,LINES.pigeon)>1);const r=G.reliability([{customers:500,hours:2,mwh:1},{customers:1000,hours:.5,mwh:.7}],1000);near(r.saifi,1.5,1e-9);near(r.saidi,1.5,1e-9);near(r.ens,1.7,1e-9);});
test("finans: İVO, NBD, kredi numpy-financial ile",()=>{
  const d=[];for(const[c,i,n]of fx.fin.irr){const r=F.irr(c);d.push((r-i)*100);near(F.npv(.08,c),n,1e-3);}const q=stats(d);rec("İç verim oranı","numpy-financial","puan",q.max,q.mean,d.length);assert.ok(q.max<1e-4);
  for(const[p,r,n,a,ip,pp]of fx.fin.pmt){near(F.annuity(p,r,n),a,1e-3);const s=F.loanSchedule(p,r,n);near(s[2].interest,ip,1e-3);near(s[2].principal,pp,1e-3);near(s[n-1].balance,0,1e-3);near(s.reduce((x,y)=>x+y.principal,0),p,1e-2);}
  assert.equal(F.irr([-100,230,-132]),null,"iki köklü akış");assert.equal(F.irrAll([-100,230,-132]).length,2);near(F.payback([-100,50,50,50]),2,1e-9);near(F.lcoe(1000,0,[100,100],0),5,1e-9);
});
test("proje modeli: borç DSCR'a uyar, NBD WACC'ta elle hesapla aynı, tablo tutarlı",()=>{
  const r=F.project({capex:6.5e6,opex:1.2e5,rev:9.5e5,energy:17000},{years:25});assert.ok(r.dscrMin>=1.3-1e-4);assert.ok(r.debt<=.7*6.5e6+1);near(r.debt+r.equity,6.5e6,1);near(r.rows[11].balance,0,1);
  for(const x of r.rows){near(x.rev-x.opex,x.ebitda,1e-6);near(x.cfads,x.ebitda-x.tax-x.capex,1e-6);}assert.ok(r.irr>0&&r.irr<.2);assert.ok(r.irrPre>r.irr);near(F.npv(r.irr,r.pcf),0,1);
  const s=seed(5),a=F.monteCarlo({capex:6.5e6,opex:1.2e5,rev:9.5e5,energy:17000},{years:25},{n:300,rng:()=>normal(s)}),z=seed(5),b=F.monteCarlo({capex:6.5e6,opex:1.2e5,rev:9.5e5,energy:17000},{years:25},{n:300,rng:()=>normal(z)});assert.deepEqual(a.npv,b.npv);assert.ok(a.npv.p10<a.npv.p50&&a.npv.p50<a.npv.p90);
});
test("defter: çift kayıt dengeli, aynı işlem ikinci kez işlenmez",()=>{
  const l=L.makeLedger();assert.ok(L.post(l,"cap",0,[["cash",1e6],["capital",-1e6]]).ok);assert.ok(L.post(l,"b1",1,[["assets",4e5],["cash",-4e5]]).ok);assert.ok(L.post(l,"h1",1,[["cash",5000],["retail",-5000]]).ok);assert.equal(L.post(l,"h1",1,[["cash",5000],["retail",-5000]]).dup,true);assert.ok(!L.post(l,"x",1,[["cash",5]]).ok);
  near(L.cash(l),605000,1e-9);const s=L.statements(l);assert.ok(s.ok);near(s.net,5000,1e-9);near(s.assets,1005000,1e-9);
});
test("sentetik yıl aylık iklimi korur; CSV içe aktarma denetlenir",()=>{
  const b=readFileSync(new URL("public/data/wx/climate.bin",root)),c=new Uint8Array(b),d=[];
  for(const id of["konya","balikesir","berlin","dubai","singapur","helsinki"]){const s=ix[id],real=wxOf(id),syn=synthetic(s.lat,s.lon,climateAt(c,s.lat,s.lon),{tz:s.tz,alt:s.alt});const cl=climateAt(c,s.lat,s.lon).reduce((a,m,i)=>a+m.ghi*[31,28,31,30,31,30,31,31,30,31,30,31][i]*24/1000,0);near(annual(syn).ghi,cl,1);
    const cfg={mwdc:1,mwac:.8,track:false},e=(S.simulatePV(cfg,syn).yield/S.simulatePV(cfg,real).yield-1)*100;d.push(e);rec(`Sentetik yıl GES verimi ${s.n}`,"tipik yıl (NASA)","%",e,(annual(syn).ghi/annual(real).ghi-1)*100,1);}
  assert.ok(Math.max(...d.map(Math.abs))<12,d.map(x=>x.toFixed(1)).join());
  const w=wxOf("konya"),csv="ghi,t,ws10\n"+Array.from({length:8760},(_,i)=>[w.ghi[i].toFixed(1),w.t[i].toFixed(1),(w.ws50[i]*.798).toFixed(2)].join()).join("\n"),r=importCSV(csv,{lat:37.9,lon:32.4,tz:3});assert.ok(r.ok);const y=S.simulatePV({mwdc:1,mwac:.8},r.data).yield/S.simulatePV({mwdc:1,mwac:.8},w).yield;assert.ok(Math.abs(y-1)<.04,`Erbs ile ${y}`);assert.equal(importCSV("a,b\n1,2",{lat:0,lon:0}).ok,false);
});
process.on("exit",()=>{if(process.env.REPORT)writeFileSync(new URL("docs/model-dogrulama.json",root),JSON.stringify(report,null,1));});
