// --- Haber bandı: en yeni haber hemen görünür, diğerleri sırayla döner; dokununca (ya da Enter/boşluk) açılan pencerede
// banttaki haber vurgulu ve tam metinle, son haberler de tam metinle okunur. Esc, ✕ ya da dışarı dokunmak kapatır. ---
import { S } from "../state.js";
import { T } from "../i18n.js";
import { newsText } from "../news.js";
import { fixOldNews } from "../newsold.js";
// seçili dildeki metin; eski kayıtlardaki tek dilli haber ilk gösterişte çevrilir
const txt=n=>newsText(fixOldNews(n));

let idx=0,timer=null,shown=null;
const el=()=>document.getElementById("ticker");
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);

function show(n){
  const it=el()?.querySelector(".tk-item");if(!it||!n)return;
  if(shown===n)return;shown=n;
  it.classList.remove("in");void it.offsetWidth; // animasyonu yeniden başlat
  it.innerHTML=`<span class="tk-i" aria-hidden="true">${n.i}</span><span class="tk-d">${T("Gün","Day")} ${n.d}</span> ${esc(txt(n))}`;it.classList.add("in");
}
const isOpen=()=>{const p=el()?.querySelector(".tk-pop");return !!p&&!p.hidden;};
// yalnızca son iki günün haberleri döner (eskiler açılan listede kalır); yeni haber yoksa en yenisi durur. Liste açıkken
// bant durur: okunan haber vurgulu kalsın
function rotate(){if(isOpen())return;const L=(S.news||[]).filter(n=>S.dayNo-n.d<=1).slice(0,6);if(L.length<2)return;idx=(idx+1)%L.length;show(L[idx]);}
// banttaki haber (shown) vurgulu ve listede görünür
function renderList(){
  const ul=el()?.querySelector(".tk-list");if(!ul)return;
  ul.innerHTML=(S.news||[]).map(n=>`<li${n===shown?' class="cur" aria-current="true"':""}><span class="tk-i" aria-hidden="true">${n.i}</span><span class="tk-d">${T("Gün","Day")} ${n.d}</span> ${esc(txt(n))}</li>`).join("")||`<li>${T("Henüz haber yok.","No news yet.")}</li>`;
  const c=ul.querySelector(".cur");if(!c)return;const r=c.getBoundingClientRect(),u=ul.getBoundingClientRect();
  if(r.top<u.top||r.bottom>u.bottom)ul.scrollTop+=r.top-u.top-6;
}
export function initTicker(){
  const t=el();if(!t)return;
  const btn=t.querySelector(".tk-btn"),pop=t.querySelector(".tk-pop"),ul=t.querySelector(".tk-list");
  const set=(o,focus)=>{btn.setAttribute("aria-expanded",String(o));pop.hidden=!o;if(o)renderList();else if(focus)btn.focus();};
  btn.onclick=()=>set(!isOpen());
  t.querySelector(".tk-x").onclick=()=>set(false,true);
  // dışarı dokununca kapanır (takvimdeki "×3" açıklaması gibi)
  document.addEventListener("click",e=>{if(isOpen()&&!t.contains(e.target))set(false);});
  // Esc önce bu pencereyi kapatır (mobilde alt kartı da küçültmesin); açık bir <dialog> varsa Esc onundur
  document.addEventListener("keydown",e=>{if(e.key!=="Escape"||!isOpen()||document.querySelector("dialog[open]"))return;
    e.stopPropagation();set(false,t.contains(document.activeElement)||document.activeElement===document.body);},true);
  // liste kaydırılabilir ve odaklanabilir: boşluk listeyi kaydırır, oyunu duraklatmaz
  ul.addEventListener("keydown",e=>{if(e.key===" ")e.stopPropagation();});
  window.addEventListener("sebeke:news",()=>{idx=0;t.hidden=false;show(S.news[0]);if(isOpen())renderList();});
  if(S.news&&S.news.length){t.hidden=false;show(S.news[0]);}
  clearInterval(timer);timer=setInterval(rotate,7000);
}
