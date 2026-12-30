import { S } from "../state.js";
import { TECH } from "../config.js";
import { T } from "../i18n.js";
import { fmt$ } from "../utils.js";
import { history, weekId } from "../modes.js";
import { paths } from "../strategy.js";
import { button, escapeText } from "./investments.js";
import { getProfile } from "../profile.js";
import { fbSetup } from "../league.js";

const name=k=>k==="weekly"?T("Haftalık yarış","Weekly challenge"):T("Türkiye’de bir yatırım yılı","A year in Türkiye");
const criteria=T("İki farklı teknolojiyle üretim yap ve pozitif nakitle bitir.","Generate with two technologies and finish with positive cash.");
const dates=[
  [1,T("İlk yatırımını seç","Pick your first project")],
  [66,T("Serbest kontenjan kapalı. Depolamayı değerlendir.","Quota closed. Consider storage.")],
  [77,T("YEKA için nakit ayır.","Reserve cash for YEKA.")],
  [86,T("Yeni yılın YEKDEM başvurusu için son gün.","Last day to apply for next year’s YEKDEM.")],
  [97,T("Yeni yıl kontenjanını değerlendir.","Review the new annual quota.")]
];

function results(c){
  const r=c.result;
  const past=history().filter(x=>x.kind===c.kind&&x.week===c.week);
  const previous=past.find(x=>x.ended!==r.ended);
  const diff=(a,b)=>(a>b?"+":"")+fmt$(a-b);
  const advice=[];
  if(r.tech.length<2)advice.push(T("İkinci teknolojiyi son günden önce devreye al. İki türün de üretim yapması gerekir.","Bring a second technology online before the last day. Both must generate."));
  if(r.minCash<=0)advice.push(T("Nakit eksiye indi. Yeni yatırım öncesinde yedi günlük ödeme planını kontrol et.","Cash ran low. Check seven days of payments before expanding."));
  if(r.loanCost)advice.push(T(`Ödediğin faiz kapanış nakdini ${fmt$(r.loanCost)} azalttı.`,`Interest reduced closing cash by ${fmt$(r.loanCost)}.`));
  if(r.ppa)advice.push(T(`Sabit fiyatın spot satışa göre nakit etkisi ${diff(r.ppa,0)}.`,`Fixed sales changed cash by ${diff(r.ppa,0)} against spot.`));
  if(r.curtailed>0)advice.push(T("Üretimin bir kısmı düşük fiyat nedeniyle kısıldı. Sonraki denemende üretim saatlerini karşılaştır.","Low prices curtailed some generation. Compare generation hours on the next attempt."));
  return `<div class="plan-stat"><small>${name(c.kind)} · ${r.day}/${c.days}</small>
    <b>${r.success?T("Hedef tamamlandı","Target achieved"):T("Hedefe ulaşılamadı","Target missed")}</b>
    <span>${T("Portföy","Portfolio")} ${fmt$(r.value)} · ${T("Nakit","Cash")} ${fmt$(r.cash)}</span></div>
    <p>${criteria} ${r.tech.map(k=>TECH[k].n).join(" + ")||"—"} · ${r.mw} MW</p>
    <p>${T("En düşük nakit","Lowest cash")} ${fmt$(r.minCash)} · ${T("Faiz","Interest")} ${fmt$(r.loanCost)} · ${T("Kısıntı","Curtailed")} ${r.curtailed} MWh · ${T("Sözleşme farkı","PPA difference")} ${fmt$(r.ppa)}</p>
    ${advice.length?`<p>${advice.join(" ")}</p>`:""}
    ${previous?`<h3>${T("Önceki denemeye göre","Compared with your last attempt")}</h3>
      <p>${T("Portföy","Value")} ${diff(r.value,previous.value)} · ${T("En düşük nakit","Lowest cash")} ${diff(r.minCash,previous.minCash)} · ${T("Faiz","Interest")} ${diff(r.loanCost,previous.loanCost)} · ${T("Kısıntı","Curtailment")} ${r.curtailed-previous.curtailed} MWh</p>`:""}
    <h3>${T("Bu cihazdaki denemeler","Attempts on this device")}</h3>
    <table><tr><th>${T("Strateji","Strategy")}</th><th>${T("Faiz","Interest")}</th><th>${T("Portföy","Value")}</th></tr>
    ${past.sort((a,b)=>Number(b.success)-Number(a.success)||b.value-a.value).slice(0,6).map(x=>`<tr><td>${x.success?"✓ ":""}${x.tech.map(k=>TECH[k]?.n).filter(Boolean).join(" + ")||"—"}</td><td>${fmt$(x.loanCost)}</td><td>${fmt$(x.value)}</td></tr>`).join("")}</table>
    ${c.week&&r.success&&fbSetup()&&c.week===weekId()?`<p>${T("Paylaşınca şirket adı, renk, kurulu güç ve skor haftalık tabloda görünür. Sonuçlar oyuncunun cihazında hesaplanır. Yarış ödülsüzdür.","Sharing publishes company name, colour, capacity and score to this week’s board. Device-calculated scores. No prizes.")}</p>
    ${button("share",T("Sonucu paylaş","Share result"))}${button("scores",T("Sıralama","Leaderboard"))}${button("withdraw",T("Skorumu kaldır","Remove my score"))}<div id="weeklyRows" role="status"></div>`:""}`;
}

export function careerView(){
  const c=S.challenge;
  const recap=c?.result;
  const header=c?`<section>
    ${recap?results(c):`<h3>${name(c.kind)} · ${S.dayNo}/${c.days}</h3>
    <p>${criteria}</p>${c.week?`<p>${T("Hafta","Week")} · ${c.week}</p>`:dates.map(([day,label])=>`<div class="deal"><b>${day<=S.dayNo?"✓ ":""}${day}</b>${label}</div>`).join("")}`}
    ${button("normal",T("Ana oyuna dön","Return to main game"),false,"pri")}
    ${button("restart",c.week&&c.week!==weekId()?T("Yeni haftayı başlat","Start current week"):T("Yeniden dene","Retry"))}
  </section>`:`<p>${T("Her mod ayrı kaydedilir. Başlangıç bütçesi 250 bin dolar, uzmanlık Mühendis. Finansman varsayımları sabittir. Ana oyununu istediğin zaman sürdürebilirsin.","Each mode has a separate save. Start with $250k, the Engineer specialisation and fixed financing assumptions. Resume your main game anytime.")}</p>
    <div class="plan-grid">${["turkey","weekly"].map(k=>`<section>
      <h3>${name(k)}</h3>
      <small>${k==="weekly"?T("42 gün · Dünya","42 days · Worldwide"):T("120 gün · Türkiye","120 days · Türkiye")}</small>
      <p>${k==="weekly"?T("Her pazartesi aynı başlangıç koşullarıyla yarış. Hafta kodu ","Every Monday, compete from a shared start. Week ")+weekId():T("Kontenjan kapanmadan büyü. YEKA teklifini ve YEKDEM kararını planla.","Expand before the quota closes. Plan your YEKA bid and YEKDEM decision.")}</p>
      ${button("start:"+k,T("Başlat / devam et","Start or resume"),false,"pri")}</section>`).join("")}</div><p>${criteria}</p>`;
  if(recap)return header;
  return header+`<h3>${T("Uzmanlık hedefleri","Specialist goals")}</h3>
    <p>${T("Bir hedef seç. İstediğin zaman değiştirebilirsin. Tamamlananlar bu kariyerde saklanır.","Choose a goal and switch anytime. Achievements stay with this career.")}</p>
    ${paths.filter(p=>c?.kind!=="turkey"||p.id!=="global").map(p=>{
      const done=S.completedPaths?.includes(p.id),selected=S.path===p.id;
      return `<div class="deal"><div><b>${p.name}</b><br><small>${p.value()} / ${p.goal} ${p.unit}</small></div>
        ${button("path:"+p.id,done?T("✓ Tamam","✓ Done"):selected?T("Seçili","Active"):T("Seç","Choose"),done||selected,selected?"pri":"")}</div>`;
    }).join("")}`;
}

let unsubscribe;
export function stopLeaderboard(){unsubscribe?.();unsubscribe=null;}
export async function weeklyBoard(action){
  const box=document.getElementById("weeklyRows");
  const r=S.challenge?.result;
  if(!box||!r?.success||r.week!==weekId()||!fbSetup())return;
  stopLeaderboard();
  box.textContent=T("Bağlanıyor…","Connecting…");
  const fail=()=>{box.textContent=T("Sıralama alınamadı. Sonucun cihazında kayıtlı.","Leaderboard unavailable. Result saved locally.");};
  try{
    const {connect}=await import("../net/fb.js");
    const profile=getProfile(),fb=fbSetup(),api=await connect(fb.cfg,fb.emu);
    const key="WAT"+r.week;
    if(action==="withdraw"){
      await api.leave(key);
      box.textContent=T("Bu haftaki skorun kaldırıldı.","Your score for this week was removed.");
      return;
    }
    if(action==="share"){
      // Yalnızca oyuncu paylaşmayı seçerse yaz. Normal arkadaş liginin satırını değiştirme.
      await api.upsert(key,{co:profile.company.slice(0,40),c:profile.color,v:r.value,mw:r.mw,d:r.day,ti:0});
    }
    if(!box.isConnected||!box.closest("dialog")?.open)return;
    unsubscribe=api.watchPlayers(key,rows=>{
      box.innerHTML=rows.length?rows.map((x,i)=>`<div class="deal">${i+1}. ${escapeText(x.co)}<b>${fmt$(x.v)}</b></div>`).join(""):T("Henüz sonuç yok.","No results yet.");
    },fail);
  }catch{fail();}
}
