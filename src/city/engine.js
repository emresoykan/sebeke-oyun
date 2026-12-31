// --- Yaşayan şehir: simülasyon motoru (arayüzsüz, tohumlu) ---
// Durum S düz JSON'dur. Oyuncu kararları act(), zaman step() ile işler; ikisi de yalnızca S'yi ve hava bağlamını (ctx) kullanır,
// bu yüzden aynı tohum + aynı kararlar her hızda aynı sonucu verir. Fizik ve finans src/core modüllerinden gelir.
import { T } from "../i18n.js";
import { N, terrain, rc, idx, neigh, dist, around, stepKm, route } from "./map.js";
import { ROADS, BRIDGE, ZONES, PROF, LEVELS, PF, LV_LOSS, HH, K, TR_KINDS, TR_R, LINE_KINDS, EV_PRICE, TM_UP, EXTRA, FINC, MARKETS, RIVALS, chapter } from "./data.js";
import { sunSeries, pvHour, simulatePV, PV_DEFAULT } from "../core/solar.js";
import { TURBINES, turbinePower, shearPower, airDensity, simulateWind, jensen, WIND_LOSS } from "../core/wind.js";
import { makeBattery, battStep, canCharge, canDischarge, capacity, planDay, cycles } from "../core/storage.js";
import { solve } from "../core/grid.js";
import { LINES } from "../core/lines.js";
import { post, prune, makeLedger, cash, balance, statements } from "../core/ledger.js";
import { annuity, npv, irr, lcoe } from "../core/finance.js";
import { MDAYS, MSTART } from "../core/weather.js";
import { next, normal, seed as mkSeed, hash } from "../core/rng.js";
import { rollCrisis, resolveCrisis, crisisOptions } from "./events.js";
import { missionsOf } from "./missions.js";
export const VERSION=2,DAY=24,YEAR=288; // bir oyun yılı 12 temsil günü
const {min,max,abs,round,floor,ceil}=Math,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,Q=Math.tan(Math.acos(PF));
const RT=new WeakMap();
export function rt(S){let r=RT.get(S);if(!r){r={dirty:true,occ:null,net:null,live:{},res:null,ev:[],est:new Map()};RT.set(S,r);}return r;}
export const touch=S=>{const r=rt(S);r.dirty=true;r.occ=null;};
export const terr=S=>terrain(S.ch);
export const market=S=>MARKETS[chapter(S.ch).market];
export const money=S=>cash(S.led);
export const debt=S=>S.loans.reduce((a,l)=>a+l.bal,0);
export const assets=S=>balance(S.led,"assets")+balance(S.led,"depr");
export const worth=S=>money(S)+assets(S)-debt(S);
export const day=S=>floor(S.t/DAY);
export const hour=S=>S.t%DAY;
export const month=S=>(chapter(S.ch).start+day(S))%12;
export const year=S=>floor((chapter(S.ch).start+day(S))/12)+1;
export const dm=S=>MDAYS[month(S)];
export const isBuilt=(S,e)=>e.d<=S.t;
export const sizeOf=e=>e.k==="b"?1:K[e.k].size;
export const cellsOf=(e,s=sizeOf(e))=>s===1?[e.i]:[e.i,e.i+1,e.i+N,e.i+N+1];
export const center=e=>{const[r,c]=rc(e.i),o=(sizeOf(e)-1)/2;return [r+o,c+o];};
const cdist=(a,b)=>{const p=center(a),q=center(b);return Math.hypot(p[0]-q[0],p[1]-q[1]);};
export function occ(S){const r=rt(S);if(r.occ)return r.occ;const o=new Int32Array(N*N);for(const e of Object.values(S.e))for(const c of cellsOf(e))o[c]=e.id;return r.occ=o;}
export const at=(S,i)=>S.e[occ(S)[i]]||null;
export const list=(S,f)=>Object.values(S.e).filter(typeof f==="string"?e=>e.k===f:f);
export const mine=e=>e.o==="p";
export const isElec=e=>e.k!=="b"&&!!K[e.k].elec||e.k==="fab";
export const ekey=(a,b)=>a<b?a*1000+b:b*1000+a;
export const ends=k=>[floor(k/1000),k%1000];
export const say=(S,m,k="info",x={})=>{S.log.unshift({t:S.t,m,k});if(S.log.length>50)S.log.pop();rt(S).ev.push({k:"log",m,tone:k,...x});};
const emit=(S,k,x={})=>rt(S).ev.push({k,...x});
export const takeEvents=S=>{const r=rt(S),e=r.ev;r.ev=[];return e;};
const book=(S,id,lines,memo)=>{const r=post(S.led,id,S.t,lines,memo);if(!r.ok&&!r.dup)throw Error("defter: "+JSON.stringify(r));return r;};
const uid=(S,p)=>p+(++S.nid);
export const spend=(S,p,acc,v,memo)=>v>0&&book(S,uid(S,p),[[acc,v],["cash",-v]],memo);

// --- Kurulum ---
export function create(ch,ctx,{seed,level=0,cashMul=1,free=false}={}){
  const c=chapter(ch),t=terrain(ch),s=(seed??hash(ch+Date.now()))>>>0;
  const S={v:VERSION,ch,seed:s,lvl:level,free,t:6,nid:0,road:Array(N*N).fill(0),zone:Array(N*N).fill(0),e:{},ln:{},led:makeLedger(),loans:[],tariff:MARKETS[c.market].tariff,sat:62,
    rng:{m:mkSeed(s^0x11),g:mkSeed(s^0x22),e:mkSeed(s^0x33),r:mkSeed(s^0x44),w:mkSeed(s^0x55)},wd:0,px:null,px1:null,ar:0,tm:{mva:c.mva,conn:c.conn},log:[],hist:[],h48:[],riv:[],ppa:[],tender:null,crisis:null,lastCrisis:0,fx:{},acc:{},rel:{h:0,c:0,ens:0},
    stat:{gen:0,imp:0,exp:0,load:0,cur:0,uns:0,co2:0,peak:0},mis:0,misDone:[],star:0,lossCarry:0,plan:{},pop0:0,over:false};
  book(S,"capital",[["cash",c.cash*cashMul],["capital",-c.cash*cashMul]],"Sermaye");
  add(S,"tm",idx(...c.tm),{o:"m",d:0});
  const cost=(a,b)=>t.water[b]?Infinity:occ(S)[b]?Infinity:1+max(0,t.slope[b]-6)*.35,G=idx(...c.gate),V=idx(...c.vil);
  const tmDoor=around(idx(...c.tm),2).filter(i=>!occ(S)[i]&&!t.water[i]&&neigh(i).some(j=>occ(S)[j]));
  const r1=route(G,V,cost);for(const i of r1.cells)S.road[i]=2;const r2=route(r1.cells,tmDoor,cost);if(r2)for(const i of r2.cells)S.road[i]=2;
  // eski mahalle: yol boyunda sekiz yapı, elektriksiz
  const main=r1.cells.slice(-5),sideR=route(V,around(V,3).filter(i=>!S.road[i]&&!t.water[i]&&t.slope[i]<18&&dist(i,V)>2.4&&main.every(m=>dist(m,i)>1.5))[0]??V,cost);if(sideR)for(const i of sideR.cells)S.road[i]||=1;
  const cand=around(V,3.4).filter(i=>!S.road[i]&&!t.water[i]&&t.slope[i]<20&&neigh(i).some(j=>S.road[j])),cov=i=>cand.filter(j=>j!==i&&dist(i,j)<=TR_R-.05);
  // köyün ortasında tek trafonun sekiz yapıyı da besleyebileceği boş bir meydan kalır
  const sq=cand.reduce((a,i)=>cov(i).length>cov(a).length?i:a,cand[0]),spots=cov(sq).sort((a,b)=>dist(a,V)-dist(b,V)).slice(0,8);S.sq=sq;
  spots.forEach((i,n)=>{const z=n===2?"c":"r";S.zone[i]=z==="c"?2:1;add(S,"b",i,{o:"m",d:0,z,lv:1,v:floor(next(S.rng.g)*1e6),ps:0,dk:0});});
  S.riv=RIVALS.slice(0,c.rivals).map(r=>({id:r.id,cash:c.cash*.8,debt:0,pay:0,rev:0,won:0}));
  S.pop0=people(S).pop;startDay(S,ctx);touch(S);return S;
}
function add(S,k,i,x){const e={id:++S.nid,k,i,...x};S.e[e.id]=e;touch(S);return e;}

// --- Nüfus ve iş ---
export function people(S){let hh=0,jobs=0,jc=0,n=0;for(const e of Object.values(S.e)){if(e.k==="b"&&isBuilt(S,e)){const l=LEVELS[e.z][e.lv];hh+=l.hh||0;jobs+=l.jobs||0;if(e.z==="c")jc+=l.jobs;n++;}else if(e.k==="sch"&&isBuilt(S,e))jobs+=30;else if(e.k==="hos"&&isBuilt(S,e))jobs+=160;else if(e.k==="fab"&&isBuilt(S,e))jobs+=340;}
  return {hh,pop:round(hh*HH),jobs,jc,n,workers:hh*HH*.42};}
export const customers=e=>e.k==="b"?(LEVELS[e.z][e.lv].hh||(e.z==="c"?6*e.lv:e.lv)):e.k==="hos"?20:e.k==="fab"?10:1;

// --- Şebeke modeli ---
// Hatlar hücreden hücreye kenarlardır; ara direkler tek dalda toplanır. TM 34,5 kV barası kaynaktır (yük altında kademe değiştirici
// gerilimi 1,03 pu'da tutar: varsayım). Trafoların AG barası ayrı düğümdür.
export function topology(S){
  const r=rt(S);if(!r.dirty&&r.net)return r;const o=occ(S),raw=new Map(),t=terr(S);
  const nodeOf=c=>{const e=S.e[o[c]];return e&&isElec(e)&&isBuilt(S,e)&&!(e.o||"").startsWith("r")?"e"+e.id:"c"+c;};
  const put=(n,x)=>{if(!raw.has(n))raw.set(n,[]);raw.get(n).push(x);};
  for(const k in S.ln){const l=S.ln[k];if(l.d>S.t||l.open||l.fail>S.t)continue;const[a,b]=ends(+k),A=nodeOf(a),B=nodeOf(b);if(A===B)continue;const x={k:+k,a:A,b:B,t:l.t,km:stepKm(t,a,b)};put(A,x);put(B,x);}
  const isEnt=n=>n[0]==="e",keep=n=>{const l=raw.get(n);return isEnt(n)||l.length!==2||l[0].t!==l[1].t;};
  const br=[],bus=new Map(),mapK={},done=new Set(),addBus=n=>{if(!bus.has(n))bus.set(n,{id:n,kv:34.5,p:0,q:0});};
  const starts=[...raw.keys()].filter(keep);if(!starts.length&&raw.size)starts.push(raw.keys().next().value);
  const walk=s=>{for(const f of raw.get(s)||[]){if(done.has(f.k))continue;let n=s,e=f,km=0;const ks=[];for(;;){done.add(e.k);ks.push(e.k);km+=e.km;n=e.a===n?e.b:e.a;if(keep(n)||n===s)break;const nx=raw.get(n).find(x=>!done.has(x.k));if(!nx)break;e=nx;}
      addBus(s);addBus(n);if(n!==s){const id="b"+ks[0];br.push({id,a:s,b:n,line:LINES[f.t],t:f.t,km,ks});for(const k of ks)mapK[k]=id;}else for(const k of ks)mapK[k]=null;}};
  starts.forEach(walk);
  const tm=list(S,"tm")[0],TM="e"+tm.id;addBus(TM);bus.get(TM).slack=true;bus.get(TM).v=1.03;
  const trs=list(S,e=>e.k==="tr"&&isBuilt(S,e));
  for(const e of Object.values(S.e))if(isElec(e)&&isBuilt(S,e)&&!(e.o||"").startsWith("r"))addBus("e"+e.id);
  for(const e of trs){const l="l"+e.id;bus.set(l,{id:l,kv:.4,p:0,q:0});br.push({id:"t"+e.id,a:"e"+e.id,b:l,trafo:TR_KINDS[e.tk],on:!(e.fail>S.t)});}
  // bağlı bileşenler (enerjili mi, ada mı)
  const buses=[...bus.values()],ix=new Map(buses.map((b,i)=>[b.id,i])),comp=new Int32Array(buses.length).fill(-1),adj=buses.map(()=>[]);br.forEach(b=>{if(b.on===false)return;const a=ix.get(b.a),c=ix.get(b.b);adj[a].push(c);adj[c].push(a);});
  let n=0;for(let i=0;i<buses.length;i++){if(comp[i]>=0)continue;const q=[i];comp[i]=n;for(const x of q)for(const y of adj[x])if(comp[y]<0){comp[y]=n;q.push(y);}n++;}
  const cOf=id=>ix.has(id)?comp[ix.get(id)]:-1,main=cOf(TM);
  Object.assign(r,{net:{buses,branches:br},ix,comp,cOf,main,ncomp:n,mapK,trs,tm,TM,dirty:false,raw});assign(S,r);r.weak=null;return r;
}
// Ada: ana trafoya bağlı değil ama şebeke kurabilen (batarya, biyogaz) kaynağı var
const former=(S,r,c)=>list(S,e=>mine(e)&&(e.k==="bess"||e.k==="bio")&&isBuilt(S,e)&&!(e.fail>S.t)&&r.cOf("e"+e.id)===c);
export const consumers=S=>Object.values(S.e).filter(e=>isBuilt(S,e)&&(e.k==="b"||K[e.k].kw&&e.k!=="fab"));
export const baseKw=e=>e.k==="b"?LEVELS[e.z][e.lv].kw:K[e.k].kw;
function assign(S,r){
  const cap={},use={};r.feed={};r.cover={};const alive=e=>{const c=r.cOf("e"+e.id);return !(e.fail>S.t)&&(c===r.main||former(S,r,c).length>0);};
  for(const e of r.trs){cap[e.id]=TR_KINDS[e.tk].s*PF*1000;use[e.id]=0;}
  for(const b of consumers(S).sort((a,b)=>(K[b.k]?.crit||0)-(K[a.k]?.crit||0)||a.id-b.id)){const near=r.trs.map(e=>[cdist(e,b),e]).filter(x=>x[0]<=TR_R+(sizeOf(b)>1?.6:0)).sort((x,y)=>x[0]-y[0]||x[1].id-y[1].id);if(!near.length)continue;const pk=baseKw(b)*1.75;
    const live=near.filter(x=>alive(x[1])),pick=(live.length?live:near).find(x=>use[x[1].id]+pk<=cap[x[1].id]*1.02)||(live[0]||near[0]);r.feed[b.id]=pick[1].id;use[pick[1].id]+=pk;}
  r.useKw=use;r.capKw=cap;
}
// Yeni bir yapı için hücreyi besleyebilecek trafo
export function feeder(S,i,kw=0){const r=topology(S);return r.trs.filter(e=>dist(e.i,i)<=TR_R&&!(e.fail>S.t)&&r.cOf("e"+e.id)===r.main&&r.useKw[e.id]+kw*1.75<=r.capKw[e.id])[0]||null;}

// --- Hava, fiyat ---
// Ayın tipik günleri: günlük ışınım ve türbin üretimi ay ortalamasına en yakın günler
function repDays(ctx){
  if(ctx._rep)return ctx._rep;const w=ctx.wx,t=TURBINES.t3;return ctx._rep=MDAYS.map((n,m)=>{const g=[],v=[];for(let d=0;d<n;d++){let a=0,b=0;for(let h=0;h<24;h++){const i=(MSTART[m]+d)*24+h;a+=w.ghi[i];b+=turbinePower(t,shearPower(w.ws50[i],50,t.hub),1.2);}g.push(a);v.push(b+.5);}
    const mg=g.reduce((a,b)=>a+b,0)/n,mv=v.reduce((a,b)=>a+b,0)/n,o=[...g.keys()].map(d=>({d:MSTART[m]+d,s:abs(g[d]/mg-1)+.6*abs(v[d]/mv-1),g:g[d]/mg,v:v[d]/mv})).sort((a,b)=>a.s-b.s);
    return {best:o.slice(0,6).map(x=>x.d),windy:o.reduce((a,b)=>b.v>a.v?b:a).d,dull:o.reduce((a,b)=>b.g<a.g?b:a).d};});
}
export function meanPrice(S,m,h,solar){const k=market(S);return k.base*k.mon[m]*k.hr[h]*(1-k.dip*(solar??max(0,Math.sin((h-6)/12*Math.PI)))*(m>1&&m<9?1.15:.55))*1.09;}
function dayPrices(S,m){const k=market(S);S.ar=.55*S.ar+k.vol*normal(S.rng.m);return Array.from({length:24},(_,h)=>round(100*clamp(meanPrice(S,m,h)*(1+S.ar+k.vol*.35*normal(S.rng.m)),k.min,k.max))/100);}
export const price=(S,h=hour(S))=>S.px[h]*(S.fx.pk&&S.fx.pk.u>S.t?S.fx.pk.m:1);
export const temp=(S,ctx,h=hour(S))=>ctx.wx.t[S.wd*24+h]+(S.fx.tx&&S.fx.tx.u>S.t?S.fx.tx.d:0);
export const wind50=(S,ctx,h=hour(S))=>ctx.wx.ws50[S.wd*24+h];

// --- Üretim ---
const pvCfg=(S,e)=>({...PV_DEFAULT,mwdc:1,mwac:K[e.k].mw/K[e.k].mwdc,track:!!e.trk,module:e.mod||"mono",tilt:min(40,max(20,abs(ctxLat(S))*.8)),az:180});
const ctxLat=S=>terrain(S.ch).lat;
export function pvPu(S,ctx,e,h=hour(S)){const r=rt(S),key=`${S.wd}:${h}:${e.trk?1:0}${e.mod||""}${e.k}`;if(r.pvT!==S.wd){r.pvT=S.wd;r.pvC={};}return r.pvC[key]??=pvHour(pvCfg(S,e),ctx.wx,S.wd*24+h,sunSeries(ctx.wx));}
function wakes(S){const r=rt(S);if(r.wk&&!r.wkD)return r.wk;const w=list(S,e=>e.k==="wt"&&isBuilt(S,e)),t=TURBINES.t3,xy=w.map(e=>{const[y,x]=rc(e.i);return {x:x*100,y:-y*100};});r.wk={};w.forEach(e=>r.wk[e.id]=0);if(w.length>1)for(let d=0;d<24;d++)jensen(xy,t,8,d*15).forEach((f,i)=>r.wk[w[i].id]+=f/24);else w.forEach(e=>r.wk[e.id]=1);r.wkD=false;return r.wk;}
export function plantMw(S,ctx,e,h=hour(S)){
  if(e.fail>S.t)return 0;const k=K[e.k],dr=e.dr&&e.dr.u>S.t?e.dr.f:1;
  if(k.mwdc){const age=(S.t-e.d)/YEAR,soil=S.fx.soil&&S.fx.soil.u>S.t?S.fx.soil.f:1;return pvPu(S,ctx,e,h)*k.mwdc*(1-.005*max(0,age))*dr*soil;}
  if(k.turb){const t=TURBINES[k.turb],v=shearPower(wind50(S,ctx,h),50,t.hub)*terr(S).gain[e.i]*(S.fx.gust&&S.fx.gust.u>S.t?1.35:1),L=WIND_LOSS;return turbinePower(t,v*(wakes(S)[e.id]??1),airDensity(terr(S).el[e.i],temp(S,ctx,h)))*(1-L.electrical)*(1-L.availability)*(1-L.other)*dr;}
  return 0;
}
// Yıllık tahmin: aynı motor, 8760 saat
export function estimate(S,ctx,k,i,opt={}){
  const d=K[k],r=rt(S);if(!d?.mw||k==="bess")return null;const t=terr(S),g=k==="wt"?round(t.gain[i]*50)/50:0,key=[k,g,opt.trk?1:0,opt.mod||""].join();
  const cap=capex(S,k,i,opt);if(!r.est.has(key)){let y;if(d.mwdc)y=simulatePV({...pvCfg(S,{k,...opt}),mwdc:d.mwdc,mwac:d.mw},ctx.wx).mw;else if(k==="wt")y=simulateWind({n:1,turbine:d.turb,gain:g,alt:t.el[i]},ctx.wx).mw;else y=new Float64Array(ctx.wx.n).fill(d.mw*.9);
    let e=0,v=0;for(let h=0;h<y.length;h++){const D=h/24|0;let m=0;while(m<11&&D>=MSTART[m+1])m++;e+=y[h];v+=y[h]*meanPrice(S,m,h%24);}r.est.set(key,{mwh:e,cap:e?v/e:0});}
  const {mwh,cap:pr}=r.est.get(key),om=d.om+(d.fuel||0)*mwh,cf=[-cap,...Array.from({length:25},(_,y)=>mwh*(d.mwdc?.995**y:1)*pr-om)];
  return {mwh,cf:mwh/(d.mw*8760),price:pr,capex:cap,om,lcoe:lcoe(cap,om,Array(25).fill(mwh),.085),irr:irr(cf),npv:npv(.085,cf),payback:cap/max(1,mwh*pr-om)};
}
export function capex(S,k,i,o={}){const d=K[k],t=terr(S);if(k==="tr")return TR_KINDS[o.tk||"d1000"].cost;let c=d.cost*(1+(o.trk?EXTRA.track:0)+(o.mod==="topcon"?EXTRA.topcon:0));const s=max(...cellsOf({k,i}).filter(x=>x<N*N).map(x=>t.slope[x]));return round(c*(1+max(0,s-5)*.012)+5000*d.size**2);}

// --- Teklif ve denetim: quote() hiçbir şeyi değiştirmez ---
const no=(m,x={})=>({ok:false,m,...x});
export function quote(S,ctx,a){
  const t=terr(S),o=occ(S),ch=chapter(S.ch);
  if(a.a==="place"){const d=K[a.k];if(!d||["tm","fab"].includes(a.k))return no("?");const[r,c]=rc(a.i);if(r+d.size>N||c+d.size>N)return no(T("Harita sınırının dışında","Outside the map"));const cs=cellsOf({k:a.k,i:a.i});
    for(const x of cs){if(t.water[x])return no(T("Su üstüne kurulamaz","Cannot be built on water"),{cell:x});if(o[x])return no(T("Bu hücre dolu","This cell is occupied"),{cell:x});if(S.road[x])return no(T("Burada yol var","There is a road here"),{cell:x});if(t.slope[x]>d.slope)return no(T(`Eğim %${round(t.slope[x])}, sınır %${d.slope}`,`Slope is ${round(t.slope[x])}%, the limit is ${d.slope}%`),{cell:x});}
    if(a.k!=="tr"&&cs.some(x=>lineAt(S,x)))return no(T("Üzerinden hat geçiyor","A power line crosses this cell"));
    const reach=a.k==="tr"?2:a.k==="wt"?2:1,near=cs.some(x=>around(x,reach).some(y=>S.road[y]&&(reach>1||neigh(x).includes(y))));if(!near)return no(T("Yol bağlantısı yok. Önce yanına yol çek.","No road access. Draw a road next to it first."),{need:"road"});
    if(a.k==="wt"){if(list(S,e=>e.k==="b"&&e.z==="r"||e.k==="hos"||e.k==="sch").some(e=>dist(e.i,a.i)<d.gap))return no(T(`Konutlara en az ${d.gap*100} m uzak olmalı (gürültü)`,`Keep at least ${d.gap*100} m from homes (noise)`));if(list(S,"wt").some(e=>dist(e.i,a.i)<3))return no(T("Başka türbine 300 m'den yakın","Within 300 m of another turbine"));}
    const full=capex(S,a.k,a.i,a),loan=a.fin?projectLoan(S,ctx,a.k,a.i,a):0;return {ok:true,cost:full-loan,full,loan,h:d.h,cells:cs,est:estimate(S,ctx,a.k,a.i,a)};}
  if(a.a==="road"){let cost=0,n=0,g=0;const R=ROADS[a.kind];if(!R||!a.cells?.length)return no("?");for(const x of a.cells){if(o[x])return no(T("Yol bir tesisin üstünden geçiyor","The road crosses a building"),{cell:x});if(!t.water[x]&&t.slope[x]>R.slope)return no(T(`Eğim %${round(t.slope[x])}: ${R.n} için sınır %${R.slope}`,`Slope is ${round(t.slope[x])}%: the limit for this road is ${R.slope}%`),{cell:x});g=max(g,t.slope[x]);if(S.road[x]>=a.kind)continue;n++;cost+=R.cost*(t.water[x]?BRIDGE:1+t.slope[x]/40)-(S.road[x]?ROADS[S.road[x]].cost*.4:0);}
    return n?{ok:true,cost:round(cost),n,km:a.cells.length*.1,slope:g}:no(T("Burada zaten yol var","There is already a road here"));}
  if(a.a==="line"){const L=LINES[a.kind];if(!LINE_KINDS.includes(a.kind)||!(a.cells?.length>1))return no(T("Hattı bir noktadan diğerine sürükle","Drag the line from one point to another"));let cost=0,km=0,n=0,maxS=0;
    for(const[j,x]of a.cells.entries()){const e=S.e[o[x]];if(e&&!isElec(e))return no(T("Hat bir binanın üstünden geçemez","A line cannot cross a building"),{cell:x});if(e&&(e.o||"").startsWith("r"))return no(T("Rakip tesisten geçemez","Cannot cross a rival plant"),{cell:x});if(!e&&S.zone[x]&&!S.road[x])return no(T("İmarlı parselin üstünden geçemez, yol boyunu kullan","Cannot cross a zoned plot, follow the road"),{cell:x});
      if(ch.ugCoast&&L.oh&&around(x,3).some(y=>t.water[y]))return no(T("Kıyıya 300 m'den yakın havai hat yasak: yeraltı kablosu seç","Overhead lines are banned within 300 m of the coast: choose underground cable"),{cell:x});
      if(j){const p=a.cells[j-1];if(!neigh(p).includes(x))return no("?");const k=ekey(p,x),q=S.ln[k],s=stepKm(t,p,x);km+=s;maxS=max(maxS,t.slope[x]);if(q&&q.t===a.kind&&!q.fail)continue;n++;cost+=s*L.cost*(1+t.slope[x]/50)*(t.water[x]?3:1)-(q?s*LINES[q.t].cost*.3:0);}}
    if(!n)return no(T("Bu hat zaten var","This line already exists"));return {ok:true,cost:round(max(500,cost)),km,n,slope:maxS,amp:L.ka*1000,mva:Math.sqrt(3)*34.5*L.ka};}
  if(a.a==="zone"){let cost=0,n=0;const cs=[];for(const x of a.cells||[]){if(a.z===0){if(S.zone[x]&&!o[x]){n++;cs.push(x);}continue;}if(o[x]||S.road[x]||t.water[x]||t.slope[x]>22||lineAt(S,x)||S.zone[x]===a.z)continue;n++;cs.push(x);cost+=ZONES[a.z].cost;}
    return n?{ok:true,cost,n,cells:cs}:no(T("Uygun boş hücre yok (eğim, su, yol ya da hat)","No suitable empty cell (slope, water, road or line)"));}
  if(a.a==="remove"){if(a.key!=null){const l=S.ln[a.key];if(!l)return no("?");return {ok:true,cost:-round(stepKm(t,...ends(a.key))*LINES[l.t].cost*.3)};}const e=S.e[a.id];if(e){if(!mine(e)&&e.k!=="b")return no(T("Bu tesis senin değil","This is not yours"));if(e.k==="b")return {ok:true,cost:LEVELS[e.z][e.lv].hh?e.lv*30000:e.lv*25000};return {ok:true,cost:-round(bookOf(S,e)*FINC.salvage)};}if(S.road[a.i])return {ok:true,cost:2000};return no("?");}
  if(a.a==="tr"){const e=S.e[a.id];if(!e||e.k!=="tr")return no("?");return {ok:true,cost:round(TR_KINDS[a.tk].cost-TR_KINDS[e.tk].cost*.35)};}
  if(a.a==="tm")return S.tmUp?no(T("Genişletme sürüyor","Expansion in progress")):{ok:true,cost:TM_UP.cost,h:TM_UP.h};
  if(a.a==="loan"){const l=loanLimit(S,ctx);return a.v>l.max+1?no(T("Kredi sınırı aşılıyor","Above the credit limit")):{ok:true,cost:0};}
  return {ok:true,cost:0};
}
export const lineAt=(S,x)=>neigh(x).some(y=>S.ln[ekey(x,y)]);
const bookOf=(S,e)=>max(0,(e.cost||0)*(1-max(0,S.t-e.d)/YEAR/FINC.dep));
// Bankanın gözünden yıllık nakit: santrallerin 8760 saatlik tahmini + perakende marjı − sabit gider
export function outlook(S,ctx){let v=-FINC.staff*12;for(const e of list(S,e=>mine(e)&&K[e.k].mw&&e.k!=="bess")){const x=estimate(S,ctx,e.k,e.i,e);v+=x.mwh*x.price-x.om;}const H=S.hist.slice(-3);if(H.length){const L=H.reduce((a,h)=>a+h.load,0)/H.length*12,px=H.reduce((a,h)=>a+h.px,0)/H.length;v+=L*(S.tariff-px-FINC.netFee);}return v;}
export const payments=S=>S.loans.reduce((a,l)=>a+annuity(l.p,l.r,l.n),0);
export const loanRate=S=>FINC.rate+(S.fx.rate||0);
export function loanLimit(S,ctx){const d=debt(S),rate=loanRate(S),eb=outlook(S,ctx),pay=payments(S),ltv=max(0,(money(S)*.35+max(0,assets(S)))*FINC.ltv-d),ds=max(0,(eb/FINC.dscr-pay)/annuity(1,rate,FINC.tenor));return {max:round(max(0,min(ltv,ds))),ltv,ds,dscr:pay?eb/pay:null,eb,rate,pay,why:ds<ltv?"dscr":"ltv"};}
// Faiz şoku kalıcı değildir: ayda 0,25 puan geri iner. Kredideki x, faizin şoktan gelen payıdır
function easeRate(S){const q=min(.0025,S.fx.rate||0);if(!q)return;S.fx.rate=S.fx.rate-q<1e-9?0:S.fx.rate-q;for(const l of S.loans){const y=min(q,l.x||0);l.x-=y;l.r-=y;}}
// Proje kredisi: santralin kendi nakdi taksiti en az 1,2 kat karşılamalı; en çok yatırımın %70'i
export function projectLoan(S,ctx,k,i,o={}){const e=estimate(S,ctx,k,i,o);if(!e)return 0;const a=annuity(1,loanRate(S),FINC.tenor),cash=e.mwh*e.price-e.om;let v=min(.7*e.capex,cash/1.2/a);v=min(v,(outlook(S,ctx)+cash)/1.02/a-payments(S)/a);return v<5e4?0:floor(v/1000)*1000;}

// --- Eylemler ---
export function act(S,ctx,a){
  const q=quote(S,ctx,a);if(!q.ok)return q;if(q.cost>0&&money(S)-q.cost<0)return no(T(`Nakit yetmiyor: ${Math.ceil((q.cost-money(S))/1000)} bin $ eksik`,`Not enough cash: $${Math.ceil((q.cost-money(S))/1000)}k short`),{need:"cash"});
  const t=S.t;
  switch(a.a){
    case "place":{const e=add(S,a.k,a.i,{o:"p",b:t,d:t+K[a.k].h,cost:q.full,...(a.k==="tr"?{tk:a.tk||"d1000"}:{}),...(a.trk?{trk:1}:{}),...(a.mod?{mod:a.mod}:{}),...(a.k==="bess"?{bat:makeBattery({mw:K.bess.mw,mwh:K.bess.mwh},.5),mode:"auto"}:{})});for(const c of q.cells)S.zone[c]=0;if(q.loan)S.loans.push({id:"pl"+e.id,p:q.loan,bal:q.loan,r:loanRate(S),x:S.fx.rate||0,n:FINC.tenor,t,e:e.id});book(S,"cap"+e.id,[["assets",q.full],["cash",-q.cost],...(q.loan?[["loan",-q.loan]]:[])],K[a.k].n);emit(S,"build",{id:e.id});return {ok:true,id:e.id,cost:q.cost};}
    case "road":for(const x of a.cells)S.road[x]=max(S.road[x],a.kind),S.zone[x]=0;book(S,uid(S,"road"),[["assets",q.cost],["cash",-q.cost]],T("Yol","Road"));touch(S);emit(S,"road");return {ok:true,cost:q.cost};
    case "line":for(let j=1;j<a.cells.length;j++){const k=ekey(a.cells[j-1],a.cells[j]),l=S.ln[k];if(l&&l.t===a.kind&&!l.fail)continue;S.ln[k]={t:a.kind,b:t,d:t+1};}book(S,uid(S,"line"),q.cost>0?[["assets",q.cost],["cash",-q.cost]]:[["cash",-q.cost],["assets",q.cost]],T("Hat","Line"));touch(S);emit(S,"line");return {ok:true,cost:q.cost};
    case "zone":for(const x of q.cells)S.zone[x]=a.z;if(q.cost)book(S,uid(S,"zone"),[["assets",q.cost],["cash",-q.cost]],T("İmar","Zoning"));touch(S);emit(S,"zone");return {ok:true,cost:q.cost};
    case "remove":{if(a.key!=null){delete S.ln[a.key];credit(S,-q.cost);}else if(S.e[a.id]){const e=S.e[a.id];if(e.k==="b")spend(S,"dem","opex",q.cost);else{const bv=bookOf(S,e);if(bv>0)book(S,uid(S,"sell"),[["cash",-q.cost],["writeoff",bv+q.cost],["assets",-bv]],T("Söküm","Removal"));}delete S.e[a.id];rt(S).wkD=true;}else{S.road[a.i]=0;spend(S,"dem","opex",q.cost);}touch(S);return {ok:true,cost:q.cost};}
    case "tr":{const e=S.e[a.id];e.tk=a.tk;e.fail=0;e.d=t+1;e.cost=TR_KINDS[a.tk].cost;book(S,uid(S,"tr"),[["assets",q.cost],["cash",-q.cost]],T("Trafo değişimi","Transformer swap"));touch(S);return {ok:true,cost:q.cost};}
    case "tm":S.tmUp=t+TM_UP.h;book(S,uid(S,"tm"),[["assets",q.cost],["cash",-q.cost]],T("Ana trafo genişletme","Substation expansion"));return {ok:true,cost:q.cost};
    case "switch":{const l=S.ln[a.key];if(!l)return no("?");l.open=l.open?0:1;touch(S);return {ok:true};}
    case "mode":S.e[a.id].mode=a.m;S.plan={};return {ok:true};
    case "tariff":S.tariff=clamp(round(a.v),50,220);return {ok:true};
    case "loan":{const l=loanLimit(S,ctx),id=uid(S,"loan");S.loans.push({id,p:a.v,bal:a.v,r:l.rate,x:S.fx.rate||0,n:FINC.tenor,t});book(S,id,[["cash",a.v],["loan",-a.v]],T("Kredi","Loan"));return {ok:true};}
    case "repay":{let v=min(a.v,money(S),debt(S)),x=v;for(const l of S.loans){const y=min(l.bal,x);l.bal-=y;x-=y;}S.loans=S.loans.filter(l=>l.bal>1);if(v>0)book(S,uid(S,"rep"),[["loan",v],["cash",-v]],T("Borç ödemesi","Debt repayment"));return {ok:true};}
    case "bid":if(!S.tender||S.tender.bid!=null)return no("?");S.tender.bid=a.v;return {ok:true};
    case "crisis":return resolveCrisis(S,ctx,a.o,API);
    case "level":S.lvl=a.v;return {ok:true};
  }
  return no("?");
}
const credit=(S,v)=>v>0&&book(S,uid(S,"cr"),[["cash",v],["assets",-v]],T("Hurda geliri","Salvage"));

// --- Bir saat ---
export function step(S,ctx){
  const h=hour(S),D=dm(S),r0=rt(S);let ch=false;
  if(S.tmUp&&S.t>=S.tmUp){S.tmUp=0;S.tm.mva+=TM_UP.mva;S.tm.conn+=TM_UP.conn;say(S,T(`Ana trafo ${S.tm.mva} MVA oldu, bağlantı kapasitesi ${S.tm.conn} MW`,`Main substation is now ${S.tm.mva} MVA with ${S.tm.conn} MW of connection capacity`),"good");}
  for(const e of Object.values(S.e)){if(e.d===S.t&&S.t>0){ch=true;if(e.k==="wt")r0.wkD=true;emit(S,"done",{id:e.id});if(mine(e))say(S,T(`${K[e.k].n} hazır`,`${K[e.k].n} is ready`),"good",{id:e.id});}if(e.fail&&e.fail===S.t){e.fail=0;ch=true;say(S,T(`${K[e.k].n} yeniden devrede`,`${K[e.k].n} is back in service`),"good");}}
  for(const k in S.ln){const l=S.ln[k];if(l.d===S.t)ch=true;if(l.fail&&l.fail<=S.t){l.fail=0;ch=true;if(l.un){l.t="xlpe95";l.un=0;}}}
  if(ch)touch(S);
  const r=topology(S),pr=price(S,h),Ta=temp(S,ctx,h),c=chapter(S.ch),C=consumers(S),comps=Array.from({length:r.ncomp},()=>({load:0,gen:0,bat:[],bio:[],pv:[]}));
  // 1) talep
  const shed=S.fx.dr&&S.fx.dr.u>S.t?1-S.fx.dr.f:1,summer=c.summer&&[5,6,7].includes(month(S))?c.summer:1,kwOf=e=>{const z=e.k==="b"?e.z:K[e.k].prof,th=z==="i"||z==="f"||z==="p"?0:c.heat*max(0,15-Ta)+c.cool*max(0,Ta-23)*2.2;return baseKw(e)*PROF[z][h]*(1+th)*(z==="r"||z==="c"?summer:1)*shed;};
  // kesinti (SAIDI) yalnızca daha önce enerji almış abone için sayılır; hiç bağlanmamış yapı "karşılanmayan talep"tir
  const lvl={},cu=e=>e.lit?customers(e):0;let want=0,custAll=0;const serve={};
  for(const e of C){const kw=kwOf(e);want+=kw/1000;custAll+=cu(e);const f=r.feed[e.id];if(f!=null)lvl[f]=(lvl[f]||0)+kw/1000;}
  const fabs=list(S,e=>e.k==="fab"&&isBuilt(S,e)&&e.sup!=="r");for(const e of fabs){const kw=kwOf(e);want+=kw/1000;custAll+=cu(e);const m=r.cOf("e"+e.id);if(m>=0)comps[m].load+=kw/1000;}
  for(const e of r.trs){const m=r.cOf("e"+e.id);if(e.fail>S.t)continue;comps[m].load+=(lvl[e.id]||0)*(1+LV_LOSS);}
  // 2) kullanılabilir üretim
  let avail=0;const G={};for(const e of Object.values(S.e)){if(!isBuilt(S,e)||!K[e.k]?.mw)continue;if(e.o!=="p"){if(K[e.k].mw&&e.k!=="bess"){const p=plantMw(S,ctx,e,h);G[e.id]=p;const v=S.riv.find(x=>"r"+x.id===e.o);if(v)v.rev+=p*D*(e.ppa?e.ppa:pr);}continue;}
    const m=r.cOf("e"+e.id);if(e.k==="bess"){if(!(e.fail>S.t))comps[m].bat.push(e);}else if(e.k==="bio"){if(!(e.fail>S.t))comps[m].bio.push(e);}else{const p=plantMw(S,ctx,e,h);G[e.id]=p;avail+=p;comps[m].pv.push(e);comps[m].gen+=p;}}
  const rivMw=Object.values(S.e).filter(e=>(e.o||"")[0]==="r"&&isBuilt(S,e)).reduce((a,e)=>a+(G[e.id]||0),0),expMax=max(0,S.tm.conn-rivMw);
  // 3) dengeleme: ana şebeke ve adalar
  let cur=0,capd=0,bch=0,bdis=0,bioE=0;const inj={},dark=new Set();let unsv=0;
  comps.forEach((m,ci)=>{
    if(!m.load&&!m.gen&&!m.bat.length&&!m.bio.length)return;const isMain=ci===r.main;let bio=0;
    if(isMain){for(const e of m.bio){if(pr>K.bio.fuel||S.fx.self){inj["e"+e.id]=K.bio.mw*.95;bio+=K.bio.mw*.95;}}
      let net=m.gen+bio-m.load;for(const e of m.bat){let p=batteryPower(S,ctx,e,h,net,pr);const s=battStep(e.bat,p,1,D);bch+=s.ch;bdis+=s.dis;net+=s.dis-s.ch;inj["e"+e.id]=s.dis-s.ch;e.p=s.dis-s.ch;}
      if(net>expMax&&m.gen>0){const x=min(m.gen,net-expMax);cur+=x;capd+=x;const f=1-x/m.gen;for(const e of m.pv){G[e.id]*=f;}}}
    else{const live=former(S,r,ci);const bat=live.filter(e=>e.k==="bess"),bi=live.filter(e=>e.k==="bio"),dis=bat.reduce((a,e)=>a+canDischarge(e.bat),0)+bi.length*K.bio.mw*.95,chg=bat.reduce((a,e)=>a+canCharge(e.bat),0);let need=m.load*1.02-m.gen;
      if(!live.length||need>dis||(!m.load&&!m.gen)){cur+=m.gen;for(const e of m.pv)G[e.id]=0;if(m.load)dark.add(ci);for(const e of m.bat)e.p=0;return;}
      if(need<-chg){const x=-chg-need;cur+=x;const f=1-x/m.gen;for(const e of m.pv)G[e.id]*=f;need=-chg;}
      let first=true;for(const e of [...bi,...bat]){let p=e.k==="bio"?min(K.bio.mw*.95,max(0,need)):need>0?min(need,canDischarge(e.bat)):-min(-need,canCharge(e.bat));need-=p;if(e.k==="bess"){const s=battStep(e.bat,p,1,D);bch+=s.ch;bdis+=s.dis;e.p=p;}else bio+=p;inj["e"+e.id]=p;if(first){r.net.buses[r.ix.get("e"+e.id)].isl=1;first=false;}}}
    bioE+=bio;for(const e of m.pv)inj["e"+e.id]=G[e.id];
  });
  // 4) güç akışı
  let sol=null,cutTr=new Set();
  for(let tries=0;tries<9;tries++){
    for(const b of r.net.buses){b.p=inj[b.id]||0;b.q=0;b.slack=b.id===r.TM||!!b.isl;b.v=b.id===r.TM?1.03:1;}
    for(const e of r.trs){if(cutTr.has(e.id)||dark.has(r.cOf("e"+e.id)))continue;const b=r.net.buses[r.ix.get("l"+e.id)],p=(lvl[e.id]||0)*(1+LV_LOSS);b.p=-p;b.q=-p*Q;}
    for(const e of fabs){const b=r.net.buses[r.ix.get("e"+e.id)];if(b&&!dark.has(r.cOf(b.id))){const p=kwOf(e)/1000;b.p-=p;b.q-=p*Q*.6;}}
    sol=solve(r.net);
    if(sol.ok){const hiV=Object.values(S.e).filter(e=>mine(e)&&(K[e.k].mwdc||K[e.k].turb)&&inj["e"+e.id]>0&&sol.bus["e"+e.id]?.v>1.1);if(!hiV.length)break;for(const e of hiV){const x=inj["e"+e.id]*.15;inj["e"+e.id]-=x;G[e.id]-=x;cur+=x;}continue;}
    const w=r.trs.filter(e=>!cutTr.has(e.id)&&lvl[e.id]).sort((a,b)=>lvl[b.id]-lvl[a.id])[0];if(!w)break;cutTr.add(w.id);
  }
  // ada kaynağının üstlendiği hat kaybı ve yuvarlama farkı
  for(const b of r.net.buses)if(b.isl){b.isl=0;const x=sol.slack?.[b.id]?.p||0,e=S.e[b.id.slice(1)];if(!x||!e)continue;if(e.k==="bio")bioE+=x;else if(x>0){e.bat.e=max(0,e.bat.e-x/e.bat.c.etaD);bdis+=x;}else{e.bat.e=min(capacity(e.bat),e.bat.e-x*e.bat.c.etaC);bch-=x;}}
  if(cutTr.size&&!(S.fx.vc>S.t)){S.fx.vc=S.t+24;say(S,T("Gerilim çöktü: hat yükü taşıyamıyor, bazı trafolar kesildi","Voltage collapse: the line cannot carry the load, some transformers were cut"),"bad");emit(S,"pause");}
  // 5) kim enerjili
  let sv=0,svEv=0,cOut=0,svFab=0,fabRev=0,dies=0;const diesel=S.fx.gen>S.t,liveC=ci=>ci===r.main||(!dark.has(ci)&&former(S,r,ci).length>0);
  for(const e of C){const f=r.feed[e.id],tr=f!=null?S.e[f]:null,on=!!tr&&!(tr.fail>S.t)&&!cutTr.has(f)&&liveC(r.cOf("e"+f)),kw=kwOf(e)/1000;let ok=on;if(!on){if(diesel&&tr){dies+=kw;ok=true;}else{unsv+=kw;cOut+=cu(e);}}else if(e.k==="ev")svEv+=kw;else sv+=kw;serve[e.id]=ok;const v=on?sol.bus["l"+f]?.v||0:0;e.on=ok?1:0;e.pv=v;e.h1=(e.h1||0)+(ok?1:0);if(ok&&!e.lit){e.lit=1;emit(S,"lit",{id:e.id});}}
  for(const e of fabs){const m=r.cOf("e"+e.id),on=m>=0&&r.net.buses[r.ix.get("e"+e.id)]&&liveC(m)&&(m===r.main?linked(r,e):true),kw=kwOf(e)/1000;e.on=on?1:0;if(on){e.lit=1;svFab+=kw;fabRev+=kw*e.price;}else{unsv+=kw;cOut+=cu(e);}}
  // 6) ana trafo, kayıp, dış alışveriş
  const sl=sol.slack[r.TM]||{p:0,q:0},p=sl.p,hv=abs(p)>0?K_TM(S,p,sl.q):0,imp=max(0,p+hv),exp=max(0,-(p+hv));const genE=Object.values(S.e).reduce((a,e)=>a+(mine(e)?G[e.id]||0:0),0);
  // 7) para (tek işlem, tek kimlik)
  const L=[],hedge=S.fx.hedge&&S.fx.hedge.u>S.t?S.fx.hedge.p:null,rev=sv*S.tariff*D,ev=svEv*EV_PRICE*D,ex=exp*pr*D,bi=imp*((hedge??pr)+FINC.netFee)*D,fu=bioE*K.bio.fuel*D+dies*310*D;let ppa=0;
  const renMw=list(S,e=>mine(e)&&isBuilt(S,e)&&(K[e.k].mwdc||K[e.k].turb)).reduce((a,e)=>a+K[e.k].mw,0);for(const x of S.ppa)if(x.from<=S.t&&renMw>0)ppa+=genE*min(1,x.mw/renMw)*(x.p-pr)*D;
  const inc=rev+ev+fabRev*D;if(inc)L.push(["retail",-inc]);if(ex)L.push(["market",-ex]);if(ppa)L.push(["ppa",-ppa]);if(bi)L.push(["buy",bi]);if(fu)L.push(["fuel",fu]);const net=inc+ex+ppa-bi-fu;if(L.length){L.push(["cash",net]);book(S,"h"+S.t,L);}
  // 8) kayıtlar
  const loss=(sol.loss||0)+hv+(sv+svEv)*LV_LOSS,A=S.acc;const addA=(k,v)=>A[k]=(A[k]||0)+v;addA("gen",(genE+bioE)*D);addA("ren",(genE+bioE)*D);addA("load",(sv+svEv+svFab)*D);addA("imp",imp*D);addA("exp",exp*D);addA("cur",cur*D);addA("cap",capd*D);addA("uns",unsv*D);addA("rev",inc+ex+ppa);addA("cost",bi+fu);addA("cust",custAll);addA("out",cOut);addA("loss",loss*D);addA("ch",bch*D);addA("dis",bdis*D);
  S.stat.gen+=(genE+bioE)*D;S.stat.imp+=imp*D;S.stat.exp+=exp*D;S.stat.load+=(sv+svEv+svFab)*D;S.stat.cur+=cur*D;S.stat.uns+=unsv*D;S.stat.co2+=((genE+bioE)*market(S).co2-dies*.7)*D;S.stat.peak=max(S.stat.peak,sv+svEv+svFab);
  const row={t:S.t,g:genE+bioE,l:sv+svEv+svFab,w:want,i:imp,x:exp,c:cur,u:unsv,b:bdis-bch,p:pr,s:loss,T:Ta,n:net/D};S.h48.push(row);if(S.h48.length>72)S.h48.shift();
  r.last={...row,G,sol,serve,lvl,avail,tmLoad:Math.hypot(p,sl.q)/S.tm.mva,rivMw,expMax,want,custAll,cOut,loss,imp,exp,bch,bdis,fab:svFab,cutTr,dark:unsv,ghi:ctx.wx.ghi[S.wd*24+h],ws:wind50(S,ctx,h),
    bal:genE+bioE+bdis+imp+dies-(sv+svEv+svFab+dies+bch+exp+loss)};
  protect(S,r,sol);
  // 9) saat ilerler
  S.t++;if(S.t%24===0){endDay(S,ctx);startDay(S,ctx);prune(S.led,S.t-48);}
  checkMissions(S,ctx);if(money(S)<0)S.neg=(S.neg||0)+1;else S.neg=0;if(S.neg>24*8&&!S.over&&!S.free){S.over=true;emit(S,"over");}
  return r.last;
}
const linked=(r,e)=>(r.raw.get("e"+e.id)||[]).length>0;
const K_TM=(S,p,q)=>{const s=Math.hypot(p,q)/S.tm.mva;return S.tm.mva*(.0003+.0034*s*s);}; // ana trafo kaybı (MW)
function batteryPower(S,ctx,e,h,net,pr){
  const b=e.bat;if(e.mode==="hold")return net>0?-min(net,canCharge(b)):-min(canCharge(b),b.e<capacity(b)*.9?.5:0);
  if(e.mode==="self"||S.fx.self)return net>0?-min(net,canCharge(b)):min(-net,canDischarge(b));
  const pl=S.plan[e.id]||(S.plan[e.id]=[...planBattery(S,ctx,e,h)]);return pl[h]||0;
}
// Gün planı: bugünün açıklanan fiyatları ve havanın beklenen artığı ile en kârlı şarj/deşarj. Alış fiyatı şebeke bedelini içerir.
function planBattery(S,ctx,e,h0){const bats=list(S,x=>x.k==="bess"&&mine(x)&&isBuilt(S,x)).length||1,out=new Float64Array(24),px=[],by=[],sp=[];
  const last=S.h48.slice(-24),lo=h=>last.find(x=>x.t%24===h)?.l||0;for(let h=h0;h<24;h++){let g=0;for(const q of Object.values(S.e))if(mine(q)&&isBuilt(S,q)&&(K[q.k]?.mwdc||K[q.k]?.turb))g+=plantMw(S,ctx,q,h);const n=(g-lo(h))/bats;const p=price(S,h);px.push(n<0?p+FINC.netFee:p);by.push(p+FINC.netFee);sp.push(max(0,n));}
  planDay(e.bat,px,{buy:by,surplus:sp,wear:4}).forEach((v,i)=>out[h0+i]=v);return out;}
// Koruma: aşırı yük ısınması → açma
function protect(S,r,sol){
  const lim=S.lvl===0?1.45:1.2;let trip=null;
  for(const e of r.trs){const x=sol.branch["t"+e.id];e.ld=x?.live?x.load:0;e.hot=e.ld>lim?(e.hot||0)+1:0;if(e.hot>=(S.lvl?3:5)){e.fail=S.t+5;e.hot=0;trip=T(`Aşırı yüklenen trafo açtı (%${round(e.ld*100)})`,`Overloaded transformer tripped (${round(e.ld*100)}%)`);emit(S,"trip",{id:e.id});}}
  r.edgeLoad={};for(const b of r.net.branches){if(!b.ks)continue;const x=sol.branch[b.id],l=x?.live?x.load:0;for(const k of b.ks)r.edgeLoad[k]={l,mw:x?.p||0,live:!!x?.live};const f=S.ln[b.ks[0]];if(l>lim){f.h=(f.h||0)+1;if(f.h>=(S.lvl?3:5)){f.fail=S.t+4;f.h=0;trip=T("Aşırı yüklenen hat açtı","Overloaded line tripped");}}else if(f.h)f.h=0;}
  if(trip){say(S,trip,"bad");touch(S);emit(S,"pause");}
}

// --- Gün sonu ve başı ---
function endDay(S,ctx){
  const A=S.acc,d=S.t/24-1,m=(chapter(S.ch).start+d)%12;let om=FINC.staff;
  for(const e of list(S,e=>mine(e)&&isBuilt(S,e)))om+=(K[e.k].om||0)/12+(e.k==="tr"?TR_KINDS[e.tk].cost*.015/12:0);let ln=0;const t=terr(S);for(const k in S.ln)ln+=stepKm(t,...ends(+k))*LINES[S.ln[k].t].cost;om+=ln*.02/12;
  book(S,"om"+d,[["opex",om-FINC.staff],["wages",FINC.staff],["cash",-om]],T("İşletme","Operations"));
  let it=0,pr=0;for(const l of S.loans){const i=l.bal*l.r/12,a=min(l.bal+i,annuity(l.p,l.r,l.n)/12*1.045);it+=i;const x=min(l.bal,max(0,a-i));l.bal-=x;pr+=x;}S.loans=S.loans.filter(l=>l.bal>1);easeRate(S);
  const od=money(S)<0?-money(S)*FINC.over/12:0;if(it+pr+od)book(S,"loanpay"+d,[["interest",it+od],["loan",pr],["cash",-it-od-pr]],T("Kredi taksiti","Loan payment"));
  const gross=balance(S.led,"assets"),dep=min(gross/FINC.dep/12,max(0,assets(S)));if(dep>0)book(S,"dep"+d,[["deprx",dep],["depr",-dep]],T("Amortisman","Depreciation"));
  const ebitda=(A.rev||0)-(A.cost||0)-om,ebt=ebitda-it-od-dep;S.fx.ytd=(S.fx.ytd||0)+ebt;
  if(d%12===11){const base=S.fx.ytd-S.lossCarry;if(base>0){const tax=base*market(S).tax;spend(S,"tax","tax",tax,T("Kurumlar vergisi","Corporate tax"));S.lossCarry=0;say(S,T(`Yıl kapandı: ${round(tax/1000)} bin $ vergi`,`Year closed: $${round(tax/1000)}k tax`));}else S.lossCarry=-base;S.fx.ytd=0;emit(S,"year");}
  const P=people(S),av=A.cust?1-(A.out||0)/A.cust:1;
  S.hist.push({d,m,gen:A.gen||0,load:A.load||0,imp:A.imp||0,exp:A.exp||0,cur:A.cur||0,cap:A.cap||0,uns:A.uns||0,rev:A.rev||0,cost:(A.cost||0)+om,ebitda,cash:money(S),pop:P.pop,sat:S.sat,av,worth:worth(S),dis:A.dis||0,loss:A.loss||0,px:S.px.reduce((a,b)=>a+b,0)/24});if(S.hist.length>360)S.hist.shift();
  S.acc={};grow(S,ctx,av);rivals(S,ctx,d);tenders(S,ctx,d);rollCrisis(S,ctx,d,API);stars(S);emit(S,"day",{d});
}
export function pickDay(S,ctx){const R=repDays(ctx)[month(S)];return S.fx.wd&&S.fx.wd.u>S.t?R[S.fx.wd.k]:R.best[floor(next(S.rng.w)*R.best.length)];}
function startDay(S,ctx){
  const m=month(S);S.wd=pickDay(S,ctx);S.px=S.px1||dayPrices(S,m);S.px1=dayPrices(S,(m+1)%12);S.plan={};
}
export const history=(S,n=12)=>S.hist.slice(-n);
// --- Şehrin büyümesi ---
export function demand(S){const P=people(S),w=P.workers,ref=market(S).tariff;return {r:clamp(.42+(P.jobs-w)/(w+160)*.8+(S.sat-55)/90),c:clamp(.3+(P.pop*.15-P.jc)/(P.pop*.15+50)),i:clamp(.35+(w-P.jobs)/(w+200)*.9+(ref-S.tariff)/ref*.8)};}
export function amenity(S,i){let a=0;for(const e of list(S,e=>["park","sch","hos"].includes(e.k)&&isBuilt(S,e)))if(dist(e.i,i)<=K[e.k].r)a|=e.k==="park"?1:e.k==="sch"?2:4;return a;}
function grow(S,ctx,av){
  const c=chapter(S.ch),t=terr(S),D=demand(S),o=occ(S),G=S.rng.g,mul=c.grow||1,B=list(S,"b");
  for(const e of consumers(S)){const x=(e.h1||0)/24;e.ps=.5*(e.ps||0)+.5*x;e.h1=0;}
  // memnuniyet
  const on=B.filter(b=>b.on).length/max(1,B.length),am=B.length?B.reduce((a,b)=>{const m=amenity(S,b.i);return a+(m&1?1:0)+(m&2?1:0)+(m&4?1:0);},0)/B.length:0,lowV=B.filter(b=>b.on&&b.pv<.93).length/max(1,B.length),ref=market(S).tariff,aim=clamp(48+22*on+7*am-140*(1-av)-(S.tariff/ref-1)*70-18*lowV+(S.fx.sat||0),0,100);
  S.sat+=(aim-S.sat)*.3;S.fx.sat=(S.fx.sat||0)*.7;S.aim={on,am,lowV,av,tar:S.tariff/ref,aim};
  let born=0,up=0;
  for(const[zi,z]of[[1,"r"],[2,"c"],[3,"i"]]){
    const free=[];for(let i=0;i<N*N;i++)if(S.zone[i]===zi&&!o[i]&&neigh(i).some(j=>S.road[j])&&(z!=="r"||!list(S,"wt").some(w=>dist(w.i,i)<K.wt.gap)))free.push(i);
    const kw=LEVELS[z][1].kw,ok=free.filter(i=>feeder(S,i,kw));let n=min(8,ceil(ok.length*D[z]*.4*mul));if(D[z]<.12)n=0;
    const sc=ok.map(i=>[i,next(G)+(max(...neigh(i).map(j=>S.road[j]))-1)*.25+(amenity(S,i)?.3:0)]).sort((a,b)=>b[1]-a[1]);for(const[i]of sc.slice(0,n)){if(!feeder(S,i,kw))continue;add(S,"b",i,{o:"m",b:S.t,d:S.t+6+floor(next(G)*8),z,lv:1,v:floor(next(G)*1e6),ps:1,dk:0});born++;}
  }
  const P=people(S);
  for(const b of B){if(!isBuilt(S,b))continue;const rd=max(0,...neigh(b.i).map(j=>S.road[j])),am=amenity(S,b.i),L=LEVELS[b.z];
    if(b.ps<.35&&b.lit){b.dk++;if(b.dk>=3&&next(G)<.4){b.dk=0;if(b.lv>1)b.lv--;else if(P.n>8){delete S.e[b.id];touch(S);say(S,T("Uzun kesinti: bir yapı boşaldı","Long outage: a building was abandoned"),"bad");}}continue;}b.dk=0;
    if(b.ps<.95||b.lv>=L.length-1||b.lv+1>(ROADS[rd]?.maxLv||1))continue;const nx=b.lv+1;if(b.z==="r"&&(nx===3&&!(am&2)||nx===4&&(am&5)!==5))continue;if(b.z==="c"&&nx===3&&P.pop<1200)continue;if(b.z==="i"&&nx===3&&rd<2)continue;
    const add=L[nx].kw-L[b.lv].kw,f=rt(S).dirty?feeder(S,b.i,add):feeder(S,b.i,add);if(!f)continue;if(next(G)<D[b.z]*.2*mul*(S.sat/65)){b.lv=nx;b.up=S.t;up++;touch(S);}}
  if(born)emit(S,"grow",{n:born});if(up)emit(S,"upgrade",{n:up});void t;void ctx;
}
// --- Rakipler: aynı maliyet, aynı hava, aynı bağlantı sınırı ---
export const rivalOf=id=>RIVALS.find(r=>r.id===id);
export const rivalMw=(S,id)=>Object.values(S.e).filter(e=>e.o==="r"+id).reduce((a,e)=>a+K[e.k].mw,0);
export const ownMw=S=>list(S,e=>mine(e)&&isBuilt(S,e)&&K[e.k].mw&&e.k!=="bess").reduce((a,e)=>a+K[e.k].mw,0);
// Hedef ve taahhütte yalnızca ana şebekeye bağlı, bitmiş tesis sayılır
const onGrid=(S,e)=>{const r=topology(S),c=r.cOf("e"+e.id);return c>=0&&c===r.main;};
export const liveMw=(S,f=()=>true)=>list(S,e=>mine(e)&&isBuilt(S,e)&&K[e.k].mw&&e.k!=="bess"&&f(e)&&onGrid(S,e)).reduce((a,e)=>a+K[e.k].mw,0);
export const rivalCost=(S,ctx,r,k,i)=>{const e=estimate(S,ctx,k,i);return lcoe(e.capex,e.om,Array(25).fill(e.mwh),r.wacc);};
function rivalSite(S,k){const t=terr(S),o=occ(S),[vr,vc]=chapter(S.ch).vil,V=idx(vr,vc),R=S.rng.r;let best=null,bs=-1;for(let n=0;n<160;n++){const i=floor(next(R)*N*N),cs=cellsOf({k,i}),[r,c]=rc(i);if(r+K[k].size>=N||c+K[k].size>=N)continue;if(cs.some(x=>t.water[x]||o[x]||S.road[x]||S.zone[x]||t.slope[x]>K[k].slope||lineAt(S,x)))continue;const d=dist(i,V);if(d<9)continue;if(k==="wt"&&(list(S,"wt").some(e=>dist(e.i,i)<3)||list(S,"b").some(e=>dist(e.i,i)<5)))continue;const s=k==="wt"?t.gain[i]*2+d*.004:1-t.slope[i]*.02+d*.01;if(s>bs){bs=s;best=i;}}return best;}
export function rivalBuild(S,ctx,v,k,ppa){const i=rivalSite(S,k);if(i==null)return false;const used=Object.values(S.e).filter(e=>(e.o||"")[0]==="r").reduce((a,e)=>a+K[e.k].mw,0);if(used+K[k].mw>S.tm.conn*.7)return false;const c=capex(S,k,i)+dist(i,list(S,"tm")[0].i)*.1*LINES.xlpe95.cost;if(v.cash<c*.3)return false;v.cash-=c*.3;v.debt+=c*.7;v.pay+=annuity(c*.7,FINC.rate,FINC.tenor)/12;add(S,k,i,{o:"r"+v.id,b:S.t,d:S.t+K[k].h,cost:c,...(ppa?{ppa}:{})});say(S,T(`${rivalOf(v.id).n} ${K[k].n.toLocaleLowerCase("tr")} kuruyor`,`${rivalOf(v.id).n} is building a ${K[k].n.toLowerCase()}`),"rival");return true;}
function rivals(S,ctx,d){
  for(const v of S.riv){const R=rivalOf(v.id),own=Object.values(S.e).filter(e=>e.o==="r"+v.id);v.cash+=v.rev-own.reduce((a,e)=>a+K[e.k].om/12,0)-v.pay-v.debt*(S.fx.rate||0)/12;v.debt=max(0,v.debt-v.pay*.55);if(v.debt<=0)v.pay=0;v.rev=0;
    if(d<4||own.length>=4||next(S.rng.r)>.22)continue;const k=R.style==="mix"?(next(S.rng.r)<.5?"pv":"wt"):R.style,i=rivalSite(S,k);if(i==null)continue;const e=estimate(S,ctx,k,i);if(e.lcoe&&rivalCost(S,ctx,R,k,i)*(1+R.margin)<e.price)rivalBuild(S,ctx,v,k);}
}
// --- İhaleler ---
function tenders(S,ctx,d){
  if(S.tender&&S.t>=S.tender.due)closeTender(S,ctx);
  for(const x of S.ppa.slice()){if(x.from>S.t)continue;if(S.t>=x.until){S.ppa.splice(S.ppa.indexOf(x),1);say(S,T("Satış sözleşmesi sona erdi","Power contract expired"));}}
  for(const x of S.ppa)if(x.need&&S.t>=x.need){const mw=liveMw(S,e=>K[e.k].mwdc||K[e.k].turb),sum=S.ppa.reduce((a,y)=>a+y.mw,0);if(mw+.01<sum){const pen=x.mw*40000;S.tm.conn-=x.mw;spend(S,"pen","penalty",pen,T("İhale cezası","Tender penalty"));S.ppa=S.ppa.filter(y=>y!==x);say(S,T(`Santral yetişmedi: sözleşme düştü, ${round(pen/1000)} bin $ ceza`,`Capacity missed the deadline: contract lost, $${round(pen/1000)}k penalty`),"bad");}else x.need=0;}
  if(!S.tender&&d>=5&&(d-5)%7===0){const R=S.rng.r,fab=d>8&&next(R)<.45&&!list(S,"fab").length&&fabSite(S)!=null;S.tender=fab?{id:"T"+d,k:"fab",mw:2.4,due:S.t+48,cap:round(market(S).tariff*1.05),i:fabSite(S)}:{id:"T"+d,k:"ppa",mw:[2,3,5,6][floor(next(R)*4)],months:36,due:S.t+48,cap:round(market(S).base*1.35)};
    say(S,fab?T("İhale: sanayi kampüsüne elektrik tedariği","Tender: power supply for an industrial campus"):T(`İhale: ${S.tender.mw} MW yenilenebilir enerji alımı`,`Tender: ${S.tender.mw} MW of renewable power`),"tender");emit(S,"tender");}
}
function fabSite(S){const t=terr(S),o=occ(S),V=idx(...chapter(S.ch).vil);for(const i of around(V,9).sort((a,b)=>dist(b,V)-dist(a,V))){const cs=cellsOf({k:"fab",i}),[r,c]=rc(i);if(r>N-3||c>N-3)continue;if(dist(i,V)>4&&cs.every(x=>!t.water[x]&&!o[x]&&!S.road[x]&&!S.zone[x]&&t.slope[x]<10&&!lineAt(S,x))&&around(i,2).some(x=>S.road[x]))return i;}return null;}
export function tenderBids(S,ctx){const x=S.tender,avg=S.hist.slice(-6).reduce((a,h)=>a+h.px,0)/max(1,min(6,S.hist.length))||market(S).base;return S.riv.map(v=>{const R=rivalOf(v.id);if(x.k==="fab")return {id:v.id,p:(avg+FINC.netFee)*(1.08+R.margin+.05*next(S.rng.r))};const k=R.style==="wt"?"wt":"pv",i=rivalSite(S,k);if(i==null)return {id:v.id,p:Infinity};const ref=estimate(S,ctx,k,i).price*(.8+.12*next(S.rng.r));return {id:v.id,k,p:max(ref,rivalCost(S,ctx,R,k,i)*(1+R.margin)*(.97+.07*next(S.rng.r)))};});}
function closeTender(S,ctx){
  const x=S.tender,b=tenderBids(S,ctx).filter(y=>y.p<=x.cap);if(x.bid!=null&&x.bid<=x.cap)b.push({id:"p",p:x.bid});b.sort((a,c)=>a.p-c.p||(a.id==="p"?-1:1));const w=b[0];S.tender=null;S.lastTender={...x,bids:b.map(y=>({id:y.id,p:round(y.p*10)/10})),win:w?.id};
  if(!w){say(S,T("İhaleye geçerli teklif gelmedi","No valid bids in the tender"));}
  else if(w.id==="p"){S.won=(S.won||0)+1;if(x.k==="ppa"){S.ppa.push({mw:x.mw,p:x.bid,from:S.t,until:S.t+x.months*24,need:S.t+96});S.tm.conn+=x.mw;say(S,T(`İhaleyi kazandın: ${x.mw} MW, ${x.bid} $/MWh`,`You won the tender: ${x.mw} MW at $${x.bid}/MWh`),"good");}else{add(S,"fab",x.i,{o:"m",b:S.t,d:S.t+20,price:x.bid,sup:"p"});for(const c of cellsOf({k:"fab",i:x.i}))S.zone[c]=0;say(S,T("Sanayi kampüsünü sen besleyeceksin: 34,5 kV hat çek","You will supply the industrial campus: run a 34.5 kV line"),"good");}}
  else{const v=S.riv.find(y=>y.id===w.id);v.won++;if(x.k==="ppa"){if(rivalBuild(S,ctx,v,w.k,w.p))S.tm.conn+=K[w.k].mw;}else add(S,"fab",x.i,{o:"m",b:S.t,d:S.t+20,price:w.p,sup:"r"});say(S,T(`İhaleyi ${rivalOf(w.id).n} kazandı (${w.p.toFixed(1)} $/MWh)`,`${rivalOf(w.id).n} won the tender ($${w.p.toFixed(1)}/MWh)`),"rival");}
  emit(S,"tenderEnd",{win:w?.id});
}
// --- Ölçütler, yıldızlar, görevler ---
// Tek bir hat kopunca beslemesiz kalan trafolar (N-1 topoloji denetimi; aşırı yüklenmeyi grid.js nMinus1 ayrıca hesaplar)
export function weakFeed(S){const r=topology(S);if(r.weak)return r.weak;const must=r.trs.filter(e=>(r.useKw[e.id]||0)>0&&r.cOf("e"+e.id)===r.main),lines=r.net.branches.filter(b=>b.ks),adj=new Map(),put=(a,x)=>{if(!adj.has(a))adj.set(a,[]);adj.get(a).push(x);},bad=new Set();for(const b of lines){put(b.a,[b.b,b]);put(b.b,[b.a,b]);}
  for(const x of lines){const seen=new Set([r.TM]),q=[r.TM];for(const n of q)for(const[m,b]of adj.get(n)||[])if(b!==x&&!seen.has(m)){seen.add(m);q.push(m);}for(const e of must)if(!seen.has("e"+e.id))bad.add(e.id);}
  return r.weak=[...bad];}
export const loopOk=S=>{const r=topology(S);return r.trs.filter(e=>(r.useKw[e.id]||0)>0&&r.cOf("e"+e.id)===r.main).length>2&&!weakFeed(S).length;};
export function metric(S,k){
  const H=S.hist.slice(-12),s=f=>H.reduce((a,x)=>a+f(x),0);
  switch(k){case "pop":return people(S).pop;case "ren":{const l=s(x=>x.load+x.loss);return l?min(100,100*s(x=>x.gen-x.exp)/l):0;}case "avail":return H.length<6?0:100*s(x=>x.av)/H.length;case "worth":return worth(S);case "loop":return loopOk(S)?1:0;
    case "windmw":return liveMw(S,e=>e.k==="wt");case "batt":return list(S,e=>mine(e)&&e.k==="bess"&&isBuilt(S,e)&&onGrid(S,e)).length*K.bess.mwh;case "rival":{const o=liveMw(S);return o>0&&S.riv.every(v=>o>rivalMw(S,v.id))?1:0;}case "peak":return S.stat.peak;
    case "winter":{const w=H.filter(x=>[11,0,1].includes(x.m)),l=w.reduce((a,x)=>a+x.load+x.loss,0);return w.length>=3&&l?min(100,100*w.reduce((a,x)=>a+x.gen-x.exp,0)/l):0;}}return 0;
}
export const goalOf=(S,n)=>{const g=chapter(S.ch).stars[n],o=[];for(let i=0;i<g.length;i+=2)o.push({k:g[i],v:g[i+1],x:metric(S,g[i]),ok:metric(S,g[i])>=g[i+1]});return o;};
function stars(S){if(S.hist.length<6)return;while(S.star<3&&goalOf(S,S.star).every(g=>g.ok)){S.star++;emit(S,"star",{n:S.star});say(S,T(`${S.star}. yıldız kazanıldı`,`Star ${S.star} earned`),"good");}}
function checkMissions(S,ctx){const M=missionsOf(S);while(S.mis<M.length&&M[S.mis].ok(S,API)){const m=M[S.mis];S.mis++;S.misDone.push(m.id);if(m.reward)book(S,"mis:"+m.id,[["cash",m.reward],["grant",-m.reward]],m.t);emit(S,"mission",{m});say(S,T(`Görev tamam: ${m.t}`,`Mission complete: ${m.t}`),"good");}void ctx;}
export const missionNow=S=>missionsOf(S)[S.mis]||null;
export const sheet=S=>statements(S.led);
export const batteries=S=>list(S,e=>mine(e)&&e.k==="bess"&&isBuilt(S,e));
export {crisisOptions,cycles,capacity};
// Çizim ve denetim için o anki şebeke görünümü (bir saat işletmeden)
export function snapshot(S,ctx){const r=topology(S);if(!r.last)peek(S,ctx);return r;}
export function peek(S,ctx){const c=JSON.parse(JSON.stringify(S)),q=step(c,ctx),r=topology(S);r.last=q;r.edgeLoad=rt(c).edgeLoad;const n=new Map(rt(c).net.buses.map(b=>[b.id,b]));for(const b of r.net.buses){const x=n.get(b.id);if(x)b.p=x.p,b.q=x.q,b.v=x.v,b.slack=x.slack;}return q;}
export const API={T,N,K,list,mine,isBuilt,people,money,spend,book,uid,touch,topology,say,emit,rt,next,normal,ends,stepKm,terr,dist,neigh,market,month,batteries,metric,worth,debt,LINES,TR_KINDS,FINC,loopOk,ownMw,temp,price,chapter,cellsOf,capacity};
