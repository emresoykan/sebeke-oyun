// --- Oyuncu profili arayüzü: başlıktaki rozet, ilk açılışta şirket kurma formu ve profil penceresi ---
import { headquarters } from "./district.js";
import { LOC, T, EN, setLang } from "../i18n.js";
import { RIVALS, rivalValue, rivalMW } from "../rivals.js";
import { S } from "../state.js";
import { TECH } from "../config.js";
import { spec, getProfile, saveProfile, SPECS, COLORS, initials, titleOf, ACH, marketCount } from "../profile.js";
import { TIERS, TIER_ORDER, tierOf } from "../equipment.js";
import { netWorth } from "../sim.js";
import { fmt$, techVars } from "../utils.js";

const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const dlg=()=>document.getElementById("profileDlg");
let onCreated=null;

// avatar: oyuncunun rengi üstünde beyaz ya da koyu yazı, hangisinin kontrastı yüksekse (WCAG göreli parlaklık)
function avatarStyle(c){
  const m=/^#([0-9a-f]{6})$/i.exec(c||"");if(!m)return `background:${c}`;
  const L=[0,2,4].map(i=>{const x=parseInt(m[1].slice(i,i+2),16)/255;return x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4;}),l=0.2126*L[0]+0.7152*L[1]+0.0722*L[2];
  return `background:${c};color:${1.05/(l+0.05)>=(l+0.05)/0.0598?"#fff":"#111A21"}`;
}
export function renderProfileChip(){
  const el=document.getElementById("profileBtn"),P=getProfile();if(!el)return;
  if(!P){el.innerHTML=`<span class="avatar">?</span><span><b>${T("Profil oluştur","Create profile")}</b></span>`;return;}
  const t=titleOf(netWorth());
  el.innerHTML=`<span class="avatar" style="${avatarStyle(P.color)}">${esc(initials(P.company))}</span><span><b>${esc(P.company)}</b><small>${t.n} • ${SPECS[spec()].n}</small></span>`;
}

// Şirket kurma / düzenleme formu. Uzmanlık yalnızca oyun başında (henüz santral yokken) seçilebilir.
function formHtml(P){
  const locked=!!S.challenge||!!P&&(S.plants.length>0||S.dayNo>1),cur=P&&{...P,spec:spec()}||{name:"",company:"",color:COLORS[0],spec:"eng"};
  return `<form method="dialog" class="pform">
    ${P?"":`<button type="button" class="first-lang">${EN?"Türkçe":"English"}</button>`}
    <h3>${P?T("Profili düzenle","Edit profile"):T("Şirketini kur","Found your company")}</h3>
    ${P?"":`<p class="pmuted">${T("Yenilenebilir enerji şirketinin adını koy ve uzmanlığını seç. Uzmanlık oyunun bir mekaniğini sana kolaylaştırır.","Name your renewable energy company and choose your specialisation. Your specialisation makes one game mechanic easier for you.")}</p>`}
    <label>${T("Adın","Your name")}<input name="name" required maxlength="24" autocomplete="nickname" value="${esc(cur.name)}"></label>
    <label>${T("Şirket adı","Company name")}<input name="company" required maxlength="28" value="${esc(cur.company)}"></label>
    <fieldset class="pcolors"><legend>${T("Şirket rengi","Company colour")}</legend>${COLORS.map(c=>`<label><input type="radio" name="color" value="${c}" ${c===cur.color?"checked":""}><span style="background:${c}"></span></label>`).join("")}</fieldset>
    <fieldset class="pspecs" ${locked?"disabled":""}><legend>${T("Uzmanlık","Specialisation")}${locked?T(" (oyun başladı, değiştirilemez)"," (game started, cannot be changed)"):""}</legend>
      ${Object.entries(SPECS).map(([k,v])=>`<label><input type="radio" name="spec" value="${k}" ${k===cur.spec?"checked":""}><span><b>${v.n}</b><small>${v.d}</small></span></label>`).join("")}</fieldset>
    <div class="pact">${P?`<button value="cancel" formnovalidate>${T("Vazgeç","Cancel")}</button>`:""}<button class="pri" value="ok">${P?T("Kaydet","Save"):T("Başla","Start")}</button></div>
  </form>`;
}
function openForm(P,back){
  const d=dlg();d.innerHTML=formHtml(P);
  const f=d.querySelector("form");
  if(!P){
    try{
      const draft=JSON.parse(sessionStorage.getItem("wattlas-form"));
      if(draft)for(const key of ["name","company","color","spec"])f.elements.namedItem(key).value=draft[key]||"";
      sessionStorage.removeItem("wattlas-form");
    }catch{}
    if(back){
      const b=document.createElement("button");
      b.type="button";
      b.textContent=T("Saha seçimine dön","Back to sites");
      b.onclick=()=>{d.close();onCreated=null;back();};
      f.querySelector(".pact").prepend(b);
    }
    f.querySelector(".first-lang").onclick=()=>{
      try{sessionStorage.setItem("wattlas-form",JSON.stringify(Object.fromEntries(new FormData(f))));}catch{}
      const lang=EN?"tr":"en",url=new URL(location.href);
      setLang(lang);url.searchParams.set("lang",lang);location.replace(url.href);
    };
  }
  f.onsubmit=e=>{
    if(e.submitter&&e.submitter.value==="cancel"){openView();e.preventDefault();return;}
    const v=new FormData(f),name=String(v.get("name")).trim(),company=String(v.get("company")).trim();
    if(!name||!company){e.preventDefault();return;}
    saveProfile({name,company,color:v.get("color")||COLORS[0],spec:P&&f.querySelector(".pspecs").disabled?P.spec:(v.get("spec")||"eng"),created:P?P.created:Date.now()});
    renderProfileChip();
    if(!P&&onCreated){const cb=onCreated;onCreated=null;cb();}
  };
  // ilk kurulumda pencere formu doldurmadan kapatılamaz
  d.oncancel=e=>{if(!getProfile())e.preventDefault();};
  if(!d.open)d.showModal();
  d.scrollTop=0;
}

function openView(){
  const P=getProfile(),d=dlg();if(!P)return openForm(null);
  const nw=netWorth(),t=titleOf(nw),st=S.stats,mw=S.plants.reduce((a,p)=>a+p.mw,0),got=new Set(S.ach);
  const byTier=TIER_ORDER.map(q=>[q,S.plants.filter(p=>tierOf(p)===q).reduce((a,p)=>a+p.mw,0)]);
  const byTech=Object.keys(TECH).map(k=>[k,S.plants.filter(p=>p.k===k).reduce((a,p)=>a+p.mw,0)]).filter(x=>x[1]);
  d.innerHTML=`<div class="pview">
    <div class="phead"><span class="avatar big" style="${avatarStyle(P.color)}">${esc(initials(P.company))}</span>
      <div><h3>${esc(P.company)}</h3><div class="pmuted">${esc(P.name)} • ${SPECS[spec()].n}</div></div></div>
    ${headquarters()}
    <div class="ptitle"><div><b>${t.n}</b>${t.next?`<span class="pmuted"> → ${t.next} (${T(`${fmt$(t.need)} portföy`,`${fmt$(t.need)} portfolio`)})</span>`:""}</div><div class="goal"><div style="width:${Math.round(t.pct*100)}%"></div></div></div>
    <div class="pmuted pspec">${SPECS[spec()].d}</div>
    <div class="pstats">
      <div><small>${T("Portföy değeri","Portfolio value")}</small><b>${fmt$(nw)}</b></div><div><small>${T("Gün","Day")}</small><b>${S.dayNo}</b></div>
      <div><small>${T("Kurulu güç","Installed capacity")}</small><b>${mw} MW</b></div><div><small>${T("Saha / piyasa","Sites / markets")}</small><b>${Object.keys(S.sites).length} / ${marketCount(S)}</b></div>
      <div><small>${T("Toplam üretim","Total generation")}</small><b>${Math.round(st.mwh).toLocaleString(LOC)} MWh</b></div><div><small>${T("Toplam net gelir","Total net income")}</small><b class="${st.net<0?"neg":"pos"}">${fmt$(st.net)}</b></div>
      <div><small>${T("En iyi gün","Best day")}</small><b>${st.best?`${fmt$(st.best.net)} (${T("Gün","Day")} ${st.best.day})`:"–"}</b></div><div><small>${T("Arıza","Breakdowns")}</small><b>${st.outages}</b></div>
    </div>
    ${S.rivals?`<h4>${T("Sıralama","Ranking")} <span class="pmuted">${T("portföy değerine göre","by portfolio value")}</span></h4><ol class="prank">${[{n:P.company,c:P.color,v:nw,mw,me:true},...RIVALS.filter(r=>!S.rivals[r.id]?.merged).map(r=>({n:r.n,c:r.c,v:rivalValue(r.id),mw:rivalMW(r.id)}))]
      .sort((a,b)=>b.v-a.v).map(x=>`<li class="${x.me?"me":""}"><i style="background:${x.c}"></i><b>${esc(x.n)}</b><span>${x.mw} MW</span><span>${fmt$(x.v)}</span></li>`).join("")}</ol>`:""}
    ${mw?`<h4>${T("Filo","Fleet")}</h4><div class="pfleet">${byTech.map(([k,v])=>`<span style="${techVars(TECH[k].c)}">${TECH[k].n} ${v} MW</span>`).join("")}</div>
      <div class="pfleet tiers">${byTier.filter(x=>x[1]).map(([q,v])=>`<span class="t-${q}">${TIERS[q]} ${v} MW</span>`).join("")}</div>`:""}
    <h4>${T("Rozetler","Badges")} <span class="pmuted">${got.size}/${ACH.length}</span></h4>
    <ul class="pach">${ACH.map(a=>`<li class="${got.has(a.id)?"on":""}" title="${esc(a.d)}"><b>${got.has(a.id)?"✓ ":""}${a.n}</b><small>${a.d}</small></li>`).join("")}</ul>
    <div class="pact"><button data-a="edit">${T("Profili düzenle","Edit profile")}</button><button class="pri" data-a="close">${T("Kapat","Close")}</button></div>
  </div>`;
  const edit=d.querySelector('[data-a="edit"]');
  if(S.challenge)edit.hidden=true;else edit.onclick=()=>openForm(P);
  d.querySelector('[data-a="close"]').onclick=()=>d.close();
  d.oncancel=null;
  if(!d.open)d.showModal();
  d.scrollTop=0;d.querySelector('[data-a="close"]').focus({preventScroll:true});
}

// Başlıktaki rozet profili açar; profil yoksa şirket kurma formu açılır ve oyun form doldurulunca başlar
export function initProfile(start,offer){
  document.getElementById("profileBtn").onclick=()=>openView();
  dlg().addEventListener("click",e=>{if(e.target===dlg()&&!dlg().classList.contains("launch")&&getProfile())dlg().close();}); // dışına tıklayınca kapat
  renderProfileChip();
  const custom=back=>{onCreated=start;openForm(null,back);};
  const choose=()=>offer?.(dlg(),()=>{renderProfileChip();start();},()=>custom(choose));
  let draft=false;
  try{draft=!!sessionStorage.getItem("wattlas-form");}catch{}
  if(!getProfile()&&draft){custom(choose);return;}
  if(choose())return;
  if(getProfile())start();else custom();
}
