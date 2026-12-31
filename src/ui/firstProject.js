// İlk yatırım. Aynı arazi, izin, inşaat ve saat işlemlerini kullanır.
// Zamanlayıcı, pencere sırası tarafından durdurulur. Beklemelerde gerçek
// saatler ilerletilir. Kayıttan devam edilirken ödemeler tekrarlanmaz.
import { EN, LOC, T, setLang } from "../i18n.js";
import { S, save } from "../state.js";
import { BLOCK } from "../config.js";
import { getProfile, saveProfile } from "../profile.js";
import { describe } from "../world.js";
import { loadUrban } from "../urban.js";
import { slopeOf } from "../slope.js";
import { landCost, permitFee, allowed } from "../rules.js";
import { spotCheck, ob } from "../tutorial.js";
import { capexOf } from "../equipment.js";
import { buyLand, applyPermit, build } from "../actions.js";
import { tick } from "../sim.js";
import { checkMissions } from "../missions.js";
import { enqueue } from "./modal.js";
import { focusSite } from "./map.js";
import { collapseSheet, openSheet } from "./sheet.js";
import { render } from "./hud.js";
import { renderPanel } from "./panel.js";
import { sfx } from "./fx.js";
import { fieldArt } from "./district.js";
import { projectMap } from "./projectMap.js";
import "./project.css";

const projects={
  ges:{city:"Konya",name:T("Güneş","Solar"),cls:"solar",
    desc:T("Daha ucuz. Gündüz üretir.","Costs less. Generates by day."),
    points:[[38.1,32.6],[37.75,32.44],[38.03,32.36],[37.82,32.68],[37.68,32.44]],
    icon:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'},
  res:{city:"Balıkesir",name:T("Rüzgâr","Wind"),cls:"windy",
    desc:T("Geceleri de üretebilir.","Can also generate at night."),
    points:[[39.58,27.68],[39.72,27.76],[39.51,27.92],[39.65,28.08],[39.79,27.92]],
    icon:'<path d="M3 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M5 16h9a3 3 0 1 1-3 3"/>'}
};
const cash=x=>Math.round(x).toLocaleString(LOC)+" $";
const price=k=>capexOf(k,"std","T");
const svg=path=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${path}</svg>`;
const icon=p=>`<i class="${p.cls}">${svg(p.icon)}</i>`;
const row=(name,value,cls="")=>`<div class="row ${cls}"><span>${name}</span><strong>${value}</strong></div>`;
const intro=(title,desc)=>`<h2 tabindex="-1">${title}</h2><p>${desc}</p>`;
const button=(action,label)=>`<button class="cta" data-launch="${action}">${label}${svg('<path d="M4 12h16m-7-7 7 7-7 7"/>')}</button>`;
const link=(action,label)=>`<button class="back" data-launch="${action}">${label}</button>`;
const back=()=>link("back",T("Saha seçimine dön","Back to sites"));
const world=()=>button("world",T("Dünya haritasına geç","Explore the world"));
function option(k,choice){
  const p=projects[k];
  return `<button class="option" data-choice="${k}" aria-pressed="${k===choice}">
    ${icon(p)}<span><b>${p.city} · ${p.name}</b><em>${p.desc}</em></span></button>`;
}
function progress(step,title){
  return `<div class="top"><span class="eyebrow">${title||T("İlk projen","First project")+" · "+step+" / 3"}</span>
    <span class="steps" aria-hidden="true">${[1,2,3].map(i=>`<i class="${i<=step?"done":""}"></i>`).join("")}</span></div>`;
}

// Rakip sahaları her kayıtta değişir. Bir nokta doluysa aynı şehirdeki
// diğer adayları kontrol et. Satın almadan önce eğimi de doğrula.
async function findSite(k){
  await loadUrban();
  for(const [lat,lon] of projects[k].points){
    const t=describe(lat,lon);
    const check=spotCheck(t);
    if(!check.ok||!(k==="ges"?check.sun:check.wind))continue;
    await slopeOf(lat,lon);
    if(allowed(t).includes(k)&&spotCheck(t).ok)return t;
  }
  return null;
}

export function offerProject(dialog,start,custom){
  const existing=ob().project;
  if(S.challenge||S.over||ob().rep)return false;
  if(existing){
    if(!Object.hasOwn(projects,existing.k)||!Object.hasOwn(S.sites,existing.id)||!getProfile())return false;
  }else if(getProfile()||S.mi||S.dayNo!==1||Object.keys(S.sites).length||S.plants.length)return false;
  enqueue(done=>openProject(dialog,start,custom,done));
  return true;
}

function openProject(dialog,start,custom,done){
  let choice=ob().project?.k||"ges",busy=false;
  const site=()=>S.sites[ob().project?.id];
  const hasPlant=()=>S.plants.some(p=>p.t===ob().project?.id);
  const heading=dialog.getAttribute("aria-label");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  dialog.classList.add("launch");
  dialog.setAttribute("aria-label",T("İlk santralim","My first plant"));
  dialog.innerHTML=`<div class="wrap">
    <div class="mast">
      <div class="brand"><img width="32" height="32" alt="" src="${import.meta.env.BASE_URL}icons/logo-64.png">Wattlas<span class="tag">${T("İlk santralim","My first plant")}</span></div>
      <div class="budget">${T("Nakit","Cash")} <b id="projectCash"></b></div>
      <button class="language first-lang" data-launch="lang" aria-label="${T("Switch to English","Türkçeye geç")}">${T("EN","TR")}</button>
    </div>
    <div class="atlas">${projectMap()}<a class="investment-link" href="${import.meta.env.BASE_URL}investment/?lang=${EN?"en":"tr"}" target="_blank" rel="noopener">${T("Proje simülatörü","Project simulator")} ${svg('<path d="M6 18 18 6M6 6h12v12"/>')}</a><div class="choices"><div class="decision"></div></div></div>
  </div>`;
  const flow=dialog.querySelector(".decision"),atlas=dialog.querySelector(".atlas");
  const lang=dialog.querySelector(".language");
  const summary=()=>`<div class="summary">${icon(projects[choice])}<span><b>${projects[choice].city} · ${projects[choice].name}</b><em>${BLOCK} MW · ${T("Standart ekipman","Standard equipment")}</em></span></div>`;
  function clock(){
    dialog.querySelector("#projectCash").textContent=cash(S.money);
    const h=String(S.hour).padStart(2,"0");
    dialog.querySelector("#date").textContent=T(`Türkiye · ${S.dayNo}. gün`,`Türkiye · Day ${S.dayNo}`)+(ob().project?" · "+h+":00":"");
    atlas.classList.toggle("night",!!ob().project&&(S.hour<6||S.hour>=19));
  }
  function screen(step,html,focus=true){
    dialog.dataset.step=step;
    clock();
    lang.hidden=busy;
    for(const pin of dialog.querySelectorAll(".pin")){
      const active=pin.dataset.choice===choice;
      pin.hidden=step!=="pick"&&!active;
      pin.disabled=step!=="pick";
      pin.setAttribute("aria-pressed",String(active));
    }
    flow.innerHTML=html;
    if(focus)flow.querySelector("h2")?.focus({preventScroll:true});
  }
  function pick(focus=true){
    const p=projects[choice],t=describe(...p.points[0]);
    const total=landCost(t)+permitFee(t)+price(choice);
    screen("pick",progress(1)+intro(T("İlk sahanı seç","Choose your first site"),T(`${BLOCK} MW için güneş mi, rüzgâr mı?`,`Solar or wind for your first ${BLOCK} MW?`))+
      option("ges",choice)+option("res",choice)+
      `<div aria-live="polite">${row(T("Toplam yatırım","Total investment"),cash(total),"total")}
      ${row(T("Ödüller öncesi nakit","Cash before rewards"),cash(S.money-total))}</div>`+
      button("review",T(`${p.city} projesini incele`,`Review ${p.city} project`))+
      `<div class="routes"><button data-city aria-haspopup="dialog">${T("Şehir kur","Build a city")}</button>
       <button data-launch="free">${T("Serbest oyna","Free play")}</button>
       <button data-launch="custom">${T("Şirket ayarı","Company")}</button></div>`,focus);
  }
  function review(){
    const t=describe(...projects[choice].points[0]);
    screen("review",progress(2)+intro(T("Arazi ve izin","Land and permit"),
      T("Mühendis olarak başla. İzin için iki oyun günü otomatik ilerler. Görev ödülleri nakdine ayrıca eklenir.",
        "Start as an engineer. Two game days pass while your permit is reviewed. Mission rewards are extra."))+
      summary()+row(T("Arazi","Land"),cash(landCost(t)))+row(T("Çevre izni","Permit"),cash(permitFee(t)))+
      row(T("Şimdi ödenecek","Due now"),cash(landCost(t)+permitFee(t)),"total")+
      button("buy",T("Araziyi al ve izne başvur","Buy land and apply"))+back());
  }
  function createCompany(){
    if(!getProfile())saveProfile({name:T("Kurucu","Founder"),company:T("Ufuk Enerji","Horizon Energy"),color:"#1F9D74",spec:"eng",created:Date.now()});
  }
  function leave(action){
    const id=ob().project?.id;
    delete ob().project;
    dialog.removeEventListener("click",onClick);
    dialog.oncancel=null;
    dialog.close();
    dialog.classList.remove("launch");
    dialog.removeAttribute("data-step");
    dialog.setAttribute("aria-label",heading);
    dialog.replaceChildren();
    done();
    if(action==="custom"){custom();return;}
    createCompany();
    save();
    start();
    if(id){
      if(action==="site")focusSite(id);
      else{
        renderPanel();
        render(); // Rapor ve kâr görevleri henüz ödenmiş olabilir.
      }
      if(action==="report")openSheet("rapor");
      else if(action==="world")collapseSheet();
    }
  }
  function issue(message){
    busy=false;
    screen("blocked",intro(T("Projeyi kontrol et","Check your project"),message)+
      (ob().project?button("site",T("Sahaya git","Go to site")):button("back",T("Başka saha seç","Choose another site"))+link("free",T("Serbest oyna","Free play"))));
  }
  async function buy(){
    busy=true;
    screen("survey",progress(2)+intro(T("Saha inceleniyor","Checking the site"),T("Arazi eğimi ve yakın rakipler kontrol ediliyor.","Checking terrain and nearby competitors."))+summary());
    const t=await findSite(choice);
    if(!t||S.money<landCost(t)+permitFee(t)+price(choice)){
      issue(T("Uygun arazi bulunamadı. Diğer projeyi deneyebilirsin.","No suitable land found. Try the other project."));return;
    }
    createCompany();
    S.sel={lat:t.lat,lon:t.lon,id:null};
    buyLand();
    if(!S.sel.id){issue(T("Arazi satın alınamadı.","Land purchase failed."));return;}
    ob().project={id:S.sel.id,k:choice};
    applyPermit(S.sel.id);
    resume();
  }
  // Saatleri küçük paketler halinde oynat. Görüşmeler ve gerçek piyasa
  // simülasyonu aynı kalır. Tamamlanan bir saati yeniden oynatma.
  function advance(title,finished,limit){
    busy=true;
    screen("progress",progress(site().permit==="pending"?2:3)+intro(title,T("Zaman hızlandırıldı.","Time is moving faster."))+summary()+
      `<progress class="clock-progress" aria-label="${title}" max="${limit}" value="0"></progress>`);
    let elapsed=0;
    function run(){
      for(let i=0;i<4&&elapsed<limit&&!finished()&&!S.over;i++){
        tick({paint:false});
        elapsed++;
      }
      clock();
      flow.querySelector("progress").value=elapsed;
      if(finished()){
        render();
        save();
        resume();
      }else if(elapsed>=limit||S.over){
        issue(T("Henüz sonuç yok. Haritada takibe devam edebilirsin.","No result yet. Continue monitoring on the map."));
      }else setTimeout(run,reduced.matches?0:120);
    }
    setTimeout(run,reduced.matches?0:160);
  }
  function resume(){
    busy=false;
    const o=ob(),p=o.project,t=site();
    if(t.permit==="pending"){
      advance(T("İzin inceleniyor","Permit under review"),()=>t.permit!=="pending",48);
    }else if(t.permit!=="ok"){
      issue(T("İzin durumunu saha panelinden incele.","Check your permit in the site panel."));
    }else if(!hasPlant()){
      const cost=price(choice);
      screen("build",progress(3)+intro(T("İznin çıktı!","Permit approved!"),
        T("Santrali kurduğunda ilk satışa kadar zaman hızlanır. Ürettiğin elektrik otomatik satılır.",
          "Time speeds up until your first sale. Electricity sells automatically."))+
        summary()+row(T("Kurulum maliyeti","Build cost"),cash(cost))+
        row(T("Kurulum sonrası nakit","Cash after build"),cash(S.money-cost),"total")+
        button("build",T(projects[choice].name+" santralini kur","Build "+projects[choice].name.toLowerCase()+" plant"))+
        link("site",T("Ekipmanı kendim seçeyim","Choose equipment myself")));
    }else if(!o.sale){
      advance(T("İlk üretim bekleniyor","Waiting for generation"),()=>o.sale,72);
    }else if(!p.report){
      const f=o.first;
      if(!o.card){o.card=1;save();sfx("win");}
      screen("sale",progress(3,T("İlk satış","First sale"))+intro(T("İlk elektriğini sattın!","Your first sale!"),
        T(`${projects[choice].city} santralin ilk satış saatinde ${Number(f.mwh).toLocaleString(LOC)} MWh üretti.`,
          `Your ${projects[choice].city} plant generated ${Number(f.mwh).toLocaleString(LOC)} MWh in its first sale hour.`))+
        `<div class="earn">+${cash(f.rev)}</div><p>${T("İlk saatin satış geliri","First hour’s sales")}</p>`+
        row(T("Satış saati","Hour of sale"),'<span class="sale-hour"></span>')+
        row(T("Birim fiyat","Unit price"),cash(f.price)+"/MWh")+
        row(T("Kasandaki nakit","Available cash"),cash(S.money),"total")+
        button("day",T("Gün sonu raporuna geç","Go to day-end report")));
      flow.querySelector(".sale-hour").textContent=String(Number(f.h)).padStart(2,"0")+":00 · "+f.wx;
    }else if(!o.repReady){
      advance(T("Gün tamamlanıyor","Finishing the day"),()=>o.repReady,24);
    }else{
      const last=S.last;
      const other=last.net-last.R[choice]-(last.fit||0)+last.opex;
      screen("report",progress(3,T("Günlük rapor","Day report"))+
        intro(T("Üretimde ilk günün","First day in operation"),T("Elektrik satışına ek olarak ilk santraline alım garantisi uygulanır.","Your first plant also receives a guaranteed minimum price."))+
        row(T("Üretim","Generation"),Number(last.E[choice]).toLocaleString(LOC,{maximumFractionDigits:2})+" MWh")+
        row(T("Satış geliri","Sales"),cash(last.R[choice]))+
        row(T("Alım garantisi farkı","Tariff top-up"),cash(last.fit||0))+
        row(T("İşletme gideri","Operating costs"),cash(last.opex))+
        (Math.abs(other)>=.5?row(T("Diğer hareketler","Other changes"),cash(other)):"")+
        row(T("Net sonuç","Net income"),cash(last.net),"total")+
        world()+link("report",T("Ayrıntılı raporu aç","Show full report")));
    }
  }
  function onClick(event){
    const b=event.target.closest("button");
    if(busy||!b||b.disabled)return;
    if(b.dataset.choice){
      choice=b.dataset.choice;
      pick(false);
      if(!b.isConnected)flow.querySelector('.option[aria-pressed="true"]').focus({preventScroll:true});
      return;
    }
    const action=b.dataset.launch;
    switch(action){
      case "lang":{
        const lang=EN?"tr":"en",url=new URL(location.href);
        setLang(lang);url.searchParams.set("lang",lang);location.replace(url.href);
        break;
      }
      case "review":review();break;
      case "back":pick();break;
      case "buy":buy();break;
      case "build":{
        const id=ob().project.id;
        if(site().permit!=="ok"||hasPlant())return;
        ob().tech=1;
        build(id,choice);
        if(!hasPlant()){issue(T("Kurulum için saha koşullarını incele.","Review site conditions before building."));return;}
        const pin=dialog.querySelector('.pin[aria-pressed="true"]');
        if(pin&&!reduced.matches){
          pin.classList.add("building");
          pin.querySelector(".flag").outerHTML=fieldArt(choice,0);
          pin.querySelector(".flag").setAttribute("viewBox","42 140 210 175");
          // Only hold the presentation. The purchase has already been saved.
          busy=true;
          screen("progress",progress(3)+intro(T("Santralin kuruluyor","Building your plant"),
            T("Üniteler yerleştiriliyor. Sırada ilk elektrik satışın var.","Installing equipment. Your first electricity sale is next."))+
            summary()+row(T("Kalan nakit","Cash left"),cash(S.money),"total"));
          setTimeout(()=>{pin.classList.remove("building");resume();},2400);
        }else resume();
        break;
      }
      case "day":ob().project.report=true;save();resume();break;
      case "report":case "world":
        // Haritayı ilk kez incelerken yeni gün ve olay kartları beklesin.
        if(ob().repReady){ob().rep=1;checkMissions();S.paused=true;}
        leave(action);break;
      case "custom":case "free":case "site":leave(action);break;
    }
  }
  dialog.oncancel=e=>{e.preventDefault();if(!busy&&dialog.dataset.step==="review")pick();};
  dialog.addEventListener("click",onClick);
  if(ob().project)resume();else pick(false);
  dialog.showModal();
  flow.querySelector("h2").focus({preventScroll:true});
}
