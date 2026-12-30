import { S, save, selSite, replaceGame, fresh } from "../state.js";
import { T } from "../i18n.js";
import { fmt$, fmtP } from "../utils.js";
import { pin, paths, checkPath, quotePPA, signPPA, acquire, offerFor } from "../strategy.js";
import { cashOutlook } from "./cash.js";
import { sitesView, contractView, rivalsView } from "./investments.js";
import { careerView, weeklyBoard, stopLeaderboard } from "./career.js";
import { render, renderReport } from "./hud.js";
import { renderPanel } from "./panel.js";
import { goTo, drawMap } from "./map.js";
import { toast } from "./fx.js";
import { confirmBox, collapseSheet } from "./sheet.js";
import { checkMissions } from "../missions.js";
import { awardAch } from "../sim.js";
import { renderMission } from "./mission.js";

const pages={
  sites:[T("Sahalar","Sites"),sitesView],
  cash:[T("Nakit","Cash"),cashOutlook],
  contracts:[T("Satış","Sales"),contractView],
  rivals:[T("Rakipler","Rivals"),rivalsView],
  career:[T("Kariyer","Career"),careerView]
};
const panel=()=>document.getElementById("planner");
let page="sites";
function show(key=page,keep=false,message=""){
  const d=panel(),top=keep?d.scrollTop:0;
  const end=!!S.challenge?.result;
  page=end?"career":key;
  stopLeaderboard();
  const opening=!d.open;
  d.innerHTML=`<div class="plan-head"><div><small>${T("Gün","Day")} ${S.dayNo} · ${fmt$(S.money)}</small>
    <h2 id="planTitle">${end?T("Senaryo sonucu","Scenario result"):T("Yatırım planı","Investment plan")}</h2></div>
    ${end?"":`<button data-do="close" aria-label="${T("Kapat","Close")}">✕</button>`}</div>
    ${end?"":`<nav>${Object.entries(pages).map(([k,[name]])=>`<button data-do="tab:${k}" aria-pressed="${page===k}">${name}</button>`).join("")}</nav>`}
    <div class="plan-body">${message?`<p role="status">${message}</p>`:""}${pages[page][1]()}</div>`;
  if(opening){
    window.dispatchEvent(new Event("sebeke:hold"));
    d.showModal();
  }
  const focus=d.querySelector(`[data-do="tab:${page}"]`);
  if(!opening&&!keep)focus?.focus({preventScroll:true});
  d.scrollTop=top;
}
function addPoint(){
  if(pin(selSite()))show("sites");
  else show("sites",false,T("Başka bir nokta seç veya önce adaylardan birini kaldır.","Choose another site or remove a candidate first."));
}
function travel(kind){
  if(!save())return;
  const url=new URL(location.href);
  if(kind)url.searchParams.set("run",kind);else url.searchParams.delete("run");
  location.assign(url.href);
}
function refresh(){
  awardAch();checkMissions();save();renderPanel();renderReport();drawMap();render();
}
async function action(value){
  const [a,b,k,n]=value.split(":"),d=panel();
  if(a==="close")return d.close();
  if(a==="tab")return show(b);
  if(a==="pin")return addPoint();
  if(a==="pick"){d.close();collapseSheet();return;}
  if(a==="goto"){d.close();goTo({...S.pins[+b],zoom:9,sel:true});return;}
  if(a==="unpin"){S.pins.splice(+b,1);save();show();return;}
  if(a==="path"&&paths.some(p=>p.id===b)){S.path=b;checkPath();save();renderMission();show(page,true);return;}
  if(a==="withdraw"){
    if(await confirmBox(T("Skorumu kaldır","Remove score"),T("Bu haftaki sıralamadan çıkacaksın. Cihazındaki sonuçlar korunur.","Leave this week’s leaderboard? Your local results will be kept."),T("Kaldır","Remove"),true))return weeklyBoard(a);
    return;
  }
  if(a==="share"||a==="scores")return weeklyBoard(a);
  if(a==="normal"||a==="start")return travel(b);
  if(a==="restart"){
    if(await confirmBox(T("Yeni deneme","New attempt"),T("Bu senaryonun kaydı yenilenecek. Ana oyun korunur.","Replace this scenario’s save? Your main game stays intact."),T("Başla","Start"),true)){
      if(replaceGame(fresh()))location.reload();
      else show(page,true,T("Kayıt yapılamadı.","Could not save."));
    }
    return;
  }
  if(a==="buy"){
    const offer=offerFor(b,+k);
    if(!offer?.canBuy)return show();
    if(!await confirmBox(T("Devir onayı","Confirm transfer"),T(
      `${offer.items.length} saha · ${fmt$(offer.price)} ödeyeceksin. Devirden sonra nakit ${fmt$(S.money-offer.net)}. Geri alınamaz.`,
      `${offer.items.length} sites · Pay ${fmt$(offer.price)}. Cash after transfer ${fmt$(S.money-offer.net)}. Cannot be undone.`),T("Devral","Acquire")))return;
    if(acquire(b,+k)){refresh();show(page,true,T("Devir tamamlandı.","Transfer complete."));}
    return;
  }
  if(a==="ppa"){
    const q=quotePPA(b,k,+n);
    if(!q)return show();
    if(!await confirmBox(T("Satış sözleşmesi","Power purchase agreement"),
      T(`Gün ${q.from}–${q.until} boyunca ${fmtP(q.price)} sabit fiyatı kabul ediyor musun? Erken iptal yok.`,
        `Lock in ${fmtP(q.price)} for days ${q.from}–${q.until}? No early cancellation.`),T("İmzala","Sign")))return;
    if(signPPA(b,k,+n)){refresh();show(page,true,T("Sözleşme imzalandı.","Contract signed."));}
  }
}
export function initPlanner(){
  const d=panel();
  d.addEventListener("close",()=>{stopLeaderboard();window.dispatchEvent(new Event("sebeke:release"));});
  d.oncancel=e=>{if(S.challenge?.result)e.preventDefault();};
  d.onclick=e=>{
    const btn=e.target.closest("[data-do]");
    if(btn)action(btn.dataset.do);
  };
  d.onchange=e=>{
    if(e.target.matches("[data-pin]")){
      S.pins[+e.target.dataset.pin].k=e.target.value;save();show(page,true);
    }
  };
  document.addEventListener("click",e=>{
    const key=e.target.closest("[data-plan]")?.dataset.plan;
    if(key==="pin")addPoint();else if(key)show(key);
  });
  window.addEventListener("wattlas:planner",e=>show(e.detail));
  window.addEventListener("wattlas:achievement",e=>toast(T("Uzmanlık tamamlandı","Specialisation complete"),e.detail));
  if(S.challenge){
    const b=document.getElementById("resetBtn");
    b.textContent=T("Senaryo seçenekleri","Scenario options");
    b.nextElementSibling.textContent=T("Ana oyun ayrı kaydedilir.","Main game saved separately.");
    document.getElementById("saveHint").textContent=T(
      "Bu dosyayı aynı senaryoda yükleyebilirsin. Ana oyun ve şirket profili korunur.",
      "Load this file in the same scenario. Your main game and company profile are kept.");
  }
}
