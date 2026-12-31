// --- Akıllı öneriler: hat güzergâhı ve ikinci besleme. Yalnızca hücre listesi önerir; parayı act() alır, karar oyuncunun. ---
import { N, terrain, around, route } from "./map.js";
import { chapter } from "./data.js";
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
export const cellCount=N*N;
