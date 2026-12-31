// Şehir motorunu act()/step() ile oynayan basit otomatik oyuncu: denge ölçümü ve testler için. Oyuncunun yapamayacağı hiçbir şeyi yapmaz.
import {readFileSync} from "node:fs";
import {decode} from "../src/core/weather.js";
import * as E from "../src/city/engine.js";
import {N,terrain,route,neigh,around,dist,idx} from "../src/city/map.js";
import {K,chapter} from "../src/city/data.js";import {secondFeed,boxedIn} from "../src/city/assist.js";
const root=new URL("../",import.meta.url),ix=JSON.parse(readFileSync(new URL("public/data/wx/index.json",root))).sites,cache={};
export const ctxOf=id=>cache[id]??=(()=>{const b=readFileSync(new URL(`public/data/wx/${id}.bin`,root));return {wx:decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),{...ix[id],id})};})();
const free=(S,i)=>!E.occ(S)[i]&&!S.road[i]&&!S.zone[i]&&!terrain(S.ch).water[i];
export function lineTo(S,ctx,from,to,kind="pigeon"){ // en ucuz geçerli hat
  const t=terrain(S.ch),o=E.occ(S),goal=new Set([].concat(to)),ok=i=>{const e=S.e[o[i]];return goal.has(i)||!(e||S.zone[i]&&!S.road[i]);};const r=route(from,[...goal],(a,b)=>ok(b)&&!(chapter(S.ch).ugCoast&&kind[0]!=="x"&&around(b,3).some(x=>t.water[x]))?1+(S.ln[E.ekey(a,b)]?-.8:0)+t.slope[b]*.01:Infinity);if(!r||r.cells.length<2)return {ok:false,m:"yol yok"};return E.act(S,ctx,{a:"line",cells:r.cells,kind});}
export function site(S,ctx,k,near,o={}){for(const i of around(near,14).sort((a,b)=>dist(a,near)-dist(b,near))){const q=E.quote(S,ctx,{a:"place",k,i,...o});if(q.ok&&!(o.avoid&&o.avoid(i)))return i;}return null;}
// Köydeki yapıların çoğunu kapsayan trafo yeri
export function trSite(S,ctx,V){const B=E.list(S,"b");let b=null,n=-1;for(const i of around(V,3)){if(!E.quote(S,ctx,{a:"place",k:"tr",i}).ok)continue;const k=B.filter(e=>dist(e.i,i)<=3.2).length;if(k>n){n=k;b=i;}}return b;}
export function roadTo(S,ctx,i,kind=1){const t=terrain(S.ch),o=E.occ(S);const from=[];for(let x=0;x<N*N;x++)if(S.road[x])from.push(x);const r=route(from,neigh(i).filter(x=>free(S,x)),(a,b)=>o[b]||t.water[b]||t.slope[b]>21?Infinity:1+t.slope[b]*.05);if(!r)return null;const cells=r.cells.filter(x=>!S.road[x]);return cells.length?E.act(S,ctx,{a:"road",cells,kind}):{ok:true};}
export function open(S,ctx,z,n){ // yol yanında imar; yer kalmadıysa yolu uzat
  const t=terrain(S.ch),V=idx(...chapter(S.ch).vil),cand=()=>{const o=[];for(let i=0;i<N*N;i++)if(free(S,i)&&!E.lineAt(S,i)&&t.slope[i]<=16&&neigh(i).some(j=>S.road[j])&&dist(i,V)<11)o.push(i);return o.sort((a,b)=>dist(a,V)-dist(b,V));};
  let c=cand();for(let g=0;c.length<n&&g<4;g++){const ends=[];for(let i=0;i<N*N;i++)if(S.road[i]&&dist(i,V)<9)ends.push(i);let best=null;for(const e of ends)for(const d of [1,-1,N,-N]){const p=[];let x=e;for(let s=0;s<5;s++){x+=d;if(x<0||x>=N*N||Math.abs(x%N-(x-d)%N)>1||!free(S,x)||t.slope[x]>15)break;p.push(x);}if(p.length>=3){const gain=new Set(p.flatMap(neigh).filter(q=>free(S,q)&&!p.includes(q))).size-dist(e,V)*.6-p.filter(q=>neigh(q).filter(w=>S.road[w]).length>1).length*2;if(!best||gain>best.g)best={g:gain,p};}}if(!best||!E.act(S,ctx,{a:"road",cells:best.p,kind:1}).ok)break;c=cand();}
  return c.length?E.act(S,ctx,{a:"zone",cells:c.slice(0,n),z}):{ok:false};
}
export function coverTr(S,ctx){ // beslenmeyen yapı ya da dolu trafo varsa yeni trafo
  const r=E.topology(S);let need=E.consumers(S).filter(b=>r.feed[b.id]==null);const empty=[];for(let i=0;i<N*N;i++)if(S.zone[i]&&!E.occ(S)[i]&&!E.feeder(S,i,10))empty.push({i});
  const src=need.length?need:empty.length>3?empty:[];if(!src.length)return false;const i=site(S,ctx,"tr",src[0].i,{tk:S.hist.length>14?"d2500":"d1000"});if(i==null)return false;const p=E.act(S,ctx,{a:"place",k:"tr",i,tk:S.hist.length>14?"d2500":"d1000"});if(!p.ok)return false;const tm=E.list(S,"tm")[0],targets=[...E.cellsOf(tm)];for(const e of E.list(S,"tr"))if(e.id!==p.id&&(r.cOf("e"+e.id)===r.main))targets.push(e.i);return lineTo(S,ctx,[i],targets,chapter(S.ch).ugCoast?"xlpe95":"pigeon").ok;
}
export function connect(S,ctx,id,kind="pigeon"){const tm=E.list(S,"tm")[0],r=E.topology(S),t=[...E.cellsOf(tm)];for(const e of E.list(S,"tr"))if(r.cOf("e"+e.id)===r.main)t.push(e.i);return lineTo(S,ctx,E.cellsOf(S.e[id]),t,kind);}
export const PLANS={konya:["pv","sch","wt","bess","pv","wt","park","hos","pv"],balikesir:["wt","sch","wt","wt","park","hos","bess","wt"],helsinki:["wt","bess","sch","wt","bess","hos","park","wt"],izmir:["wt","sch","bess","wt","bess","park","hos","pv"],istanbul:["wt","sch","tm","wt","hos","park","wt","tm","pv","wt"]};
export function play(ch,{seed=5,days=60,level=1,log=false,stopStar=9,onDay}={}){
  const ctx=ctxOf(ch),S=E.create(ch,ctx,{seed,level}),V=idx(...chapter(ch).vil),plan=PLANS[ch].slice();const out={S,ctx,bal:0,stars:{},fails:0};const cab=chapter(ch).ugCoast?"xlpe95":"pigeon";
  const p=site(S,ctx,"pvs",V,{avoid:i=>dist(i,V)<4});const a=E.act(S,ctx,{a:"place",k:"pvs",i:p});out.first=a;out.l1=connect(S,ctx,a.id,cab);let tr=trSite(S,ctx,V);const b=E.act(S,ctx,{a:"place",k:"tr",i:tr,tk:"d1000"});out.l2=connect(S,ctx,b.id,cab);
  open(S,ctx,1,14);open(S,ctx,2,4);open(S,ctx,3,5);
  for(let n=0;n<days*24&&!S.over;n++){
    const r=E.step(S,ctx);if(!r.sol.ok)out.fails++;out.bal=Math.max(out.bal,Math.abs(r.bal));
    if(S.crisis){const o=E.crisisOptions(S,E.API).filter(x=>x.cost<E.money(S)*.5);E.act(S,ctx,{a:"crisis",o:(o[0]||{id:"none"}).id});if(S.crisis)E.act(S,ctx,{a:"crisis",o:E.crisisOptions(S,E.API).at(-1).id});}
    if(S.star&&!out.stars[S.star])out.stars[S.star]=E.day(S);if(S.star>=stopStar)break;
    if(S.t%24===8){
      coverTr(S,ctx);for(const e of E.list(S,"tr"))if((e.ld||0)>.85&&e.tk!=="d2500"){const ks=["d400","d1000","d1600","d2500"],nx=ks[ks.indexOf(e.tk)+1];E.act(S,ctx,{a:"tr",id:e.id,tk:nx});}
      const D=E.demand(S),P=E.people(S),fr=z=>{let k=0;for(let i=0;i<N*N;i++)if(S.zone[i]===z&&!E.occ(S)[i])k++;return k;};if(E.money(S)>3e5&&S.t%72===8&&!(S.star<3&&S.star&&E.goalOf(S,S.star).some(g=>(g.k==="ren"||g.k==="winter")&&!g.ok))){const x=E.list(S,"b").filter(b=>b.z==="r"&&b.lv===3&&!(E.amenity(S,b.i)&1));if(x.length>3){const i=site(S,ctx,"park",x[0].i);if(i!=null)E.act(S,ctx,{a:"place",k:"park",i});}}
      const G=S.star<3?E.goalOf(S,S.star):[],green=G.some(g=>(g.k==="ren"||g.k==="winter")&&!g.ok);if(E.money(S)>3e5&&!green){if(D.r>.3&&fr(1)<5)open(S,ctx,1,8);if(D.c>.3&&fr(2)<2)open(S,ctx,2,3);if(D.i>.3&&fr(3)<3)open(S,ctx,3,4);}
      if(E.money(S)>7e5&&S.t>24*8&&!green){const rk=E.list(S,"hos").length&&S.t>24*24?2:1,cs=[];for(let i=0;i<N*N;i++)if(S.road[i]===rk&&dist(i,V)<6&&terrain(ch).slope[i]<=(rk===2?12:16))cs.push(i);if(cs.length)E.act(S,ctx,{a:"road",cells:cs.sort((a,b)=>dist(a,V)-dist(b,V)).slice(0,rk===2?4:8),kind:rk+1});}
      if(green&&plan[0]!=="wt"&&S.star)plan.unshift("wt");const k=plan[0],wait=S.star===(ch==="istanbul"?1:2)&&chapter(ch).stars.flat().includes("loop")&&!E.loopOk(S);if(k&&S.t>30&&!wait){const pf=K[k]?.grp==="gen"&&k!=="bess"?.45:1,c=k==="tm"?1.6e6:K[k].cost*1.1*pf,lm=E.loanLimit(S,ctx).max;if(E.money(S)<c+2.5e5&&lm+E.money(S)>c+4e5)E.act(S,ctx,{a:"loan",v:Math.min(lm,c)});
        if(E.money(S)>c+(S.t>24*20?6e5:2e5)){if(k==="tm"){if(E.act(S,ctx,{a:"tm"}).ok)plan.shift();}else{let i=k==="wt"?wind(S,ctx):site(S,ctx,k,V,{avoid:i=>K[k].grp==="gen"&&dist(i,V)<6});if(i!=null){const q=E.act(S,ctx,{a:"place",k,i,fin:1});if(q.ok){plan.shift();if(K[k].elec)connect(S,ctx,q.id,k==="wt"?(chapter(ch).ugCoast?"xlpe240":"hawk"):cab);}}else plan.shift();}}}
      if(E.money(S)<0){const l=E.loanLimit(S,ctx).max;if(l>5e4)E.act(S,ctx,{a:"loan",v:Math.min(l,6e5)});}
      if(S.tender&&S.tender.bid==null&&!(S.tender.k==="fab"&&chapter(ch).stars.flat().includes("ren"))&&E.ownMw(S)>=S.tender.mw)E.act(S,ctx,{a:"bid",v:Math.round(S.tender.cap*.72)});
      const f=E.list(S,e=>e.k==="fab"&&e.sup==="p")[0];if(f&&!f.cn){const q=connect(S,ctx,f.id,cab);f.cn=q.ok?1:0;}
      if(S.star===(ch==="istanbul"?1:2)&&chapter(ch).stars.flat().includes("loop")&&!E.loopOk(S)){if(E.money(S)>4e5)closeLoop(S,ctx,cab);}
    }
    if(S.t%24===0){onDay?.(S);if(log&&(E.day(S)%log===0)){const h=S.hist.at(-1),P=E.people(S);console.log(ch.slice(0,4),"g"+String(E.day(S)).padStart(3),"nüf",String(P.pop).padStart(5),"iş",String(P.jobs).padStart(4),"MW",E.ownMw(S).toFixed(1),"yük",(h.load/h.gen?h.load/30/24:h.load/30/24).toFixed(2),"nakit",(E.money(S)/1e6).toFixed(2),"borç",(E.debt(S)/1e6).toFixed(2),"değer",(E.worth(S)/1e6).toFixed(2),"favök",(h.ebitda/1e3).toFixed(0)+"k","mem",S.sat.toFixed(0),"kes",(h.av*100).toFixed(1),"görev",S.mis,"★"+S.star,"yen",E.metric(S,"ren").toFixed(0));}}
  }
  return out;
}
function wind(S,ctx){const t=terrain(S.ch),V=idx(...chapter(S.ch).vil);const c=[];for(let i=0;i<N*N;i++)if(t.gain[i]>1&&free(S,i)&&t.slope[i]<=30)c.push(i);c.sort((a,b)=>(t.gain[b]-dist(b,V)*.012)-(t.gain[a]-dist(a,V)*.012));for(const i of c.slice(0,40)){let q=E.quote(S,ctx,{a:"place",k:"wt",i});if(q.need==="road"){const r=roadTo(S,ctx,i);if(!r?.ok)continue;q=E.quote(S,ctx,{a:"place",k:"wt",i});}if(q.ok)return i;}return null;}
export function closeLoop(S,ctx,kind){for(let n=0;n<20&&E.money(S)>1e5;n++){const w=secondFeed(S,kind);if(!w){const x=boxedIn(S,kind);if(!x)break;if(x.b!=null&&!E.act(S,ctx,{a:"remove",id:x.b}).ok)break;E.act(S,ctx,{a:"zone",cells:[x.i],z:0});continue;}if(!E.act(S,ctx,{a:"line",cells:w.cells,kind}).ok)break;}return E.loopOk(S);}
if(process.argv[1]?.endsWith("city_bot.mjs")){const[,,chs="konya",days="60",seed="5",log="6"]=process.argv;for(const ch of chs.split(",")){const t0=Date.now(),o=play(ch,{days:+days,seed:+seed,log:+log});console.log(ch,"yıldız günleri",o.stars,"denge farkı",o.bal.toExponential(1),"çözülemeyen",o.fails,"süre",Date.now()-t0,"ms","kriz",(o.S.crisisLog||[]).map(c=>c.k).join());if(o.l1&&!o.l1.ok)console.log("hat1",o.l1);if(o.l2&&!o.l2.ok)console.log("hat2",o.l2);console.log(o.S.log.slice(0,6).map(l=>l.t+" "+l.m).join("\n"));}}
