import {T} from "../i18n.js";
import {W,H,HUB,price,cities,area,adjacent,start,route,quote,build,undo,survey,advance,forecast,auction,crisis,fee,goals} from "../cityGame.js";
import {icon,illustration,selection} from "./cityArt.js";
import "./campaign.css";

const key="wattlas-city-v1";
const labels={
  road:T("Yol","Road"),wire:T("Hat","Grid"),home:T("Ev","Home"),
  works:T("Atölye","Works"),wind:T("Türbin","Wind"),clear:T("Yık","Clear")
};
const tips={
  road:T("Merkezden başlayıp parmağınla yol çiz. Her kare 2 $.","Drag from HQ to build a road. Each tile costs $2."),
  wire:T("Yolun üstüne de hat çizebilirsin. Her kare 1 $.","Draw a line, even on roads. Each tile costs $1."),
  home:T("Yol ve hatta bitişik ev kur. 1 MW ile 100 kişi taşınır.","Place next to road and grid. 1 MW serves 100 people."),
  works:T("Yol ve hatta bitişik atölye kur. 2 MW ile günde 10 $ kazan.","Place by road and grid. Earn $10 a day for 2 MW."),
  wind:T("Yol ve hatta bitişik türbin kur. Şebekeye 4 MW ekler.","Place next to road and grid to add 4 MW."),
  clear:T("Bir kareyi tamamen boşaltır. Bu turda geri alabilirsin.","Clear the entire tile. You can undo this turn.")
};
const errors={
  locked:T("Bu bölgenin ihalesini önce kazanmalısın.","Win the district auction first."),
  hub:T("Şirket merkezi taşınamaz.","Headquarters cannot be moved."),
  water:T("Suya inşaat yapılamaz.","You can't build on water."),
  occupied:T("Burada bir yapı var. Önce boş bir kare seç.","Already built. Choose an empty tile."),
  cash:T("Nakit yetersiz. Gelir için günü bitir.","Insufficient cash. End the day to collect income."),
  empty:T("Bu kare zaten boş.","This tile is empty."),
  blocked:T("Önce günün kararını ver.","Resolve today's event first.")
};
const companies=[T("Sen","You"),"Bora","Orion"];
const stars=n=>`<span class="ct-stars" aria-label="${n}/3">${[1,2,3].map(i=>`<i class="${i<=n?"lit":""}">${icon("star",22)}</i>`).join("")}</span>`;
const btn=(id,text,style="",disabled=false)=>`<button type="button" data-cmd="${id}" class="${style}" ${disabled?"disabled":""}>${text}</button>`;
const smallBtn=(id,mark,label)=>`<button data-cmd="${id}" aria-label="${label}" title="${label}">${icon(mark)}</button>`;
const dayLabel=n=>T(n+". gün","Day "+n);
const cash=n=>T(n+" $","$"+n);
const instructions=T("Şehir kur","Build a city");

function valid(s,level){
  const c=cities[level];
  const money=v=>Number.isSafeInteger(v)&&v>=0&&v<100000;
  const board=a=>Array.isArray(a)&&a.length===W*H&&a.every((v,i)=>i===HUB?v===32:[0,1,2,3,4,8,16].includes(v));
  return s&&s.level===level&&money(s.day)&&s.day>0&&s.day<=c.days&&money(s.seed)&&money(s.outage)&&
    money(s.cash)&&board(s.cells)&&[null,"auction","crisis"].includes(s.event)&&
    (!s.result||[0,1,2,3].includes(s.result.stars))&&(s.event!=="auction"||[1,2].includes(s.district))&&
    Array.isArray(s.history)&&s.history.every(h=>money(h.cash)&&board(h.cells))&&
    Array.isArray(s.rivals)&&s.rivals.length===2&&s.rivals.every(money)&&
    Array.isArray(s.owners)&&s.owners.length===3&&s.owners.every(n=>[-1,0,1,2].includes(n))&&
    (!s.last||([1,2].includes(s.last.district)&&[0,1,2].includes(s.last.winner)&&
      Array.isArray(s.last.bids)&&s.last.bids.length===3&&s.last.bids.every(money)));
}
function read(){
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved&&cities[saved.level]&&Number.isInteger(saved.level)&&
      cities.every((_,i)=>[0,1,2,3].includes(saved.best[i])&&(!saved.games[i]||valid(saved.games[i],i))))return saved;
  }catch{}
  return {level:0,games:[null,null,null],best:[0,0,0]};
}

export function openCampaign(){
  if(document.getElementById("cityCampaign"))return;
  const book=read();
  let s=book.games[book.level]||start(book.level),tool="road",stats=survey(s),c=cities[s.level];
  let drag=null,cursor=25,dialogKind="",bid=0,returnFocus,failed=false;
  const root=document.createElement("dialog");
  root.id="cityCampaign";
  root.setAttribute("aria-label",instructions);
  const q=selector=>root.querySelector(selector);
  root.innerHTML=`<div class="ct-shell">
    <div class="ct-top">
      <div class="ct-brand"><img alt="" src="${import.meta.env.BASE_URL}icons/logo-64.png" width="34" height="34">Wattlas</div>
      ${btn("levels",icon("map",18)+T("Bölümler","Chapters"))}
      ${smallBtn("districts","flag",T("Bölgeler","Districts"))}
      ${smallBtn("help","help",T("Nasıl oynanır?","How to play"))}
      ${smallBtn("close","close",T("Kaydet ve çık","Save and exit"))}
    </div>
    <div class="ct-layout">
      <div class="ct-title"></div>
      <div class="ct-resources"></div>
      <div class="ct-map">
        <svg id="cityBoard" viewBox="0 0 800 700" role="application" tabindex="0" aria-label="${T("Şehir haritası. Oklarla gez, Enter ile kur.","City map. Move with arrows, press Enter to build.")}">
          <g id="cityArt"></g><g id="cityPreview"></g>
        </svg>
        <div class="ct-flags"></div>
      </div>
      <div class="ct-trophy" hidden></div>
      <div class="ct-panel">
        <div class="ct-hint" role="status"></div>
        <div class="ct-tools">${Object.keys(price).map(k=>`<button data-tool="${k}">${icon(k,24)}<strong>${labels[k]}</strong><span>${price[k]?cash(price[k]):T("Ücretsiz","Free")}</span></button>`).join("")}</div>
        <div class="ct-end">${smallBtn("undo","undo",T("Geri al","Undo"))}${btn("end","","ct-primary")}</div>
      </div>
      <div class="ct-storage" role="alert" hidden>${T("Cihaza kaydedilemedi. İlerlemen bu oturumla sınırlı.","Unable to save. Progress is limited to this session.")}</div>
    </div>
  </div><dialog class="ct-card" aria-labelledby="ct-heading"></dialog>`;
  const board=q("#cityBoard"),card=q(".ct-card");
  document.body.append(root);
  root.showModal();
  window.dispatchEvent(new CustomEvent("sebeke:hold"));
  root.onclose=()=>{
    window.dispatchEvent(new CustomEvent("sebeke:release"));
    root.remove();
  };
  root.oncancel=e=>{if(e.target===root&&drag){e.preventDefault();cancelStroke();}};
  function save(){
    book.level=s.level;
    book.games[s.level]=s;
    book.best[s.level]=Math.max(book.best[s.level],s.result?.stars||0);
    try{localStorage.setItem(key,JSON.stringify(book));failed=false;}catch{failed=true;}
    q(".ct-storage").hidden=!failed;
  }

  function mission(){
    const parts=[
      [stats.people,c.people,T("kişi","people")],
      [stats.expansions,c.expansions,T("yeni bölge","new districts")],
      [stats.industry,c.industry,T("atölye","works")]
    ];
    return parts.filter(([,n])=>n).map(([n,target,name])=>`<span class="${n>=target?"done":""}">${n}/${target} ${name}</span>`).join("");
  }
  function hint(message="",bad=false){
    if(!message){
      if(goalReady())message=T("Hedef tamam. Ödülünü almak için günü bitir.","Objectives met. End the day to claim your stars.");
      else if(goals(s,stats))message=T(`Hedefler tamam. ${c.crises.at(-1)}. gündeki krizi de atlat.`,`Goals met. Weather the crisis on day ${c.crises.at(-1)}.`);
      else if(tool==="road"&&stats.roads.size===1)message=T("Şimşekli merkezden sağa doğru üç kare yol çiz.","Drag three road tiles right from the lightning symbol.");
      else if(tool==="road"&&stats.wires.size===1)message=T("Şimdi Hat’ı seç ve merkezden yola elektrik çek.","Now choose Grid and draw from HQ along the road.");
      else if(tool==="wire"&&!stats.people&&stats.wires.size>1)message=T("Ev’i seç. Yol ve hattın yanındaki boş kareye dokun.","Choose Home and tap an empty tile beside road and grid.");
      else if(s.day===1&&stats.people&&tool==="home")message=T("Ev başına günde 4 $. Günü bitirince ilk ihale açılır.","Each home earns $4 daily. End the day for your first auction.");
      else if(tool==="home"&&stats.ready.size)message=T("Artı işaretli arsalar yola ve elektriğe bağlı. Her ev 1 MW tüketir.","Plus signs mark serviced plots. A home uses 1 MW.");
      else message=tips[tool];
    }
    q(".ct-hint").classList.toggle("bad",bad);
    q(".ct-hint").textContent=message;
  }
  function goalReady(){return goals(s,stats)&&s.day>=c.crises.at(-1);}
  function paint(){
    q("#cityArt").innerHTML=illustration(s,stats,s.result?null:tool);
    q("#cityPreview").replaceChildren();
    root.querySelectorAll("[data-tool]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tool===tool)));
  }
  function render(message="",bad=false){
    c=cities[s.level];stats=survey(s);
    save();
    q(".ct-title").innerHTML=`<div><h2>${c.name}</h2>
      ${btn("goals",icon("day",16)+dayLabel(s.day)+" / "+c.days,"ct-day")}</div>
      <div class="ct-objectives">${mission()}</div>`;
    q(".ct-resources").innerHTML=`<span>${icon("coins")}${cash(s.cash)}</span>
      <span class="${stats.demand>stats.mw?"ct-short":""}">${icon("wire")}${stats.demand}/${stats.mw} MW${s.outage?" · −3":""}</span>
      <span>${icon("people")}${stats.people}</span>`;
    q(".ct-flags").innerHTML=c.areas.map((name,i)=>`<button data-cmd="districts" data-owner="${s.owners[i]}">${icon(s.owners[i]===-1?"lock":"flag",14)}${name}</button>`).join("");
    q('[data-cmd="undo"]').disabled=!s.history.length;
    q('[data-cmd="end"]').innerHTML=`${goalReady()?T("Bölümü bitir","Complete"):T("Günü bitir","End day")} <b>+${cash(stats.income)}</b>${icon("next")}`;
    q(".ct-panel").hidden=!!s.result;
    q(".ct-trophy").hidden=!s.result;
    if(s.result)q(".ct-trophy").innerHTML=stars(s.result.stars)+btn("result",T("Bölüm sonucu","Chapter results")+icon("next"),"ct-primary");
    paint();hint(message,bad);
    if(s.event||s.result)popup(s.event||"result");
  }
const line=(a,b)=>`<div class="ct-line"><span>${a}</span><strong>${b}</strong></div>`;
  const p=text=>`<p>${text}</p>`;
  const targets=()=>`<div class="ct-objectives">${mission()}</div>`+
    p(T(`${c.crises.at(-1)}. günden itibaren hedefleri karşılayarak günü bitir. Yeni bir bölgede en az bir eve yol ve elektrik götür.`,
      `Meet the goals at day end from day ${c.crises.at(-1)} onward. Connect a home in each required new district.`))+
    line(T("Bölümü bitir","Finish chapter"),stars(1))+
    line(T("En geç "+(c.days-2)+". gün","By day "+(c.days-2)),T("+1 yıldız","+1 star"))+
    line(T("Kapanışta nakit","Closing cash"),cash(c.reserve)+" · "+T("+1 yıldız","+1 star"));
  const controls=()=>c.areas.map((a,i)=>line(a,companies[s.owners[i]]||T("İhalede","Open"))).join("");
  const bids=()=>s.last?companies.map((a,i)=>line(a,cash(s.last.bids[i]))).join(""):"";
  function popup(kind){
    dialogKind=kind;
    let title="",body="",mark="map";
    const back=btn("back",T("Haritaya dön","Back to map"),"ct-primary");
    const exit=btn("close",T("Kaydet ve çık","Save and exit"),"ct-quiet");
    switch(kind){
      case "auction":{
        const d=s.district,prev=s.owners[d];
        title=c.areas[d]+T(" ihalesi"," tender");mark="gavel";
        const ranges=forecast(s),ceiling=Math.min(s.cash,Math.max(...ranges.map(v=>v.high))+1);
        bid=Math.round(ceiling*.8);
        body=p(T("En yüksek teklif araziyi ve günlük 4 $ geliri kazanır. Sadece kazanan öder. Beraberlik rakibe gider.","Highest bidder gets the land and $4 daily. Only the winner pays. Rivals win ties."))+
          (prev>0?line(T("Mevcut şirket","Incumbent"),companies[prev]):"")+
          ranges.map(({low,high},i)=>line(companies[i+1]+T(" · tahmin"," · estimate"),cash(low)+" – "+cash(high))).join("")+
          `<label for="ct-bid">${line(T("Teklifin","Your bid"),'<output id="ct-amount">'+cash(bid)+'</output>')}</label>
          <input type="range" id="ct-bid" min="0" max="${ceiling}" value="${bid}">
          <div class="ct-ticks"><span>0</span><span>${cash(ceiling)}</span></div>
          <p id="ct-balance">${balance()}</p>`+
          btn("bid",T("Teklif ver","Submit bid"),"ct-primary",!bid)+btn("pass",T("Bu ihaleyi geç","Pass"),"ct-quiet")+exit;
        break;
      }
      case "sold":{
        const {winner,district}=s.last;
        mark="flag";
        title=winner?companies[winner]+T(" kazandı"," won"):c.areas[district]+T(" artık senin"," is yours");
        body=p(winner?T("Nakit senden kesilmedi. Bölge sonraki ihalelerde tekrar açılabilir.","You kept your cash. The district can come up again."):
          T("Sınırı geç, yol ve hat döşe. Bu bölgede bir evi aydınlat.","Build across the border and light up your first home here."))+bids()+back;
        break;
      }
      case "crisis":{
        title=[T("Toz fırtınası","Dust storm"),T("Kıyı fırtınası","Coastal storm"),T("Buzlanan hatlar","Frozen lines")][s.level];
        mark="warn";
        const reduced=survey({...s,outage:2});
        body=p(T("Şebeke hasar gördü. Acil bakım yaptır veya iki gün boyunca 3 MW daha az güçle idare et. Evler öncelikli.","Repair grid damage now or lose 3 MW for two days. Homes receive power first."))+
          line(T("Bakım olmazsa","Without repairs"),stats.mw+" → "+reduced.mw+" MW")+
          line(T("Hizmet alan nüfus","People served"),stats.people+" → "+reduced.people)+
          line(T("Günlük gelir","Daily income"),cash(stats.income)+" → "+cash(reduced.income))+
          line(T("Nakit","Cash"),cash(s.cash))+
          btn("repair",T("Acil bakım","Emergency repair")+" · "+cash(fee(s)),"ct-primary",s.cash<fee(s))+
          btn("wait",T("İki gün bekle · Ücretsiz","Wait two days · Free"))+exit;
        break;
      }
      case "result":{
        const n=s.result.stars;
        mark=n?"star":"day";
        title=n?c.name+T(" ışıl ışıl"," lights up"):T("Süre doldu","Time is up");
        body=`<div class="ct-score">${stars(n)}</div><div class="ct-objectives">${mission()}</div>`+
          line(dayLabel(s.day)+" / "+c.days,cash(s.cash))+
          (n?p(T(`Ek yıldızlar için en geç ${c.days-2}. günde bitir ve kasada ${cash(c.reserve)} bırak.`,
            `Extra stars for finishing by day ${c.days-2} and keeping ${cash(c.reserve)} in reserve.`)):
            p(T("Güne daha çok gelirle başlamak için evleri önce kur. İhaleye para ayır.","Build homes early to earn more each day. Reserve cash for auctions.")))+
          btn("inspect",T("Şehrime bak","View city"))+
          (n&&s.level<cities.length-1?btn("level-"+(s.level+1),cities[s.level+1].name+icon("next"),"ct-primary"):"")+
          btn("restart",T("Yeniden oyna","Play again"),n?"":"ct-primary")+
          btn("levels",T("Tüm bölümler","All chapters"))+exit;
        break;
      }
      case "levels":{
        title=T("Şehirler","Cities");
        body=cities.map((city,i)=>{
          const locked=i>0&&!book.best[i-1];
          return btn("level-"+i,`<span>${i+1} · ${city.name}<small>${city.people} ${T("kişi","people")} · ${city.days} ${T("gün","days")}</small></span>${locked?icon("lock"):stars(book.best[i])}`,"ct-chapter",locked);
        }).join("")+p(T("Bir yıldızla sıradaki şehri aç. Her şehrin burada ayrı bir kaydı var.","Earn one star to unlock the next city. Each city has its own local save."))+
          btn("restart",c.name+T(" bölümünü sıfırla"," · restart"))+back+exit;
        break;
      }
      case "restart":
        title=T("Baştan başla?","Restart chapter?");
        body=p(T(c.name+" için mevcut şehrin silinecek. Kazandığın yıldızlar korunur.","Your current "+c.name+" board will be cleared. You keep your stars."))+
          btn("confirm",T("Baştan başla","Restart"),"ct-primary")+btn("back",T("Vazgeç","Cancel"));break;
      case "districts":
        title=T("Bölge hâkimiyeti","District control");mark="flag";
        body=controls()+p(T("İlk ihaleler 2. ve 4. günde. Kaybettiğin bölgeleri sonraki ihale günlerinde geri alabilirsin. Rakipler de kazandıkları bölgelerden gelir alır.","Auctions start on days 2 and 4. You can recapture lost districts in later auctions. Rivals earn income on their districts too."))+
          (s.last?`<h3>${T("Son ihale","Last auction")} · ${c.areas[s.last.district]}</h3>`+bids():"")+back;
        break;
      case "goals":
        title=T("Bölüm hedefleri","Chapter goals");mark="star";
        body=targets()+line(T("Kriz günleri","Crisis days"),c.crises.join(", "))+back;break;
      default:
        title=T("Şehrini aydınlat","Light up the city");mark="wire";
        body=p(T("Şimşekten başlayıp yol çiz. Hat’ı seçip aynı yoldan elektrik çek. İkisine de komşu bir ev kur. Köşegenler sayılmaz.","Draw a road out of HQ. Choose Grid and retrace the road. Build a home next to both. Diagonals do not count."))+
          line(T("Ev · 100 kişi","Home · 100 people"),"1 MW · +"+cash(4))+
          line(T("Atölye","Workshop"),"2 MW · +"+cash(10))+line(T("Türbin","Turbine"),"+4 MW")+
          p(T("Gelir gece toplanır. Kırmızı işaret eksik bağlantıyı gösterir. Elektrik yetmezse türbin kur. Gün bitene kadar son 20 hamleni geri alabilirsin.","Income arrives at day end. Red markers show missing services. Build a turbine for more power. Undo your last 20 moves during the day."))+
          targets()+back;
    }
    if(!card.open)returnFocus=document.activeElement;
    card.innerHTML=`<div class="ct-kicker">${icon(mark)} ${c.name} · ${dayLabel(s.day)}</div><h2 id="ct-heading" tabindex="-1">${title}</h2>${body}`;
    if(!card.open)card.showModal();
    q("#ct-heading").focus({preventScroll:true});
    card.scrollTop=0;
  }
  function balance(){return T("Kazanırsan kalan nakit ","Cash after winning ")+cash(s.cash-bid);}
  card.oninput=e=>{
    if(e.target.id!=="ct-bid")return;
    bid=Number(e.target.value);
    q("#ct-amount").textContent=cash(bid);
    q("#ct-balance").textContent=balance();
    q('[data-cmd="bid"]').disabled=!bid;
  };
  function backToMap(){
    if(s.event){popup(s.event);return;}
    card.close();dialogKind="";
    (returnFocus?.isConnected?returnFocus:board).focus({preventScroll:true});
  }
  card.oncancel=e=>{
    e.preventDefault();e.stopPropagation();
    if(dialogKind===s.event||dialogKind==="result"){card.close();root.close();}
    else backToMap();
  };
function changeLevel(level,reset=false){
    if(!cities[level]||level>0&&!book.best[level-1])return;
    s=(!reset&&book.games[level])||start(level);
    tool="road";cursor=25;
    card.close();dialogKind="";
    render();
  }
  // çizimin hemen ardından gelen hızlı dokunuşta tarayıcı click üretmeyebiliyor: araç basılır basılmaz seçilir
  root.addEventListener("pointerdown",e=>{
    const button=e.target.closest("[data-tool]");
    if(!button||button.disabled||drag)return;
    tool=button.dataset.tool;paint();hint();
  });
  root.onclick=e=>{
    const button=e.target.closest("button");
    if(!button||button.disabled||drag)return;
    if(button.dataset.tool){
      tool=button.dataset.tool;
      paint();hint();return;
    }
    const id=button.dataset.cmd;
    if(id.startsWith("level-"))return changeLevel(Number(id.split("-")[1]));
    switch(id){
      case "close":if(card.open)card.close();root.close();break;
      case "back":case "inspect":backToMap();break;
      case "confirm":changeLevel(s.level,true);break;
      case "end":{
        const earned=stats.income;s=advance(s);
        render(T("Yeni gün. Dün kazandığın ","A new day. Yesterday you earned ")+cash(earned)+".");break;
      }
      case "bid":case "pass":
        s=auction(s,id==="pass"?0:bid);render();popup("sold");break;
      case "repair":case "wait":
        s=crisis(s,id==="repair");backToMap();
        render(s.outage?T("İki gün boyunca üretim 3 MW azaldı.","Power reduced by 3 MW for two days."):T("Şebeke onarıldı.","The grid is repaired."));break;
      case "undo":s=undo(s);render(T("Son işlem geri alındı.","Last action undone."));break;
      default:popup(id);
    }
  };
  function commit(path){
    const cost=quote(s,tool,path),i=path.at(-1);
    if(cost.error){hint(errors[cost.error],true);return;}
    const prev=stats.people;
    s=build(s,tool,path);
    const t=survey(s),problem=t.issues[i];
    const advice={
      road:T("Merkeze bağlı bir yolun yanına kur.","Build next to a road connected to HQ."),
      wire:T("Binaya merkezden elektrik hattı çek.","Bring a power line from HQ to this building."),
      power:T("Güç yetmiyor. Bir türbin daha kur.","Out of power. Add a turbine.")
    };
    const grown=t.people>prev;
    let note=advice[problem];
    if(!note&&grown)note=T(`${t.people-prev} kişi taşındı. Günlük gelir ${cash(t.income)}.`,`${t.people-prev} moved in. Daily income is ${cash(t.income)}.`);
    if(!note&&tool==="clear")note=T("Kare boşaltıldı.","Tile cleared.");
    if(!note&&tool==="works")note=T("Atölye açıldı. Günlük gelir +10 $.","Workshop opened. Daily income +$10.");
    if(!note&&tool==="wind")note=T("Türbin devrede. Kapasite +4 MW.","Turbine online. Capacity +4 MW.");
    if(!note&&((tool==="road"&&t.roads.size===1)||(tool==="wire"&&t.wires.size===1)))note=T("Bu hattı şimşekli merkeze bağla.","Connect this route to HQ.");
    render(note,!!problem);
    if(grown&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      const badge=q(".ct-resources span:last-child");
      badge.animate([{transform:"scale(1.22)",color:"#ffd360"},{transform:"scale(1)"}],{duration:490});
    }
  }
  function hit(e){
    const b=board.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*W/b.width),y=Math.floor((e.clientY-b.top)*H/b.height);
    return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1;
  }
  function preview(){
    const path=drag.path,info=quote(s,tool,path);
    q("#cityPreview").innerHTML=selection(path,!!info.error);
    hint(info.error?errors[info.error]:labels[tool]+" · "+cash(info.cost)+" · "+c.areas[area(path.at(-1))],!!info.error);
  }
  function cancelStroke(){
    if(!drag)return;
    drag=null;
    q("#cityPreview").replaceChildren();hint();
  }
  function extend(e){
    const i=hit(e);
    if(i<0||i===drag.path.at(-1))return;
    drag.path=tool==="road"||tool==="wire"?route(drag.path,i):[i];
    preview();
  }
  board.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||drag||s.event||s.result)return;
    const i=hit(e);if(i<0)return;
    e.preventDefault();board.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,path:[i]};
    preview();
  };
  board.onpointermove=e=>{if(drag?.id===e.pointerId)extend(e);};
  board.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(hit(e)<0)return cancelStroke();
    extend(e);
    const path=drag.path;
    cancelStroke();commit(path);
  };
  board.onpointercancel=board.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancelStroke();};
  function focusTile(){
    if(s.result)return;
    q("#cityPreview").innerHTML=selection([cursor],false);
    hint(c.areas[area(cursor)]+" · "+String.fromCharCode(65+cursor%W)+(1+Math.floor(cursor/W))+" · "+labels[tool]);
  }
  board.onfocus=focusTile;
  board.onblur=()=>{if(!drag)q("#cityPreview").replaceChildren();};
  board.onkeydown=e=>{
    if(drag||s.result)return;
    const k=["ArrowUp","ArrowRight","ArrowDown","ArrowLeft"].indexOf(e.key);
    if(k>=0){
      e.preventDefault();
      const n=adjacent(cursor)[k];
      if(n>=0)cursor=n;
      focusTile();
    }else if(e.key==="Enter"||e.key===" "){
      e.preventDefault();commit([cursor]);
      q("#cityPreview").innerHTML=selection([cursor],false);
    }
  };
  render();
}
