import test from "node:test";
import assert from "node:assert/strict";
import {types, defaultsFor, plantOutput, production, windCF} from "./plant-model.js";
import {compare} from "./reality.js";
import {project} from "../src/core/finance.js";
import {initial,consolidate,presets,quote,validateProjects} from "./model.js";
import {studies,buildStudy,compareYears,parentPath,shareLink,readStress} from "./studies.js";
import {unlock,newCode} from "./vault.js";

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+" vs "+b);
test("Generation stays within AC capacity, losses apply once and projects can be transferred",()=>{
  assert.equal(types.length,13);
  for(const k of types){
    const p=defaultsFor(k);
    const r=plantOutput(k,p);
    assert.ok(r.net>0 && r.net<=8760*p.mw && r.cf>0 && r.cf<=100);
    close(r.net,r.gross*.96*.97);
    const [a]=validateProjects([{project:k,mw_ac:p.mw,kind:k,net_mwh:r.net,ppa_pct:0,ppa_price:0,merchant_price:p.price,cash_costs:r.operating,debt_service:r.service,term:p.term}]);
    assert.equal(a.kind,k);
    close(consolidate([a],presets.base).dscr,r.dscr);
    for(const key of ["availability","curtail","debt"]) {
      assert.throws(()=>plantOutput(k,{...p,[key]:101}));
    }
    assert.throws(()=>plantOutput(k,{...p,term:12.5}));
    assert.throws(()=>plantOutput(k,{...p,price:NaN}));
    const outage=plantOutput(k,{...p,curtail:100,debt:0});
    assert.equal(outage.net,0);
    for(const key of ["levelized","projectIRR","dscr"])assert.equal(outage[key],null);
  }
});
test("1 MW PV analytic benchmark including zero-rate debt, discount and clipping",()=>{
  const p={...defaultsFor("solar"),mw:1,ratio:1,pr:80,sun:2000,availability:100,curtail:0,capex:1000,opex:10,price:100,term:10,debt:50,interest:0,discount:0,tax:0,decay:0,inflation:0,growth:0};
  const r=plantOutput("solar",p);
  close(r.net,1600);close(r.levelized,31.25);close(r.service,50000);close(r.dscr,3);
  close(r.projectNPV,2750000);
  close(150000*(1-(1+r.projectIRR)**-25)/r.projectIRR,1000000);
  close(plantOutput("hydro",{...defaultsFor("hydro"),mw:1,flow:10000}).gross,8760);
});
test("After-tax schedule matches the separate Studio finance engine",()=>{
  for(const k of types)for(const change of [{},{price:140},{tax:0,writeoff:25},{price:20},{interest:0,debt:80}]){
    const p={...defaultsFor(k),...change},r=plantOutput(k,p);
    const c=project({capex:r.cost,opex:r.operating,rev:r.net*p.price,energy:r.net},{years:25,infl:p.inflation/100,priceG:p.growth/100,
      disc:p.discount/100,tax:p.tax/100,dep:p.writeoff,debt:p.debt/100,rd:p.interest/100,tenor:p.term,dscr:0,degr:p.decay/100,decom:0});
    assert.ok(Math.abs(c.npv-r.projectNPV)<1e-3);
    close(c.dscrMin,r.minCover);close(c.lcoe,r.levelized);
    if(r.projectIRR!==null)close(c.irr,r.projectIRR);
    if(r.equityIRR!==null)close(c.eirr,r.equityIRR);
    assert.ok(Math.abs(r.rows.reduce((n,x)=>n+x.principal,0)-r.cost*p.debt/100)<1e-3);
  }
  assert.throws(()=>plantOutput("wind",{...defaultsFor("wind"),writeoff:2.5}));
  const poor=plantOutput("wind",{...defaultsFor("wind"),price:5});
  assert.equal(poor.projectIRR,null);assert.equal(poor.equityIRR,null);
});
test("Defaults stay inside the published ranges and outliers are flagged",()=>{
  for(const k of types){
    const p=defaultsFor(k);
    for(const row of compare(k,p,plantOutput(k,p).cf))assert.ok(["ok","none"].includes(row.status),k+" "+row.key);
  }
  const p=defaultsFor("marine");
  assert.equal(compare("marine",p,80)[0].status,"high");
  assert.equal(compare("wind",{...defaultsFor("wind"),capex:300},34)[1].status,"low");
});
test("Resource equations keep energy, heat and power units distinct",()=>{
  close(production("hydro",{flow:1,eff:100,head:100}),9.80665*876);
  close(production("geo",{mass:100,delta:50,eff:10}),2093*8.76);
  close(production("biomass",{fuel:100,lhv:4,eff:25}),100);
  close(production("biogas",{gas:1e6,heat:6,eff:35}),2100);
  close(production("csp",{dni:2000,area:50000,eff:20}),20000);
  close(production("marine",{current:2,area:1000,eff:40}),1.64*8760);
  close(production("wave",{width:200,flux:10,eff:50}),8760);
  const h=defaultsFor("hybrid");
  close(production("hybrid",h),.6*production("wind",h)+.4*production("solar",h));
  assert.equal(windCF(0,12),0);
  assert.ok(windCF(7,12)<windCF(8,12));
});
test("Reconcile parent balance with each monthly advance and year-end distribution",()=>{
  const h={opening:9000,costs:600};
  const t=consolidate(initial(),presets.downside,h);
  const path=parentPath(t,h);
  close(path[11].balance,t.end);
  close(path[11].balance-path[11].before,t.upstream);
  assert.equal(Math.round(-path[11].before),239138-8400);
  const r=t.rows[1];
  assert.equal(Math.ceil(100*quote(r,70,r.price,r.a.test).floor),7019);
});
test("Historical WRI years, shareable shocks, and private data boundary",()=>{
  for(const c of studies){
    const shock=buildStudy(c).shock;
    const rows=compareYears(c,shock);
    assert.ok(rows[0].dscr>rows[1].dscr);
    assert.equal(buildStudy(c,2018).assets[0].net_mwh,c.volumes[0]);
    const u=new URL(shareLink("https://example.org/a/?company=private","tr",c.id,shock,2018,[]));
    assert.equal(u.hash,"#"+c.id);
    assert.equal(u.searchParams.get("year"),"2018");
    assert.deepEqual(readStress(u.searchParams.get("stress")),shock);
    assert.equal(shareLink(u,"en","own",shock,2018,[]),"https://example.org/a/?lang=en#bergama");
  }
  for(const v of ["1,2,3,1,5","0,0,0,0","9999,0,0,0,0","1,2,x,4,5"]) assert.equal(readStress(v),undefined);
});
test("Local vault export can be reopened with the same recovery code",async()=>{
  const code=newCode(), first=await unlock(code);
  const box=await first.seal("company name");
  assert.equal(await (await unlock(code)).open(box),"company name");
});
test("Every technology exports linked inputs, a 25-year schedule and numeric caches", async()=>{
  const {plantSheets}=await import("./plant-workbook.js");
  const {xlsx}=await import("../src/core/workbook.js");
  const {strFromU8,unzipSync}=await import("fflate");
  for(const kind of types){
    const p=defaultsFor(kind);
    const r=plantOutput(kind,p);
    const tabs=plantSheets(kind,p,Object.fromEntries(Object.keys(p).map(key=>[key,key])));
    assert.equal(tabs.Flows.length,27);
    close(tabs.Results[2][1].value,r.net);
    assert.equal(tabs.Results[10][1].value,r.projectIRR===null?null:r.projectIRR*100);
    if("speed" in p)assert.equal(tabs.Wind.length,89);
    const file=unzipSync(xlsx(Object.entries(tabs).map(([n,r])=>({n,r,w:[32,22,20,35]}))));
    const xml=strFromU8(file["xl/worksheets/sheet2.xml"]);
    assert.equal(tabs.Flows.every(row=>row.length===20),true);
    assert.equal(tabs.Results[13][1].value,r.equityIRR===null?null:100*r.equityIRR);
    assert.match(xml,/NPV\(Inputs!B/);
    assert.doesNotMatch(xml,/undefined|NaN|#REF!/);
    const zero=plantSheets(kind,{...p,curtail:100,debt:0},{});
    assert.equal(zero.Results[8][1].value,null);
    assert.equal(zero.Results[11][1].value,null);
  }
});
