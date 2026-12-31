// Giriş noktası: oyun döngüsü, kontroller ve ilk yükleme
import { applyStatic, T } from "./i18n.js";
import { wp } from "./perfmark.js";
import { S, setS, fresh, load, save, replaceGame, clearSelCache, selSite } from "./state.js";
import { resumeDay, tick } from "./sim.js";
import { resumeTender } from "./yeka.js";
import { resumeEvent } from "./events.js";
import { initMap, drawMap, initMap3DUI, initMapEngine } from "./ui/map.js";
import { renderPanel } from "./ui/panel.js";
import { render, renderLog, renderReport, drawChart } from "./ui/hud.js";
import { offerProject } from "./ui/firstProject.js";
import { initProfile } from "./ui/profile.js";
import { PROFILE_KEY } from "./profile.js";
import { skipDone, checkMissions, restoreTutorialStep } from "./missions.js";
import { ob, spotCheck, inTutorial } from "./tutorial.js";
import { initFirstSale } from "./ui/firstsale.js";
import { renderMission } from "./ui/mission.js";
import { initSound, toast } from "./ui/fx.js";
import { clock } from "./wxsite.js";
import { initWeatherToggle } from "./ui/wxflat.js";
import { openDesk } from "./ui/desk.js";
import { initTicker } from "./ui/ticker.js";
import { initAmbient } from "./ui/ambient.js";
import { initGfxToggle } from "./ui/quality.js";
import { initLeague } from "./league.js";
import { initLeagueUI } from "./ui/league.js";
import { initFeedback } from "./ui/feedback.js";
import { initFieldHud } from "./ui/fieldHud.js";
import { initSheet, collapseSheet, confirmBox } from "./ui/sheet.js";
import { initSaveFile } from "./ui/savefile.js";
import { initInstall, registerSW } from "./ui/install.js";
import { initCloud } from "./cloud.js";
import { initCloudUI } from "./ui/cloud.js";
import { loadUrban } from "./urban.js";
import { initGuide, restartGuide } from "./ui/guide.js";
import { showLose } from "./ui/hud.js";
import { initHelp } from "./ui/help.js";
import { initPlanner } from "./ui/planner.js";
import { initLang } from "./ui/lang.js";

applyStatic(); // sayfa dili ve index.html sabit metinleri (İngilizce seçiliyse)

let timer=null, speed=1, paused=false, held=0; // held: açık bekletici pencere sayısı (olay kartı, GÖP masası, oyun sonu)

// Zaman ilk arazi alınana kadar işlemez: oyuncu haritayı incelerken gün ilerlemez
const waiting=()=>!Object.keys(S.sites).length;
function loop(){const stop=S.over||paused||held||waiting();clearInterval(timer);clock.ms=500/speed;clock.paused=stop;clock.at=performance.now();if(!stop)timer=setInterval(()=>{const t=performance.now();tick();renderMission();wp("oyun saati (sim + arayüz)",t);},500/speed);}
window.addEventListener("sebeke:land",loop);
window.addEventListener("sebeke:sell",loop);
// held bir sayaçtır: pencere sırası ve kazanma/kaybetme ekranı ayrı ayrı bekletebilir; biri kapanınca diğeri açıkken oyun sürmesin
window.addEventListener("sebeke:hold",()=>{held++;loop();});
window.addEventListener("sebeke:release",()=>{held=Math.max(0,held-1);loop();});
initSound(document.getElementById("soundBtn"));initAmbient();initGfxToggle(document.getElementById("gfxBtn"));initMapEngine(document.getElementById("mapBtn"));initLeagueUI(document.getElementById("leagueBtn"));initWeatherToggle(document.getElementById("wxBtn"));initMap3DUI();initLang(document.getElementById("langBtn"));
const pauseBtn=document.getElementById("pauseBtn"),speedBtns=[...document.querySelectorAll(".speedgrp [data-sp]")];
const ICON={pause:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor"/></svg>',
  play:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 2.2v11.6a.6.6 0 0 0 .9.5l9.2-5.8a.6.6 0 0 0 0-1L4.9 1.7a.6.6 0 0 0-.9.5z" fill="currentColor"/></svg>'};
function setPaused(v){paused=v;S.paused=v;if(v)save();pauseBtn.innerHTML=paused?ICON.play:ICON.pause;pauseBtn.setAttribute("aria-pressed",String(paused));pauseBtn.setAttribute("aria-label",paused?T("Devam et","Resume"):T("Duraklat","Pause"));loop();renderMission();}
// hız: üç ayrı düğme (1x, 3x, 8x); seçili olan basılı görünür (aria-pressed)
function setSpeed(v){speed=v;speedBtns.forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.sp===v)));loop();render();}
pauseBtn.onclick=()=>setPaused(!paused);pauseBtn.innerHTML=ICON.pause;
speedBtns.forEach(b=>b.onclick=()=>setSpeed(+b.dataset.sp));
document.getElementById("deskBtn").onclick=()=>openDesk(true);
if(new URLSearchParams(location.search).has("perf"))import("./ui/perfprobe.js").then(m=>m.initPerfProbe()); // ?perf=1: takılma ölçümü
// açılış koruması (index.html): sayfa 10 sn çalıştıysa ya da normal kapandıysa açılış başarılı sayılır
{const ok=()=>{try{localStorage.removeItem("sebeke-boot");}catch(e){}};setTimeout(ok,10000);addEventListener("pagehide",ok);
  if(window.__safeBoot)setTimeout(()=>toast(T("Güvenli açılış","Safe start"),window.__safeBoot>=2?T("Önceki açılışlar tamamlanamadı: düz harita açıldı, gerçek santraller ve potansiyel katmanları kapatıldı.","Previous starts did not complete: the flat map was opened and the real plants and potential layers were turned off.")
    :T("Önceki açılış tamamlanamadı: gerçek santraller ve potansiyel katmanları kapatıldı. Harita düğmelerinden yeniden açabilirsin.","The previous start did not complete: the real plants and potential layers were turned off. You can turn them back on with the map buttons.")),1500);}
// takvimin yanındaki "×3": dokununca açıklama açılır (fareyle üzerine gelmek telefonda olmadığı için)
{const b=document.getElementById("calX"),t=document.getElementById("calTip");
  const set=v=>{t.hidden=!v;document.getElementById("miniDate").setAttribute("aria-expanded",String(v));b.setAttribute("aria-expanded",String(v));};
  b.onclick=e=>{e.stopPropagation();set(t.hidden);};
  const date=document.getElementById("miniDate"),text=t.textContent;
  date.onclick=e=>{
    e.stopPropagation();t.textContent=document.getElementById("dayLbl").textContent+" · "+text;
    set(t.hidden);date.setAttribute("aria-expanded",String(!t.hidden));
  };
  document.addEventListener("click",e=>{if(!t.hidden&&!t.contains(e.target))set(false);});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")set(false);});}
// iflas ekranındaki "Yeni oyun" onay sormaz (sebeke:reset, detail.force) ve şirket profilini de siler (kurulum ekranı açılır)
async function reset(e){
  if(S.challenge){window.dispatchEvent(new CustomEvent("wattlas:planner",{detail:"career"}));return;}const force=e instanceof CustomEvent&&e.detail&&e.detail.force===true;
  const r=force?{ok:true,checked:true}:await confirmBox(T("Yeniden başla","Restart"),T("Oyundaki tüm ilerleme (para, sahalar, santraller, krediler, rozetler) silinsin mi? Bu işlem geri alınamaz. Şirket profilin (ad, şirket, renk, uzmanlık) da silinir ve kurulum ekranı yeniden açılır; profili tutmak istersen aşağıdaki kutunun işaretini kaldır.",
    "Delete all game progress (money, sites, plants, loans, badges)? This cannot be undone. Your company profile (name, company, colour, specialisation) is also deleted and the setup screen opens again; untick the box below to keep your profile."),
    T("Sil","Delete"),true,T("Şirket profilini de sil ve kurulum ekranını yeniden aç","Also delete the company profile and reopen the setup screen"),true);
  if(!r.ok)return;
  if(!replaceGame(fresh())){window.dispatchEvent(new Event("sebeke:saveerror"));return;}
  if(r.checked)try{localStorage.removeItem(PROFILE_KEY);}catch(err){}
  location.reload();}
document.getElementById("resetBtn").onclick=reset;
initSaveFile(document.getElementById("saveExport"),document.getElementById("saveImport"));initFeedback(document.getElementById("fbBtn"));
initCloudUI();initCloud();
// yerleşim alanları arka planda yüklenir; gelince seçili noktanın paneli yenilenir
loadUrban().then(ok=>{if(ok){clearSelCache();renderPanel();}});
document.getElementById("guideBtn").onclick=()=>{restartGuide();collapseSheet();};
registerSW(); // çevrimdışı önbellek (yalnızca derlenmiş sürüm)
window.addEventListener("sebeke:reset",reset);
// Klavye: boşluk duraklatır, 1/3/8 hız, Esc mobilde kartı küçültür
document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector("dialog[open]")||e.target.closest("input,textarea,select,[contenteditable]"))return;
  // odak bir düğmedeyken boşluk o düğmeye basar (tarayıcı davranışı); diğer kısayollar yine çalışır
  if(e.key===" "){if(e.target.closest("button,a"))return;e.preventDefault();setPaused(!paused);}
  else if(e.key==="1"||e.key==="3"||e.key==="8")setSpeed(+e.key);
  else if(e.key==="Escape"&&!document.body.classList.contains("view3d"))collapseSheet();
});
// mobilde görev açıklaması dokununca açılır/kapanır
const compact=matchMedia("(max-width:899.98px)");
function arrangeHeader(){
  const ticker=document.getElementById("ticker"),header=document.querySelector("main header");
  if(compact.matches)header.append(ticker);else header.after(ticker);
}
compact.addEventListener("change",arrangeHeader);arrangeHeader();
const mis=document.getElementById("mission");
mis.onkeydown=e=>{if(e.target===mis&&["Enter"," "].includes(e.key)){e.stopPropagation();e.preventDefault();mis.click();}};
mis.onclick=()=>mis.setAttribute("aria-expanded",String(mis.classList.toggle("open")));
// eğitim: ilk raporun açılması (Rapor sekmesine geçince ya da sekme açıkken gün kapanınca)
const repSeen=()=>{if(inTutorial()&&ob().repReady&&!ob().rep){ob().rep=1;checkMissions();save();}};
initFieldHud();
initSheet({onTab:t=>{if(t==="piyasa")drawChart();if(t==="rapor")repSeen();}});
window.addEventListener("sebeke:dayend",()=>{const r=document.querySelector('.tabp[data-tab="rapor"]');if(r&&!r.hidden&&(!matchMedia("(max-width:899.98px)").matches||document.getElementById("side").dataset.state!=="peek"))repSeen();renderMission();});
// eğitim: ilk proje için iyi bir yer seçildi (satın alınmamış nokta)
window.addEventListener("sebeke:select",()=>{if(inTutorial()&&!ob().pick&&!S.sel.id&&spotCheck(selSite()).ok){ob().pick=1;checkMissions();save();}});
window.addEventListener("resize",drawChart);

// ilk açılışta oyun, oyuncu şirketini kurduktan sonra başlar
window.addEventListener("sebeke:saveerror",()=>toast(T("Oyun kaydedilemedi","Game not saved"),T("Ayarlar’dan kaydını indir ve depolama alanını kontrol et.","Download a save from Settings and check your storage."),"neg save-error"));
window.addEventListener("pagehide",()=>save(true));
document.addEventListener("visibilitychange",()=>{if(document.hidden)save(true);});
setS(load());
if(S.mi==null){S.mi=0;skipDone();}
restoreTutorialStep();
initHelp();initInstall(document.getElementById("installBtn"));resumeDay();initPlanner();
renderMission();drawMap();renderPanel();renderLog();renderReport();render();initTicker();
initProfile(()=>{
  initMap();
  if(S.challenge?.result){window.dispatchEvent(new CustomEvent("wattlas:planner",{detail:"career"}));return;}
  if(S.over){showLose();return;}
  setPaused(!!S.paused);
  initGuide();resumeTender();resumeEvent();openDesk(false,true);initLeague();initFirstSale();
},offerProject);

async function openCities(o){
  try{
    // ?city=classic: ilk şehir sürümü (kayıtları ayrı anahtarda durur)
    if(o==="classic")(await import("./ui/campaign.js")).openCampaign();
    else await (await import("./ui/city/index.js")).openCity(o);
  }catch(error){
    console.error(error);
    toast(T("Şehirler yüklenemedi","Cities could not load"),T("Bağlantını kontrol et.","Check your connection."),"neg");
  }
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-city]");if(b)openCities(b.dataset.city?{chapter:b.dataset.city}:undefined);});
async function openStudio(o){
  try{await (await import("./ui/studio/index.js")).openStudio(o);}
  catch(error){console.error(error);toast(T("Stüdyo açılamadı","The studio could not open"),T("Bağlantını kontrol et.","Check your connection."),"neg");}
}
document.addEventListener("click",e=>{
  if(e.target.closest("[data-investment]"))window.open(import.meta.env.BASE_URL+"investment/?lang="+T("tr","en"),"_blank","noopener");
});
document.addEventListener("click",e=>{const b=e.target.closest("[data-studio]");if(b)openStudio({lat:b.dataset.lat,lon:b.dataset.lon,name:b.dataset.name,site:b.dataset.site,back:b});});
if(new URLSearchParams(location.search).has("studio"))openStudio();
{const p=new URLSearchParams(location.search),c=p.get("city");if(c)openCities(c==="classic"?c:c==="1"?{}:{chapter:c});}
