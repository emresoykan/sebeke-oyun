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
    ["Power plant · "+kind,"Model result","Unit","25-year nominal project · after tax"],
    ["Gross generation",new F(`MIN(${mw}*8760,${energy[kind]})`,r.gross),"MWh/y"],
    ["Net generation",new F(`B2*${availability}/100*(1-${curtail}/100)`,r.net),"MWh/y"],
    ["Capacity factor",new F(`100*B3/(${mw}*8760)`,r.cf),"%"],
    ["CAPEX",new F(`${mw}*1000*${capex}`,r.cost),"USD"],
    ["OPEX",new F(`${mw}*1000*${opex}`,r.operating),"USD/y"],
    ["Debt service",new F(`-PMT(${interest}/100,${term},B5*${debt}/100)`,r.service),"USD/y","Level annual payment"],
    ["Operating cash",new F(`B3*${price}-B6`,cf),"USD/y","Year one, before tax"],
    ["DSCR",new F('IF(B7=0,"",B8/B7)',r.dscr),"x","Year one, before tax"],
    ["Project NPV",new F(`NPV(${discount}/100,Flows!B3:B27)+Flows!B2`,r.projectNPV),"USD","After tax, before financing"],
    ["Project IRR",new F('IF(MIN(Flows!B3:B27)<=0,"",IFERROR(100*IRR(Flows!B2:B27,IF(SUM(Flows!B2:B27)<0,-0.05,0.1)),""))',r.projectIRR==null?null:r.projectIRR*100),"%","After tax, before financing"],
    ["LCOE",new F('IF(B3=0,"",SUM(Flows!C2:C27)/SUM(Flows!D2:D27))',r.levelized),"USD/MWh","Before tax"],
    ["Lowest DSCR",new F('IF(B7=0,"",MIN(Flows!S3:S27))',r.minCover),"x","After tax, over the loan term"],
    ["Equity IRR",new F('IF(OR(Flows!T2>=0,MIN(Flows!T3:T27)<=0),"",IFERROR(100*IRR(Flows!T2:T27,IF(SUM(Flows!T2:T27)<0,-0.05,0.1)),""))',r.equityIRR==null?null:r.equityIRR*100),"%","After tax and debt service"],
  ];
  const at=(rate,i)=>`(1+${refs[rate]}/100)^(A${i}-1)`;
  const flows=[["Year","Project cash after tax USD","PV costs USD","PV output MWh","Output MWh","Price USD/MWh","Revenue USD","Operating cost USD","EBITDA USD",
    "Depreciation USD","Opening debt USD","Interest USD","Principal USD","Tax loss · project","Tax · project USD","Tax loss · with debt","Tax · with debt USD","Cash for debt service USD","DSCR after tax","Equity cash USD"],
    [0,new F("-Results!B5",r.flows[0]),new F("Results!B5",r.cost),0,...Array(9).fill(null),0,null,0,null,null,null,new F(`-Results!B5*(1-${debt}/100)`,r.equity[0])]];
  for(const x of r.rows){
    const i=x.year+2, q=i-1, factor=(1+p.discount/100)**x.year, denom=`(1+${discount}/100)^A${i}`;
    flows.push([x.year,new F(`I${i}-O${i}`,x.flow),new F(`H${i}/${denom}`,x.expense/factor),new F(`E${i}/${denom}`,x.output/factor),
      new F(`Results!B3*(1-${refs.decay}/100)^(A${i}-1)`,x.output),new F(`${price}*${at("growth",i)}`,x.price),new F(`E${i}*F${i}`,x.revenue),
      new F(`Results!B6*${at("inflation",i)}`,x.expense),new F(`G${i}-H${i}`,x.ebitda),
      new F(`IF(A${i}<=${refs.writeoff},Results!B5/${refs.writeoff},0)`,x.depreciation),
      new F(x.year===1?`Results!B5*${debt}/100`:`IF(A${i}<=${term},K${q}-M${q},0)`,x.opening),new F(`K${i}*${interest}/100`,x.interest),
      new F(`IF(A${i}<=${term},Results!B7-L${i},0)`,x.principal),
      new F(`MAX(0,N${q}-I${i}+J${i})`,x.loss),new F(`MAX(0,I${i}-J${i}-N${q})*${refs.tax}/100`,x.tax),
      new F(`MAX(0,P${q}-I${i}+J${i}+L${i})`,x.lossDebt),new F(`MAX(0,I${i}-J${i}-L${i}-P${q})*${refs.tax}/100`,x.taxDebt),
      new F(`I${i}-Q${i}`,x.cash),new F(`IF(OR(A${i}>${term},Results!B7=0),"",R${i}/Results!B7)`,x.cover),new F(`R${i}-L${i}-M${i}`,x.equity)]);
  }
  return {Inputs:inputs,Results:results,Flows:flows,...(speed?{Wind:curve}:{})};
}
