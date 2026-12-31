import { project, presets, limits, consolidate } from "./model.js";

// WRI Global Power Plant Database. EIA reported annual generation, not estimates.
// Units here: MW, MWh. Financial terms below are entirely illustrative.
export const wri = "https://github.com/wri/global-power-plant-database/blob/7a91cfbb2a4e272597acbc00506d61fc1ec73b3d/output_database/global_power_plant_database.csv";
export const studies = [
  {
    id:"tucannon", name:"Tucannon River", owner:"Portland General Electric Co",
    row:"USA0058571", kind:"wind", mw:266.8, volumes:[843716,723467],
    terms:[40,51,48,10200000,22200000], shock:{price:-15}
  },
  {
    id:"boulder", name:"Boulder Solar", owner:"Southern Power Co",
    row:"USA0060352", kind:"solar", mw:100, volumes:[280103,268134],
    terms:[75,57,50,2100000,10500000], shock:{rate:300}, floating:65000000
  },
  {
    id:"breckinridge", name:"Breckinridge", owner:"NextEra Energy Resources Breckinridge",
    row:"USA0058994", kind:"wind", mw:98.8, volumes:[425361,402784],
    terms:[25,53,50,5800000,12000000], shock:{output:-20}, reserve:2000000
  }
];
export const study = (id) => studies.find(c=>c.id===id);
export function buildStudy(c, year=2019) {
  const [ppa_pct,ppa_price,merchant_price,cash_costs,debt_service]=c.terms;
  const a = project({project:c.name+" · "+year,kind:c.kind,country:"US",mw_ac:c.mw,net_mwh:c.volumes[year-2018],
    contract:"share", ppa_pct,ppa_price,merchant_price,cash_costs,debt_service,
    floating:c.floating||0,dsra:c.reserve||0,months:c.reserve?2:0});
  return {assets:[a],currency:"USD",holding:{opening:0,costs:0},shock:{...presets.base,...c.shock}};
}
export function parentPath(t, holding) {
  // The model budgets all parent costs before year-end payouts. Show the
  // conservative case where these outflows are paid at the beginning.
  let balance=holding.opening-holding.costs;
  return Array.from({length:12},(_,month)=>{
    const support=t.rows.reduce((n,r)=>n+r.monthly[month].support*r.a.ownership/100,0);
    balance-=support;
    const before=balance;
    if(month===11) balance+=t.upstream;
    return {support, before, balance};
  });
}
// Only public scenarios can be reconstructed. Never serialize a user portfolio,
// file name, saved game, original URL, or a private project's stress settings.
export function shareLink(root, language, id, shock, year, ids) {
  const url=new URL(".",root);
  url.searchParams.set("lang",language);
  const publicCase=id==="demo" || study(id) || ids.includes(id);
  url.hash=publicCase && id!=="demo"?id:"bergama";
  if (publicCase) {
    if(study(id) && year===2018)url.searchParams.set("year","2018");
    url.searchParams.set("stress",Object.keys(limits).map(k=>shock[k]).join(","));
  }
  return url.href;
}
export function readStress(value) {
  if(!value || !/^-?\d+(,-?\d+){4}$/.test(value))return;
  const values=value.split(",").map(Number);
  const valid=Object.values(limits).every(([lo,hi],i)=>values[i]>=lo && values[i]<=hi);
  if(valid && values[3]%25===0)return Object.fromEntries(Object.keys(limits).map((k,i)=>[k,values[i]]));
}
export function compareYears(c,shock){
  return [2018,2019].map(year=>consolidate(buildStudy(c,year).assets,shock));
}
