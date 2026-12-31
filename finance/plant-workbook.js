import { Formula as F } from "../src/core/workbook.js";
import { types, plantOutput } from "./plant-model.js";

// Cell addresses come from a fixed model schema. Display text is never
// interpolated into executable formulas. Keep numeric caches for mobile viewers.
export function plantSheets(kind,p,labels){
  if(!types.includes(kind)) throw Error("kind");
  const r=plantOutput(kind,p);
  const inputs=[["Wattlas Finance by VIRTENS","Assumptions","Illustrative · USD",kind]];
  const refs={};
  for(const [key,v] of Object.entries(p)){
    inputs.push([labels[key],v,key]);
    refs[key]="Inputs!B"+inputs.length;
  }
  const {mw,ratio,sun,pr,head,flow,eff,mass,delta,fuel,lhv,gas,heat,dni,area,current,flux,width,mix,
    speed,rated,availability,curtail,capex,opex,price,interest,term,debt,discount}=refs;
  const curve=[["Wind bin · lower m/s","Probability","Power fraction","Contribution"]];
  if(speed){
    const tail=v=>p.speed===0?0:Math.exp(-Math.PI/4*(v/p.speed)**2);
    const exceed=a=>`EXP(-PI()/4*(${a}/${speed})^2)`;
    for(let v=3;v<25;v+=.25){
      const i=curve.length+1;
      const prob=tail(v)-tail(v+.25);
      const power=Math.min(1,((v+.125)**3-27)/(p.rated**3-27));
      curve.push([v,new F(`IF(${speed}=0,0,${exceed("A"+i)}-${exceed("(A"+i+"+0.25)")} )`,prob),
        new F(`MIN(1,((A${i}+0.125)^3-27)/(${rated}^3-27))`,power),new F(`B${i}*C${i}`,prob*power)]);
    }
  }
  const wind=`${mw}*8760*SUM(Wind!D2:D89)`;
  const pv=`MIN(${mw}*8760,${mw}*${ratio}*${sun}*${pr}/100)`;
  const hydro=`9.80665*${head}*${flow}*${eff}/100*8760/1000`;
  const energy={
    wind,offshore:wind,solar:pv,floating:pv,hydro,river:hydro,
    hybrid:`${mix}/100*${wind}+(1-${mix}/100)*${pv}`,
    geo:`4.186*${mass}*${delta}*${eff}/100*8760/1000`,
    biomass:`${fuel}*${lhv}*${eff}/100`,biogas:`${gas}*${heat}*${eff}/100/1000`,
    csp:`${dni}*${area}*${eff}/100/1000`,
    marine:`0.5*1025*${area}*${current}^3*${eff}/100*8760/1000000`,
    wave:`${flux}*${width}*${eff}/100*8760/1000`,
  };
  const cf=r.net*p.price-r.operating;
  const results=[
    ["Power plant · "+kind,"Model result","Unit","Flat 25-year project · pre-tax, unlevered"],
    ["Gross generation",new F(`MIN(${mw}*8760,${energy[kind]})`,r.gross),"MWh/y"],
    ["Net generation",new F(`B2*${availability}/100*(1-${curtail}/100)`,r.net),"MWh/y"],
    ["Capacity factor",new F(`100*B3/(${mw}*8760)`,r.cf),"%"],
    ["CAPEX",new F(`${mw}*1000*${capex}`,r.cost),"USD"],
    ["OPEX",new F(`${mw}*1000*${opex}`,r.operating),"USD/y"],
    ["Debt service",new F(`-PMT(${interest}/100,${term},B5*${debt}/100)`,r.service),"USD/y","Level annual payment"],
    ["Operating cash",new F(`B3*${price}-B6`,cf),"USD/y"],
    ["DSCR",new F('IF(B7=0,"",B8/B7)',r.dscr),"x"],
    ["Project NPV",new F(`NPV(${discount}/100,Flows!B3:B27)+Flows!B2`,r.projectNPV),"USD"],
    ["Project IRR",new F('IFERROR(100*IRR(Flows!B2:B27,IF(B8*25<B5,-0.1,0.1)),"")',r.projectIRR==null?null:r.projectIRR*100),"%"],
    ["LCOE",new F('IF(B3=0,"",SUM(Flows!C2:C27)/SUM(Flows!D2:D27))',r.levelized),"USD/MWh"],
  ];
  const flows=[["Year","Project cash USD","PV costs USD","PV output MWh"],[0,new F("-Results!B5",-r.cost),new F("Results!B5",r.cost),0]];
  for(let y=1;y<=25;y++){
    const factor=(1+p.discount/100)**y;
    const denom=`(1+${discount}/100)^A${y+2}`;
    flows.push([y,new F("Results!B8",cf),new F("Results!B6/"+denom,r.operating/factor),new F("Results!B3/"+denom,r.net/factor)]);
  }
  return {Inputs:inputs,Results:results,Flows:flows,...(speed?{Wind:curve}:{})};
}
