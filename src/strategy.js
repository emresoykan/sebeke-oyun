import { S, D, addLog, moveCash, save } from "./state.js";
import { BLOCK, TECH, FIT } from "./config.js";
import { allowed, landCost, permitFee, permitProb, permitRange } from "./rules.js";
import { gridLeft } from "./grid.js";
import { productionAt } from "./market.js";
import { siteLoan, ECON_YEAR } from "./loans.js";
import { compareDay } from "./economy.js";
import { EQUIP } from "./equipment.js";
import { easyPermit, fullOn } from "./tutorial.js";
import { describe, placeName } from "./world.js";
import { rivalNear, rivalOf } from "./rivals.js";
import { yekYear } from "./yekdem.js";
import { T } from "./i18n.js";
import { fmt$ } from "./utils.js";

const marketAllowed=t=>S.challenge?.kind!=="turkey"||t.mreg==="T";
const samePoint=(a,b)=>a.lat===b.lat&&a.lon===b.lon;
export function candidate(site,k){
  if(!site?.mreg||site.sea||!marketAllowed(site)||!["ges","res"].includes(k)||
      !allowed(site).includes(k)||rivalNear(site.lat,site.lon)||
      Object.values(S.sites).some(o=>samePoint(o,site)))return null;
  const p={k,mw:BLOCK,q:"std"},m=site.mreg;
  const hours=Array.from({length:24},(_,h)=>productionAt(site,p,h).e);
  const cost=landCost(site)+permitFee(site);
  const loan=siteLoan(site,k);
  const floor=S.fitDone?0:FIT.p;
  const opex=TECH[k].opex*EQUIP[k].std.opex;
  const net=compareDay(hours,D[m].price,k==="ges",opex,0,floor);
  const easy=easyPermit(site);
  return {k,net,cost,loan,opex,odds:easy?1:permitProb(site),days:easy?[2,2]:permitRange(site),
    grid:m==="T"&&S.fitDone?gridLeft():null,floor,
    supportDays:floor?Math.round(FIT.years*ECON_YEAR):0};
}
export function pin(t){
  const k=candidate(t,"ges")?"ges":candidate(t,"res")?"res":null;
  if(!k)return false;
  const list=S.pins??=[];
  if(!list.some(o=>samePoint(o,t))){
    if(list.length>=2)return false;
    list.push({lat:t.lat,lon:t.lon,k});
    save();
  }
  return true;
}

// İlk garanti ile çakışmamak için sözleşme en erken garantiden sonraki gün başlar.
export function quotePPA(id,k,days){
  const o=S.sites[id];
  if(!fullOn()||!o||!["ges","res"].includes(k)||![30,90].includes(days)||
      o.yeka||o.ppa?.until>=S.dayNo||o.yek?.[yekYear()]||o.yek?.[yekYear()+1])return null;
  const plants=S.plants.filter(p=>p.t===id&&p.k===k);
  if(!plants.length||plants.some(p=>p.eeg||p.cfd))return null;
  let mwh=0,revenue=0;
  for(const p of plants){
    mwh+=p.ac?.e||0;
    revenue+=p.ac?.spot??p.ac?.r??0;
  }
  if(mwh<1)return null;
  const price=Math.round(revenue/mwh*(days===30?.95:.90));
  if(price<1)return null;
  const from=Math.max(S.dayNo+1,(o.fit?.until||0)+1);
  return {k,price,from,until:from+days-1};
}
export function signPPA(id,k,days){
  const offer=quotePPA(id,k,days);
  if(!offer)return false;
  S.sites[id].ppa=offer;
  addLog(T(`${placeName(S.sites[id])} için ${days} günlük satış sözleşmesi imzalandı.`,
    `Signed a ${days}-day power purchase agreement for ${placeName(S.sites[id])}.`));
  save();return true;
}

export function offerFor(rid,index=-1){
  const firm=S.rivals?.[rid];
  if(!firm||!rivalOf(rid)||firm.merged||!Number.isInteger(index)||index< -1)return null;
  const assets=index===-1?firm.sites:[firm.sites[index]];
  if(!assets.length||assets.some(x=>!x||x.build>0||!marketAllowed(x)))return null;
  const items=assets.map(a=>{
    const site=describe(a.lat,a.lon);
    const equipment=TECH[a.k].capex*a.mw/BLOCK;
    return {a,site,equipment,book:landCost(site)+equipment};
  });
  const book=items.reduce((n,item)=>n+item.book,0);
  const cash=index===-1?firm.cash:0;
  // Şirketin nakdi devirle alıcıya döner, yalnızca varlıklara prim uygulanır.
  const price=Math.round(book*(index===-1?1.05:1.12))+Math.ceil(cash);
  return {items,price,cash,book,net:price-cash,canBuy:fullOn()&&S.money>=price};
}
export function acquire(rid,index){
  const offer=offerFor(rid,index);
  if(!offer?.canBuy)return false;
  const firm=S.rivals[rid],r=rivalOf(rid);
  moveCash("merger",-offer.net);
  for(const {a,site,equipment} of offer.items){
    const id="s"+S.nextId++;
    S.sites[id]={...site,permit:"ok",acquired:rid};
    S.plants.push({t:id,k:a.k,mw:a.mw,q:"std",soc:0,m:site.mreg,cost:equipment});
  }
  if(index===-1){
    firm.merged=S.dayNo;firm.sites=[];firm.cash=0;
  }else{
    firm.sites.splice(index,1);firm.cash+=offer.price;
  }
  S.stats.takeovers=(S.stats.takeovers||0)+1;
  addLog(T(`${r.n} · ${offer.items.length} saha devralındı. Net bedel ${fmt$(offer.net)}.`,
    `Acquired ${offer.items.length} sites from ${r.n} for ${fmt$(offer.net)} net.`));
  save();return true;
}

export const paths=[
  {id:"wind",name:T("Rüzgâr uzmanı","Wind specialist"),goal:30,unit:"MW",value:()=>mw(["res","flo","off"])},
  {id:"store",name:T("Depolama uzmanı","Storage specialist"),goal:15,unit:"MW",value:()=>mw(["batt","phs"])},
  {id:"equity",name:T("Borçsuz büyüme","Debt-free growth"),goal:60,unit:"MW",value:()=>S.loans?.length?0:mw()},
  {id:"global",name:T("Küresel portföy","Global portfolio"),goal:4,unit:T("piyasa","markets"),value:()=>new Set(S.plants.map(p=>S.sites[p.t].mreg)).size},
  {id:"merger",name:T("Satın alma uzmanı","Acquisition specialist"),goal:2,unit:T("işlem","deals"),value:()=>S.stats.takeovers||0}
];
const mw=keys=>S.plants.reduce((sum,p)=>sum+(!keys||keys.includes(p.k)?p.mw:0),0);
export function checkPath(){
  const path=paths.find(x=>x.id===S.path);
  if(!path||path.value()<path.goal||S.completedPaths?.includes(path.id))return;
  (S.completedPaths??=[]).push(path.id);
  addLog(T(`Uzmanlık hedefi tamamlandı · ${path.name}`,`Specialist goal completed · ${path.name}`));
  window.dispatchEvent(new CustomEvent("wattlas:achievement",{detail:path.name}));
}
