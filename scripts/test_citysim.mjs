import test from "node:test";import assert from "node:assert/strict";
import * as E from "../src/city/engine.js";import {CRISES,startCrisis,crisisOptions} from "../src/city/events.js";import {CHAPTERS,K,PLANNED,TR_KINDS} from "../src/city/data.js";
import {N,terrain,idx,dist,neigh,route} from "../src/city/map.js";import * as SV from "../src/city/save.js";import {advise} from "../src/city/advisor.js";
import {ctxOf,play,site,trSite,connect,open,lineTo} from "./city_bot.mjs";import {LINES} from "../src/core/lines.js";import {balance} from "../src/core/ledger.js";
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,`${m||""} ${a} ≠ ${b} (±${t})`),run=(S,ctx,n)=>{let r;for(let i=0;i<n;i++)r=E.step(S,ctx);return r;};
const books=S=>Object.keys(S.led.bal||S.led.b||{}).reduce((a,k)=>a+balance(S.led,k),0);
function begin(ch="konya",seed=5){const ctx=ctxOf(ch),S=E.create(ch,ctx,{seed}),V=idx(...CHAPTERS.find(c=>c.id===ch).vil),cab=ch==="izmir"?"xlpe95":"pigeon",a=E.act(S,ctx,{a:"place",k:"pvs",i:site(S,ctx,"pvs",V,{avoid:i=>dist(i,V)<4})});connect(S,ctx,a.id,cab);const b=E.act(S,ctx,{a:"place",k:"tr",i:trSite(S,ctx,V),tk:"d1000"});connect(S,ctx,b.id,cab);return {S,ctx,V,pv:a.id,tr:b.id};}

test("bölümler: 5 oynanabilir, 30 tasarım; başlangıç yerleşimi kuru zeminde ve köy karanlık",()=>{
  assert.equal(CHAPTERS.length,5);assert.equal(CHAPTERS.length+PLANNED.length,30);assert.deepEqual([...CHAPTERS.map(c=>c.no),...PLANNED.map(p=>p[1])],Array.from({length:30},(_,i)=>i+1));
  for(const c of CHAPTERS){const ctx=ctxOf(c.id),S=E.create(c.id,ctx,{seed:1}),t=terrain(c.id);for(const e of Object.values(S.e))for(const x of E.cellsOf(e))assert.ok(!t.water[x]&&t.slope[x]<22,c.id);assert.equal(E.list(S,"b").length,8);E.step(S,ctx);assert.equal(E.list(S,"b").filter(b=>b.on).length,0,c.id+" elektriksiz başlamalı");near(E.money(S),c.cash,1);}
});
test("ilk dakika: santral, hat, trafo → 5 oyun saati içinde ışık, gelir ve görev ödülü",()=>{
  for(const c of CHAPTERS){const {S,ctx}=begin(c.id),t0=S.t;let lit=null,inc=null;for(let i=0;i<14;i++){const r=E.step(S,ctx);if(lit==null&&E.list(S,"b").every(b=>b.on))lit=S.t-t0;if(inc==null&&r.n>0)inc=S.t-t0;}assert.ok(lit!=null&&lit<=5,c.id+" ışık "+lit);assert.ok(inc!=null&&inc<=5,c.id+" gelir "+inc);assert.ok(S.misDone.includes("light"),c.id+" "+S.misDone);}
});
test("saatlik enerji ve çift taraflı defter dengesi (kriz ve ihalelerle 40 gün, 2 bölüm)",()=>{
  for(const ch of ["konya","helsinki"]){const o=play(ch,{days:40,seed:9});assert.ok(o.bal<1e-5,ch+" enerji farkı "+o.bal);assert.equal(o.fails,0,"çözülemeyen saat");near(books(o.S),0,.5,ch+" defter");}
});
test("senaryo F: tek besleme kopunca mahalle söner, yedek hat geri getirir",()=>{
  const {S,ctx,tr}=begin();run(S,ctx,4);assert.ok(E.list(S,"b").every(b=>b.on));const r=E.topology(S),br=r.net.branches.filter(b=>b.ks&&(b.a==="e"+tr||b.b==="e"+tr))[0],cutK=br.ks[0];
  E.act(S,ctx,{a:"switch",key:cutK});run(S,ctx,1);const dark=E.list(S,"b").filter(b=>!b.on).length;assert.equal(dark,8,"hepsi sönmeli");assert.ok(advise(S,ctx).some(a=>a.sev===3),"danışman uyarmalı");
  const t=terrain("konya"),o=E.occ(S),goal=E.cellsOf(E.list(S,"tm")[0]),w=route([S.e[tr].i],goal,(a,b)=>goal.includes(b)?1:o[b]||t.water[b]||S.zone[b]&&!S.road[b]?Infinity:S.ln[E.ekey(a,b)]?90:1);const q=E.act(S,ctx,{a:"line",cells:w.cells,kind:"pigeon"});assert.ok(q.ok,q.m);run(S,ctx,2);assert.ok(E.list(S,"b").every(b=>b.on),"yedek hat beslemeli");
});
test("senaryo G: aynı tohum ve kararlar, hız ve kayıt-yükleme sonucu değiştirmez",()=>{
  const day=(chunk,reload)=>{let {S,ctx}=begin("balikesir",77);open(S,ctx,1,12);open(S,ctx,2,4);let n=0;while(n<24*12){for(let i=0;i<chunk&&n<24*12;i++,n++)E.step(S,ctx);if(S.crisis)E.act(S,ctx,{a:"crisis",o:crisisOptions(S,E.API).at(-1).id});if(reload)S=JSON.parse(JSON.stringify(S));E.snapshot(S,ctx);}return S;};
  const a=day(1),b=day(1,true),c=day(24),d=day(24,true);for(const k in a)assert.ok(JSON.stringify(a[k])===JSON.stringify(b[k]),"kayıt sonrası fark: "+k);for(const k in c)assert.ok(JSON.stringify(c[k])===JSON.stringify(d[k]),"kayıt sonrası fark: "+k);near(E.money(a),E.money(b),0);assert.deepEqual(a.stat,b.stat);
  // krizsiz ilk 5 günde adım büyüklüğü de fark yaratmaz
  const s=ch=>{const {S,ctx}=begin("konya",3);for(let n=0;n<96;n+=ch)for(let i=0;i<ch;i++)E.step(S,ctx);return JSON.stringify(S);};assert.equal(s(1),s(24));
});
test("temsil günleri: yıllık üretim 8760 saatlik simülasyondan %12'den az sapar",()=>{
  for(const c of CHAPTERS)for(const k of ["pv","wt"]){const ctx=ctxOf(c.id);let sum=0;for(const seed of [1,2,3]){const S=E.create(c.id,ctx,{seed}),i=idx(...c.vil),e={id:9999,k,i,o:"p",d:0};for(let d=0;d<12;d++){for(let h=0;h<24;h++){sum+=E.plantMw(S,ctx,k==="wt"?{...e}:e,h)*E.dm(S)/3;}S.t+=24;S.wd=E.pickDay(S,ctx);}}
    const est=E.estimate(E.create(c.id,ctx,{seed:1}),ctx,k,idx(...c.vil));near(sum/est.mwh,1,.12,`${c.id} ${k}`);}
});
test("krizler: her birinde en az 3 seçenek, biri parasızken de uygulanabilir; hepsi çözülür",()=>{
  for(const k in CRISES){for(let n=0;n<8;n++){const {S,ctx}=begin("konya",11);run(S,ctx,30);const b=E.act(S,ctx,{a:"place",k:"bess",i:site(S,ctx,"bess",idx(12,16),{avoid:i=>dist(i,idx(12,16))<4})});connect(S,ctx,b.id);run(S,ctx,24);if(k==="rate"&&!E.act(S,ctx,{a:"loan",v:3.2e5}).ok)S.loans.push({id:"x",p:4e5,bal:4e5,r:.086,n:10,t:0});for(const e of E.list(S,"tr"))e.ld=.8;S.crisis=null;startCrisis(S,k,E.API);const o=crisisOptions(S,E.API);assert.ok(o.length>=3,k+" seçenek "+o.length);if(n===0)assert.ok(o.some(x=>x.cost===0&&!x.need||x.od),k+" parasız yol yok");if(!o[n])break;
      const r=E.act(S,ctx,{a:"crisis",o:o[n].id});if(!r.ok){assert.equal(r.need,"cash",k+" "+o[n].id);continue;}assert.equal(S.crisis,null);const f=run(S,ctx,110);assert.ok(f.sol.ok);assert.ok(E.list(S,"tr").every(e=>!e.fail||e.fail<=S.t+12),k+" kalıcı arıza");assert.ok(Object.values(S.ln).every(l=>!l.fail||l.fail<=S.t),k+" "+o[n].id+" hat onarılmadı");}}
});
test("rakipler aynı kurallarla: aynı hücre aynı maliyet, bağlantı kapasitesi ortak, nakit izlenir",()=>{
  const o=play("istanbul",{days:35,seed:4}),S=o.S,R=Object.values(S.e).filter(e=>(e.o||"")[0]==="r");assert.ok(R.length>0,"rakip kurmalı");for(const e of R){const s=S.e[e.id];delete S.e[e.id];E.touch(S);near(E.capex(S,e.k,e.i)+dist(e.i,E.list(S,"tm")[0].i)*.1*LINES.xlpe95.cost,e.cost,1);S.e[e.id]=s;E.touch(S);}for(const v of S.riv)assert.ok(isFinite(v.cash)&&v.cash>-2e6,v.id+" "+v.cash);const r=E.step(S,o.ctx);assert.ok(r.exp<=r.expMax+1e-6);
});
test("satış sözleşmesi fark olarak işler: çift gelir yok",()=>{
  const {S,ctx}=begin();run(S,ctx,5);const A=JSON.parse(JSON.stringify(S));A.ppa=[{mw:.64,p:80,from:0,until:9999}];const c0=E.money(S),c1=E.money(A);const p=E.step(S,ctx),q=E.step(A,ctx);near(E.money(A)-c1-(E.money(S)-c0),q.g*(80-p.p)*E.dm(S),1e-6);
});
test("kurallar: eğim, su, dolu hücre, yolsuz arsa, kıyıda havai hat ve yetersiz nakit reddedilir; reddedilen eylem iz bırakmaz",()=>{
  const ctx=ctxOf("izmir"),S=E.create("izmir",ctx,{seed:2}),t=terrain("izmir"),J=JSON.stringify(S);const wat=[...t.water.keys()].find(i=>t.water[i]);
  assert.ok(!E.act(S,ctx,{a:"place",k:"pvs",i:wat}).ok);assert.ok(!E.act(S,ctx,{a:"place",k:"pv",i:N*N-1}).ok);assert.equal(E.act(S,ctx,{a:"place",k:"pvs",i:idx(24,24)}).need,"road");
  const coast=[...t.water.keys()].find(i=>!t.water[i]&&!E.occ(S)[i]&&!S.zone[i]&&neigh(i).some(j=>t.water[j])&&neigh(i).some(j=>!t.water[j]&&!E.occ(S)[j]&&!S.zone[j])),b=neigh(coast).find(j=>!t.water[j]&&!E.occ(S)[j]&&!S.zone[j]);assert.ok(!E.act(S,ctx,{a:"line",cells:[coast,b],kind:"pigeon"}).ok);assert.ok(E.quote(S,ctx,{a:"line",cells:[coast,b],kind:"xlpe95"}).ok);
  assert.equal(JSON.stringify(S),J);for(let n=0;n<9;n++){const i=site(S,ctx,"bess",idx(16,16));E.act(S,ctx,{a:"place",k:"bess",i});}assert.ok(E.money(S)>=0);
});
test("proje kredisi: yatırımın en çok %70'i, taksiti karşılar; geri ödeme defteri kapatır",()=>{
  const {S,ctx}=begin("balikesir");run(S,ctx,30);const t=terrain("balikesir");let i=null;for(let x=0;x<N*N&&i==null;x++)if(E.quote(S,ctx,{a:"place",k:"pv",i:x}).ok)i=x;const q=E.quote(S,ctx,{a:"place",k:"pv",i,fin:1});assert.ok(q.loan>0&&q.loan<=q.full*.7+1);const c=E.money(S);E.act(S,ctx,{a:"place",k:"pv",i,fin:1});near(c-E.money(S),q.full-q.loan,1);near(E.debt(S),q.loan,1);near(books(S),0,.5);E.act(S,ctx,{a:"repay",v:1e5});near(E.debt(S),q.loan-1e5,1);void t;
});
test("faiz krizi geçicidir: 8 ayda geri iner, 4 puanı aşmaz, rakipler de öder",()=>{
  const {S,ctx}=begin("konya",11);run(S,ctx,24);S.loans.push({id:"t",p:4e5,bal:4e5,r:E.loanRate(S),x:0,n:10,t:S.t});S.led.bal.loan=(S.led.bal.loan||0)-4e5;S.led.bal.cash+=4e5;const l=S.loans.at(-1),base=l.r;
  const v=S.riv[0];v.debt=1e6;v.pay=0;const cash=()=>v.cash;startCrisis(S,"rate",E.API);assert.equal(E.act(S,ctx,{a:"crisis",o:"none"}).ok,true);near(l.r,base+.02,1e-12);near(E.loanRate(S),base+.02,1e-12);assert.equal(CRISES.rate.ok(S,E.API),true,"ilk artıştan sonra en çok bir kez daha");
  const c0=cash(),own=Object.values(S.e).filter(e=>e.o==="r"+v.id).length;assert.equal(own,0);run(S,ctx,24-S.t%24);near(c0-cash(),1e6*(.02-.0025)/12,1,"rakip faiz farkı");S.lastCrisis=1e9;run(S,ctx,24*8);near(l.r,base,1e-9,"kredi faizi eski düzeyine iner");assert.equal(S.fx.rate,0);
  startCrisis(S,"rate",E.API);S.crisis=null;startCrisis(S,"rate",E.API);S.crisis=null;assert.equal(CRISES.rate.ok(S,E.API),false,"4 puanın üstüne çıkmaz");
});
test("hedefler yalnızca ana şebekeye bağlı tesisi sayar",()=>{
  const ctx=ctxOf("balikesir"),S=E.create("balikesir",ctx,{seed:4,cashMul:3}),V=idx(...CHAPTERS.find(c=>c.id==="balikesir").vil),put=(k,av)=>{const i=site(S,ctx,k,V,{avoid:av});assert.ok(i!=null,k);return E.act(S,ctx,{a:"place",k,i}).id;};
  const w=put("wt",i=>dist(i,V)<5),x=put("bess",i=>dist(i,V)<4);run(S,ctx,60);assert.ok(S.e[w].d<=S.t&&S.e[x].d<=S.t);assert.deepEqual(["windmw","batt","rival"].map(k=>E.metric(S,k)),[0,0,0]);
  assert.ok(connect(S,ctx,w,"hawk").ok);assert.ok(connect(S,ctx,x).ok);run(S,ctx,3);assert.equal(E.metric(S,"windmw"),K.wt.mw);assert.equal(E.metric(S,"batt"),K.bess.mwh);
});
test("bölümler kazanılabilir: basit otomatik oyuncu üç ayrı başlangıçta beş bölümün hepsinde iki yıldıza ulaşır, batmaz",()=>{
  for(const c of CHAPTERS)for(const seed of [3,5,9]){const o=play(c.id,{days:90,seed,stopStar:2});assert.ok(o.S.star>=2,`${c.id} tohum ${seed} yıldız ${o.S.star}`);assert.ok(!o.S.over);}
});
test("kayıt: paketle-aç aynı durum; bozuk kayıt yedeğe döner; ileri sürüm reddedilir; klasik kayda dokunulmaz",()=>{
  const m={};globalThis.localStorage={getItem:k=>m[k]??null,setItem:(k,v)=>{m[k]=String(v);},removeItem:k=>{delete m[k];}};m["wattlas-city-v1"]='{"stars":{"konya":3}}';
  const {S,ctx}=begin();run(S,ctx,20);assert.ok(SV.save(S,"1").ok);const j=JSON.stringify(S);run(S,ctx,5);SV.save(S,"1");const k=Object.keys(m).find(x=>x.endsWith(":1"));m[k]=m[k].slice(0,-40)+"x";const r=SV.load("konya","1");assert.ok(r.ok&&r.restored);assert.equal(JSON.stringify(r.S),j);
  assert.equal(SV.unpack(SV.pack(S).replace('"v":2','"v":9')).why,"newer");assert.equal(SV.unpack("çöp").why,"json");assert.equal(m["wattlas-city-v1"],'{"stars":{"konya":3}}');SV.setStar("konya",2);SV.setStar("konya",1);assert.equal(SV.progress().konya,2);delete globalThis.localStorage;
});
test("danışman: sorun, neden ve uygulanabilir çözüm verir",()=>{
  const ctx=ctxOf("konya"),S=E.create("konya",ctx,{seed:5});E.step(S,ctx);const a=advise(S,ctx)[0];assert.equal(a.sev,3);assert.ok(a.at!=null&&a.d.length>20&&a.tool==="tr");
  const o=play("konya",{days:18,seed:5});for(const e of E.list(o.S,"tr"))e.ld=.97;const x=advise(o.S,o.ctx).find(a=>a.id.startsWith("ld")&&a.fix);assert.ok(x);assert.ok(E.quote(o.S,o.ctx,x.fix).ok);void TR_KINDS;void K;void lineTo;
});
test("öneriler: parsel bitince yeni sokak açılır, önerilen her adım kurulabilir",async()=>{
  const A=await import("../src/city/assist.js");for(const {id:ch} of CHAPTERS.filter(c=>c.wx)){const o=play(ch,{days:1,seed:5}),{S,ctx}=o;for(let k=0;k<4;k++){const z=A.suggestZone(S,1,99);assert.ok(z.length>=4,`${ch} parsel ${k}`);const q=E.act(S,ctx,{a:"zone",cells:z,z:1});assert.ok(q.ok,`${ch} imar: ${q.m}`);const w=A.suggestRoad(S);assert.ok(w,`${ch} sokak ${k}`);S.led&&E.act(S,ctx,{a:"loan",v:2e5});const r=E.quote(S,ctx,{a:"road",cells:w,kind:1});assert.ok(r.ok||/nakit|cash/i.test(r.m),`${ch} yol: ${r.m}`);for(const i of w){S.road[i]=Math.max(S.road[i],1);S.zone[i]=0;}E.touch?.(S);}}
});
