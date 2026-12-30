import {W,H,HUB,BASE,HOME,WORKS,WIND,ROAD,WIRE,cities,area,adjacent} from "../cityGame.js";


// A shared set of line drawings for the toolbar, service warnings and district flags.
const marks={
 road:"M8 3 3 21M16 3l5 18M12 3v3m0 4v3m0 4v4",
 wire:"M14 2 4 14h7l-1 8 10-12h-7z",
 home:"M2 11 12 3l10 8M5 10v11h14V10M10 21v-7h4v7",
 works:"M2 21V10l6 4V9l6 4 1-10h4l1 11h2v7zM6 17h2m4 0h2m3 0h1",
 wind:"M12 12 11 21h3l-1-9M11 9 6 3 4 4l5 6M14 9l7-1V6l-8 1m-4 5-6 4 1 2 7-5M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
 clear:"m3 14 11-11 7 7-10 11H8l-5-5zM8 10l7 7m-6 4h13",
 undo:"M3 10h12a5 5 0 0 1 0 10h-5M9 4l-6 6 6 6",
 back:"M20 12H4m6-6-6 6 6 6",next:"M4 12h16m-6-6 6 6-6 6",
 close:"M5 5l14 14M5 19 19 5",
 flag:"M5 22V3c5-4 9 4 15 0v10c-5 4-9-4-15 0",
 lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
 star:"m12 2 3 6.2 6.8 1-5 4.8 1.2 7-6-3.4L6 21l1.2-7-5-4.8 6.8-1z",
 map:"M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15M16 6v15",
 help:"M9 9a3 3 0 1 1 4.8 2.4C12 12.5 12 13 12 14m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
 coins:"M20 13a8 8 0 1 1-9-9M15 2v4m5-2 2 2M12 9v8m2-7h-3a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3h-3",
 people:"M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21a8 7 0 0 1 16 0M18 5a3.5 3.5 0 0 1 0 6m1 3q4 1 4 6",
 day:"M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 15l2 2 4-4",
 warn:"M12 8v5m0 4v.1M12 2 1 21h22z",
 gavel:"m10 4 3-3 9 9-3 3zm0 3-8 8 4 4 8-8M12 21h10"
};
export const icon=(key,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${marks[key]}"/></svg>`;

const palettes=[
  ["#e5db82","#b8cd77","#94bd6b","#729541","#266954","#fadd86"],
  ["#b5da8b","#91cd83","#70b88a","#1c806e","#145f55","#f8cf71"],
  ["#d3eef2","#b2dae6","#a6cfd6","#4f97a1","#1e5c68","#f0ffff"]
];
const x=i=>i%W*100+50,y=i=>Math.floor(i/W)*100+50;
const use=(name,a=0,b=0,s=1)=>`<use href="#ct-${name}" transform="translate(${a} ${b}) scale(${s})"/>`;
const shadow=`<ellipse cy="26" rx="47" ry="15" fill="#124642" opacity=".23"/>`;
const roof=(color,edge)=>`<path fill="${color}" d="M-40-5-13-31 18-38 43-12 7-3-14-20-34 1Z"/><path fill="${edge}" d="M-13-31 13-4 43-12 18-38Z"/><path fill="#fff7de" d="M-13-31 18-38 20-36-11-28Z"/>`;
const house=(color,edge)=>shadow+`<path fill="#bb9972" d="M6-8 37-14V22L6 32Z"/><path fill="#ffefce" d="M-34-3-13-24 8-5V32L-34 24Z"/>
  <path fill="#734c40" d="M-20 26V8L-8 10V29Z"/>
  <path fill="var(--windows,#ffe884)" stroke="#75533d" stroke-width="3" d="M15 4 22 2V14L15 16Z M27 1 33-1V11L27 13Z M-17-5h8v8h-8z"/>
  <path fill="#844832" d="M18-22v-20h8v25z"/>`+roof(color,edge)+use("bush",-28,27,.75);
function defs(level){
  const [a,b,c,d,e,f]=palettes[level];
  return `<defs>
  <radialGradient id="ct-light"><stop stop-color="#ffdf67" stop-opacity=".72"/><stop offset="1" stop-color="#ffdc60" stop-opacity="0"/></radialGradient>
  <linearGradient id="ct-land" x2="0.55" y2="1"><stop stop-color="${a}"/><stop offset=".58" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
  <linearGradient id="ct-sea" x2=".6" y2="1"><stop stop-color="#298997"/><stop offset="1" stop-color="#59c5bd"/></linearGradient>
  <pattern id="ct-grid" width="100" height="100" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="98" height="98" rx="9" fill="none" stroke="#225346" stroke-opacity=".19" stroke-width="2"/></pattern>
  <g id="ct-bush"><ellipse rx="16" ry="6" fill="#285844" opacity=".3"/><circle cy="-9" r="13" fill="${d}"/><circle cx="-4" cy="-13" r="9" fill="${b}"/></g>
  <g id="ct-tree"><ellipse rx="19" ry="7" fill="#173e38" opacity=".2"/><path d="M-3 0v-25h6V0" fill="#814b33"/>
  <path d="M-18-9-10-24h-5L0-56 16-25h-4l8 16Z" fill="${e}"/><path d="M-18-9-10-24h-5L0-56V-9Z" fill="${d}"/>
  ${level===2?'<path d="M-13-32 0-56 13-32 3-34-1-30Z" fill="#f5feff"/>':""}</g>
  <g id="ct-house">${house("#fd9860","#da5737")}</g><g id="ct-house2">${house("#559fba","#336486")}</g>
  <g id="ct-hq">${shadow}
  <path d="M-39 20V-24L14-14V36Z" fill="#fff0bd"/><path d="M14-14 40-27V21L14 36Z" fill="#d49e54"/>
  <path d="M-43-23-19-40 43-29 14-11Z" fill="#0e6961"/><path d="M-43-23 14-11 43-29" fill="none" stroke="#094644" stroke-width="6"/>
  <path d="M-31-10-4-4M-31 1-4 7M-31 12-4 18M22-5l11-5M22 6l11-5M22 17l11-5" stroke="#206664" stroke-width="6"/>
  <circle cy="-22" r="25" fill="#133e39"/><path d="M4-42-14-18h12l-3 17 20-25H3Z" fill="#ffda60"/></g>
  <g id="ct-factory">${shadow}
  <path d="M13 0l2-43h12l2 43" fill="#ac5244"/><path d="M14-28h14m-14-9h14" stroke="#fff1d1" stroke-width="5"/>
  <path fill="#e4e3ca" d="M-39-18-17-5V-20L8-7V34L-39 23Z"/><path fill="#8b9c9b" d="M8-7 40-16V22L8 34Z"/>
  <path d="M-39-18-10-26l23 11-30 10zM-17-20 9-28l31 12-32 9z" fill="#466477"/>
  <path fill="#415665" d="M15 6 33 0v24L15 30Z"/><path stroke="var(--windows,#ffbc4a)" stroke-width="8" stroke-dasharray="8 4" d="M-32 6-1 13"/></g>
  <g id="ct-wind">${shadow}<path d="M-7 28-3-13H3L7 28Z" fill="#fff" stroke="#518282" stroke-width="2"/>
  <g transform="translate(0 -10)"><g class="ct-rotor">${[0,120,240].map(n=>`<path transform="rotate(${n})" d="M-1 0-6-23 0-40 3-18 2 0" stroke="#427e8a" stroke-width="2" fill="#fffefa"/>`).join("")}<circle r="6" fill="#e06b3a"/></g></g></g>
  <g id="ct-field"><path d="M-38-9 10-30 42-7-11 19Z" fill="${d}" opacity=".4"/><path d="M-34-12 12-32M-25-6 20-26M-16 0 28-20M-7 6 36-14" stroke="${f}" stroke-width="7" opacity=".85"/></g>
  <g id="ct-mills">
    <path d="M-36 10-12-8 12-1 37-19 45 17-4 35Z" fill="#a0ad62" opacity=".42"/>
    <path d="M-38 15-6 33 36 16M-22 7 9 25M-2-2 25 17" stroke="#fbd880" fill="none" stroke-width="7"/>
    <path d="M-28-1h30l5 22h-39z" fill="#fff0ca"/><path d="M-36 1-15-18 6 1Z" fill="#af5231"/>
    <path d="M-15-27v53m-24-27H9" transform="rotate(26 -15 -2)" stroke="#774d34" stroke-width="5"/>
    <circle cx="-15" cy="-2" r="5" fill="#ffe193"/>
  </g>
  <g id="ct-olive">
    <ellipse cy="18" rx="24" ry="9" fill="#267356" opacity=".33"/>
    <path stroke="#855731" stroke-width="6" fill="none" d="M-1 18v-15l-8-9M-1 10l9-16"/>
    <circle cy="-9" r="18" fill="#33785b"/><circle cx="-10" cy="-10" r="12" fill="#719e46"/><circle cx="6" cy="-19" r="12" fill="#92b35a"/>
  </g>
  <g id="ct-yacht"><ellipse cy="21" rx="33" ry="6" fill="#fff" opacity=".6"/>
    <path d="M-30 7h59L15 21h-36Z" fill="#ae492a"/><path d="M-1-37V3H-26Z" fill="white"/><path d="M4-30V3h19Z" fill="#ffd46f"/>
  </g>
  <g id="ct-ice"><path d="M-34 2-11-17 32-10 40 9 9 19-27 14Z" fill="#9fd8ea"/><path d="M-34-3-11-20 32-16 40 5 9 13-27 9Z" fill="#e4fcff"/></g>
  <g id="ct-service">
    <rect x="-43" y="-43" width="86" height="86" rx="16" fill="#d9f599" fill-opacity=".45" stroke="#147355" stroke-width="5" stroke-dasharray="13 7"/>
    <circle r="20" fill="#0a634e"/><path d="M0-10v20M-10 0h20" stroke="#fffde4" stroke-width="6" stroke-linecap="round"/>
  </g>
  <g id="ct-water"><path d="M-37-24q8 6 16 0t16 0M-8 12q8 6 16 0t16 0M5 29q8 6 16 0" fill="none" stroke="#baf2dd" stroke-width="4" stroke-linecap="round" opacity=".62"/></g>
  </defs>`;
}
function landscape(c,level){
  const cells=Array.from({length:W*H},(_,i)=>i);
  const coast=c.water.map(i=>`<rect x="${x(i)-50}" y="${y(i)-50}" width="100" height="100"/>${adjacent(i).map((n,k)=>n<0||c.water.includes(n)?"":`<path d="M${x(i)-50} ${y(i)-50}q50 24 100 0" transform="rotate(${90*k} ${x(i)} ${y(i)})" fill="none" stroke="#fff2bf" stroke-width="10"/>`).join("")}`).join("");
  return `<rect width="800" height="700" fill="url(#ct-land)"/>
    <g fill="none" stroke="#f9f4c9" stroke-width="3" opacity=".3">${cells.slice(0,22).map(i=>`<path d="M0 ${i*41-120} q130 -70 285 12t260 13T820 ${i*40-90}"/>`).join("")}</g>
    <g fill="url(#ct-sea)">${coast}</g>
    <g>${c.water.map(i=>use(level===1&&[1,41,50].includes(i)?"yacht":level===2&&i%3===0?"ice":"water",x(i),y(i))).join("")}</g>`;
}

function nature(i,level){
  if(level===0&&[10,43,45].includes(i))return use("mills");
  if(level===1&&(i*7)%5<2)return use("olive",-19,15,.87)+use("olive",14,-9)+use("bush",21,27,.64);
  const k=(i*37+(i%8)**2+level*2)%13;
  if(k<=3)return use("tree",-20,27,.91)+use("tree",16,18,1.15)+use("tree",4,36,.62);
  if(level!==2&&(k===4||k===7))return use("field",0,10);
  if(k===5||k===9)return use("tree",-12,20,.95)+use("bush",9,25,.88);
  const [,,,ink]=palettes[level];
  return `<path d="M-28 13l-3-7m7 5 2-11m4 12 4-6M22-25l3-7m7 10 3-6" stroke="${ink}" stroke-width="4" stroke-linecap="round" opacity=".55"/>`;
}
function network(s,stats,mask){
  const isRoad=mask===ROAD;
  const segments=["",""];
  let posts="",traffic="";
  s.cells.forEach((v,i)=>{
    if(!(v&mask))return;
    const live=(isRoad?stats.roads:stats.wires).has(i);
    const edges=adjacent(i).filter(n=>n>=0&&(s.cells[n]&mask||n===HUB));
    const a=x(i),b=y(i);
    let d=`M${a} ${b}h.01`;
    for(const n of edges){
      if(n<i&&n!==HUB)continue;
      d+=`M${a} ${b}L${x(n)} ${y(n)}`;
      if(isRoad&&live&&n>i&&i%3===1){
        traffic+=`<g transform="translate(${a} ${b}) rotate(${n-i===1?0:90})"><g class="ct-car"><rect x="-10" y="-12" width="23" height="10" fill="#fff8df" rx="4"/><rect x="-8" y="-11" width="14" height="8" rx="3" fill="#c95639"/></g></g>`;
      }
    }
    segments[Number(live)]+=d;
    if(!isRoad)posts+=`<path d="M${a} ${b}v-24m-11 2h22" stroke="#3a4c49" stroke-width="6" stroke-linecap="round"/><circle cx="${a}" cy="${b-22}" r="5" fill="${live?"#fff389":"#bbc5bc"}"/>`;
  });
  return segments.map((d,on)=>{
    if(!d)return "";
    return isRoad?`<g fill="none" stroke-linecap="round"><path d="${d}" stroke="#fff0bb" stroke-width="39"/><path d="${d}" stroke="${on?"#596667":"#858e8c"}" stroke-width="30"/><path d="${d}" stroke="#fff6dc" stroke-dasharray="11 10" stroke-width="3"/></g>`:
      `<g transform="translate(0 -22)" fill="none" stroke-linecap="round"><path d="${d}" stroke="#385355" stroke-width="11"/><path d="${d}" stroke="${on?"#ffcc34":"#9aa7a7"}" stroke-width="6"/>${on?`<path class="ct-current" d="${d}" stroke="#ffffce" stroke-width="5" stroke-dasharray="12 38"/>`:""}</g>`;
  }).join("")+traffic+posts;
}

const ownerColors=["#096258","#bb4b35","#4f4c96"];
export function illustration(s,stats,tool){
  const c=cities[s.level];
  let scenery="",buildings="",zones="",links="",plots="";
  const placing=["home","works","wind"].includes(tool);
  s.cells.forEach((v,i)=>{
    if(c.water.includes(i))return;
    const at=`transform="translate(${x(i)} ${y(i)})"`;
    if(!v)scenery+=`<g ${at}>${nature(i,s.level)}</g>`;
    if(placing&&stats.ready.has(i))plots+=use("service",x(i),y(i));
    if(v<HOME)return;
    if(stats.active.has(i)){
      const near=adjacent(i).filter(n=>n!==HUB);
      const road=near.find(n=>stats.roads.has(n)),wire=near.find(n=>stats.wires.has(n));
      links+=`<path d="M${x(i)} ${y(i)}L${x(road)} ${y(road)}" stroke="#f8e2ab" stroke-width="15"/>
        <path d="M${x(i)} ${y(i)-10}L${x(wire)} ${y(wire)-22}" stroke="#515a4b" stroke-width="5"/>
        <path d="M${x(i)} ${y(i)-10}L${x(wire)} ${y(wire)-22}" stroke="#ffe86a" stroke-width="3"/>`;
    }
    const issue=stats.issues[i],art=v===BASE?"hq":v===WIND?"wind":v===WORKS?"factory":i%3?"house":"house2";
    buildings+=`<g ${at} class="${issue?"ct-off":""}">${use(art)}
     ${issue?`<circle cx="28" cy="-29" r="20" fill="#b63e24"/><path d="${marks[issue==="power"?"wire":issue]}" transform="translate(16 -41)" stroke="white" fill="none" stroke-width="3"/>`:""}</g>`;
  });
  for(const a of [1,2]){
    const owner=s.owners[a],color=ownerColors[owner]||"#254852",top=a===1?0:300;
    zones+=`<rect x="401" y="${top+1}" width="398" height="${a===1?298:398}" stroke="${color}" stroke-dasharray="13 9" stroke-width="5" fill="${color}" fill-opacity="${owner===0?0:.19}"/>`;
    if(owner!==0)zones+=`<g transform="translate(600 ${top+(a===1?140:200)})">
      <rect x="-120" y="-32" width="240" height="64" rx="32" fill="${color}" opacity=".92"/>
      <path transform="translate(-97 -17) scale(1.35)" d="${marks[owner===-1?"lock":"flag"]}" stroke="#fce4a0" fill="none" stroke-width="2"/>
      <text x="17" y="10" font-weight="750" font-size="31" text-anchor="middle" fill="white">${c.areas[a]}</text></g>`;
  }
  const guide=stats.roads.size===1&&tool==="road"||stats.wires.size===1&&tool==="wire";
  const help=guide?`<g class="ct-guide"><path d="M105 350H344m-24-24 24 24-24 24" stroke="#174e48" stroke-width="16" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M105 350H344m-24-24 24 24-24 24" stroke="#ffe474" stroke-width="9" stroke-dasharray="14 8" fill="none"/></g>`:"";
  const dusk=s.result?.stars?'<rect width="800" height="700" fill="#071738" opacity=".66"/>'+
    [HUB,...stats.active].map(i=>`<circle cx="${x(i)}" cy="${y(i)}" r="91" fill="url(#ct-light)"/>`).join(""):"";
  return defs(s.level)+landscape(c,s.level)+scenery+'<rect width="800" height="700" fill="url(#ct-grid)"/>'+zones+dusk+links+
    network(s,stats,ROAD)+network(s,stats,WIRE)+buildings+plots+help;
}
export function selection(path,error){
  return [...new Set(path)].map(i=>`<rect x="${x(i)-46}" y="${y(i)-46}" width="92" height="92" rx="15" fill="${error?"#e73c26":"#fff6b2"}" fill-opacity=".52" stroke="${error?"#a32f16":"#086152"}" stroke-width="6"/>`).join("");
}
