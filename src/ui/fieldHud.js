import { LOC, T } from "../i18n.js";
import { S } from "../state.js";
import { LIVE, siteMW } from "../sim.js";
import { TECH } from "../config.js";
import { plantStatus } from "../plantstatus.js";
import { cityOf } from "../world.js";
import { techMix } from "./sitelive.js";
import { collapseSheet, openSheet } from "./sheet.js";

const byId=id=>document.getElementById(id);
const icon=d=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const sun=icon("M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2");
const moon=icon("M20 16A10 10 0 0 1 8 3a9.4 9.4 0 1 0 12 13Z");
const wind=icon("M2 8h12a3 3 0 1 0-3-3M1 12h18a2 2 0 1 1-2 2M4 16h7a3 3 0 1 1-3 3");
const bolt=icon("M13 2L3 14h8l-1 8 11-13h-9Z");
const tabs=[
  "M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3ZM8 2v17m8-14v17",
  "M2 19l6-7 4 4 9-12m-6 0h6v6",
  "M4 2h10l6 6v14H4ZM14 2v7h6M8 18v-4m4 4v-8m4 8v-5",
  "M3 6h18M3 12h18M3 18h18"
];
const mobile=matchMedia("(max-width:899.98px)");
let card,time;
export function initFieldHud(){
  time=document.createElement("button");
  time.id="quickTime";
  time.innerHTML="<i></i><b></b><small></small>";
  time.setAttribute("aria-label",T("Saat, tarih ve oyun hızı","Clock, date and game speed"));
  time.setAttribute("aria-expanded","false");
  const header=document.querySelector("main header");
  header.append(time);
  const show=v=>{
    header.classList.toggle("time-open",v);
    time.setAttribute("aria-expanded",String(v));
  };
  time.onclick=()=>show(!header.classList.contains("time-open"));
  document.addEventListener("click",e=>{
    if(!e.target.closest("#quickTime,.sub,#pauseBtn"))show(false);
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape")show(false);});
  document.querySelectorAll("#side .tabs button").forEach((b,i)=>b.insertAdjacentHTML("afterbegin",icon(tabs[i])));
  byId("nextSite").innerHTML=icon("M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 1v4m0 14v4M1 12h4m14 0h4");
  const bar=document.querySelector(".mapbtns");
  const trigger=document.createElement("button");
  trigger.id="layersBtn";
  trigger.setAttribute("aria-controls","mapLayers");
  trigger.setAttribute("aria-label",T("Harita katmanları","Map layers"));
  trigger.innerHTML=icon("M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5");
  const layers=document.createElement("div");
  layers.id="mapLayers";
  byId("searchBtn").after(trigger,layers);
  for(const [id,label] of [["potBtn",T("Kaynak potansiyeli","Resource potential")],
    ["realBtn",T("Gerçek santraller","Real plants")],["legendBtn",T("Harita simgeleri","Map key")]]){
    const button=byId(id);
    button.dataset.layer=label;
    layers.append(button);
  }
  const toggle=open=>trigger.setAttribute("aria-expanded",String(open));
  toggle(false);
  trigger.onclick=()=>toggle(trigger.getAttribute("aria-expanded")!=="true");
  document.addEventListener("pointerdown",e=>{if(!bar.contains(e.target))toggle(false);});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&trigger.getAttribute("aria-expanded")==="true"){
      toggle(false);
      trigger.focus({preventScroll:true});
    }
  });
  bar.addEventListener("click",e=>{if(!trigger.contains(e.target))toggle(false);});
  const close=document.createElement("button");
  close.type="button";
  close.className="close-key";
  close.textContent=T("Kapat","Close");
  close.onclick=()=>byId("legendBtn").click();
  byId("mapLegend").prepend(close);
  card=document.createElement("section");
  card.id="fieldCard";
  card.hidden=true;
  card.innerHTML=`<button class="field-summary"><i></i><span><b></b><small></small></span><strong></strong></button>
    <div class="field-meter"><span></span><b></b></div><div class="field-track"><i></i></div>
    <button class="field-action"><span></span>${icon("M3 12h18m-8-8 8 8-8 8")}</button>`;
  byId("grip").after(card);
  card.querySelector(".field-summary").onclick=()=>openSheet();
  card.querySelector(".field-action").onclick=()=>{
    openSheet();
    byId("panel").querySelector('[data-a="expand"]')?.click();
  };
  window.addEventListener("sebeke:build",()=>{
    if(mobile.matches&&!document.body.dataset.tut&&!document.querySelector("dialog[open]"))collapseSheet();
  });
  mobile.addEventListener("change",()=>{show(false);syncFieldHud();});
}
export function syncFieldHud(){
  if(!card||!mobile.matches)return;
  const id=S.sel.id,o=S.sites[id],mix=o&&techMix(id),k=mix?.[0]?.k;
  const st=plantStatus(id),night=st.night;
  const day=byId("dayNo").textContent;
  const speed=document.querySelector(".speedgrp [aria-pressed=true]")?.dataset.sp;
  if(time.dataset.night!==String(night)){
    time.dataset.night=String(night);
    time.firstElementChild.innerHTML=night?moon:sun;
  }
  time.querySelector("b").textContent=byId("clockTop").textContent;
  time.lastElementChild.textContent=speed&&speed!=="1"?day+" · "+speed+"×":day;
  card.hidden=!k;
  if(!k)return;
  const cap=siteMW(id),power=LIVE[id]?.mw||0,solar=["ges","fpv","spv","csp"].includes(k);
  const state=power<-.05?T("Tüketim","Drawing"):power>=.05?T("Üretimde","Online"):
    mix.every(a=>st[a.k]?.down)?T("Arıza","Offline"):night&&solar?T("Gece","Night"):T("Bekliyor","Idle");
  const summary=card.firstElementChild;
  if(card.dataset.tech!==k){
    card.dataset.tech=k;
    summary.firstElementChild.innerHTML=solar?sun:["res","off","flo"].includes(k)?wind:bolt;
  }
  const name=cityOf(o)||o.country||"";
  summary.querySelector("b").textContent=name+" "+(mix.length>1?T("Hibrit","Hybrid"):TECH[k].n);
  summary.querySelector("small").textContent=(k==="ges"?T("Güneş · ","Solar · "):k==="res"?T("Rüzgâr · ","Wind · "):"")+cap+T(" MW kurulu güç"," MW installed");
  summary.lastElementChild.textContent=state;
  card.dataset.active=String(Math.abs(power)>=.05);
  const val=Math.abs(power).toLocaleString(LOC,{minimumFractionDigits:1,maximumFractionDigits:1});
  card.querySelector(".field-meter span").textContent=power<-.05?T("Anlık tüketim","Power draw"):T("Anlık üretim","Current output");
  card.querySelector(".field-meter b").textContent=val+" / "+cap+" MW";
  card.querySelector(".field-track i").style.width=Math.min(100,100*Math.abs(power)/cap)+"%";
  card.querySelector(".field-action span").textContent=byId("panel").querySelector('[data-a="expand"]')?
    T("Santrali büyüt","Expand plant"):T("Sahayı incele","View site");
}
