import { T } from "../i18n.js";
import { S } from "../state.js";
import { sights, drawSight } from "../atlas/landmarks.js";

// View-only travel. Never change the selected site or interrupt a build.
export function initExplore(map,go){
  const wrap=document.getElementById("mapwrap");
  const anchor=document.createElement("button");
  anchor.id="exploreBtn";anchor.type="button";
  anchor.setAttribute("aria-controls","atlasGuide");
  anchor.setAttribute("aria-expanded","false");
  anchor.innerHTML=`<svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10.5" stroke="currentColor" stroke-width="1.6" fill="none"/>
    <path fill="#db6b42" d="M6 6L15 9L9 15Z"/><path fill="currentColor" d="M9 15L15 9L18 18Z"/>
    <circle fill="white" cx="12" cy="12" r="1.5"/></svg>${T("Keşfet","Explore")}`;
  const panel=document.createElement("section");
  panel.id="atlasGuide";panel.hidden=true;
  panel.setAttribute("aria-label",T("Dünyayı keşfet","Explore the world"));
  panel.innerHTML=`<div class="travel-links"><button type="button">${T("Tüm dünya","Whole world")}</button>
    <button type="button">${T("Seçime dön","Back to selection")}</button></div><div class="travel-spots"></div>`;
  const tour=document.createElement("div");
  tour.id="atlasTour";tour.hidden=true;
  tour.innerHTML=`<button type="button" aria-label="${T("Önceki durak","Previous stop")}">‹</button>
    <div aria-live="polite"><small></small><strong></strong></div>
    <button type="button" aria-label="${T("Sonraki durak","Next stop")}">›</button>
    <button type="button" aria-label="${T("Keşfi bitir","End tour")}">×</button>`;
  wrap.append(anchor,panel,tour);
  let current=-1;
  const [prev,next,leave]=tour.querySelectorAll("button");
  function stop(){tour.hidden=true;current=-1;}
  function visit(index){
    current=(index+sights.length)%sights.length;
    const [,tr,en,lat,lon,zoom]=sights[current];
    tour.querySelector("strong").textContent=T(tr,en);
    tour.querySelector("small").textContent=T("KEŞİF","EXPLORE")+" · "+(current+1)+" / "+sights.length;
    tour.hidden=false;
    fly(lat,lon,zoom);
  }
  prev.onclick=()=>visit(current-1);
  next.onclick=()=>visit(current+1);
  leave.onclick=()=>{stop();anchor.focus({preventScroll:true});};
  map.on("movestart",e=>{if(e.originalEvent)stop();});
  map.on("click",stop);
  window.addEventListener("sebeke:select",stop);
  const [world,home]=panel.querySelectorAll("button");
  const list=panel.lastElementChild;
  function build(){
    for(const [i,[kind,tr,en,,,,bg]] of sights.entries()){
      const btn=document.createElement("button");
      btn.type="button";
      const tile=document.createElement("canvas");
      tile.width=136;tile.height=104;
      tile.setAttribute("aria-hidden","true");
      tile.style.background=`linear-gradient(#ffffff33,transparent),${bg}`;
      const c=tile.getContext("2d");
      c.lineJoin=c.lineCap="round";
      drawSight(c,68,86,1.54,kind);
      btn.append(tile,T(tr,en));
      btn.onclick=()=>visit(i);
      list.append(btn);
    }
  }
  function open(visible){
    if(visible&&!list.childElementCount)build();
    panel.hidden=!visible;
    anchor.setAttribute("aria-expanded",String(visible));
    if(visible){
      stop();
      if(!document.getElementById("mapSearch").hidden)document.getElementById("searchBtn").click();
      if(!document.getElementById("mapLegend").hidden)document.getElementById("legendBtn").click();
    }
  }
  function fly(lat,lon,zoom){
    open(false);anchor.focus({preventScroll:true});
    go({lat,lon,zoom,sel:false});
  }
  world.onclick=()=>fly(21,6,Math.max(map.getMinZoom(),Math.log2(map.getContainer().clientWidth/512)));
  home.onclick=()=>fly(S.sel.lat,S.sel.lon,5.5);
  anchor.onclick=()=>open(panel.hidden);
  document.addEventListener("pointerdown",e=>{
    if(!panel.hidden&&!panel.contains(e.target)&&!anchor.contains(e.target))open(false);
    if(!tour.hidden&&!tour.contains(e.target)&&!anchor.contains(e.target))stop();
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&(!panel.hidden||!tour.hidden)){open(false);stop();anchor.focus({preventScroll:true});}
  });
  wrap.addEventListener("focusout",e=>{
    if(!panel.hidden&&e.relatedTarget&&!panel.contains(e.relatedTarget)&&e.relatedTarget!==anchor)open(false);
  });
}
