// --- Arkadaş ligi penceresi: lig kur / katıl, sıralama ve son duyurular ---
import { LG, DEMO, leagueAvailable, joinLeague, leaveLeague, newCode, normCode, codeOk, feedText, safeColor } from "../league.js";
import { fmt$ } from "../utils.js";
import { TITLES } from "../profile.js";
import { T } from "../i18n.js";

const dlg=()=>document.getElementById("leagueDlg");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?T("az önce","just now"):m<60?T(`${m} dk önce`,`${m} min ago`):m<1440?T(`${Math.round(m/60)} sa önce`,`${Math.round(m/60)} h ago`):T(`${Math.round(m/1440)} gün önce`,Math.round(m/1440)===1?"1 day ago":`${Math.round(m/1440)} days ago`);};
let msg="";

function body(){
  if(!LG.code)return `<p class="pmuted">${T("Arkadaşlarınla aynı ligde yarış: sıralamada şirket adın, portföy değerin ve kurulu gücün görünür, 50 MW veya 1 M$ gibi eşikleri geçince lige duyuru düşer. Kişi adın paylaşılmaz.","Compete with your friends in the same league: the ranking shows your company name, portfolio value and installed capacity, and an announcement goes to the league when you pass milestones such as 50 MW or 1 M$. Your personal name is not shared.")}</p>
    <div class="lgform"><button class="pri" data-a="new">${T("Yeni lig kur","Start a new league")}</button>
    <span class="pmuted">${T("veya","or")}</span>
    <input id="lgCode" maxlength="16" placeholder="${T("Davet kodu","Invite code")}" autocomplete="off" spellcheck="false" aria-label="${T("Davet kodu","Invite code")}"><button data-a="join">${T("Katıl","Join")}</button></div>
    ${msg?`<p class="neg">${esc(msg)}</p>`:""}`;
  const st={connecting:T("Bağlanıyor…","Connecting…"),on:T("Bağlı","Connected"),error:T("Bağlantı sorunu","Connection problem")}[LG.status]||"";
  const rows=LG.players.map((p,i)=>`<li class="${p.id===LG.uid?"me":""}"><i style="background:${safeColor(p.c)}"></i><b>${esc(p.co)}</b><span class="v">${fmt$(p.v)}</span>
      <span class="sub">${esc((TITLES[p.ti]||TITLES[0])[1])} • ${p.mw} MW • ${T("Gün","Day")} ${p.d}</span></li>`).join("");
  const feed=LG.feed.map(f=>`<li><span aria-hidden="true">🏆</span> ${esc(feedText(f))} <small class="pmuted">${ago(f.at)}</small></li>`).join("");
  return `<div class="lgcode"><span>${T("Davet kodu","Invite code")}</span><b id="lgCodeTxt">${esc(LG.code)}</b><button data-a="copy">${T("Kopyala","Copy")}</button>
      <small class="lgst ${LG.status}">${st}${LG.err?` (${esc(LG.err)})`:""}</small></div>
    <p class="pmuted">${T('Kodu arkadaşlarına gönder; sitede "Lig" düğmesinden katılırlar.','Send the code to your friends; they join with the "League" button on the site.')}</p>
    <h4>${T("Sıralama","Ranking")} <span class="pmuted">${T("portföy değerine göre","by portfolio value")}</span></h4>
    <ol class="lgrank">${rows||`<li class="pmuted">${T("Henüz kimse yok.","No one yet.")}</li>`}</ol>
    <h4>${T("Duyurular","Announcements")}</h4><ul class="lgfeed">${feed||`<li class="pmuted">${T("Henüz duyuru yok.","No announcements yet.")}</li>`}</ul>
    ${msg?`<p class="pmuted">${esc(msg)}</p>`:""}`;
}
function render(){
  const d=dlg();if(!d||!d.open)return;
  const v=d.querySelector("#lgCode")?.value||"";
  d.innerHTML=`<div class="lgview"><h3>🏆 ${T("Arkadaş ligi","Friends league")}</h3>${DEMO?`<p class="lgdemo">${T('Önizleme modu: sunucu yok, sıralamadaki "Örnek:" şirketler tarayıcıda canlandırılan örnek oyunculardır.',"Preview mode: there is no server; the sample companies in the ranking are example players simulated in your browser.")}</p>`:""}${body()}<div class="pact">${LG.code?`<button data-a="leave">${T("Ligden ayrıl","Leave league")}</button>`:""}<button class="pri" data-a="close">${T("Kapat","Close")}</button></div></div>`;
  const inp=d.querySelector("#lgCode");if(inp){inp.value=v;inp.onkeydown=e=>{if(e.key==="Enter")act("join");};}
  d.querySelectorAll("button[data-a]").forEach(b=>b.onclick=()=>act(b.dataset.a));
}
async function act(a){
  const d=dlg();msg="";
  if(a==="close")return d.close();
  if(a==="new"){await joinLeague(newCode());return render();}
  if(a==="join"){const c=normCode(d.querySelector("#lgCode").value);if(!codeOk(c)){msg=T("Kod 6-16 harf veya rakam olmalı.","The code must be 6-16 letters or digits.");return render();}await joinLeague(c);return render();}
  if(a==="copy"){try{await navigator.clipboard.writeText(LG.code);msg=T("Kod kopyalandı.","Code copied.");}catch(e){msg=T("Kopyalanamadı; kodu elle seç.","Could not copy; select the code by hand.");}return render();}
  if(a==="leave"){if(confirm(T("Ligden ayrılırsan sıralamadan silinirsin. Emin misin?","If you leave the league you are removed from the ranking. Are you sure?")))await leaveLeague();return render();}
}
export function openLeague(){const d=dlg();msg="";if(!d.open)d.showModal();render();}
export function initLeagueUI(btn){
  if(!leagueAvailable()){btn.hidden=true;return;}
  btn.hidden=false;btn.onclick=openLeague;
  dlg().addEventListener("click",e=>{if(e.target===dlg())dlg().close();});
  window.addEventListener("sebeke:league",render);
}
