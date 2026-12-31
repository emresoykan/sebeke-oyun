// --- Tek hat şeması: simülasyondaki elektrik grafının kendisi. Ana trafodan başlayan ağaç; ağacı kapatan hatlar yay olarak çizilir. ---
import { T, num } from "../../i18n.js";
import { K, TR_KINDS } from "../../city/data.js";
import { LINES } from "../../core/lines.js";
import * as E from "../../city/engine.js";
import { pct, mw } from "./fmt.js";
const col=l=>l>=1?"var(--bad)":l>=.7?"var(--warn)":"var(--ok)";
export function sld(S,ctx,sel){
  const r=E.snapshot(S,ctx),L=r.last,B=r.net.branches.filter(b=>b.ks),adj=new Map(),put=(a,b,x)=>{if(!adj.has(a))adj.set(a,[]);adj.get(a).push([b,x]);};for(const b of B){put(b.a,b.b,b);put(b.b,b.a,b);}
  const depth=new Map([[r.TM,0]]),par=new Map(),kid=new Map(),tree=new Set(),q=[r.TM];for(const n of q)for(const[m,x]of adj.get(n)||[])if(!depth.has(m)){depth.set(m,depth.get(n)+1);par.set(m,n);tree.add(x);if(!kid.has(n))kid.set(n,[]);kid.get(n).push([m,x]);q.push(m);}
  let y=0;const pos=new Map(),place=(n)=>{const ks=kid.get(n)||[];if(!ks.length){pos.set(n,y);y++;return;}ks.forEach(([m])=>place(m));pos.set(n,ks.reduce((a,[m])=>a+pos.get(m),0)/ks.length);};place(r.TM);
  const rows=Math.max(1,y),D=Math.max(1,...depth.values()),RH=40,W=Math.max(420,96*D+190),H=rows*RH+34,X=n=>34+depth.get(n)*((W-170)/Math.max(1,D)),Y=n=>26+pos.get(n)*RH;let g="",nodes="";
  const lab=(n,t,sub,c)=>`<text x="${X(n)+15}" y="${Y(n)-3}" class="t">${t}</text><text x="${X(n)+15}" y="${Y(n)+11}" class="s" ${c?`style="fill:${c}"`:""}>${sub}</text>`;
  for(const b of B){if(!depth.has(b.a)||!depth.has(b.b))continue;const e=r.edgeLoad?.[b.ks[0]]||{l:0},x1=X(b.a),y1=Y(b.a),x2=X(b.b),y2=Y(b.b),live=e.live,cl=live?col(e.l):"var(--mut)";const d=tree.has(b)?`M${x1} ${y1}V${y2}H${x2}`:`M${x1} ${y1}C${x1+46} ${y1} ${x2+46} ${y2} ${x2} ${y2}`;g+=`<path d="${d}" fill="none" stroke="${cl}" stroke-width="${1.6+Math.min(3,e.l*3)}" ${LINES[b.t].oh?"":'stroke-dasharray="7 3"'} data-ln="${b.ks[0]}"><title>${LINES[b.t].n}, ${num(b.km,2)} km, ${pct(e.l)} ${T("yük","load")}, ${mw(Math.abs(e.mw||0))}</title></path>`;}
  for(const n of depth.keys()){const x=X(n),yy=Y(n);if(n[0]==="c"){nodes+=`<circle cx="${x}" cy="${yy}" r="3.200" fill="var(--ink)"/>`;continue;}const e=S.e[n.slice(1)];if(!e)continue;const on=sel===e.id?' class="on"':"",h=`<g${on} data-ent="${e.id}" tabindex="0" role="button" aria-label="${K[e.k].n}">`,v=L.sol.bus[n]?.v;
    if(e.k==="tm")nodes+=`${h}<rect x="${x-13}" y="${yy-15}" width="26" height="30" rx="3" fill="var(--sea)"/><circle cx="${x}" cy="${yy-5}" r="6" class="w"/><circle cx="${x}" cy="${yy+4}" r="6" class="w"/>${lab(n,T("Ana trafo","Main substation"),`${pct(L.tmLoad)} ${T("yük","load")}`)}</g>`;
    else if(e.k==="tr"){const f=e.fail>S.t;nodes+=`${h}<circle cx="${x}" cy="${yy-4}" r="6.500" class="tr" style="stroke:${f?"var(--bad)":col(e.ld||0)}"/><circle cx="${x}" cy="${yy+4}" r="6.500" class="tr" style="stroke:${f?"var(--bad)":col(e.ld||0)}"/>${lab(n,TR_KINDS[e.tk].n,f?T("devre dışı","out of service"):`${pct(e.ld||0)}, ${num((v||0),3)} pu`,f||(e.ld||0)>1?"var(--bad)":"")}</g>`;}
    else if(e.k==="fab")nodes+=`${h}<path d="M${x-9} ${yy+8}V${yy-6}l6 4v-4l6 4v-4l6 4v10z" fill="var(--c3)"/>${lab(n,K.fab.n,mw(L.fab))}</g>`;
    else{const p=e.k==="bess"?e.p||0:e.k==="bio"?0:L.G[e.id]||0;nodes+=`${h}<circle cx="${x}" cy="${yy}" r="9" fill="${e.k==="bess"?"var(--c3)":"var(--c2)"}"/><path d="${e.k==="bess"?`M${x-4} ${yy-3}h8M${x-4} ${yy+3}h8M${x} ${yy-6}v3`:`M${x-5} ${yy}q2.500 -5 5 0t5 0`}" class="w"/>${lab(n,K[e.k].n,e.k==="bess"&&p<-.001?T(`şarj ${mw(-p)}`,`charging ${mw(-p)}`):mw(p))}</g>`;}}
  const off=r.net.buses.filter(b=>b.id[0]==="e"&&!depth.has(b.id)&&S.e[b.id.slice(1)]).map(b=>S.e[b.id.slice(1)]);
  return `<div class="sld" tabindex="0" role="region" aria-label="${T("Tek hat şeması","Single-line diagram")}"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}${nodes}</svg></div>${off.length?`<p class="nt warn">${T("Ana şebekeye bağlı değil","Not connected to the main grid")}: ${off.map(e=>`<button class="lnk" data-ent="${e.id}">${K[e.k].n}</button>`).join(", ")}</p>`:""}<div class="lg"><span><i style="background:var(--ok)"></i>${T("%70 altı","Below 70%")}</span><span><i style="background:var(--warn)"></i>${T("%70–100","70–100%")}</span><span><i style="background:var(--bad)"></i>${T("%100 üstü","Above 100%")}</span><span><i class="dash"></i>${T("Yeraltı","Underground")}</span></div>`;
}
