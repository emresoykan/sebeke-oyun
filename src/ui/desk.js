// --- Gün öncesi masası (Türkiye'de GÖP'e teklif): gün başında saatlik üretim tahminine bakıp satış teklifi verilir ---
// Teklif (taahhüt) gün öncesi fiyatından satılır; gerçekleşen üretim saparsa fark dengesizlik fiyatından kapanır.
// Ad ve terimler oyuncunun piyasalarına göre (country.js): santrallerin hepsi Türkiye'deyse GÖP ve PTF, değilse genel ad ve
// etikette borsalar (EPEX SPOT, OMIE, GME, Nord Pool …)
import { S, D, save } from "../state.js";
import { fmt$, fmtP, cssv } from "../utils.js";
import { CAL, fmtDate } from "../calendar.js";
import { applyDesk, deskSummary, deskDefaults, hasRenew, uncLabel, K_SHORT, K_SURP, FC_FEE } from "../market.js";
import { addLog } from "../state.js";
import { enqueue, onClosed } from "./modal.js";
import { toast } from "./fx.js";
import { clock } from "../wxsite.js";
import { render } from "./hud.js";
import { fullOn, ob } from "../tutorial.js";
import { deskName, deskExchanges, gopOnly } from "../country.js";
import { T as TL } from "../i18n.js";

const dlg=()=>document.getElementById("deskDlg");
let fastNote=false;
const hasBatt=()=>S.plants.some(p=>p.k==="batt");
// piyasaya göre terimler: masanın adı, teklifin adı, "… fiyatının" (eksik/fazla üretimin fiyatı)
const terms=()=>{const g=gopOnly();return {desk:deskName(),bid:g?TL("GÖP teklifi","DAM (GÖP) bid"):TL("Gün öncesi teklifi","Day-ahead bid"),px:g?TL("PTF'nin","the PTF"):TL("gün öncesi fiyatının","the day-ahead price"),g};};

// force: oyuncu düğmeyle açtıysa otomatik moddayken de açılır
// quiet: oyun açılışında masa kendiliğinden açılmaz (açılışta haritayı kapatıyordu); teklif son ayarlarla gider
export function openDesk(force=false,quiet=false){
  if(!S.desk)S.desk=deskDefaults();
  if(!hasRenew()&&!(force&&hasBatt()))return;
  if(S.desk.auto&&!force)return;
  // eğitim sürerken masa kendiliğinden açılmaz (teklif varsayılan ayarlarla gider); masa düğmesiyle açılabilir
  if(!force&&!fullOn())return;
  // hızlı oyunda (3x, 8x) masa her gün açılıp oyunu durdurmasın: teklif son ayarlarla gönderilir (otomatik mod gibi)
  const T=terms();
  if(!force&&quiet){toast(TL(`${T.bid} son ayarlarınla gönderildi`,`${T.bid} sent with your last settings`),TL(`Değiştirmek için "${T.desk}" düğmesine bas.`,`To change it, press the "${T.desk}" button.`));return;}
  if(!force&&clock.ms<500){if(!fastNote){fastNote=true;toast(TL(`${T.bid} otomatik gönderiliyor`,`${T.bid} is sent automatically`),TL(`Hızlı oyunda teklif son ayarlarınla verilir. Masayı "${T.desk}" düğmesiyle açabilirsin.`,`In fast play your bid goes out with your last settings. You can open the desk with the "${T.desk}" button.`));}return;}
  enqueue(done=>show(done));
}

// Kısa giriş: masa ilk açıldığında açık bir kutu, sonraki açılışlarda kapalı "… masası nedir?" (ob().desk: giriş görüldü)
function intro(T){
  const first=!ob().desk,ex=deskExchanges().filter(x=>x!=="EPİAŞ");
  return TL(`<details class="dintro"${first?" open":""}><summary>${first?`İlk kez ${T.desk}: 3 adımda`:`${T.desk} nedir?`}</summary><ol>
    <li><b>Ne yapıyorsun?</b> Gün başında, bugün her saat ne kadar elektrik satacağını gün öncesi piyasasına ${T.g?"(GÖP) teklif edersin. Teklif ettiğin miktar o saatin GÖP fiyatından satılır.":`teklif edersin${ex.length?` (${ex.join(", ")})`:""}. Teklif ettiğin miktar o saatin gün öncesi fiyatından satılır.`}</li>
    <li><b>Risk ne?</b> Üretim tahmini hiçbir zaman kesin değil. Gerçekleşen üretim teklifinden az çıkarsa eksiği ${T.px} %${Math.round(K_SHORT*100)} fazlasıyla alırsın; fazla çıkarsa fazlayı %${Math.round(K_SURP*100)} ucuza satarsın. Bu fark dengesizlik maliyetidir.</li>
    <li><b>Ne seçmeli?</b> Emin değilsen önerilen ayarla gönder: teklif %100 (tahmin kadar), standart tahmin. Ertesi gün Rapor'daki "Tahmin ve dengesizlik" satırına bakıp ayarla. Her gün sormasın istersen alttaki otomatik gönder kutusunu işaretle.</li>
  </ol><p class="dgl">Sözlükte: ${T.g?`<button type="button" class="hlink" data-gloss="gop">GÖP</button>, <button type="button" class="hlink" data-gloss="ptf">PTF</button>`:`<button type="button" class="hlink" data-gloss="gop">gün öncesi piyasası</button>, <button type="button" class="hlink" data-gloss="tbolge">teklif bölgesi</button>`}, <button type="button" class="hlink" data-gloss="imb">dengesizlik</button></p></details>`,
  `<details class="dintro"${first?" open":""}><summary>${first?`First time at the ${T.desk}: 3 steps`:`What is the ${T.desk}?`}</summary><ol>
    <li><b>What do you do?</b> At the start of the day, you submit a bid to the day-ahead market${T.g?" (GÖP)":ex.length?` (${ex.join(", ")})`:""} saying how much electricity you will sell in each hour today. The amount you bid sells at that hour's ${T.g?"day-ahead (GÖP)":"day-ahead"} price.</li>
    <li><b>What's the risk?</b> The generation forecast is never certain. If actual generation falls short of your bid, you buy the shortfall at ${T.px} plus ${Math.round(K_SHORT*100)}%; if it comes out higher, you sell the surplus ${Math.round(K_SURP*100)}% cheaper. This difference is the imbalance cost.</li>
    <li><b>What should you choose?</b> If you're not sure, send with the recommended settings: bid 100% (equal to the forecast), standard forecast. The next day, check the "Forecast and imbalance" line in the Report and adjust. If you don't want to be asked every day, tick the auto-send box at the bottom.</li>
  </ol><p class="dgl">In the glossary: ${T.g?`<button type="button" class="hlink" data-gloss="gop">GÖP</button>, <button type="button" class="hlink" data-gloss="ptf">PTF</button>`:`<button type="button" class="hlink" data-gloss="gop">day-ahead market</button>, <button type="button" class="hlink" data-gloss="tbolge">bidding zone</button>`}, <button type="button" class="hlink" data-gloss="imb">imbalance</button></p></details>`);
}
function show(done){
  const d=dlg(),from=S.hour,mid=from>0,pre0=S.desk.fc==="pre";
  applyDesk(from);
  const opt=(name,v,l,sub,on)=>`<label class="dopt"><input type="radio" name="${name}" value="${v}" ${on?"checked":""}><span><b>${l}</b><small>${sub}</small></span></label>`;
  const fee=deskSummary().fee,T=terms(),ex=deskExchanges();d.setAttribute("aria-label",T.desk);
  d.innerHTML=`<div class="desk">
    <span class="evtag">${TL("Gün öncesi piyasası","Day-ahead market")}${ex.length?" • "+ex.join(", "):""}</span>
    <h3>${T.desk} <small>${fmtDate(CAL.date)}${mid?TL(` • ${String(from).padStart(2,"0")}:00 sonrası`,` • after ${String(from).padStart(2,"0")}:00`):""}</small></h3>
    ${intro(T)}
    <p class="dsub">${mid?TL("Gün içinde yaptığın değişiklik yalnızca kalan saatlere uygulanır (gün içi piyasada pozisyon düzeltmek gibi).","Changes you make during the day apply only to the remaining hours (like adjusting your position on the intraday market)."):TL(`Bugünün saatlik üretim tahmini hazır. Ne kadarını ${T.g?"GÖP'te":"gün öncesi piyasasında"} satacağını seç; gerçekleşen üretim teklifinden saparsa fark dengesizlik fiyatından kapanır.`,`Today's hourly generation forecast is ready. Choose how much of it to sell ${T.g?"on the DAM (GÖP)":"on the day-ahead market"}; if actual generation deviates from your bid, the difference is settled at the imbalance price.`)}</p>
    ${hasRenew()?`<canvas id="deskChart" role="img" aria-label="${TL("Saatlik üretim tahmini, belirsizlik bandı, teklif ve fiyat","Hourly generation forecast, uncertainty band, bid and price")}"></canvas>
    <div class="dleg"><span><i class="b"></i>${TL("Tahmin","Forecast")}</span><span><i class="u"></i>${TL("Belirsizlik","Uncertainty")}</span><span><i class="c"></i>${TL("Teklif","Bid")}</span><span><i class="p"></i>${TL("Fiyat","Price")}</span></div>
    <div class="dstats" id="deskStats"></div>
    <label class="dslider">${TL("Teklif oranı","Bid ratio")} <b id="ratioV"></b><input type="range" id="ratio" min="70" max="110" step="1" value="${Math.round(S.desk.ratio*100)}" aria-describedby="ratioHint"></label>
    <div class="dhint" id="ratioHint">${TL(`Eksik üretim ${T.px} %${Math.round(K_SHORT*100)} fazlasıyla satın alınır, fazla üretim ${T.px} %${Math.round(K_SURP*100)} altından satılır. Ceza neredeyse simetrik olduğundan en iyi teklif çoğu gün tahmine yakındır: teklifi düşürmek eksik riskini azaltır ama fazlayı ucuza satarsın.`,`A shortfall is bought at ${T.px} plus ${Math.round(K_SHORT*100)}%, and surplus is sold ${Math.round(K_SURP*100)}% below ${T.px}. Because the penalty is almost symmetric, the best bid is close to the forecast on most days: lowering the bid reduces the shortfall risk, but you sell the surplus cheaply.`)}</div>
    <fieldset><legend>${TL("Tahmin servisi","Forecast service")}</legend>
      ${opt("fc","std",TL("Standart","Standard"),TL("Ücretsiz","Free"),S.desk.fc==="std")}
      ${opt("fc","pre","Premium",TL("Hata yarıya iner • "+fmt$(fee||FC_FEE)+"/gün","Error halved • "+fmt$(fee||FC_FEE)+"/day"),S.desk.fc==="pre")}</fieldset>`:""}
    ${hasBatt()?`<fieldset><legend>${TL("Bataryanın görevi","Battery role")}</legend>
      ${opt("batt","arb",TL("Arbitraj","Arbitrage"),TL("Ucuz saatte şarj, pahalı saatte deşarj","Charge in cheap hours, discharge in expensive hours"),S.desk.batt==="arb")}
      ${opt("batt","bal",TL("Dengeleme","Balancing"),TL("Tahmin sapmasını karşılar, dengesizlik maliyetini düşürür","Covers forecast errors, lowers imbalance cost"),S.desk.batt==="bal")}
      ${opt("batt","off",TL("Boşta","Idle"),TL("Çalışmaz","Does not run"),S.desk.batt==="off")}
      <div class="dhint">${TL("Hangisinin kârlı olduğu günün fiyat farkına ve tahmin belirsizliğine bağlı; dünün raporunda karşılaştır.","Which one pays off depends on the day's price spread and forecast uncertainty; compare them in yesterday's report.")}</div></fieldset>`:""}
    <label class="dauto"><input type="checkbox" id="deskAuto" ${S.desk.auto?"checked":""}> ${TL("Her gün bu ayarlarla otomatik gönder (masayı düğmeyle yine açabilirsin)","Send automatically with these settings every day (you can still open the desk with its button)")}</label>
    <div class="pact"><button class="pri" id="deskGo">${mid?TL("Güncelle","Update"):TL("Teklifi gönder","Send bid")}</button></div></div>`;
  const upd=()=>{applyDesk(from);if(hasRenew())paint(from);};
  const r=d.querySelector("#ratio");
  if(r)r.oninput=()=>{S.desk.ratio=r.value/100;upd();};
  d.querySelectorAll('input[name="fc"]').forEach(i=>i.onchange=()=>{S.desk.fc=i.value;upd();});
  d.querySelectorAll('input[name="batt"]').forEach(i=>i.onchange=()=>{S.desk.batt=i.value;});
  d.querySelector("#deskAuto").onchange=e=>{S.desk.auto=e.target.checked;};
  const go=()=>{
    applyDesk(from);
    // premium servis gün içinde seçildiyse o günün ücreti bir kez alınır
    if(S.desk.fc==="pre"&&!pre0&&!D.st.fee){const f=deskSummary().fee;S.money-=f;D.st.fee=f;addLog(TL(`Premium tahmin servisi alındı: ${fmt$(f)}.`,`Premium forecast service bought: ${fmt$(f)}.`));}
    ob().desk=1;save();d.close();render();done();
  };
  d.querySelector("#deskGo").onclick=go;
  d.oncancel=e=>{e.preventDefault();go();}; // Esc: mevcut ayarlarla gönder
  onClosed(d,done); // başka bir yoldan kapanırsa da sıra ilerlesin
  d.showModal();d.scrollTop=0;
  if(hasRenew())requestAnimationFrame(()=>paint(from));
}

function paint(from){
  const s=deskSummary(),cv=document.getElementById("deskChart");if(!cv)return;
  const dpr=window.devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;
  const x=cv.getContext("2d");x.scale(dpr,dpr);
  const padT=10,padB=18,padL=6,padR=6,cw=(W-padL-padR)/24,bot=H-padB,ph=bot-padT;
  const top=Math.max(1,...s.fc.map((v,h)=>v+s.band[h]),...s.cm),pmax=Math.max(10,...s.price)*1.1,pmin=Math.min(0,...s.price)*1.1;
  const yE=v=>bot-v/top*ph,yP=v=>bot-(v-pmin)/(pmax-pmin)*ph; // negatif fiyatta ölçek sıfırın altına uzar
  for(let h=0;h<24;h++){const bx=padL+h*cw+cw*.15,bw=cw*.7;
    x.globalAlpha=h<from?0.3:1;
    x.fillStyle="rgba(140,190,255,.28)";const lo=Math.max(0,s.fc[h]-s.band[h]),hi=s.fc[h]+s.band[h];x.fillRect(bx-1,yE(hi),bw+2,yE(lo)-yE(hi));
    x.fillStyle=cssv("--wind")||"#5BC0EB";x.fillRect(bx+bw*.2,yE(s.fc[h]),bw*.6,bot-yE(s.fc[h]));
    x.strokeStyle="#fff";x.lineWidth=2;x.beginPath();x.moveTo(bx,yE(s.cm[h]));x.lineTo(bx+bw,yE(s.cm[h]));x.stroke();}
  x.globalAlpha=1;x.strokeStyle=cssv("--solar")||"#F2C94C";x.lineWidth=2;x.setLineDash([4,3]);x.beginPath();
  s.price.forEach((p,h)=>{const px=padL+h*cw+cw/2;h?x.lineTo(px,yP(p)):x.moveTo(px,yP(p));});x.stroke();x.setLineDash([]);
  x.fillStyle="rgba(255,255,255,.8)";x.font="11px 'Bricolage Grotesque',system-ui,sans-serif";x.textAlign="center";
  [0,6,12,18,23].forEach(h=>x.fillText(String(h).padStart(2,"0"),padL+h*cw+cw/2,H-4));
  const tot=a=>a.reduce((q,v)=>q+v,0),u=s.unc;
  document.getElementById("ratioV").textContent=TL("%"+Math.round(S.desk.ratio*100),Math.round(S.desk.ratio*100)+"%");
  document.getElementById("deskStats").innerHTML=`
    <div><small>${TL("Tahmini üretim","Forecast generation")}</small><b>${s.tot(s.fc).toFixed(0)} MWh</b></div>
    <div><small>${TL("Teklif","Bid")}</small><b>${s.tot(s.cm).toFixed(0)} MWh</b></div>
    <div><small>${TL(`Beklenen ${gopOnly()?"GÖP":"gün öncesi"} geliri`,`Expected ${gopOnly()?"DAM (GÖP)":"day-ahead"} revenue`)}</small><b>${fmt$(s.rev)}</b></div>
    <div><small>${TL("Tahmin belirsizliği","Forecast uncertainty")}</small><b>${uncLabel(u)} ${TL(`(±%${Math.round(u*100)})`,`(±${Math.round(u*100)}%)`)}</b></div>
    <div><small>${TL("Ağırlıklı ort. fiyat","Weighted avg. price")}</small><b>${fmtP(tot(s.price)/24)}</b></div>`;
}
