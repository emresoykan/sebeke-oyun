import { T } from "../i18n.js";
import { S } from "../state.js";
import { CAL, seasonOf } from "../calendar.js";
import { plantStatus } from "../plantstatus.js";
import { initSea, initLink } from "./atlasMotion.js";
import { techMix, powerText } from "./sitelive.js";
import { fieldArt } from "./district.js";
import { LIVE } from "../sim.js";
import { TECH } from "../config.js";

const tileUrl=()=>"atlas://"+seasonOf(CAL.date).k+"/{z}/{x}/{y}";
export function addAtlasStyle(sources,layers){
  sources.atlas={type:"raster",tiles:[tileUrl()],tileSize:512,maxzoom:16,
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
  const atlas=map.getSource("atlas");
  if(atlas&&atlas.tiles?.[0]!==tileUrl())atlas.setTiles([tileUrl()]);
  const {x,y,z}=cityVector(CAL.decl,(15-hour)*15);
  for(const layer of ["city-lights","city-lamps"])map.setPaintProperty(layer,"circle-opacity",["interpolate",["linear"],
    ["+",["*",x,["get","x"]],["*",y,["get","y"]],["*",z,["get","z"]]],-.18,.96,.02,0]);
}
// Switch from regional symbols to this illustration and then to the detailed site model.
export function initPlantMarker(map,detailZoom,select){
  initSea(map);
  const link=initLink(map);
  const el=document.createElement("button");
  el.type="button";
  el.className="plant-marker";
  el.onclick=()=>select(S.sel.id);
  map.getContainer().append(el);
  let last="",building;
  function place(){
    const o=S.sites[S.sel.id],z=map.getZoom();
    el.hidden=!last||!o||z<4||z>=detailZoom;
    if(el.hidden){link(null);return;}
    const lon=o.lon+360*Math.round((map.getCenter().lng-o.lon)/360);
    const p=map.project([lon,o.lat]);
    const {clientWidth:w,clientHeight:h}=map.getContainer();
    const room=el.classList.contains("wind-farm")?Math.max(.4,(h-184)/260):h/380;
    const scale=Math.min(1.22,.53+.325*(z-4),w/380,room);
    p.y-=Math.round(14*scale);
    link(o,p,scale);
    el.style.setProperty("--plant-size",Math.round(210*scale)+"px");
    el.style.transform=`translate(${Math.round(p.x)}px,${Math.round(p.y)}px) translate(-50%,-50%)`;
  }
  function animate(){
    if(!last||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
    clearTimeout(building);
    el.classList.remove("building");
    void el.offsetWidth;
    el.classList.add("building");
    building=setTimeout(()=>el.classList.remove("building"),4300);
  }
  window.addEventListener("sebeke:build",e=>{
    if(e.detail?.id!==S.sel.id)return;
    if(map.getZoom()<4){
      const o=S.sites[S.sel.id];
      map.easeTo({center:[o.lon,o.lat],zoom:5.45,duration:650});
    }
    animate();
  });
  map.on("move",place);
  map.on("resize",place);
  return ()=>{
    const id=S.sel.id;
    const mix=S.sites[id]&&techMix(id),top=mix?.[0];
    const mw=top?.mw||0,k=top?.k;
    const level=mw>=35?3:mw>=20?2:mw>=10?1:0;
    const key=k?`${id}/${k}/${level}`:"";
    if(key!==last){
      el.classList.remove("building");
      el.innerHTML=k?fieldArt(k,level)+'<span class="output"></span>':"";
      last=key;
    }
    if(k){
      const status=plantStatus(id),state=status[k],power=LIVE[id]?.mw||0;
      const sun=cityVector(CAL.decl,(15-S.hour)*15);
      const at=cityVector(S.sites[id].lat,S.sites[id].lon);
      const night=at.x*sun.x+at.y*sun.y+at.z*sun.z<0;
      const extra=mix.length>1?" · +"+TECH[mix[1].k].n:"";
      el.querySelector(".output").textContent=powerText(id)+extra;
      el.setAttribute("aria-label",T("Santral panelini aç","Open plant panel")+" · "+TECH[k].n+extra+" · "+powerText(id));
      el.classList.toggle("night",night);
      el.classList.toggle("idle",!state?.f||!!state.curt||!!state.down);
      el.classList.toggle("wind-farm",["res","off","flo"].includes(k));
      el.classList.toggle("tall",["res","off","flo","hes","phs","csp"].includes(k));
      el.style.setProperty("--turn",`${(5-3.8*(state?.f||0)).toFixed(1)}s`);
      link.update(id,power,night);
    }
    place();
    return el.hidden?null:String(id);
  };
}
