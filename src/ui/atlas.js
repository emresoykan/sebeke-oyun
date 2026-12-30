import { T } from "../i18n.js";
import { S } from "../state.js";
import { CAL } from "../calendar.js";
import { plantStatus } from "../plantstatus.js";
import { initSea, initLink } from "./atlasMotion.js";
import { techMix, unitsOf } from "./sitelive.js";
import { solarPlant, windPlant } from "./projectMap.js";

export function addAtlasStyle(sources,layers){
  sources.atlas={type:"raster",tiles:["atlas://{z}/{x}/{y}"],tileSize:512,maxzoom:16,
    attribution:'<a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>'};
  layers.push({id:"illustrated-atlas",type:"raster",source:"atlas",paint:{
    "raster-fade-duration":160,
    "raster-opacity":["interpolate",["linear"],["zoom"],0,1,7,.97,11,.88,16,.78]
  }});
}

// Birim küre üzerindeki şehir vektörleri. Güneş yönü ile skaler çarpım,
// saat dilimi veya tarih çizgisinden bağımsız olarak geceyi belirler.
const rad=Math.PI/180;
export function cityVector(lat,lon){
  const c=Math.cos(lat*rad);
  return {x:c*Math.cos(lon*rad),y:c*Math.sin(lon*rad),z:Math.sin(lat*rad)};
}
export function addLights(map){
  map.addLayer({id:"city-lights",type:"circle",source:"night-cities",minzoom:2.5,maxzoom:11,paint:{
    "circle-radius":["interpolate",["linear"],["zoom"],2.5,2,5,["case",["==",["get","cap"],1],14,8],10,22],
    "circle-blur":1,"circle-color":"#ffc75e","circle-opacity":0
  }},"labels-start");
  map.addLayer({id:"city-lamps",type:"circle",source:"night-cities",minzoom:2.5,maxzoom:11,paint:{
    "circle-radius":["interpolate",["linear"],["zoom"],2.5,.6,6,1.5,10,2.5],
    "circle-blur":.18,"circle-color":"#fff9d5","circle-opacity":0
  }},"labels-start");
}
export function updateLights(map,hour){
  const {x,y,z}=cityVector(CAL.decl,(15-hour)*15);
  for(const layer of ["city-lights","city-lamps"])map.setPaintProperty(layer,"circle-opacity",["interpolate",["linear"],
    ["+",["*",x,["get","x"]],["*",y,["get","y"]],["*",z,["get","z"]]],-.18,.96,.02,0]);
}

const damPlant=`<svg class="flag" aria-hidden="true" viewBox="0 0 86 62">
  <path fill="#38735c" d="M1 49L16 15L23 25L40 1L55 24L70 9L85 51Z"/>
  <path fill="#fff7d4" d="M27 19L40 1L51 18L39 12L36 16ZM62 17L70 9L77 26Z"/>
  <path fill="#43c5c7" d="M11 37Q42 19 75 33L61 46L76 57H9Z"/>
  <path fill="#395167" stroke="#173e4a" stroke-width="2" d="M9 29Q42 38 77 29L66 54Q41 60 18 54Z"/>
  <path fill="none" stroke="#fff3cf" stroke-width="5" d="M9 29Q42 38 77 29M23 34L28 55M61 34L57 55"/>
  <path fill="#77e1da" d="M36 36H48L55 58H30Z"/>
  <path fill="none" stroke="white" stroke-width="2.5" d="M38 38L35 54M44 38L46 56M24 58Q30 53 42 58T61 57"/>
</svg>`;
function plantArt(type,level){
  if(type==="dam")return damPlant;
  const wind=type==="wind";
  const name=wind?"siteTurbine":"panelRow";
  const src=wind?windPlant.replaceAll("turbine","siteTurbine").replaceAll("blade","siteBlade"):
    solarPlant.replace("<ellipse",'<g id="panelRow"><ellipse').replace("</svg>","</g></svg>");
  if(!level)return src;
  const positions=wind?[[72,31,.63],[-6,37,.57],[46,25,.73]]:[[52,9,.72],[-27,10,.72],[19,-8,.69]];
  const rows=positions.slice(0,level).map(([x,y,s])=>
    `<use href="#${name}" transform="translate(${x} ${y}) scale(${s})"/>`).join("");
  const anchor=wind?"<ellipse":'<g id="panelRow">';
  return src.replace(anchor,rows+anchor);
}

// Seçili sahanın simgesi, ayrıntılı tesis modeli görünene kadar haritaya
// bağlı kalır. Simgeye dokunmak çevredeki arazi yerine santrali seçer.
export function initPlantMarker(map,detailZoom,select){
  initSea(map);
  const link=initLink(map);
  const el=document.createElement("button");
  el.type="button";
  el.className="plant-marker";
  el.setAttribute("aria-label",T("Santral panelini aç","Open plant panel"));
  el.onclick=()=>select(S.sel.id);
  map.getContainer().appendChild(el);
  let last=null,producing=false,night=false;
  function place(){
    const o=S.sites[S.sel.id];
    el.hidden=!last||!o||map.getZoom()<4||map.getZoom()>=detailZoom;
    if(el.hidden){link(null);return;}
    const lon=o.lon+360*Math.round((map.getCenter().lng-o.lon)/360);
    const p=map.project([lon,o.lat]);
    link(o,p,producing,night);
    el.style.transform=`translate(${Math.round(p.x)}px,${Math.round(p.y)}px) translate(-50%,-100%)`;
  }
  map.on("move",place);
  map.on("resize",place);
  return ()=>{
    const id=S.sel.id;
    const mix=S.sites[id]&&techMix(id);
    const k=mix?.[0]?.k;
    const type=["res","off","flo"].includes(k)?"wind":["ges","fpv","spv"].includes(k)?"solar":
      ["hes","phs"].includes(k)?"dam":null;
    const mw=mix?.[0]?.mw||0;
    const level=mw>=35?3:mw>=20?2:mw>=10?1:0;
    const key=type&&type+level;
    if(key!==last){
      el.innerHTML=type?plantArt(type,level):"";
      last=key;
    }
    if(type){
      const status=plantStatus(id),state=status[k];
      producing=unitsOf(id).run>0;
      night=status.night;
      el.classList.toggle("night",night);
      el.classList.toggle("idle",!state?.f||!!state.curt||!!state.down);
      el.style.setProperty("--turn",`${(5-3.8*(state?.f||0)).toFixed(1)}s`);
      el.style.setProperty("--plant-size",Math.min(80,46+mix[0].mw*.8)+"px");
    }
    place();
  };
}
