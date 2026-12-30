// Local vector artwork shared by the atlas and the company profile.
import { S } from "../state.js";
import { PROD } from "../config.js";
import { TITLES } from "../profile.js";
import { netWorth } from "../sim.js";
import { T } from "../i18n.js";

const definitions=`<defs>
 <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#53b2da"/><stop offset=".42" stop-color="#266397"/><stop offset="1" stop-color="#133967"/></linearGradient>
 <g id="rack">
  <path d="M2 4L32 0L47 7L17 12Z" fill="#415e473d"/>
  <path d="M4 -2 V5M27 -6V1" fill="none" stroke="#4b5a48" stroke-width="2.5"/>
  <path d="M0 0L33-5L38-19L6-14Z" stroke="#153e52" stroke-width="2.5" fill="url(#glass)"/>
  <path d="M0 0L33-5L38-19L6-14ZM9-1L14-15M17-3L22-16M25-4L30-17M3-7L35-12" fill="none" stroke="#b5e6ff" stroke-width=".9"/>
  <path d="M6-14L20-16L1-1Z" fill="#fff" opacity=".19"/>
 </g>
 <g id="pine"><ellipse cx="4" cy="0" rx="7" ry="2.8" fill="#24463845"/><path d="M0 1v-9" stroke="#715139" stroke-width="2"/><path fill="#17634b" d="M-7-3L-4-10H-6L0-23L6-11H4L7-3Z"/><path d="M0-23V-3H-7L-4-10H-6Z" fill="#569351"/></g>
 <g id="house"><path fill="#32482e45" d="M-1 0l13-10 23 8-21 5Z"/><path d="M0 0V-11L7-19L20-20L25-13V-3L12 2Z" fill="#fff1cc"/><path fill="#c4ac7c" d="M13-9L25-13V-3L13 2Z"/><path d="M-2-10L6-20L18-22L26-13L12-9L5-16Z" fill="#a13924"/><path d="M6-20L18-22L26-14L13-11Z" fill="#e8703d"/><path d="M4 0V-7H8V1ZM16-8L19-9V-5L16-4ZM21-10L23-10V-7H21Z" fill="#2e5551"/></g>
 <g id="pylon" fill="none" stroke="#405654" stroke-width="1.25"><path d="M-5 2L0-23L5 2M-8-15H8M-6-20H6M-4 1L3-6L-2-12L2-17M4 1L-3-6L2-12L-2-17"/><path stroke="#d6ebd2" d="M-6-20H6M-8-15H8" stroke-width=".75"/></g>
 <path id="ground" d="M77 234L189 212Q195 211 199 216L223 261Q228 268 221 270L105 299Q98 300 95 295L69 245Q66 236 77 234Z"/>
 <g id="tiles"><use href="#rack" x="0" y="0"/><use href="#rack" x="37" y="-6"/><use href="#rack" x="74" y="-12"/></g>
 <g id="woods"><use href="#pine" x="-9"/><use href="#pine" y="-4" transform="scale(1.22)"/><use href="#pine" transform="translate(9 1) scale(.78)"/></g>
 <g id="led"><circle fill="#ffb943" opacity=".11" r="10"/><circle fill="#ffb943" opacity=".27" r="6"/><circle fill="#ffcb53" opacity=".73" r="3.5"/><circle fill="#fff6af" r="1.8"/></g>
</defs>`;
const plot=`<use href="#ground" transform="translate(3 6)" fill="#324f414f"/>
<use href="#ground" fill="#d6c07e" stroke="#fff1b2" stroke-width="3"/>
<use href="#ground" fill="none" stroke="#6f7752" stroke-width="1.25" stroke-dasharray="3 3"/>
<path d="M78 244L105 290L215 264L191 221Z" fill="#afac6b"/>`;
const smallArray=`<g class="module"><g transform="matrix(.91 -.04 .05 1 86 251)"><use href="#tiles"/></g>
<g transform="matrix(.93 -.05 .05 1 93 273)"><use href="#tiles"/></g></g>`;
const transformer=`<g transform="translate(208 265)"><path d="M0 0l-16-7V-22L5-27 18-20V-5Z" fill="#fff7df"/><path d="M0 0v-15l18-5V-5Z" fill="#91afac"/><path fill="#518081" stroke="#fffae3" d="M-17-22L4-28 20-20-1-14Z"/><path d="M3-2V-12L10-14V-4Z" fill="#425e5b"/><path fill="#ed9b24" d="M-8-17l-5 6h4l-2 5 6-7h-4Z"/></g>`;
const trees=`<use href="#pine" x="57" y="284"/><use href="#pine" x="66" y="293"/><use href="#woods" transform="translate(243 268) scale(.67)"/>`;
const damPlant=`<svg x="91" y="176" width="106" height="95" aria-hidden="true" viewBox="0 0 86 62">
  <path fill="#38735c" d="M1 49L16 15L23 25L40 1L55 24L70 9L85 51Z"/>
  <path fill="#fff7d4" d="M27 19L40 1L51 18L39 12L36 16ZM62 17L70 9L77 26Z"/>
  <path fill="#43c5c7" d="M11 37Q42 19 75 33L61 46L76 57H9Z"/>
  <path fill="#395167" stroke="#173e4a" stroke-width="2" d="M9 29Q42 38 77 29L66 54Q41 60 18 54Z"/>
  <path fill="none" stroke="#fff3cf" stroke-width="5" d="M9 29Q42 38 77 29M23 34L28 55M61 34L57 55"/>
  <path fill="#77e1da" d="M36 36H48L55 58H30Z"/>
  <path fill="none" stroke="white" stroke-width="2.5" d="M38 38L35 54M44 38L46 56M24 58Q30 53 42 58T61 57"/>
</svg>`;
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const moduleAt=(x,y,s,i,art)=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="module" style="--order:${i}">${art}</g></g>`;
function solar(level){
  if(!level)return smallArray;
  const n=level+2,s=3.12/(n+1);
  return `<path d="M40 221L178 197L223 271L77 304Z" fill="#c8b275" stroke="#ffefa4" stroke-width="3"/>
    <path d="M40 221L178 197L223 271L77 304Z" fill="none" stroke="#6c714e" stroke-width="1.4" stroke-dasharray="3 3"/>`+
    series(n,i=>series(n+1,j=>moduleAt(51+j*38*s+i*31/(n-1),240+i*45/(n-1)-j*7*s,s,i,'<use href="#rack"/>')));
}
const turbine=`<path d="M0 0L28 4L35 1Z" fill="#213d4755"/>
  <path d="M-3 0L-1-59H1L3 0Z" fill="#fff6dd" stroke="#30586b" stroke-width="1.3"/>
  <path stroke="#e99928" stroke-width="4" d="M0 0v-7"/>
  <g transform="translate(0 -57)"><g class="spinner">
    ${series(3,i=>`<path transform="rotate(${120*i})" fill="#fffef5" stroke="#28566e" d="M-1 0L-3-8L0-34L2-32L3-11L2-1Z"/>`)}
  </g><circle r="4" fill="#ffd265" stroke="#2f5068" stroke-width="1.5"/><use class="lamps" href="#led"/></g>`;
const tank=`<path d="M-14 0v-30h28V0Q0 8-14 0" fill="#fff3d7" stroke="#476265"/>
  <path d="M2 3v-33h11V0Z" fill="#9cb8b3"/><ellipse cy="-30" rx="14" ry="6" fill="#dbf6de" stroke="#476265"/>
  <path d="M-14-16Q0-11 14-16" fill="none" stroke="#228473" stroke-width="5"/>`;
function equipment(k,level){
  if(["ges","fpv","spv","csp"].includes(k))return solar(level)+(k==="csp"?'<path d="M152 255L155 185H162L165 252Z" fill="#ffecc8" stroke="#674b33"/><circle cx="158" cy="189" r="7" fill="#ffd36a" stroke="#fffde2"/>':"");
  if(["res","off","flo"].includes(k)){
    const points=[[115,247],[162,237],[137,277],[181,261],[101,267],[145,242]];
    return points.slice(0,level+3).sort((a,b)=>a[1]-b[1]).map(([x,y],i)=>moduleAt(x,y,1.04-.09*level,i,turbine)).join("");
  }
  if(k==="hes"||k==="phs")return moduleAt(0,0,1,0,damPlant)+series(level,i=>moduleAt(100+i*24,274,.58,i,transformerUnit));
  if(k==="mar")return series(level+3,i=>moduleAt(95+(i%3)*34,250+Math.floor(i/3)*24-i%3*5,1,i,
    '<path d="M-17 1q8 5 16 0t16 0" stroke="#e4ffef" fill="none"/><path d="M-11 0L-6-10H5L10 0Z" fill="#ffb62e"/><path stroke="#304e5b" stroke-width="2" d="M0-10v-15"/><circle cy="-25" r="3" fill="#ff752c"/>'));
  const unit=k==="batt"?transformerUnit:k==="bes"?tank+'<path d="M-14-30a14 13 0 0 1 28 0" fill="#59954b"/>':tank;
  return series(3+level,i=>moduleAt(103+i%3*32+Math.floor(i/3)*14,254-i%3*6+Math.floor(i/3)*24,.96,i,unit))+
    (k==="jes"?'<path d="M155 202q-13-13 0-26t-2-21" fill="none" stroke="#ffffe7" stroke-width="9" stroke-linecap="round" opacity=".65"/>':"");
}
const transformerUnit=transformer.replace("translate(208 265)","scale(.8)");
const worksite=`<g class="worksite">
  <g stroke="#754722" stroke-width="6"><path d="M110 259V150M79 170H191"/></g>
  <g stroke="#ffc045" fill="none"><path stroke-width="4" d="M110 259V150M79 170H191"/>
    <path stroke-width="2" d="M83 170L110 150 184 170M106 251l8-14-8-14 8-14-8-14 8-14"/></g>
  <path fill="#1d4b53" stroke="#ffb637" stroke-width="3" d="M112 174h14v12h-14Z"/>
  <g class="hoist"><path d="M175 145v55l-15 13m15-13 15 13" stroke="#41555a" fill="none" stroke-width="2"/>
    <rect x="155" y="212" width="40" height="9" rx="2" fill="#f9a12c" stroke="#644931"/></g>
  <g transform="translate(83 287)"><g class="tipper">
    <path d="M-10-4v-14h31l7 8v6Z" fill="#f29b15" stroke="#70542f"/><path d="M15-16h5l5 6H15Z" fill="#1f4c56"/>
    <path d="M-15-21h26v12h-20Z" fill="#ffcd49" stroke="#745430"/>
    <circle cx="-2" cy="-4" r="5" fill="#314449"/><circle cx="20" cy="-4" r="5" fill="#314449"/></g></g>
  </g>`;
export function fieldArt(k,level){
  const sea=["off","flo","spv","mar"].includes(k);
  const base=sea?'<path d="M72 260Q96 272 120 260T168 260T216 260M94 279Q108 290 122 279T150 279T178 279" stroke="#b3f6e4" stroke-width="4" fill="none"/>':
    k==="fpv"?plot.replace("#afac6b","#50a9af"):plot;
  return `<svg class="flag" viewBox="42 194 210 122" aria-hidden="true">${definitions}
    ${base}${sea?"":trees}${equipment(k,level)}${transformer}
    <use class="lamps" href="#led" x="201" y="254"/>${worksite}</svg>`;
}

// Use the existing production ledgers so old saves start with their actual progress.
export function districtOf(site){
  let energy=0;
  for(const p of S.plants){
    const o=S.sites[p.t];
    if(o&&(o===site||site.city&&o.city===site.city&&o.a3===site.a3)&&PROD.includes(p.k))energy+=p.ac?.e||0;
  }
  return {energy,tier:[25,100,500,2000].filter(t=>energy>=t).length};
}
export function companyLevel(){
  const worth=netWorth();
  return Math.max(0,TITLES.filter(([v])=>worth>=v).length-1);
}
function tower(x,y,floors,company=false){
  const height=floors*7+6;
  return `<g transform="translate(${x} ${y})">
    <path d="M-12 0l15 4 20-5-19-5z" fill="#153a3244"/>
    <g transform="translate(0 -${height})">
      <path d="M-12 0L3 3V${height+3}L-12 ${height}Z" fill="${company?"#13645f":"#e9bd84"}"/>
      <path d="M3 3L12 0V${height}L3 ${height+3}Z" fill="${company?"#103b47":"#9e7058"}"/>
      <path d="M-13 0L-3-4 13 0 3 4Z" fill="#fff4c7"/>
      ${series(floors,i=>`<path d="M-10 ${6+i*7}l11 2m4 0 5-2" stroke="${company?"#99e6d8":"#395a63"}" class="windows" stroke-width="3"/>`)}
      ${company?'<path stroke="#153d49" d="M0-2v-15"/><path fill="#ffc449" d="M0-17l14 4L0-9Z"/>':""}
    </g></g>`;
}
export function township(tier,hq){
  return `<ellipse rx="42" ry="8" fill="#57784f66"/>
    <use href="#woods" transform="translate(-31 -6) scale(.85)"/>
    ${tier>=2?tower(-12,-7,tier+1):""}
    ${tier>=3?tower(19,-8,tier+2):""}
    ${hq>=0?tower(3,-5,2+hq*2,true):""}
    ${tier===4?tower(32,0,4):""}
    ${[[-28,-2],[3,3],[-14,8],[19,6]].slice(0,Math.min(2+tier,4)).map(([x,y])=>
      `<g transform="translate(${x} ${y}) scale(.83)"><use href="#house"/><use class="lamps" href="#led" x="18" y="-6"/></g>`).join("")}
    <use href="#pine" transform="translate(-33 5) scale(.86)"/>`;
}
export function headquarters(){
  const level=companyLevel();
  return `<div class="office"><svg viewBox="-70 -100 140 119" aria-hidden="true">
   <circle cx="-18" cy="-42" r="29" fill="#ffcf60"/>
   <path d="M-70 0Q-30-50 8-20T70-18V18H-70Z" fill="#8bc6a2"/>
   <path d="M-70 0Q0-23 70 0V19H-70Z" fill="#c7d782"/>
   ${level>1?tower(-31,-5,level+1):""}${level>2?tower(32,-5,level+2):""}
   ${tower(0,0,2+level*2,true)}${tower(-19,6,2)}${tower(19,6,1+level)}
   </svg><div><strong>${T("Genel merkez","Headquarters")}</strong>
   <small>${T("Seviye","Level")} ${level+1} / ${TITLES.length} · ${TITLES[level][1]}</small></div></div>`;
}
