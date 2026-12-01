// Sahadaki santrallerin o saatteki çalışma durumu (3D modeller ve panel ortak kullanır)
import { S, D } from "./state.js";
import { clamp, shape } from "./utils.js";
import { eqOf } from "./equipment.js";
import { siteWx } from "./wxsite.js";
import { sunRel, powerCurve } from "./weather.js";
import { production, PV } from "./market.js";
import { PHS_H, CSP, PV_GAIN, PV_K } from "./config.js";
import { CAL, noonAmp } from "./calendar.js";
import { T } from "./i18n.js";

export function plantStatus(id){
  const o=S.sites[id],M=o&&D[o.mreg],h=Math.min(S.hour,23),out={hour:h,night:shape(h)===0};
  if(!M)return out;
  const w=siteWx(o,h);out.wx=w;
  // aynı teknolojide farklı kademeler olabilir: çalışan ilk kayıt durumu belirler, hepsi arızalıysa "down"
  const ps=S.plants.filter(p=>p.t===id).sort((a,b)=>(a.down?1:0)-(b.down?1:0));
  ps.forEach(p=>{
    if(out[p.k])return;
    if(p.down){out[p.k]={f:0,down:true};return;}
    const q=eqOf(p).perf;
    if(p.k==="res"||p.k==="off"||p.k==="flo"){const v=w.hub;out[p.k]={f:clamp(powerCurve(v)*q,0,1),cut:v>25};}
    else if(PV.includes(p.k)){const sn=o.snowDays>0,f=clamp((o.solar||0)*shape(h)*noonAmp(o.lat,CAL.decl)*sunRel(w,w.base)*PV_K*q*(sn?0.25:1)*(PV_GAIN[p.k]||1),0,1);out[p.k]={f,curt:f>0&&M.price[h]<=0,snow:sn};}
    else if(p.k==="hes"){const e=p.plan?p.plan[h]:0;out.hes={run:e>0,f:e/p.mw};}
    else if(p.k==="jes")out.jes={f:Math.min(0.96,(o.well??1)*q*0.92)};
    else if(p.k==="bes"){const e=p.plan?p.plan[h]:0;out.bes={run:e>0};}
    else if(p.k==="mar"){const r=production(p,h);out.mar={f:clamp(r.e/p.mw,0,1),tide:r.tide>=r.wave};}
    else if(p.k==="phs"){const soc=clamp((p.soc||0)/(p.mw*PHS_H),0,1),pl=p.plan?p.plan[h]:0;out.phs={soc,chg:pl===1&&soc<1,dis:pl===-1&&soc>0};}
    else if(p.k==="h2"){const e=p.plan?p.plan[h]:0;out.h2={run:e>0,price:M.price[h]};}
    else if(p.k==="csp"){const tank=clamp((p.tank||0)/(p.mw*CSP.h),0,1);out.csp={run:!!(p.plan&&p.plan[h])&&(p.tank||0)>0.01||tank>0.995&&shape(h)>0,tank,sun:shape(h)>0};}
    else if(p.k==="batt"){const soc=clamp((p.soc||0)/(p.mw*2),0,1);out.batt={soc,chg:M.plan[h]===1&&soc<1,dis:M.plan[h]===-1&&soc>0};}
  });
  return out;
}

const DOWN=T({res:"RES",off:"Offshore",flo:"Yüzer RES",ges:"GES",fpv:"Yüzer GES",spv:"Deniz GES",csp:"CSP",hes:"HES",phs:"Pompaj HES",jes:"JES",bes:"Biyokütle",mar:"Deniz",batt:"Batarya",h2:"Elektrolizör"},
  {res:"Wind",off:"Offshore wind",flo:"Floating wind",ges:"Solar",fpv:"Floating solar",spv:"Offshore solar",csp:"CSP",hes:"Hydro",phs:"Pumped hydro",jes:"Geothermal",bes:"Biomass",mar:"Marine",batt:"Battery",h2:"Electrolyser"});
export function statusText(st){
  const pct=f=>T("%"+Math.round(f*100),Math.round(f*100)+"%"),parts=[];
  for(const k in DOWN)if(st[k]&&st[k].down){parts.push(T(`${DOWN[k]}: arızalı, onarılıyor`,`${DOWN[k]}: broken down, under repair`));delete st[k];}
  if(st.res)parts.push(st.res.cut?T("RES: fırtına, türbinler kesme hızında durdu","Wind: storm, turbines stopped at cut-out speed"):st.res.f<0.03?T("RES: rüzgâr yok, türbinler durdu","Wind: no wind, turbines stopped"):T(`RES: ${pct(st.res.f)} kapasiteyle üretiyor`,`Wind: generating at ${pct(st.res.f)} of capacity`));
  if(st.off)parts.push(st.off.cut?T("Offshore: fırtına, türbinler durdu","Offshore wind: storm, turbines stopped"):st.off.f<0.03?T("Offshore: rüzgâr yok","Offshore wind: no wind"):T(`Offshore: ${pct(st.off.f)} kapasiteyle üretiyor`,`Offshore wind: generating at ${pct(st.off.f)} of capacity`));
  if(st.flo)parts.push(st.flo.cut?T("Yüzer RES: fırtına, türbinler durdu (platform güvende)","Floating wind: storm, turbines stopped (platform safe)"):st.flo.f<0.03?T("Yüzer RES: rüzgâr yok","Floating wind: no wind"):T(`Yüzer RES: ${pct(st.flo.f)} kapasiteyle üretiyor`,`Floating wind: generating at ${pct(st.flo.f)} of capacity`));
  if(st.ges)parts.push(st.ges.snow&&st.ges.f>0.005?T(`GES: paneller karla kaplı, ${pct(st.ges.f)} kapasite`,`Solar: panels covered in snow, ${pct(st.ges.f)} of capacity`):st.ges.curt?T("GES: fiyat sıfır, üretim kısıldı","Solar: price at zero, output curtailed"):st.ges.f<0.03?T("GES: gece, üretim yok","Solar: night, no generation"):T(`GES: ${pct(st.ges.f)} kapasiteyle üretiyor`,`Solar: generating at ${pct(st.ges.f)} of capacity`));
  if(st.fpv)parts.push(st.fpv.snow&&st.fpv.f>0.005?T(`Yüzer GES: paneller karla kaplı, ${pct(st.fpv.f)} kapasite`,`Floating solar: panels covered in snow, ${pct(st.fpv.f)} of capacity`):st.fpv.curt?T("Yüzer GES: fiyat sıfır, üretim kısıldı","Floating solar: price at zero, output curtailed"):st.fpv.f<0.03?T("Yüzer GES: gece, üretim yok","Floating solar: night, no generation"):T(`Yüzer GES: ${pct(st.fpv.f)} kapasiteyle üretiyor`,`Floating solar: generating at ${pct(st.fpv.f)} of capacity`));
  if(st.spv)parts.push(st.spv.snow&&st.spv.f>0.005?T(`Deniz GES: paneller karla kaplı, ${pct(st.spv.f)} kapasite`,`Offshore solar: panels covered in snow, ${pct(st.spv.f)} of capacity`):st.spv.curt?T("Deniz GES: fiyat sıfır, üretim kısıldı","Offshore solar: price at zero, output curtailed"):st.spv.f<0.03?T("Deniz GES: gece, üretim yok","Offshore solar: night, no generation"):T(`Deniz GES: ${pct(st.spv.f)} kapasiteyle üretiyor`,`Offshore solar: generating at ${pct(st.spv.f)} of capacity`));
  if(st.csp)parts.push(T(`CSP: tuz deposu ${pct(st.csp.tank)} dolu`+(st.csp.run?", türbin çalışıyor":st.csp.sun?", güneşi depoluyor":", bekliyor"),
    `CSP: salt tank ${pct(st.csp.tank)} full`+(st.csp.run?", turbine running":st.csp.sun?", storing sunlight":", waiting")));
  if(st.hes)parts.push(st.hes.run?T("HES: türbinler çalışıyor","Hydro: turbines running"):T("HES: su biriktiriyor","Hydro: storing water"));
  if(st.jes)parts.push(T(`JES: ${pct(st.jes.f)} kapasiteyle sürekli üretiyor`,`Geothermal: generating steadily at ${pct(st.jes.f)} of capacity`));
  if(st.bes)parts.push(st.bes.run?T("Biyokütle: fiyat yakıt maliyetinin üstünde, çalışıyor","Biomass: price above fuel cost, running"):T("Biyokütle: fiyat düşük, yakıt yakmıyor","Biomass: price low, not burning fuel"));
  if(st.mar)parts.push(st.mar.f<0.03?T("Deniz: gelgit dönüyor, akıntı durgun","Marine: tide turning, current slack"):T(`Deniz: ${pct(st.mar.f)} kapasite (${st.mar.tide?"gelgit akıntısı":"dalga"})`,`Marine: ${pct(st.mar.f)} of capacity (${st.mar.tide?"tidal current":"wave"})`));
  if(st.phs)parts.push(T(`Pompaj HES: üst hazne ${pct(st.phs.soc)} dolu`+(st.phs.chg?", su pompalanıyor":st.phs.dis?", türbinler çalışıyor":", beklemede"),
    `Pumped hydro: upper reservoir ${pct(st.phs.soc)} full`+(st.phs.chg?", pumping water":st.phs.dis?", turbines running":", on standby")));
  if(st.h2)parts.push(st.h2.run?T("Elektrolizör: elektrik ucuz, hidrojen üretiyor","Electrolyser: power is cheap, producing hydrogen"):T("Elektrolizör: elektrik pahalı, bekliyor","Electrolyser: power is expensive, waiting"));
  if(st.batt)parts.push(T(`Batarya: ${pct(st.batt.soc)} dolu`+(st.batt.chg?", şarj oluyor":st.batt.dis?", deşarj ediyor":", beklemede"),
    `Battery: ${pct(st.batt.soc)} full`+(st.batt.chg?", charging":st.batt.dis?", discharging":", on standby")));
  return parts.join(" • ");
}

// Sahada o saatte üretim (veya batarya hareketi) var mı: haritadaki "canlı" nabzı için
export function isLive(st){
  const f=x=>x&&!x.down&&x.f>=0.03;
  return !!((f(st.ges)&&!st.ges.curt)||(f(st.fpv)&&!st.fpv.curt)||(f(st.spv)&&!st.spv.curt)||f(st.res)||f(st.off)||f(st.flo)||f(st.jes)||f(st.mar)||(st.hes&&st.hes.run)||(st.bes&&st.bes.run)||(st.csp&&st.csp.run)||(st.h2&&st.h2.run)||
    (st.batt&&(st.batt.chg||st.batt.dis))||(st.phs&&(st.phs.chg||st.phs.dis)));
}
