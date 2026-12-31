// --- Akıllı öneriler: hat güzergâhı ve ikinci besleme. Yalnızca hücre listesi önerir; parayı act() alır, karar oyuncunun. ---
import { N, terrain, around, neigh, dist, idx, route } from "./map.js";
import { chapter, K, TR_R } from "./data.js";
import { LINES } from "../core/lines.js";
import * as E from "./engine.js";
export function passable(S,kind){const t=terrain(S.ch),o=E.occ(S),ug=chapter(S.ch).ugCoast&&LINES[kind].oh;return i=>{const e=S.e[o[i]];if(e?!E.isElec(e)||(e.o||"")[0]==="r":S.zone[i]&&!S.road[i])return false;return !(ug&&around(i,3).some(x=>t.water[x]));};}
const step=(S,kind,goal,old)=>{const ok=passable(S,kind),t=terrain(S.ch);return (a,b)=>{const l=S.ln[E.ekey(a,b)];if(l&&old===Infinity||!ok(b)&&!(goal.has(b)&&S.e[E.occ(S)[b]]))return Infinity;return (l?old:1)*(1+t.slope[b]/50)*(t.water[b]?3:1);};};
// Tesisten enerjili ağa (ana trafo, enerjili trafo ya da hat) en ucuz güzergâh; var olan hattı yeniden saymaz
export function autoLine(S,id,kind){const r=E.topology(S),goal=new Set(E.cellsOf(r.tm)),from=E.cellsOf(S.e[id]);for(const e of r.trs)if(e.id!==id&&r.cOf("e"+e.id)===r.main)goal.add(e.i);for(const b of r.net.branches)if(b.ks&&r.cOf(b.a)===r.main)for(const k of b.ks)for(const x of E.ends(k))goal.add(x);from.forEach(x=>goal.delete(x));const w=route(from,[...goal],step(S,kind,goal,.2));return w&&w.cells.length>1?w.cells:null;}
// Tek beslemeli bölgeden ağın geri kalanına, var olan kenarları kullanmayan yol
export function secondFeed(S,kind){
  const r=E.topology(S),weak=E.weakFeed(S);if(!weak.length)return null;const L=r.net.branches.filter(b=>b.ks);let best=null;
  for(const x of L){const seen=new Set([r.TM]),q=[r.TM];for(const n of q)for(const b of L)if(b!==x){const m=b.a===n?b.b:b.b===n?b.a:null;if(m&&!seen.has(m)){seen.add(m);q.push(m);}}
    const lost=weak.filter(id=>!seen.has("e"+id));if(!lost.length)continue;const A=new Set(E.cellsOf(r.tm)),B=new Set(lost.map(id=>S.e[id].i));for(const b of L)if(b!==x){const to=seen.has(b.a)?A:r.cOf(b.a)===r.main?B:null;if(to)for(const k of b.ks)for(const c of E.ends(k))to.add(c);}
    for(const c of B)A.delete(c);const w=route([...B],[...A],step(S,kind,A,Infinity));if(w&&w.cells.length>1&&(!best||lost.length>best.n||lost.length===best.n&&w.cost<best.cost))best={cells:w.cells,cost:w.cost,n:lost.length};}
  return best;
}
// İkinci besleme yolu yoksa neden: trafonun çevresi yapılarla kapanmış. En ucuz açılacak komşu hücre
export function boxedIn(S,kind){const ok=passable(S,kind),o=E.occ(S);let best=null;for(const id of E.weakFeed(S)){const e=S.e[id];if(!e)continue;for(const c of neigh(e.i)){if(ok(c)||E.lineAt(S,c))continue;const x=S.e[o[c]];if(x&&x.k!=="b")continue;const cost=x?E.quote(S,{},{a:"remove",id:x.id}).cost:0;if(!best||cost<best.cost)best={tr:id,i:c,b:x?x.id:null,cost};}}return best;}
// Oyuncu düzeyinde iletkeni sistem seçer: bağlanan güç ya da bölgedeki akış ince iletkenin %60'ını aşacaksa kalın kesit
export function autoKind(S,cells,ug){const r=E.topology(S),o=E.occ(S);let mw=0;for(const c of [cells[0],cells.at(-1)]){const e=S.e[o[c]];if(e&&K[e.k]?.mw)mw=Math.max(mw,K[e.k].mw);if(e?.k==="fab")mw=Math.max(mw,3);}let l=0;for(const c of [cells[0],cells.at(-1)])for(const q of neigh(c)){const x=r.edgeLoad?.[E.ekey(c,q)];if(x)l=Math.max(l,Math.abs(x.mw));}const thin=ug?"xlpe95":"pigeon",cap=Math.sqrt(3)*34.5*LINES[thin].ka;return mw+l>cap*.6||mw>=3?(ug?"xlpe240":"hawk"):thin;}
// Uygun yer önerisi: tür başına basit ve açıklanabilir ölçüt
export function suggestSite(S,ctx,k,opt={}){
  const t=terrain(S.ch),V=idx(...chapter(S.ch).vil),r=E.topology(S),B=E.consumers(S),un=B.filter(b=>{const f=r.feed[b.id];return f==null||r.cOf("e"+f)!==r.main;});let best=null,bs=-Infinity;
  const homes=E.list(S,e=>e.k==="b"),C=k==="wt"?[...Array(N*N).keys()].filter(i=>t.gain[i]>1.02):around(V,k==="tr"?12:13);
  for(const i of C){const q=E.quote(S,ctx,{a:"place",k,i,...opt});if(!q.ok&&!(k==="wt"&&q.need==="road"))continue;let s;const d=dist(i,V);
    if(k==="tr"){const T=un.length?un:homes;s=T.filter(b=>dist(b.i,i)<=TR_R).length*10-d;if(!un.length)s=-(r.trs.length?Math.min(...r.trs.map(e=>Math.abs(dist(e.i,i)-5))):0)+T.filter(b=>dist(b.i,i)<=TR_R).length;}
    else if(k==="wt")s=(q.est?.irr??E.estimate(S,ctx,"wt",i).irr)*100-(q.need?Math.min(...around(i,6).filter(x=>S.road[x]).map(x=>dist(x,i)),9)*.7:0)-t.slope[i]*.05;
    else if(K[k].grp==="gen")s=-Math.abs(d-5)-t.slope[i]*.3-dist(i,r.tm.i)*.12-(homes.some(b=>dist(b.i,i)<1.8)?3:0);
    else{const R=K[k].r||4;s=homes.filter(b=>dist(b.i,i)<=R&&!(E.amenity(S,b.i)&(k==="park"?1:k==="sch"?2:4))).length*2-d*.4-t.slope[i]*.1;}
    if(s>bs){bs=s;best=i;}}
  return best;
}
// İki nokta arasında yol önerisi (düşük eğim, az köprü)
export function autoRoad(S,from,to,kind=1){const t=terrain(S.ch),o=E.occ(S);const w=route(from,to,(a,b)=>o[b]||!t.water[b]&&t.slope[b]>(kind===1?22:kind===2?16:12)?Infinity:(S.road[b]?.15:1)*(1+t.slope[b]*.06)*(t.water[b]?5:1));return w&&w.cells.length>1?w.cells:null;}
// İmar önerisi: yol kenarında boş, düz, mümkünse enerjili trafonun kapsamında hücreler. Sanayi konuttan uzağa.
export function suggestZone(S,z,n=z===1?12:6){
  const t=terrain(S.ch),o=E.occ(S),V=idx(...chapter(S.ch).vil),r=E.topology(S),TR=r.trs.filter(e=>r.cOf("e"+e.id)===r.main),homes=E.list(S,e=>e.k==="b"&&e.z==="r"),L=[];
  for(let i=0;i<N*N;i++){if(o[i]||S.road[i]||S.zone[i]||t.water[i]||t.slope[i]>18||E.lineAt(S,i)||!neigh(i).some(x=>S.road[x]))continue;const dh=homes.length?Math.min(...homes.map(b=>dist(b.i,i))):9;L.push([dist(i,V)+(TR.some(e=>dist(e.i,i)<=TR_R)?0:7)+(z===3?Math.max(0,3-dh)*4:0),i]);}
  return L.sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
}
// Yeni sokak önerisi: var olan yoldan düz bir kol; iki yanında en çok boş, düz ve köye yakın parsel açan.
export function suggestRoad(S,len=6){
  const t=terrain(S.ch),o=E.occ(S),V=idx(...chapter(S.ch).vil),open=i=>!o[i]&&!S.road[i]&&!t.water[i]&&t.slope[i]<=18,free=i=>open(i)&&!S.zone[i],D=[[0,1],[0,-1],[1,0],[-1,0]];let best=null;
  for(let i=0;i<N*N;i++){if(!S.road[i]||dist(i,V)>14)continue;const r=i/N|0,c=i%N;for(const[a,b]of D){const L=[i],P=new Set();for(let k=1;k<=len;k++){const y=r+a*k,x=c+b*k;if(y<1||x<1||y>N-2||x>N-2)break;const j=idx(y,x);if(!(k===1?open(j):free(j))||E.lineAt(S,j))break;L.push(j);for(const s of[-1,1]){const q=idx(y+b*s,x+a*s);if(free(q)&&!E.lineAt(S,q)&&!neigh(q).some(n=>S.road[n]))P.add(q);}}
    if(L.length<4||P.size<4)continue;const v=P.size*2-dist(L[L.length>>1],V)-L.length*.3;if(!best||v>best.v)best={v,cells:L};}}
  return best?.cells||null;
}
