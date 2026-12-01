// --- İlk satış kartı: ilk üretim ve ilk satış gerçekleşince tek bir sonuç kartı ---
// Üretilen enerji, satış fiyatı, gelir ve havanın üretime etkisi (tutorial.js ob().first) ile ilk iki üretim görevinin
// ödülü gösterilir; kısa bir konfeti ve (ses açıksa) ses çalar. Ardından üç seçenek: kapasiteyi artır, yeni arazi ara,
// piyasa ekranını incele. Kart gösterilince ob().card işaretlenir; sayfa kart görünmeden yenilenirse açılışta gelir.
import { LOC, T } from "../i18n.js";
import { S, save } from "../state.js";
import { TECH } from "../config.js";
import { fmt$ } from "../utils.js";
import { placeName } from "../world.js";
import { MISSIONS } from "../missions.js";
import { ob } from "../tutorial.js";
import { enqueue } from "./modal.js";
import { sfx } from "./fx.js";
import { openSheet } from "./sheet.js";
import { focusSite } from "./map.js";

const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const nf=(v,d=1)=>v.toLocaleString(LOC,{maximumFractionDigits:d});

function show(done){
  const d=document.getElementById("firstDlg"),f=ob().first;if(!d||!f){done();return;}
  ob().card=1;save();
  const t=S.sites[f.id],ks=[...new Set(S.plants.filter(p=>p.t===f.id).map(p=>TECH[p.k].n))].join(" + ");
  const rw=MISSIONS.filter(m=>m.id==="run"||m.id==="sale").reduce((a,m)=>a+m.r,0);
  const cell=(k,v)=>`<div><small>${k}</small><b>${v}</b></div>`;
  d.innerHTML=`<span class="evtag">${T("İlk satış","First sale")}</span><h3 id="firstTitle">${T("İlk elektriğini sattın","You sold your first electricity")}</h3>
    <p class="fsub">${t?placeName(t):""}${ks?` • ${ks}`:""} • ${T("saat ","")}${String(f.h).padStart(2,"0")}:00–${String((f.h+1)%24).padStart(2,"0")}:00</p>
    <div class="winstats">${cell(T("Üretilen enerji","Energy generated"),`${nf(f.mwh,f.mwh<10?2:1)} MWh`)}${cell(T("Satış fiyatı","Sale price"),`${f.price} $/MWh`)}${cell(T("Gelir","Revenue"),fmt$(f.rev))}${cell(T("Hava","Weather"),f.wx)}</div>
    <p class="fwx">${f.fx}</p>
    ${t&&t.fit?T(`<p class="frw">Bu proje <b>alım garantisi</b> kapsamında: piyasa fiyatı ${t.fit.p} $/MWh'nin altına düştüğü saatlerde fark sana ödenir (${t.fit.until-S.dayNo+1} gün). Erken büyümeni destekler; sonraki projeler piyasa fiyatıyla satar.</p>`,`<p class="frw">This project has a <b>price guarantee</b>: in hours when the market price falls below ${t.fit.p} $/MWh, you are paid the difference (${t.fit.until-S.dayNo+1===1?"1 day":`${t.fit.until-S.dayNo+1} days`}). It supports your early growth; later projects sell at the market price.</p>`):""}
    ${T(`<p class="frw">Görev ödülleri: <b>+${fmt$(rw)}</b>. Artık <b>kredili kurulum</b> açık: nakit yetmediğinde yatırımın bir kısmını banka karşılar. Rapor sekmesinde proje ekonomisi (Uzman ayrıntıları) da açıldı.</p>
    <p class="fq">Sırada ne var?</p>`,`<p class="frw">Mission rewards: <b>+${fmt$(rw)}</b>. <b>Loan-financed building</b> is now unlocked: when cash runs short, the bank covers part of the investment. Project economics (Expert details) is also unlocked in the Report tab.</p>
    <p class="fq">What's next?</p>`)}
    <div class="fopts">
      <button type="button" data-v="cap"><b>${T("Kapasiteyi artır","Increase capacity")}</b><span>${T("Aynı sahaya +5 MW daha kur: aynı arazi, daha çok üretim.","Build another +5 MW on the same site: same land, more generation.")}</span></button>
      <button type="button" data-v="land"><b>${T("Yeni arazi ara","Look for new land")}</b><span>${T("Başka bir yerde, farklı bir kaynakla portföyünü çeşitlendir.","Diversify your portfolio with a different resource somewhere else.")}</span></button>
      <button type="button" data-v="mkt"><b>${T("Piyasa ekranını incele","Explore the market screen")}</b><span>${T("Saatlik fiyat eğrisini ve üretimini gör.","See the hourly price curve and your generation.")}</span></button>
    </div>`;
  const close=v=>{d.close();
    if(v==="cap"&&S.sites[f.id])focusSite(f.id);
    else if(v==="land"){const pb=document.getElementById("potBtn");if(pb&&pb.getAttribute("aria-pressed")!=="true")pb.click();
      const mw=document.getElementById("map");if(mw)mw.focus({preventScroll:true});}
    else if(v==="mkt")openSheet("piyasa");};
  d.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>close(b.dataset.v));
  d.addEventListener("close",()=>done(),{once:true});
  d.showModal();d.querySelector('[data-v="cap"]').focus();
  sfx("win");
  if(!reduced.matches){const cols=["#F2B42C","#5AA2E0","#3CC495","#A58BEA","#F06A7D"],box=d.querySelector(".winstats");
    for(let i=0;i<24;i++){const p=document.createElement("i");p.className="confetti";const a=Math.random()*Math.PI*2,r=50+Math.random()*90;
      p.style.cssText=`--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r-40}px;background:${cols[i%cols.length]};animation-delay:${Math.random()*90}ms;left:50%;top:40%`;box.appendChild(p);}}
}
export function initFirstSale(){
  window.addEventListener("sebeke:firstsale",()=>{if(!ob().card)enqueue(show);});
  if(ob().sale&&!ob().card)enqueue(show);
}
