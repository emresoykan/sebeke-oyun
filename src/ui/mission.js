// --- Görev çubuğu: haritanın üstünde sıradaki görev, ilerleme ve ödül ---
// Eğitim görevlerinde (ilk 8, tutorial.js) ilgili kontrol vurgulanır: body[data-tut] anahtarına göre style.css'te
// yanıp sönen bir çerçeve. Panel sık yeniden çizildiği için vurgu sınıf yerine bu öznitelikle seçilir. Görevin kendi
// düğmesi (Paneli aç, Raporu aç…) özellikle mobilde kapalı karttaki kontrole tek dokunuşla ulaştırır.
import { S } from "../state.js";
import { paths } from "../strategy.js";
import { MISSIONS, rewardOf } from "../missions.js";
import { GOAL, REWARD_DAYS } from "../config.js";
import { fmt$ } from "../utils.js";
import { activeMods, modLabel } from "../mods.js";
import { TUT_N, ob } from "../tutorial.js";
import { openSheet, sheetState } from "./sheet.js";
import { focusSite } from "./map.js";
import { T } from "../i18n.js";

const firstSite=()=>Object.keys(S.sites)[0];
const paused=()=>document.getElementById("pauseBtn")?.getAttribute("aria-pressed")==="true";
const goSite=()=>{const id=S.sel.id&&S.sites[S.sel.id]?S.sel.id:firstSite();if(id)focusSite(id);else openSheet("saha");reveal(document.body.dataset.tut);};
const siteAct=()=>S.sel.id&&S.sites[S.sel.id]&&panelOpen()?null:{l:T("Sahaya git","Go to site"),run:goSite};
const click=id=>()=>document.getElementById(id)?.click();
const mobile=matchMedia("(max-width:899.98px)");
// vurgulanan panel kontrolü (style.css'teki seçicilerle aynı)
const SEL={land:'#panel button[data-a="land"]',permit:'#panel button[data-a="permit"],#panel .popt',tech:"#panel .eqtabs",build:'#panel .eqcard.t-std button[data-a="build"]:not(.loan)'};
// vurgulanan kontrol panelde görünmüyorsa görünür alana kaydırılır (masaüstünde panel uzun; mobilde kart yarı açık)
function reveal(hl){const q=SEL[hl];if(!q)return;setTimeout(()=>{const e=document.querySelector(q);if(!e)return;const r=e.getBoundingClientRect();
  if(r.top<0||r.bottom>innerHeight)e.scrollIntoView({block:"center",behavior:"instant"});},mobile.matches?300:30);}
// panel düğmesi: seçili sahada ve panel görünürken gereksiz (mobilde kart kapalıyken ya da başka sahadayken gösterilir)
const panelOpen=()=>!mobile.matches||sheetState()!=="peek";
// görev → [vurgu anahtarı, kart düğmesi {l, run}]
function hint(m){
  const o=Object.values(S.sites),run=paused()?["resume",{l:T("Devam et","Resume"),run:click("pauseBtn")}]:["speed",null];
  switch(m.id){
    case "pick":return ["pick",{l:T("Potansiyel haritası","Potential map"),run:click("potBtn")}];
    case "land":return ["land",panelOpen()?null:{l:T("Paneli aç","Open panel"),run:()=>{openSheet("saha");reveal("land");}}];
    case "permit":return [o.length?"permit":"pick",o.length?siteAct():null];
    case "tech":return o.some(x=>x.permit==="ok")?["tech",siteAct()]:o.some(x=>x.permit==="pending")?run:["permit",siteAct()];
    case "build":return ["build",siteAct()];
    case "run":case "sale":return run;
    case "report":return ob().repReady?["report",{l:T("Raporu aç","Open report"),run:()=>openSheet("rapor")}]:run;
  }
  return [null,null];
}
let last="",act=null;
export function renderMission(){
  const el=document.getElementById("mission");if(!el)return;
  const i=S.mi||0,n=MISSIONS.length,tut=i<TUT_N;let html,hl=null;act=null;
  if(S.won||(i>=n&&S.challenge)){
    const path=paths.find(p=>p.id===S.path);
    const progress=path?(S.completedPaths?.includes(path.id)?"✓":`${path.value()}/${path.goal} ${path.unit}`):"";
    const title=S.challenge?T("Senaryo","Challenge"):T("Enerji devi","Energy giant");
    html=`<div class="mtop">${title}</div><b class="mtitle">${path?path.name+" "+progress:T("Yeni bir strateji dene","Try a new strategy")}</b><button class="mact">${T("Kariyer","Career")}</button>`;
    act={run:()=>window.dispatchEvent(new CustomEvent("wattlas:planner",{detail:"career"}))};
  }else if(i>=n)html=T(`<div class="mtop"><span class="mstep">Görevler tamam</span></div><b class="mtitle">Hedef: ${fmt$(GOAL)} portföy</b><div class="mdesc">Tüm görevleri bitirdin. Büyümeye ve olaylara karşı portföyünü korumaya devam et.</div>`,`<div class="mtop"><span class="mstep">Missions complete</span></div><b class="mtitle">Goal: ${fmt$(GOAL)} portfolio</b><div class="mdesc">You have completed every mission. Keep growing and keep protecting your portfolio against events.</div>`);
  else{const m=MISSIONS[i],d=typeof m.d==="function"?m.d():m.d;
    if(tut)[hl,act]=hint(m);
    else if(paused())act={l:T("Devam et","Resume"),run:click("pauseBtn")};
    const step=tut?T(`İlk adımlar ${i+1}/${TUT_N}`,`First steps ${i+1}/${TUT_N}`):T(`Görev ${i-TUT_N+1}/${n-TUT_N}`,`Mission ${i-TUT_N+1}/${n-TUT_N}`),pct=tut?i/TUT_N:(i-TUT_N)/(n-TUT_N);
    html=`<div class="mtop"><span class="mstep" data-count="${step.split(' ').pop()}">${step}</span><span class="mreward" title="${m.r!=null?T("Sabit ödül","Fixed reward"):T(`Son 7 günün ortalama net kazancının ${REWARD_DAYS} günlüğü`,`${REWARD_DAYS} days of your average net earnings over the last 7 days`)}">${T("Ödül","Reward")} ${m.r!=null?"":"≈ "}${fmt$(S.paidMissions?.[i]?0:rewardOf(m))}</span></div>
      <b class="mtitle">${m.id==="pick"?`<span class="pick-long">${m.n}</span><span class="pick-short">${T("İyi bir yer seç","Choose a site")}</span>`:m.n}</b><div class="mdesc">${d}</div>${act?`<button type="button" class="mact">${act.l}</button>`:""}<div class="mbar"><div style="width:${Math.round(pct*100)}%"></div></div>`;}
  // yalnızca değişince yeniden çizilir (aria-live aynı metni tekrar okumasın)
  if(html!==last){last=html;el.innerHTML=html;const b=el.querySelector(".mact");if(b)b.onclick=e=>{e.stopPropagation();act&&act.run();};}
  el.classList.toggle("tut",tut);
  if(hl)document.body.dataset.tut=hl;else delete document.body.dataset.tut;
  renderMods();
}
// tamamlanan görevde kartın kısa parlaması (hareket azaltılmışsa yalnızca renk)
window.addEventListener("sebeke:mission",()=>{const el=document.getElementById("mission");if(!el)return;el.classList.remove("mdone");void el.offsetWidth;el.classList.add("mdone");
  setTimeout(()=>{renderMission();reveal(document.body.dataset.tut);},0);});
// kart açılıp kapanınca ve seçim değişince düğme (Paneli aç / Sahaya git) gerekip gerekmediği değişir
["sebeke:sheet","sebeke:select","sebeke:permit"].forEach(e=>window.addEventListener(e,()=>renderMission()));

// Etkin olay etkileri: kalan gün sayısıyla küçük etiketler
export function renderMods(){
  const el=document.getElementById("mods");if(!el)return;const a=activeMods();
  el.hidden=!a.length;el.innerHTML=a.map(x=>`<span>${modLabel(x)} <small>${T(`${x.d} gün`,x.d===1?"1 day":`${x.d} days`)}</small></span>`).join("");
}
