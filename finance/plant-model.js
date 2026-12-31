import { annuity, lcoe, npv, irr } from "../src/core/finance.js";

// All presets are editable assumptions, not forecasts. MW electrical / full year.
const pv = {sun:[1800,0,3200],ratio:[1.2,0.1,2],pr:[81,0,100]};
const wind = {speed:[7.8,0,35],rated:[12,4,24]};
const water = {head:[76,0,1000],flow:[42,0,10000],eff:[88,0,100]};
const fuel = {fuel:[320000,0,1e9],lhv:[3.4,0,15],eff:[31,0,100]};
export const specs = {
  wind:[50,1300,35,wind],
  solar:[50,750,14,pv],
  hydro:[50,2400,42,water],
  geo:[30,3900,98,{mass:[660,0,50000],delta:[80,0,300],eff:[12,0,100]}],
  offshore:[250,3100,80,{...wind,speed:[9.8,0,35]}],
  biomass:[35,3200,168,fuel],
  biogas:[5,3600,180,{gas:[8500000,0,1e9],heat:[6,0,15],eff:[38,0,100]}],
  floating:[25,940,19,pv],
  river:[20,2100,40,{...water,flow:[17,0,10000]}],
  csp:[100,4100,75,{dni:[2300,0,4000],area:[960000,0,1e8],eff:[17,0,100]}],
  marine:[12,4500,110,{current:[2.6,0,9],area:[3000,0,1e6],eff:[38,0,59]}],
  wave:[8,5200,130,{flux:[30,0,300],width:[530,0,1e5],eff:[31,0,100]}],
  hybrid:[80,1100,27,{mix:[60,0,100],...wind,...pv}],
};
export const types=Object.keys(specs);
export const fieldsFor=k=>{
  const [mw,capex,opex,drivers]=specs[k];
  return {mw:[mw,.01,100000],...drivers,availability:[96,0,100],curtail:[3,0,100],
    price:[75,-1000,1e4],capex:[capex,1,1e5],opex:[opex,0,1e5],
    debt:[65,0,100],interest:[6.5,0,80],term:[15,1,25],discount:[8,0,80]};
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
  if(!Number.isInteger(p.term)) throw Error("term");
  const gross=Math.min(production(k,p),p.mw*8760);
  const net=gross*p.availability/100*(1-p.curtail/100);
  const cost=p.mw*1000*p.capex, operating=p.mw*1000*p.opex;
  const service=annuity(cost*p.debt/100,p.interest/100,p.term);
  const annual=net*p.price-operating;
  const discount=p.discount/100, flows=[-cost,...Array(25).fill(annual)];
  return {net,gross,cost,operating,service,cf:100*net/(8760*p.mw),
    dscr:service?annual/service:null,projectNPV:npv(discount,flows),
    projectIRR:annual>0?irr(flows):null,levelized:lcoe(cost,operating,Array(25).fill(net),discount)};
}
