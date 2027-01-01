// Published reference points used for the defaults and the comparison card.
// world: IRENA, Renewable Power Generation Costs in 2024 (global weighted averages).
// us:    NREL Annual Technology Baseline 2025 v2.0.0, 2024 cost year, Moderate, range across resource classes.
// PV world CAPEX is published per kW DC and is multiplied by the DC/AC ratio here.
// Tidal output: MeyGen, 10.2 GWh from 6 MW in 2023 and 4.1 GWh/turbine/year expected by the supplier.
// null means that no source was verified. Never replace null with a guess.
const pv={capex:{world:691,us:[1526,1526],dc:true},opex:[25,25],cf:[17,31]};
const hydro={capex:{world:2267,us:[3834,18441]},opex:[42,173],cf:[31,61]};
const bio={capex:{world:3242,us:[5549,5549]},opex:null,cf:[60,73]};
export const reference={
  wind:{capex:{world:1041,us:[1920,1956]},opex:[42,43],cf:[18,50]},
  solar:pv,
  hydro,
  geo:{capex:{world:4015,us:[7096,9230]},opex:[122,161],cf:[80,90]},
  offshore:{capex:{world:2852,us:[5917,7104]},opex:[89,90],cf:[27,48]},
  biomass:bio,biogas:bio,
  floating:{capex:null,opex:null,cf:pv.cf},
  river:{...hydro,cf:[31,66]},
  csp:{capex:{world:3677,us:[7509,7509]},opex:[75,90],cf:[41,67]},
  marine:{capex:null,opex:null,cf:[19,31]},
  wave:{capex:null,opex:null,cf:null},
};
const blend=(a,b,x)=>a.map((v,i)=>v*x+b[i]*(1-x));
export function rangesFor(kind,p){
  const capex=(r,ratio)=>r.capex&&[r.capex.world*(r.capex.dc?ratio:1),r.capex.us[1]];
  if(kind==="hybrid"){
    const x=p.mix/100,w=reference.wind;
    return {capex:blend(capex(w),capex(pv,p.ratio),x),opex:blend(w.opex,pv.opex,x),cf:blend(w.cf,pv.cf,x)};
  }
  const r=reference[kind];
  return {capex:capex(r,p.ratio),opex:r.opex,cf:r.cf};
}
// Cost rows allow 25% around the published range. Capacity factors do not.
export function compare(kind,p,cf){
  const ranges=rangesFor(kind,p);
  return [["cf",cf,0],["capex",p.capex,.25],["opex",p.opex,.25]].map(([key,value,slack])=>{
    const range=ranges[key];
    const status=!range?"none":value<range[0]*(1-slack)?"low":value>range[1]*(1+slack)?"high":"ok";
    return {key,value,range,status};
  });
}
