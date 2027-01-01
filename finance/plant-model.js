import { annuity, lcoe, npv, irr } from "../src/core/finance.js";

// Defaults follow the published reference points in reality.js where one exists.
// They stay editable and are not forecasts. MW electrical / full year.
const pv = {sun:[1800,0,3200],ratio:[1.2,0.1,2],pr:[81,0,100]};
const wind = {speed:[7.8,0,35],rated:[12,4,24]};
const water = {head:[76,0,1000],flow:[39,0,10000],eff:[88,0,100]};
const fuel = {fuel:[228000,0,1e9],lhv:[3.4,0,15],eff:[31,0,100]};
export const specs = {
  wind:[50,1041,42,wind],
  solar:[50,830,25,pv],
  hydro:[50,2267,42,water],
  geo:[30,4015,122,{mass:[705,0,50000],delta:[80,0,300],eff:[12,0,100]}],
  offshore:[250,2852,89,{...wind,speed:[9.2,0,35]}],
  biomass:[35,3242,410,fuel],
  biogas:[5,3242,213,{gas:[15000000,0,1e9],heat:[6,0,15],eff:[38,0,100]}],
  floating:[25,1040,25,pv],
  river:[20,2267,42,{...water,flow:[15.7,0,10000]}],
  csp:[100,3677,89,{dni:[2300,0,4000],area:[988000,0,1e8],eff:[17,0,100]}],
  marine:[12,4500,110,{current:[2,0,9],area:[2036,0,1e6],eff:[38,0,59]}],
  wave:[8,6600,130,{flux:[30,0,300],width:[530,0,1e5],eff:[13,0,100]}],
  hybrid:[80,957,35,{mix:[60,0,100],...wind,...pv}],
};
export const types=Object.keys(specs);
export const YEARS=25;
// Annual output loss. Wind: US fleet average. PV: NREL fleet median. Others: same assumption as the Professional view.
const decay={wind:.4,offshore:.4,solar:.75,floating:.75};
export const fieldsFor=k=>{
  const [mw,capex,opex,drivers]=specs[k];
  return {mw:[mw,.01,100000],...drivers,availability:[96,0,100],curtail:[3,0,100],
    price:[55,-1000,1e4],capex:[capex,1,1e5],opex:[opex,0,1e5],
    debt:[65,0,100],interest:[6.5,0,80],term:[15,1,25],discount:[8,0,80],
    tax:[25,0,100],writeoff:[10,1,25],decay:[decay[k]??.5,0,20],inflation:[2,-10,50],growth:[1.5,-10,50]};
};
export const defaultsFor=k=>Object.fromEntries(Object.entries(fieldsFor(k)).map(([key,[v]])=>[key,v]));
// Rayleigh wind speeds. Integrate a generic cubic power curve in 0.25 m/s bins.
export function windCF(mean,rated){
  if(!mean)return 0;
  const tail=v=>Math.exp(-Math.PI/4*(v/mean)**2);
  let cf=0;
  for(let v=3;v<25;v+=.25)
    cf+=(tail(v)-tail(v+.25))*Math.min(1,((v+.125)**3-27)/(rated**3-27));
  return cf;
}
export function production(k,p){
  const limit=p.mw*8760, solar=()=>Math.min(limit,p.mw*p.ratio*p.sun*p.pr/100);
  const aeolian=()=>limit*windCF(p.speed,p.rated);
  switch(k){
    case "wind":case "offshore":return aeolian();
    case "solar": case "floating":return solar();
    case "hybrid":return p.mix/100*aeolian()+(1-p.mix/100)*solar();
    case "hydro":case "river":return 9.80665*p.head*p.flow*p.eff/100*8760/1000;
    case "geo":return 4.186*p.mass*p.delta*p.eff/100*8760/1000;
    case "biomass":return p.fuel*p.lhv*p.eff/100;
    case "biogas":return p.gas*p.heat*p.eff/100/1000;
    case "csp":return p.dni*p.area*p.eff/100/1000;
    case "marine":return .5*1025*p.area*p.current**3*p.eff/100*8760/1e6;
    case "wave":return p.flux*p.width*p.eff/100*8760/1000;
    default:throw Error("kind");
  }
}
export function plantOutput(k,p){
  for(const [key,[,min,max]] of Object.entries(fieldsFor(k))){
    if(!Number.isFinite(p[key])||p[key]<min||p[key]>max)throw Error(key);
  }
  for(const key of ["term","writeoff"])if(!Number.isInteger(p[key]))throw Error(key);
  const gross=Math.min(production(k,p),p.mw*8760);
  const net=gross*p.availability/100*(1-p.curtail/100);
  const cost=p.mw*1000*p.capex, operating=p.mw*1000*p.opex;
  const service=annuity(cost*p.debt/100,p.interest/100,p.term);
  const annual=net*p.price-operating, discount=p.discount/100;
  const rows=schedule(p,{net,cost,operating,service});
  const flows=[-cost,...rows.map(r=>r.flow)], equity=[-cost*(1-p.debt/100),...rows.map(r=>r.equity)];
  const covers=rows.filter(r=>r.cover!==null).map(r=>r.cover);
  return {net,gross,cost,operating,service,cf:100*net/(8760*p.mw),
    dscr:service?annual/service:null,projectNPV:npv(discount,flows),
    // A rate is shown only when every operating year pays. Losses would make it ambiguous.
    projectIRR:flows.slice(1).every(v=>v>0)?irr(flows):null,
    equityIRR:equity[0]<0&&equity.slice(1).every(v=>v>0)?irr(equity):null,
    minCover:covers.length?Math.min(...covers):null,rows,flows,equity,
    levelized:lcoe(cost,rows.map(r=>r.expense),rows.map(r=>r.output),discount)};
}
// Nominal annual cash flow. Straight-line depreciation, tax losses carried forward without expiry.
// Project cash pays tax without an interest shield. Lender and equity cash include the shield.
export function schedule(p,{net,cost,operating,service}){
  let debt=cost*p.debt/100, loss=0, lossDebt=0;
  return Array.from({length:YEARS},(_,i)=>{
    const year=i+1, output=net*(1-p.decay/100)**i, price=p.price*(1+p.growth/100)**i;
    const revenue=output*price, expense=operating*(1+p.inflation/100)**i, ebitda=revenue-expense;
    const depreciation=year<=p.writeoff?cost/p.writeoff:0;
    const due=year<=p.term?service:0, opening=year<=p.term?debt:0;
    const interest=opening*p.interest/100, principal=due-interest;
    debt-=principal;
    const base=ebitda-depreciation, baseDebt=base-interest;
    const tax=Math.max(0,base-loss)*p.tax/100, taxDebt=Math.max(0,baseDebt-lossDebt)*p.tax/100;
    loss=Math.max(0,loss-base); lossDebt=Math.max(0,lossDebt-baseDebt);
    const cash=ebitda-taxDebt;
    return {year,output,price,revenue,expense,ebitda,depreciation,opening,interest,principal,loss,tax,
      lossDebt,taxDebt,cash,cover:due?cash/due:null,flow:ebitda-tax,equity:cash-due};
  });
}
