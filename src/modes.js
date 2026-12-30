// Ayrı kayıt yuvaları. Ana oyun, deneme ve haftalık yarış birbirini ezmez.
const query=typeof location==="undefined"?null:new URLSearchParams(location.search).get("run");
export const mode=["turkey","weekly"].includes(query)?query:null;
export const slot=key=>mode?key+"-"+mode:key;
export const historyKey="wattlas-results-v1";
export function weekId(now=new Date()){
  const d=new Date(now);
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10).replaceAll("-","");
}
function scenario(kind,week){
  return {kind,week,days:week?42:120,seed:week?Number(week):20260320};
}
export function newChallenge(kind,now){
  return {...scenario(kind,kind==="weekly"?weekId(now):null),
    minCash:250000,interest:0,curtailed:0,ppa:0};
}
// Kayıtlar yalnızca kendi moduna yüklenebilir. Eski bir haftayı açmak o haftanın koşullarını korur.
export function matchesSlot(state,kind){
  const c=state?.challenge;
  if(!kind)return c==null;
  if(!c||c.kind!==kind)return false;
  if(kind==="weekly"?typeof c.week!=="string"||!/^\d{8}$/.test(c.week):c.week!==null)return false;
  const {days,seed}=scenario(kind,c.week);
  return c.days===days&&c.seed===seed&&state.seed===seed&&state.dayNo<=days&&
    (!c.result||(c.result.kind===kind&&Array.isArray(c.result.tech)&&c.result.day===state.dayNo));
}
export function finishDay(s,last,value,production,bankruptDays=7){
  const c=s.challenge;
  if(!c||c.result)return;
  c.minCash=Math.min(c.minCash,s.money);
  c.interest+=last.loan.int;
  c.curtailed+=last.curt;
  c.ppa+=last.ppa||0;
  if(last.dayNo<c.days && !(s.money<0 && s.debt+1>=bankruptDays))return;
  const tech=[...new Set(s.plants.filter(p=>production.includes(p.k)&&p.ac?.e>0).map(p=>p.k))];
  c.result={value:Math.round(value),cash:Math.round(s.money),minCash:Math.round(c.minCash),
    loanCost:Math.round(c.interest),curtailed:Math.round(c.curtailed),ppa:Math.round(c.ppa),
    tech,day:last.dayNo,mw:s.plants.reduce((a,p)=>a+p.mw,0),
    success:tech.length>=2 && s.money>0 && last.dayNo===c.days,ended:Date.now(),
    kind:c.kind,week:c.week};
}
export function history(){
  try{const list=JSON.parse(localStorage.getItem(historyKey));return Array.isArray(list)?list:[];}catch{return [];}
}
export function recordResult(result){
  const list=history();
  if(list.some(x=>x.ended===result.ended))return;
  try{localStorage.setItem(historyKey,JSON.stringify([result,...list].slice(0,40)));}catch{}
}
