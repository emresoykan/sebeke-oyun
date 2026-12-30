import { cityList, countryAt, km } from "../world.js";
import { variation } from "../atlas/biomes.js";
import { sights } from "../atlas/landmarks.js";
import { onPotChange, potMode } from "./potential.js";

function overlay(map,name){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("aria-hidden","true");
  svg.classList.add("atlas-overlay",name);
  map.getContainer().append(svg);
  return svg;
}
function project(map,lat,lon){
  const lng=lon+360*Math.round((map.getCenter().lng-lon)/360);
  return map.project([lng,lat]);
}

// Only a few light SVG strokes move. The expensive land tiles stay cached.
export function initSea(map){
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const glints=overlay(map,"sea-motion");
  const wind=overlay(map,"offshore");
  const farms=sights.filter(([kind])=>kind==="wind");
  for(const farm of farms){
    const g=document.createElementNS(wind.namespaceURI,"g");
    g.innerHTML=[[-20,-7,.68],[17,-9,.76],[-2,0,1]].map(([x,y,s],i)=>
      `<g transform="translate(${x} ${y}) scale(${s})">
        <path d="M-11 0q6 4 11 0t11 0" stroke="#79ddcc" fill="none"/>
        <path d="M-1.6 0L0-26 1.6 0Z" fill="#fffbee" stroke="#1b5266" stroke-width="1.2"/>
        <path d="M0 0v-6" stroke="#ffbf48" stroke-width="3"/>
        <g transform="translate(0 -26)"><g class="propeller" style="animation-delay:-${i*1.1}s">
        ${[0,120,240].map(a=>`<path transform="rotate(${a})" d="M0 0L-2-6 1-20 2-6Z" fill="#fffef4" stroke="#195464" stroke-width=".6"/>`).join("")}
        </g><circle r="2.2" fill="#ffc24b" stroke="#125362"/></g></g>`).join("");
    wind.append(g);
  }
  function position(){
    const z=map.getZoom(),level=Math.floor(z);
    wind.style.display=z<4||z>=11?"none":"";
    if(z<4||z>=11)return;
    const scale=(level===4?.79:level===5?1:level<9?1.2:.94)*2**(z-level);
    farms.forEach(([,,,lat,lon],i)=>{
      const p=project(map,lat,lon);
      wind.children[i].setAttribute("transform",`translate(${p.x} ${p.y}) scale(${scale})`);
    });
  }
  function settle(){
    const active=potMode()==="off";
    wind.style.opacity=active?"1":".4";
    glints.replaceChildren();
    if(!active||reduced.matches||map.getZoom()<2.5||map.getZoom()>10)return;
    const {clientWidth:w,clientHeight:h}=map.getContainer();
    const step=Math.max(105,Math.sqrt(w*h/80));
    const marks=[];
    for(let i=0;i<w/step;i++)for(let j=0;j<h/step;j++){
      const x=(i+.12+.72*variation(i,j,1))*step,y=(j+.12+.72*variation(i,j,2))*step;
      if(x>w||y>h)continue;
      const {lat,lng}=map.unproject([x,y]).wrap();
      if(Math.abs(lat)>72||countryAt(lng,lat))continue;
      marks.push(`<g transform="translate(${x} ${y})"><path d="M-18 0q5 4 10 0t10 0t10 0M-6 6q5 4 10 0t10 0" style="animation-delay:-${(variation(i,j)*6).toFixed(2)}s"/></g>`);
    }
    glints.innerHTML=marks.join("");
  }
  map.on("movestart",()=>glints.replaceChildren());
  map.on("move",position);map.on("moveend",settle);
  map.on("resize",()=>{position();settle();});
  reduced.addEventListener("change",settle);
  onPotChange(settle);
  position();settle();
}

// A symbolic link to the closest town, never a change to the grid model.
export function initLink(map){
  const svg=overlay(map,"atlas-link");
  const pylons=[.25,.5,.75];
  svg.innerHTML=`<path class="wire"/><path class="current"/>
    ${pylons.map(()=>`<g><path d="M-4 3L0-9 4 3M-5-6H5M-4-3H4M-2-2L3 3M2-2L-3 3"/></g>`).join("")}`;
  let site,town;
  return (o,p,producing,night)=>{
    if(!o){svg.style.display="none";return;}
    if(o!==site){
      site=o;town=null;
      for(const row of cityList()){
        if(row[0]!==o.city)continue;
        if(!town||km(o.lat,o.lon,row[2],row[3])<km(o.lat,o.lon,town[2],town[3]))town=row;
      }
    }
    const q=town&&project(map,town[2],town[3]);
    const length=q&&Math.hypot(p.x-q.x,p.y-q.y);
    const visible=length>=47&&length<=420;
    svg.style.display=visible?"":"none";
    if(!visible)return;
    svg.classList.toggle("powered",producing);
    svg.classList.toggle("lit",night);
    const points=[p,...pylons.map((t,i)=>{
      const x=p.x+t*(q.x-p.x),y=p.y+t*(q.y-p.y);
      svg.children[i+2].setAttribute("transform",`translate(${x} ${y})`);
      return {x,y:y-6};
    }),q];
    let d=`M${p.x} ${p.y}`;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      d+=`Q${(a.x+b.x)/2} ${(a.y+b.y)/2+5} ${b.x} ${b.y}`;
    }
    for(let i=0;i<2;i++)svg.children[i].setAttribute("d",d);
  };
}
