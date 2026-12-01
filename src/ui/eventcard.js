// --- Olay kartı penceresi: oyun durur, oyuncu bir seçenek seçer, sonuç gösterilir ---
import { S } from "../state.js";
import { sfx } from "./fx.js";
import { renderMods } from "./mission.js";
import { enqueue } from "./modal.js";
import { T } from "../i18n.js";

export function showEvent(ev,pick){enqueue(done=>{
  const d=document.getElementById("eventDlg");
  d.innerHTML=`<div class="evcard"><span class="evtag">${ev.tag}</span><h3>${ev.title}</h3><p>${ev.text}</p>
    <div class="evlearn"><b>${T("Piyasa notu","Market note")}</b> ${ev.learn}</div>
    <div class="evopts">${ev.opts.map((o,i)=>`<button data-i="${i}" ${o.c&&S.money<o.c?"disabled":""}><b>${o.l}</b><small>${o.e}${o.c&&S.money<o.c?T(" (nakit yetersiz)"," (not enough cash)"):""}</small></button>`).join("")}</div></div>`;
  d.oncancel=e=>e.preventDefault(); // karar vermeden kapanmaz
  d.querySelectorAll("button[data-i]").forEach(b=>b.onclick=()=>{
    const r=pick(+b.dataset.i);renderMods();
    d.querySelector(".evopts").outerHTML=`<div class="evresult">${r}</div><div class="pact"><button class="pri" data-a="ok">${T("Devam","Continue")}</button></div>`;
    const ok=d.querySelector('[data-a="ok"]');ok.focus();ok.onclick=()=>{d.close();done();};
  });
  sfx("event");d.showModal();d.scrollTop=0;
});}
