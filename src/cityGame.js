// Campaign state is independent of the real-time company simulation.
// One cell is one parcel. Utilities share easements, buildings occupy a whole parcel.
export const W=8, H=7, HUB=3*W;
export const price={road:2,wire:1,home:10,works:18,wind:24,clear:0};
export const ROAD=1, WIRE=2, HOME=4, WORKS=8, WIND=16, BASE=32;
const tile={road:ROAD,wire:WIRE,home:HOME,works:WORKS,wind:WIND};
export const cities=[
  {name:"Konya",areas:["Meram","Selçuklu","Karatay"],budget:128,mw:4,days:6,
   people:400,industry:0,expansions:1,reserve:80,crises:[3],water:[0,1,8,47,54,55]},
  {name:"Balıkesir",areas:["Karesi","Edremit","Ayvalık"],budget:126,mw:5,days:9,
   people:700,industry:1,expansions:1,reserve:95,crises:[3,6],water:[0,1,2,3,4,8,9,16,32,40,41,48,49,50,51]},
  {name:"Helsinki",areas:["Kallio","Pasila","Katajanokka"],budget:112,mw:4,days:11,
   people:900,industry:2,expansions:2,reserve:110,crises:[3,6,8],water:[0,7,8,15,22,23,35,42,43,46,47,49,50,51,52,53,54,55]}
];
export const area=i=>i%W<4?0:i<W*3?1:2;
export const adjacent=i=>[i>=W?i-W:-1,i%W<W-1?i+1:-1,i<W*(H-1)?i+W:-1,i%W?i-1:-1];
export function start(level=0,seed=Math.floor(Math.random()*10000)){
  const c=cities[level],cells=Array(W*H).fill(0);
  cells[HUB]=BASE;
  return {level,seed,cells,day:1,cash:c.budget,owners:[0,-1,-1],rivals:[94,104],
    outage:0,event:null,result:null,history:[],last:null};
}

// Walk each network separately. Neighbouring buildings cannot relay electricity or traffic.
function reach(cells,mask){
  const seen=new Set([HUB]);
  for(const i of seen)for(const n of adjacent(i))if(cells[n]&mask)seen.add(n);
  return seen;
}
export function survey(s){
  const roads=reach(s.cells,ROAD),wires=reach(s.cells,WIRE);
  const ready=new Set(),active=new Set(),districts=new Set(),issues={};
  let mw=cities[s.level].mw-(s.outage?3:0),load=0,demand=0,people=0,industry=0,wind=0;
  const consumers=[];
  s.cells.forEach((v,i)=>{
    if(v===BASE||v>0&&v<HOME)return;
    const near=adjacent(i).filter(n=>n!==HUB);
    const service=!near.some(n=>roads.has(n))?"road":!near.some(n=>wires.has(n))?"wire":null;
    if(!v){
      if(!service&&s.owners[area(i)]===0&&!cities[s.level].water.includes(i))ready.add(i);
    }else if(service)issues[i]=service;
    else if(v===WIND){wind++;mw+=4;active.add(i);}
    else consumers.push(i);
  });
  // Residential service takes priority during shortages.
  consumers.sort((a,b)=>s.cells[a]-s.cells[b]);
  for(const i of consumers){
    const home=s.cells[i]===HOME,cost=home?1:2;
    demand+=cost;
    if(load+cost>mw){issues[i]="power";continue;}
    load+=cost;
    if(home){people+=100;districts.add(area(i));}else industry++;
    active.add(i);
  }
  const expansions=[...districts].filter(a=>a!==0).length;
  const income=5+people/25+industry*10+4*s.owners.slice(1).filter(a=>a===0).length;
  return {roads,wires,ready,active,issues,districts,people,industry,wind,mw,load,demand,income,expansions};
}

export function route(path,to){
  const next=path.slice();
  if(!Number.isInteger(to)||to<0||to>=W*H)return next;
  if(!next.length)return [to];
  let i=next.at(-1);
  while(i!==to){
    const dx=to%W-i%W,dy=Math.floor(to/W)-Math.floor(i/W);
    i+=Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):Math.sign(dy)*W;
    if(next.at(-2)===i)next.pop();else next.push(i);
  }
  return next;
}

// Quote the entire stroke before committing. A blocked cell cancels the whole purchase.
export function quote(s,tool,path){
  const cells=s.cells.slice(),city=cities[s.level],line=tool==="wire"||tool==="road";
  if(s.event||s.result||!(Object.hasOwn(price,tool))||!path.length)return {error:"blocked"};
  let cost=0;
  for(const i of new Set(line?path:[path.at(-1)])){
    if(!Number.isInteger(i)||i<0||i>=W*H||city.water.includes(i))return {error:"water"};
    if(s.owners[area(i)]!==0)return {error:"locked"};
    const old=cells[i];
    if(old===BASE&&line)continue;
    if(old===BASE)return {error:"hub"};
    if(tool==="clear"){
      if(!old)return {error:"empty"};
      cells[i]=0;
    }else if(line){
      if(old>=HOME)return {error:"occupied"};
      if(old&tile[tool])continue;
      cells[i]|=tile[tool];
    }else{
      if(old)return {error:"occupied"};
      cells[i]=tile[tool];
    }
    cost+=price[tool];
  }
  if(cost>s.cash)return {error:"cash",cost};
  return {cells,cost};
}

export function build(s,tool,path){
  const q=quote(s,tool,path);
  if(q.error||(!q.cost&&tool!=="clear"))return s;
  return {...s,cells:q.cells,cash:s.cash-q.cost,
    history:[...s.history.slice(-19),{cells:s.cells,cash:s.cash}]};
}
export function undo(s){
  if(!s.history.length||s.event||s.result)return s;
  return {...s,...s.history.at(-1),history:s.history.slice(0,-1)};
}

export function goals(s,stats=survey(s)){
  const c=cities[s.level];
  return stats.people>=c.people&&stats.industry>=c.industry&&stats.expansions>=c.expansions;
}
export const fee=s=>16+4*s.level;
export function advance(s){
  if(s.event||s.result)return s;
  const c=cities[s.level],stats=survey(s);
  const t={...s,history:[],cash:s.cash+stats.income,outage:Math.max(0,s.outage-1),
    rivals:s.rivals.map((v,i)=>v+1+4*s.owners.filter(o=>o===i+1).length)};
  if(goals(s,stats)&&s.day>=c.crises.at(-1)){
    t.result={stars:1+Number(s.day<=c.days-2)+Number(t.cash>=c.reserve)};
  }else if(s.day===c.days){
    t.result={stars:0};
  }else{
    t.day++;
    // Both licences come up for bids. Any lost districts can be retaken later.
    if(c.crises.includes(t.day))t.event="crisis";
    else if(t.day>=2){
      const a=t.day===2?1:t.day===4?2:[1,2].find(n=>t.owners[n]!==0);
      if(a){t.event="auction";t.district=a;}
    }
  }
  return t;
}
export function crisis(s,repair){
  if(s.event!=="crisis"||(repair&&s.cash<fee(s)))return s;
  return {...s,cash:s.cash-(repair?fee(s):0),outage:repair?0:2,event:null};
}

// Rivals favour different districts. Forecasts are public, bids are fixed for the saved day.
export function forecast(s){
  return s.rivals.map((cash,i)=>{
    const favoured=s.district===i+1,base=12+s.level*5+(favoured?8:0)+(s.owners[s.district]===i+1?4:0);
    return {low:Math.min(cash,base),high:Math.min(cash,base+12)};
  });
}
export function auction(s,bid){
  if(s.event!=="auction"||!Number.isInteger(bid)||bid<0||bid>s.cash)return s;
  const bids=[bid,...forecast(s).map(({low,high},i)=>{
    const roll=(s.seed*(i?23:17)+s.day*7+s.district*3+i*5)%(high-low+1);
    return low+roll;
  })];
  // A tie favours the rivals. Passing (zero) never buys a district.
  const winner=bids[0]>Math.max(bids[1],bids[2])?0:bids[1]>=bids[2]?1:2;
  const owners=s.owners.slice();owners[s.district]=winner;
  return {...s,owners,cash:s.cash-(winner===0?bid:0),
    rivals:s.rivals.map((cash,i)=>cash-(winner===i+1?bids[winner]:0)),
    last:{bids,winner,district:s.district},event:null};
}
