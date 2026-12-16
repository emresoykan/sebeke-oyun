// --- Grafik ve göstergeler ---
import { LOC, T, dec } from "../i18n.js";
import { wp } from "../perfmark.js";
import { GOAL, MILESTONES, REG, MARKETS, BANKRUPT_DAYS, H2, PROD, GELIR_K, priceCap } from "../config.js";
import { dayType } from "../daytype.js";
import { S, D, save, selSite } from "../state.js";
import { clamp, shape, fmt$, fmtP, cssv } from "../utils.js";
import { netWorth, dayNet } from "../sim.js";
import { updateButtons } from "./panel.js";
import { setGameClock } from "./map.js";
import { CAL, fmtDate, seasonOf } from "../calendar.js";
import { hasRenew } from "../market.js";
import { renderFin, renderLoans } from "./finview.js";
import { proOn, inTutorial } from "../tutorial.js";
import { deskName, gopOnly, mktOn } from "../country.js";
import { enqueue, onClosed } from "./modal.js";

function skyColor(h){const st=[[0,"#1B2A4A"],[5,"#2A3A63"],[7,"#E59A6B"],[9,"#7FB3D9"],[13,"#9CCAE9"],[17,"#6E9CC9"],[19,"#D9845F"],[21,"#2D3B66"],[24,"#1B2A4A"]];
  let a=st[0],b=st[st.length-1];for(let i=0;i<st.length-1;i++)if(h>=st[i][0]&&h<=st[i+1][0]){a=st[i];b=st[i+1];break;}
  const t=(h-a[0])/((b[0]-a[0])||1),m=i=>Math.round(parseInt(a[1].substr(i,2),16)*(1-t)+parseInt(b[1].substr(i,2),16)*t);return`rgb(${m(1)},${m(3)},${m(5)})`;}
function selMarket(){return selSite().mreg||"T";}
export function drawChart(){
  const cv=document.getElementById("chart"),dpr=window.devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;
  if(!W||!H)return; // Piyasa sekmesi kapalı: sekme açılınca çizilir (main.js onTab)
  cv.width=W*dpr;cv.height=H*dpr;const x=cv.getContext("2d");x.scale(dpr,dpr);
  const k=selMarket(),M=D[k],CAP=priceCap(k),padT=34,padB=20,padL=8,padR=8,cw=(W-padL-padR)/24,bot=H-padB,ph=bot-padT;
  const mw=Math.max(5,S.plants.filter(p=>S.sites[p.t].mreg===k).reduce((a,p)=>a+p.mw,0)),sc=(ph*0.55)/mw;
  for(let h=0;h<S.hour;h++){const g=M.gen[h],bx=padL+h*cw+cw*.15,bw=cw*.7;let y=bot;
    [["s","--solar"],["c","--csp"],["w","--wind"],["h","--hydro"],["j","--geo"],["o","--bio"],["m","--marine"]].forEach(([q,c])=>{const v=(g[q]||0)*sc;x.fillStyle=cssv(c);x.fillRect(bx,y-v,bw,v);y-=v;});
    if(g.b>0){const v=g.b*sc;x.fillStyle=cssv("--batt");x.fillRect(bx,y-v,bw,v);}
    if(g.b<0){const v=-g.b*sc;x.strokeStyle=cssv("--batt");x.lineWidth=2;x.strokeRect(bx+1,bot-v+1,bw-2,Math.max(0,v-2));}}
  // fiyat çizgisi: negatif fiyat varsa (Avrupa, İberya) ölçek sıfırın altına uzar ve sıfır çizgisi gösterilir
  const LO=Math.min(0,...M.price),yP=p=>bot-((p-LO)/(CAP-LO))*ph;
  if(LO<0){x.strokeStyle="rgba(255,255,255,.45)";x.lineWidth=1;x.setLineDash([3,3]);x.beginPath();x.moveTo(padL,yP(0));x.lineTo(W-padR,yP(0));x.stroke();x.setLineDash([]);}
  x.strokeStyle="rgba(255,255,255,.95)";x.lineWidth=2.5;x.beginPath();
  M.price.forEach((p,h)=>{const px=padL+h*cw+cw/2,py=yP(p);h?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();
  if(S.hour<24){x.fillStyle="rgba(0,0,0,.18)";x.fillRect(padL+S.hour*cw,padT-10,W-padR-(padL+S.hour*cw),ph+10);}
  const hc=Math.min(S.hour,23);x.fillStyle="#fff";x.beginPath();x.arc(padL+hc*cw+cw/2,yP(M.price[hc]),5,0,Math.PI*2);x.fill();
  x.fillStyle="rgba(255,255,255,.85)";x.font="11px 'Bricolage Grotesque',system-ui,sans-serif";x.textAlign="center";
  [0,6,12,18,23].forEach(h=>x.fillText(String(h).padStart(2,"0"),padL+h*cw+cw/2,H-5));
}
export function render(){const t=performance.now();renderImpl();wp("render (üst bilgi, grafik)",t);}
function renderImpl(){
  const h=Math.min(S.hour,23),k=selMarket(),M=D[k],st=D.st;
  document.getElementById("cash").textContent=fmt$(S.money);
  const sn=seasonOf(CAL.date);const dl=document.getElementById("dayLbl");const dty=dayType(CAL.date);dl.textContent=`${sn.i} ${fmtDate(CAL.date)} ${dty.g3}${dty.n&&mktOn("T")?" · "+dty.n:""}`; // Türkiye tatili yalnızca Türkiye'de sahası olana (country.js)
  document.getElementById("dayNo").textContent=T(`Gün ${S.dayNo}`,`Day ${S.dayNo}`);
  document.getElementById("clockTop").textContent=String(S.hour%24).padStart(2,"0")+":00";
  document.getElementById("clock").textContent=T(REG[k].n+" piyasası",REG[k].n+" market")+" • "+String(S.hour%24).padStart(2,"0")+":00";
  document.getElementById("sky").style.background=skyColor(S.hour);
  document.getElementById("roPrice").textContent=fmtP(M.price[h]);
  let g=0;if(S.hour>0)MARKETS.forEach(q=>{const x=D[q].gen[S.hour-1];g+=x.s+x.w+x.h+(x.j||0)+(x.o||0)+(x.m||0)+(x.c||0)+Math.max(0,x.b);});
  document.getElementById("roGen").textContent=g.toLocaleString(LOC,{minimumFractionDigits:1,maximumFractionDigits:1})+" MW";
  const net=dayNet(st),r=document.getElementById("roRev");r.textContent=fmt$(net);r.className=net<0?"neg":"pos";
  document.getElementById("roCap").textContent=S.plants.reduce((a,p)=>a+p.mw,0)+" MW";
  const nw=netWorth();renderGoal(nw);
  const tb=document.getElementById("today");if(tb&&!tb.closest(".tabp")?.hidden)renderToday(nw); // Rapor sekmesi açıkken
  // sıradaki basamağa ulaşıldıysa unvan ekranı (her render'da en çok bir basamak; sonuncusu oyunun hedefi)
  const mi=msDone();if(mi<MILESTONES.length&&nw>=MILESTONES[mi].v){S.ms=mi+1;if(MILESTONES[mi].v>=1e6)S.win1=1;if(S.ms===MILESTONES.length)S.won=true;save();
    const m=MILESTONES[mi];enqueue(done=>showWin(nw,S.ms<MILESTONES.length?m:null,done));}
  const cb=document.getElementById("captureBox");if(cb&&cb.hidden===proOn())cb.hidden=!proOn(); // capture oranı ilk satıştan sonra
  const db=document.getElementById("deskBtn");db.disabled=!(hasRenew()||S.plants.some(p=>p.k==="batt"));db.textContent=deskName(); // gün öncesi masası (country.js)
  updateButtons();drawChart();setGameClock(S.hour);
}
// Kademeli hedefler (config.js MILESTONES): geçilen basamak sayısı. Testler ve eski kayıtlar: S.won hepsini, S.win1 (eski 1 M$
// ara zaferi) 1 M$'a kadarkileri geçilmiş sayar
export function msDone(){if(S.won)return MILESTONES.length;const w=S.win1?MILESTONES.filter(m=>m.v<=1e6).length:0;return Math.max(S.ms||0,w);}
// Rapor sekmesinin "Bugün" kartı (oyun parasıyla): bugünkü üretim ve net gelir (gün sürüyor), son 7 günün net geliri,
// sıradaki hedefe kalan tutar ve bu hızla tahmini gün sayısı. Tahmin son 7 günün ortalama net gelirinden kredi faizi
// düşülerek yapılır (portföy değerini artıran kısım; anapara taksiti nakdi ve borcu birlikte azaltır, değeri değiştirmez)
let todayHtml="";
export function renderToday(nw=netWorth()){
  const el=document.getElementById("today");if(!el)return;
  const st=D.st,E=st?PROD.reduce((a,k)=>a+(st.E[k]||0),0):0,net=st?dayNet(st):0,d7=S.d7||[],n7=d7.reduce((a,x)=>a+x[1],0),e7=d7.reduce((a,x)=>a+x[0],0);
  const k=msDone(),all=k>=MILESTONES.length,m=MILESTONES[Math.min(k,MILESTONES.length-1)],rem=Math.max(0,m.v-nw),avg=d7.length?d7.reduce((a,x)=>a+x[1]-x[2],0)/d7.length:0;
  const days=avg>0?Math.ceil(rem/avg):null,hr=String(Math.min(S.hour,24)).padStart(2,"0");
  const eta=all?T("tüm basamaklar geçildi","all milestones passed"):!d7.length?T("tahmin ilk gün bitince","estimate after the first day"):days==null?T("net gelir artıya geçince tahmin edilir","estimated once net income is positive"):T(`bu hızla ~${days} gün`,`~${days} ${days===1?"day":"days"} at this pace`);
  const cell=(l,v,sub,cls="")=>`<div class="ro"><small>${l}</small><b class="${cls}">${v}</b>${sub?`<small>${sub}</small>`:""}</div>`;
  const noPl=!S.plants.length;
  const h=`<div class="readouts today">${cell(T("Bugünkü üretim","Generation today"),`${Math.round(E).toLocaleString(LOC)} MWh`,noPl?T("henüz santral yok","no plants yet"):S.hour===0?T("gün yeni başladı","the day has just started"):T(`saat ${hr}:00'e kadar`,`up to ${hr}:00`))}
    ${cell(T("Bugünkü net gelir","Net income today"),fmt$(net),T("satış ve destek − gider","sales and support − costs"),net<0?"neg":net>0?"pos":"")}
    ${cell(T("Son 7 gün net gelir","Net income, last 7 days"),d7.length?fmt$(n7):"—",d7.length?T(`${d7.length} gün • ${Math.round(e7).toLocaleString(LOC)} MWh`,`${d7.length===1?"1 day":`${d7.length} days`} • ${Math.round(e7).toLocaleString(LOC)} MWh`):T("ilk gün sürüyor","first day in progress"),n7<0?"neg":"")}
    ${cell(all?T("Hedef","Goal"):T(`Sıradaki hedef: ${m.n}`,`Next goal: ${m.n}`),all?fmt$(GOAL):T(`${fmt$(rem)} kaldı`,`${fmt$(rem)} to go`),eta)}</div>
    <p class="mut tnote">${T(`Tutarlar oyun parasıyla (b$, M$). Bir oyun günü ${dec(GELIR_K,2)} günlük üretim ve gelir sayılır. Tahmin, son 7 günün ortalama net gelirinden kredi faizi düşülerek yapılır.`,`Amounts are in game money (k$, M$). One game day counts as ${dec(GELIR_K,2)} days of generation and revenue. The estimate uses the last 7 days' average net income minus loan interest.`)}</p>`;
  if(h!==todayHtml){todayHtml=h;el.innerHTML=h;}
  renderLoans(); // banka kredileri (oyun parası): taksit ve erken kapama düğmesi nakde göre güncel kalsın
}
// Hedef kutusu: sıradaki basamak, önceki basamaktan ona ilerleme çubuğu ve basamak listesi (geçilenler işaretli)
function renderGoal(nw){
  const k=msDone(),all=k>=MILESTONES.length,m=MILESTONES[Math.min(k,MILESTONES.length-1)],prev=k>0&&!all?MILESTONES[k-1].v:0;
  document.getElementById("nw").textContent=fmt$(nw);
  const t=document.getElementById("goalText"),tx=all?T(`Hedefe ulaştın: <b>${m.n}</b> (${fmt$(GOAL)} portföy).`,`Goal reached: <b>${m.n}</b> (${fmt$(GOAL)} portfolio).`):T(`Sıradaki hedef: <b>${m.n}</b>, ${fmt$(m.v)} portföy${k===MILESTONES.length-1?" (oyunun hedefi)":""}.`,`Next goal: <b>${m.n}</b>, ${fmt$(m.v)} portfolio${k===MILESTONES.length-1?" (the game's goal)":""}.`);
  if(t&&t.innerHTML!==tx)t.innerHTML=tx;
  document.getElementById("goalBar").style.width=(all?100:clamp((nw-prev)/(m.v-prev)*100,0,100))+"%";
  const l=document.getElementById("goalSteps"),lx=MILESTONES.map((x,i)=>`<li${i<k?' class="ok"':i===k?' class="cur"':""}>${i<k?"✓ ":""}${fmt$(x.v)}<small>${x.n}</small></li>`).join("");
  if(l&&l.innerHTML!==lx)l.innerHTML=lx;
}
// Kazanma ekranı: oyunun hedefine (son basamak) ulaşınca özet; oyuncu devam edebilir ya da yeni oyuna başlayabilir
// mid: ara basamak (MILESTONES): unvan, yalnızca devam düğmesi, sıradaki basamak hatırlatılır. Pencere sırasıyla açılır
// (modal.js): olay kartı ya da masa açıkken üstüne binmez; açıkken oyun bekler, kapanınca done()
function showWin(nw,mid=null,done=()=>{}){
  const d=document.getElementById("winDlg");if(!d||d.open)return done();
  const mw=S.plants.reduce((a,p)=>a+p.mw,0),cell=(k,v)=>`<div><small>${k}</small><b>${v}</b></div>`;
  const nx=mid&&MILESTONES[MILESTONES.indexOf(mid)+1],art=n=>(/^[aeiou]/i.test(n)?"an ":"a ")+n;
  d.innerHTML=(mid?T(`<h3>${mid.n} oldun</h3><p>Portföy değerin ${fmt$(nw)} oldu: ${fmt$(mid.v)} basamağını geçtin. Sıradaki hedef ${nx.n}, ${fmt$(nx.v)} portföy${nx.v>=GOAL?" (oyunun hedefi)":""}; yeni piyasalar ve kredili büyüme seni oraya taşır.</p>`,
      `<h3>You're now ${art(mid.n)}</h3><p>Your portfolio value reached ${fmt$(nw)}: you passed the ${fmt$(mid.v)} milestone. Next goal: ${nx.n}, ${fmt$(nx.v)} portfolio${nx.v>=GOAL?" (the game's goal)":""}; new markets and loan-financed growth will take you there.</p>`)
    :T(`<h3>Tebrikler, ${MILESTONES[MILESTONES.length-1].n} oldun</h3><p>Portföy değerin ${fmt$(nw)} oldu: oyunun hedefine (${fmt$(GOAL)}) ulaştın. Oynamaya devam edebilir ya da yeni bir oyuna başlayabilirsin.</p>`,
      `<h3>Congratulations, you're now ${art(MILESTONES[MILESTONES.length-1].n)}</h3><p>Your portfolio value reached ${fmt$(nw)}: you reached the game's goal (${fmt$(GOAL)}). You can keep playing or start a new game.</p>`))+`
    <div class="winstats">${cell(T("Süre","Time"),T(`${S.dayNo} gün`,S.dayNo===1?"1 day":`${S.dayNo} days`))}${cell(T("Kurulu güç","Installed capacity"),`${mw} MW`)}${cell(T("Toplam üretim","Total generation"),`${Math.round(S.stats.mwh).toLocaleString(LOC)} MWh`)}${cell(T("Toplam net kazanç","Total net earnings"),fmt$(S.stats.net))}${cell(T("Saha","Sites"),Object.keys(S.sites).length)}${cell(T("Rozet","Badges"),S.ach.length)}</div>
    <div class="dlgbtns">${mid?"":`<button data-v="new">${T("Yeni oyun","New game")}</button>`}<button data-v="go" class="pri">${mid?T(`Devam et: ${fmt$(nx.v)} hedefi`,`Continue: ${fmt$(nx.v)} goal`):T("Devam et","Continue")}</button></div>`;
  d.querySelector('[data-v="go"]').onclick=()=>d.close();
  d.querySelector('[data-v="new"]')?.addEventListener("click",()=>{d.close();window.dispatchEvent(new CustomEvent("sebeke:reset"));});
  onClosed(d,done);
  d.showModal();d.querySelector('[data-v="go"]').focus();
}
// İflas ekranı: oyun durur; kayıt dosyası yüklenebilir ya da yeni oyuna başlanır
export function showLose(){
  const d=document.getElementById("winDlg");if(!d)return;if(d.open)d.close();
  const mw=S.plants.reduce((a,p)=>a+p.mw,0),cell=(k,v)=>`<div><small>${k}</small><b>${v}</b></div>`;
  d.innerHTML=T(`<h3>Şirket iflas etti</h3><p>Nakit ${BANKRUPT_DAYS} gün üst üste eksi kaldı (son durum ${fmt$(S.money)}). Kayıtlı bir oyunu yükleyebilir ya da yeni bir oyuna başlayabilirsin. Yeni oyun şirket profilini de siler; kurulum ekranı yeniden açılır.</p>`,
      `<h3>The company went bankrupt</h3><p>Cash stayed negative for ${BANKRUPT_DAYS} days in a row (final balance ${fmt$(S.money)}). You can load a saved game or start a new one. A new game also deletes your company profile; the setup screen opens again.</p>`)+`
    <div class="winstats">${cell(T("Süre","Time"),T(`${S.dayNo} gün`,S.dayNo===1?"1 day":`${S.dayNo} days`))}${cell(T("Kurulu güç","Installed capacity"),`${mw} MW`)}${cell(T("Toplam üretim","Total generation"),`${Math.round(S.stats.mwh).toLocaleString(LOC)} MWh`)}${cell(T("Toplam net kazanç","Total net earnings"),fmt$(S.stats.net))}</div>
    <div class="dlgbtns"><button data-v="load">${T("Kayıt yükle","Load save")}</button><button data-v="new" class="pri">${T("Yeni oyun","New game")}</button></div>`;
  d.querySelector('[data-v="load"]').onclick=()=>window.dispatchEvent(new CustomEvent("sebeke:import"));
  d.querySelector('[data-v="new"]').onclick=()=>window.dispatchEvent(new CustomEvent("sebeke:reset",{detail:{force:true}}));
  d.oncancel=e=>e.preventDefault();
  window.dispatchEvent(new CustomEvent("sebeke:hold"));d.showModal();d.querySelector('[data-v="new"]').focus();
}
export function renderLog(){const el=document.getElementById("log");if(!S.log.length)return;el.innerHTML=S.log.map(l=>`<li>${l}</li>`).join("");}
// rapordaki "Uzman ayrıntıları" (dengesizlik, tahmin, kredi) açık mı: yeniden çizimde korunur
let repOpen=false;
export function renderReport(){
  renderFin();renderToday();
  const L=S.last;if(!L)return;
  const rows=T([["ges","GES"],["fpv","GES yüzer"],["spv","GES denizde"],["csp","CSP (erimiş tuz)"],["res","RES karada"],["off","RES offshore"],["flo","RES yüzer"],["hes","HES"],["jes","JES"],["bes","Biyokütle"],["mar","Deniz (destek dahil)"]],
    [["ges","Solar"],["fpv","Floating solar"],["spv","Offshore solar"],["csp","CSP (molten salt)"],["res","Onshore wind"],["off","Offshore wind"],["flo","Floating wind"],["hes","Hydro"],["jes","Geothermal"],["bes","Biomass"],["mar","Marine (incl. support)"]]).map(([k,n])=>L.E[k]>0?`<tr><td>${n}</td><td>${L.E[k].toFixed(0)} MWh</td><td>${fmt$(L.R[k])}</td><td>${fmtP(L.R[k]/L.E[k])}</td></tr>`:"").join("");
  let note;
  const H=L.h2||{};
  if(H.z>0)note=T(`Öğle fiyatı sıfıra düştüğü saatlerde elektrolizör ${H.z.toFixed(0)} MWh bedava elektriği hidrojene çevirdi. Satılamayan güneş, sabit fiyatlı bir ürüne dönüştü.`,`In the hours when the midday price fell to zero, the electrolyser turned ${H.z.toFixed(0)} MWh of free electricity into hydrogen. Solar power that could not be sold became a fixed-price product.`);
  else if(L.curt>0)note=T(`Bir piyasada öğle fiyatı sıfıra düştü ve ${L.curt.toFixed(0)} MWh güneş üretimi satılamadı. Bu saatlerde batarya neredeyse bedavaya şarj olur; elektrolizör bu elektriği hidrojene çevirebilir.`,`The midday price fell to zero in one market and ${L.curt.toFixed(0)} MWh of solar generation could not be sold. In these hours a battery charges almost for free; an electrolyser can turn this power into hydrogen.`);
  else if(L.E.csp>0)note=T(`CSP güneşi ısı olarak erimiş tuzda depolar ve günün en pahalı saatlerinde üretir: bu yüzden ortalama fiyatı GES'ten yüksektir. Bedeli yüksek yatırımdır.`,`CSP stores sunlight as heat in molten salt and generates in the most expensive hours of the day, so its average price is higher than solar PV's. The catch is the high investment.`);
  else if(L.pNet>0)note=T(`Pompaj HES ucuz saatlerde suyu üst hazneye bastı, pahalı saatlerde türbinden geçirdi: ${fmt$(L.pNet)} net arbitraj. Çevrimde enerjinin ~%20'si kaybolur; fiyat farkı bunu karşılamalı.`,`Pumped hydro pumped water up to the upper reservoir in cheap hours and ran it through the turbines in expensive hours: ${fmt$(L.pNet)} net arbitrage. About 20% of the energy is lost in the cycle; the price spread has to cover that.`);
  else if(L.imb>0.06*(L.R.ges+L.R.res+L.R.off+(L.R.flo||0)))note=T(`Tahmin hatası %${Math.round(L.err*100)} oldu: ${L.short.toFixed(0)} MWh eksik üretimi ${gopOnly()?"PTF'nin":"gün öncesi fiyatının"} %35 fazlasıyla aldın, ${L.surp.toFixed(0)} MWh fazlayı %30 ucuza sattın. Premium tahmin servisi, dengelemedeki batarya veya daha temkinli bir teklif oranı bu maliyeti düşürür.`,`The forecast error was ${Math.round(L.err*100)}%: you bought ${L.short.toFixed(0)} MWh of shortfall at 35% above ${gopOnly()?"the PTF":"the day-ahead price"} and sold ${L.surp.toFixed(0)} MWh of surplus 30% cheaper. The premium forecast service, a battery on balancing duty or a more cautious bid ratio lowers this cost.`);
  else if(L.E.bes>0&&L.fuel>0)note=T(`Biyokütle santrali yalnızca fiyat yakıt maliyetini aştığında çalıştı: ${L.E.bes.toFixed(0)} MWh için ${fmt$(L.fuel)} yakıt yaktın. Ucuz saatlerde durması marjinal maliyet mantığıdır; fiyat düşükse çalışmamak kâr ettirir.`,`The biomass plant ran only when the price exceeded the fuel cost: you burned ${fmt$(L.fuel)} of fuel for ${L.E.bes.toFixed(0)} MWh. Stopping in cheap hours is marginal-cost logic; when the price is low, not running is what pays.`);
  else if(L.E.jes>0)note=T(`JES hava ve saatten bağımsız, gece gündüz aynı güçle üretir; bu yüzden tahmin hatası ve dengesizlik maliyeti yoktur. Bedeli yüksek yatırım ve sondaj riskidir.`,`Geothermal generates at the same output day and night, whatever the weather or hour, so it has no forecast error and no imbalance cost. The catch is the high investment and the drilling risk.`);
  else if(L.E.mar>0)note=T(`Deniz enerjisinin gelgit kısmı günler öncesinden hesaplanabilir; yüksek maliyetini yenilik desteği (MWh başına +60 $) dengeler. Dalga kısmı ise havaya bağlıdır.`,`The tidal part of marine energy can be calculated days in advance; an innovation subsidy (+60 $ per MWh) offsets its high cost. The wave part depends on the weather.`);
  else if(L.E.hes>0)note=T(`HES suyunu en pahalı saatlere sakladığı için birim başına en yüksek fiyatı yakalar. Ama su miktarı her gün değişir; kurak günlerde üretim düşer.`,`Hydro saves its water for the most expensive hours, so it captures the highest price per unit. But the amount of water changes every day; generation drops on dry days.`);
  else if(L.E.ges>0&&L.sRate<0.75)note=T(`Güneşin kazandığı ortalama fiyat, kurulu olduğu piyasaların ortalamasının %${Math.round(L.sRate*100)}'i. Güneşi farklı piyasalara yaymak veya batarya eklemek bu kaybı azaltır.`,`The average price earned by solar is ${Math.round(L.sRate*100)}% of the average price in the markets where it is installed. Spreading solar across different markets or adding a battery reduces this loss.`);
  else if(L.imb>0)note=T(`Tahmin sapmaları ${fmt$(L.imb)} dengesizlik maliyeti yarattı. ${deskName()}nda teklifini belirsizliğe göre ayarlayabilirsin.`,`Forecast deviations caused ${fmt$(L.imb)} of imbalance cost. Use the ${deskName()} to adjust your bid to the uncertainty.`);
  else note=T(`Farklı piyasalarda kurulum yapmak, tek bir piyasanın fiyat düşüşüne karşı portföyünü korur.`,`Building in different markets protects your portfolio against a price drop in any single market.`);
  // eğitimdeki ilk rapor: tablonun nasıl okunacağı
  if(inTutorial()&&rows)note=T(`Üretim × o saatin fiyatı = piyasa değeri. Ondan işletme gideri ve tahmin sapmasının maliyeti düşülünce gün sonu net gelir çıkar. ${note}`,`Generation × that hour's price = market value. Subtract operating costs and the cost of forecast deviations and you get the day's net income. ${note}`);
  const xrows=`<tr><td>${T("Dengesizlik","Imbalance")}${L.err?T(` <small class="mut">tahmin hatası %${Math.round(L.err*100)}</small>`,` <small class="mut">forecast error ${Math.round(L.err*100)}%</small>`):""}</td><td>${L.short!=null&&(L.short||L.surp)?`−${L.short.toFixed(0)} / +${L.surp.toFixed(0)} MWh`:""}</td><td class="neg">−${fmt$(L.imb)}</td><td></td></tr>
  ${L.bBal>0?`<tr><td>${T("Batarya dengeleme","Battery balancing")}</td><td>${L.bBal.toFixed(0)} MWh</td><td></td><td></td></tr>`:""}
  ${L.fee>0?`<tr><td>${T("Tahmin servisi","Forecast service")}</td><td></td><td class="neg">−${fmt$(L.fee)}</td><td></td></tr>`:""}`;
  document.getElementById("report").innerHTML=`<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px"><span>${T("Gün","Day")} ${L.dayNo}</span><span>Net: <b class="${L.net<0?"neg":"pos"}">${fmt$(L.net)}</b></span></div>
  <div style="overflow-x:auto"><table><tr><th>${T("Santral","Plant")}</th><th>${T("Üretim","Generation")}</th><th title="${T("Piyasa değeri: üretim × o saatin fiyatı","Market value: generation × that hour's price")}"><span class="thl">${T("Piyasa değeri","Market value")}</span><span class="ths">${T("Piyasa","Market")}</span></th><th>${T("Ort. fiyat","Avg. price")}</th></tr>${rows||`<tr><td colspan="4" style="text-align:left;color:var(--muted)">${T("Henüz üretim yok.","No generation yet.")}</td></tr>`}
  ${L.fuel>0?`<tr><td>${T("Biyokütle yakıtı","Biomass fuel")}</td><td></td><td class="neg">−${fmt$(L.fuel)}</td><td></td></tr>`:""}
  ${L.fit>0?`<tr><td>${T(`Alım garantisi desteği <small class="mut">taban fiyatla piyasa farkı</small>`,`Feed-in tariff support <small class="mut">floor price minus market price</small>`)}</td><td></td><td class="pos">+${fmt$(L.fit)}</td><td></td></tr>`:""}
  ${L.cfd?`<tr><td>${T(`Fark sözleşmesi <small class="mut">deniz üstü RES ve İtalya (FER X), sözleşme fiyatıyla piyasa farkı</small>`,`Contract for difference <small class="mut">offshore wind and Italy (FER X), contract price minus market price</small>`)}</td><td></td><td class="${L.cfd<0?"neg":"pos"}">${L.cfd>0?"+":""}${fmt$(L.cfd)}</td><td></td></tr>`:""}
  ${L.mp?`<tr><td>${T(`Piyasa primi <small class="mut">Almanya ve Fransa, geçen ayın üretimine: ödül değeriyle piyasa değeri farkı${L.mp<0?" (Fransa'da piyasa değeri tarifin üstündeyse geri ödeme)":""}</small>`,`Market premium <small class="mut">Germany and France, on last month's generation: award value minus market value${L.mp<0?" (in France, paid back when the market value is above the tariff)":""}</small>`)}</td><td></td><td class="${L.mp<0?"neg":"pos"}">${L.mp>0?"+":""}${fmt$(L.mp)}</td><td></td></tr>`:""}
  ${L.yeka?`<tr><td>${T(`YEKA farkı <small class="mut">sözleşme fiyatıyla piyasa farkı</small>`,`YEKA difference <small class="mut">contract price minus market price</small>`)}</td><td></td><td class="${L.yeka<0?"neg":"pos"}">${L.yeka>0?"+":""}${fmt$(L.yeka)}</td><td></td></tr>`:""}
  ${L.yek?`<tr><td>${T(`YEKDEM farkı <small class="mut">sabit fiyatla piyasa farkı</small>`,`YEKDEM difference <small class="mut">fixed price minus market price</small>`)}</td><td></td><td class="${L.yek<0?"neg":"pos"}">${L.yek>0?"+":""}${fmt$(L.yek)}</td><td></td></tr>`:""}
  ${L.bNet||S.plants.some(p=>p.k==="batt")?`<tr><td>${T("Batarya (BESS) arbitrajı","Battery (BESS) arbitrage")}</td><td></td><td>${fmt$(L.bNet)}</td><td></td></tr>`:""}
  ${L.pNet||S.plants.some(p=>p.k==="phs")?`<tr><td>${T("Pompaj HES arbitrajı","Pumped hydro arbitrage")}</td><td></td><td>${fmt$(L.pNet||0)}</td><td></td></tr>`:""}
  ${L.cap>0?`<tr><td>${T(`Kapasite ödemesi <small class="mut">depolama, zirveye hazır güç</small>`,`Capacity payment <small class="mut">storage, power ready for the peak</small>`)}</td><td></td><td class="pos">+${fmt$(L.cap)}</td><td></td></tr>`:""}
  ${H.kg>0?`<tr><td>${T("Hidrojen","Hydrogen")} <small class="mut">${Math.round(H.kg).toLocaleString(LOC)} kg × ${H2.price} $</small></td><td></td><td class="pos">+${fmt$(H.r)}</td><td></td></tr><tr><td>${T("Elektrolizörün elektriği","Electrolyser's electricity")}</td><td></td><td class="neg">−${fmt$(H.c)}</td><td></td></tr>`:""}
  ${H.s>0?`<tr><td>${T(`Hidrojen desteği <small class="mut">yeşil ${Math.round(H.g).toLocaleString(LOC)} kg</small>`,`Hydrogen subsidy <small class="mut">green ${Math.round(H.g).toLocaleString(LOC)} kg</small>`)}</td><td></td><td class="pos">+${fmt$(H.s)}</td><td></td></tr>`:""}
  <tr><td>${T("Tahmin ve dengesizlik","Forecast and imbalance")}</td><td></td><td class="neg">−${fmt$(L.imb+(L.fee||0))}</td><td></td></tr>
  <tr><td>${T("İşletme gideri","Operating costs")}</td><td></td><td class="neg">−${fmt$(L.opex)}</td><td></td></tr>
  ${L.loan&&L.loan.paid>0?`<tr><td>${T(`Kredi taksiti <small class="mut">faiz ${fmt$(L.loan.int)}</small>`,`Loan instalment <small class="mut">interest ${fmt$(L.loan.int)}</small>`)}</td><td></td><td class="neg">−${fmt$(L.loan.paid)}</td><td></td></tr>`:""}</table></div><div class="note">${note}</div>
  <details class="expert" id="repX"${repOpen?" open":""}><summary>${T("Uzman ayrıntıları: dengesizlik ve tahmin","Expert details: imbalance and forecast")}</summary>
  <p class="mut">${T(`Gün öncesi piyasasında${gopOnly()?" (GÖP)":""} bir gün önceden satış teklifi verilir; gerçekleşen üretim tekliften saparsa eksik ya da fazla miktar dengesizlik fiyatından kapanır. Tahmin hatası ne kadar küçükse maliyet o kadar düşer.`,`In the day-ahead market${gopOnly()?" (GÖP)":""} you submit a sell bid one day in advance; if actual generation deviates from the bid, the shortfall or surplus is settled at the imbalance price. The smaller the forecast error, the lower the cost.`)}</p>
  <div style="overflow-x:auto"><table><tr><th>${T("Kalem","Item")}</th><th>${T("Miktar","Quantity")}</th><th>${T("Tutar","Amount")}</th><th></th></tr>${xrows}</table></div></details>`;
  const rx=document.getElementById("repX");if(rx)rx.ontoggle=()=>{repOpen=rx.open;};
  const tr=document.getElementById("trend");tr.innerHTML="";S.hist.forEach(v=>{const d=document.createElement("div");d.style.height=clamp(v,0,1.2)/1.2*100+"%";d.title=Math.round(v*100)+"%";tr.appendChild(d);});
}
