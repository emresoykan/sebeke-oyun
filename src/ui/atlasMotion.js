import { S } from "../state.js";
import { rivalSites } from "../rivals.js";
import { companyLevel, districtOf, township } from "./district.js";
import { cityList, countryAt, cityOf, km } from "../world.js";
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
  const roads=overlay(map,"transport");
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
    glints.replaceChildren();roads.replaceChildren();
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
    if(map.getZoom()>=4)traffic(map,roads,w,h);
    glints.innerHTML=marks.join("");
  }
  map.on("movestart",()=>{glints.replaceChildren();roads.replaceChildren();});
  map.on("move",position);map.on("moveend",settle);
  map.on("resize",()=>{position();settle();});
  reduced.addEventListener("change",settle);
  onPotChange(settle);
  position();settle();
}
// Stylised routes. Sample the path before drawing so it follows land or water.
const ship=`<path stroke="#d4fff5" fill="none" stroke-width="1.6" d="M-8 0l-16-5m16 5-16 5"/>
  <path fill="#ffe8be" stroke="#144b5d" d="M-11-4H6L14 0 6 4H-11Z"/><path fill="#d55837" d="M-4-3H5V3H-4Z"/><path stroke="#176574" stroke-width="3" d="M-8-3v6"/>`;
const train=`<path stroke="#1d5358" stroke-width="6" stroke-linecap="round" d="M-14 0h28"/><path stroke="#fff4d1" stroke-width="4" d="M-15 0h30"/>
  <path stroke="#da5431" stroke-width="4" d="M12 0h4M-7 0h2M4 0h2"/>`;
const car=`<rect x="-7" y="-3" width="14" height="6" rx="2" fill="#e3542d" stroke="#653930"/><path stroke="#ffedca" stroke-width="3" d="M1-2v4M-4-2v4"/>`;
function ride(path,vehicle,duration,kind){
  return `<g class="${kind}"><animateMotion path="${path}" rotate="auto" begin="-${duration*.37}s" dur="${duration}s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.88;1" begin="-${duration*.37}s" dur="${duration}s" repeatCount="indefinite"/>${vehicle}</g>`;
}
function traffic(map,roads,w,h){
  const onLand=(x,y)=>{
    const {lng,lat}=map.unproject([x,y]).wrap();
    return !!countryAt(lng,lat);
  };
  const routes=[];
  for(let i=0;i<12&&routes.length<2;i++){
    const x=80+(w-160)*variation(i,1),y=30+(h-60)*variation(i,2);
    if([0,-35,35,-70,70].some(dx=>onLand(x+dx,y-dx*.25)))continue;
    routes.push(ride(`M${x-70} ${y+18}l140-36`,ship,21+i,"ship"));
  }
  const cities=[],bounds=map.getBounds();
  for(const [, ,lat,lon,pop] of cityList()){
    if(lat<bounds.getSouth()||lat>bounds.getNorth()||pop<50000&&map.getZoom()<6)continue;
    const p=project(map,lat,lon);
    if(p.x>=-20&&p.x<=w+20&&p.y>=-20&&p.y<=h+20)cities.push(p);
  }
  // Cap both the number of routes and work on dense city clusters.
  let count=0;
  for(const [i,a] of cities.slice(0,24).entries()){
    const b=cities.slice(i+1,i+50).find(b=>{
      const d=Math.hypot(b.x-a.x,b.y-a.y);
      return d>105&&d<300&&[.12,.25,.38,.5,.62,.75,.88].every(t=>
        onLand(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t+28*t*(1-t)));
    });
    if(!b)continue;
    const d=`M${a.x} ${a.y}Q${(a.x+b.x)/2} ${(a.y+b.y)/2+14} ${b.x} ${b.y}`;
    const rail=count%3===1;
    routes.push(`<path d="${d}" fill="none" stroke="#78694c" stroke-opacity=".53" stroke-width="5"/>
      <path d="${d}" fill="none" stroke="#fff3c0" stroke-width="3" stroke-dasharray="${rail?"3 2":"none"}"/>`+
      ride(d,rail?train:car,11+count*3,rail?"train":"car"));
    if(++count>=(w<600?3:6))break;
  }
  roads.innerHTML=routes.join("");
}

// The town is a symbolic inset when city and station are too close to separate.
export function initLink(map){
  const svg=overlay(map,"atlas-link");
  svg.innerHTML=`<path class="wire"/><path class="current"/>
    <g class="pylons"><use href="#pylon"/><use href="#pylon"/><use href="#pylon"/></g>
    <g class="town"><g class="buildings"/><text text-anchor="middle" y="25"/></g>`;
  const [wire,current,pylons,town]=svg.children;
  let site,center,key="",height=0,offsetKey="",offset;
  // Prefer dry land with room for the village and its label. Evaluate relative
  // positions only when the scale or the selected district changes.
  function inset(p,s,side){
    const next=[site.lat,site.lon,Math.round(map.getZoom()*4),height,s.toFixed(1)].join("/");
    if(offsetKey!==next){
      offsetKey=next;
      const nearby=[];
      for(const [name,,lat,lon,pop] of cityList()){
        if(name!==site.city&&pop>500000&&Math.abs(lat-site.lat)<8)nearby.push(project(map,lat,lon));
      }
      for(const {s:other} of rivalSites())nearby.push(project(map,other.lat,other.lon));
      let best=Infinity;
      for(const x of [32*side,-32*side,80*side,-80*side,0]){
        const y=99+height*9,xp=p.x+x*s,yp=p.y+y*s;
        const {lat,lng}=map.unproject([xp,yp]).wrap();
        const crowd=nearby.filter(q=>Math.abs(q.x-xp)<63*s&&Math.abs(q.y-yp)<47*s).length;
        const score=crowd+(countryAt(lng,lat)?0:3);
        if(score<best){best=score;offset={x,y};}
        if(best===0)break;
      }
    }
    return {x:p.x+offset.x*s,y:p.y+offset.y*s};
  }
  function update(id,power,night){
    const o=S.sites[id];
    if(site!==o){
      site=o;center=null;
      for(const row of cityList()){
        if(row[0]===o.city&&(!center||km(o.lat,o.lon,row[2],row[3])<km(o.lat,o.lon,center[2],center[3])))center=row;
      }
      town.lastElementChild.textContent=cityOf(o)||"";
    }
    const {tier}=districtOf(site),hq=S.plants[0]?.t===id?companyLevel():-1;
    height=Math.max(hq,tier-1,0);
    if(key!==tier+"/"+hq){
      key=tier+"/"+hq;
      town.firstElementChild.innerHTML=township(tier,hq);
      town.dataset.tier=tier;town.dataset.hq=hq;
    }
    svg.classList.toggle("powered",Math.abs(power)>=.05);
    svg.classList.toggle("lit",night);
    current.style.animationDirection=power<0?"reverse":"normal";
  }
  function place(o,p,s){
    svg.style.display=o?"":"none";
    if(!o)return;
    let q=center&&project(map,center[2],center[3]);
    const length=q&&Math.hypot(p.x-q.x,p.y-q.y);
    const villageScale=s*(1-height*.06);
    if(!q||length<150*s){
      if(o.sea&&!q){svg.style.display="none";return;}
      const side=q&&q.x>p.x+15?1:-1;
      // Reserve the space above the rooftops for the station, even at the last office tier.
      q=inset(p,s,side);
    }
    if(length>720){svg.style.display="none";return;}
    town.setAttribute("transform",`translate(${q.x} ${q.y}) scale(${villageScale})`);
    const side=q.x>p.x?1:-1;
    const start={x:p.x+side*48*s,y:p.y+22*s};
    const points=[start];
    for(let i=0;i<3;i++){
      const t=(i+1)/4;
      const x=start.x+(q.x-start.x)*t+side*Math.sin(Math.PI*t)*36*s,y=start.y+(q.y-start.y)*t;
      pylons.children[i].setAttribute("transform",`translate(${x} ${y}) scale(${s*.85})`);
      points.push({x,y:y-13*s});
    }
    points.push({x:q.x,y:q.y-9*s});
    let d=`M${start.x} ${start.y}`;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      d+=`Q${(a.x+b.x)/2} ${(a.y+b.y)/2+6*s} ${b.x} ${b.y}`;
    }
    wire.setAttribute("d",d);current.setAttribute("d",d);
  }
  place.update=update;
  return place;
}
