// --- Panel ---
import { LOC, EN, T, dec, num } from "../i18n.js";
import { wp } from "../perfmark.js";
import { EU, BLOCK, SITE_MIN_KM, REG, TECH, TER_N, MAR_UNLOCK, MAR_PREMIUM, FLO_UNLOCK, FLOAT_KM, PHS_H, H2, CSP, FPV_COOL, SPV_GAIN, SPV_KM, YEKDEM, GRID, GELIR_K, capexMul } from "../config.js";
import { S, selSite, save } from "../state.js";
import { allowed, locked, totalMW, landCost, permitFee, permitProb, oddsTxt, ministry, tooSteep, slopeOfSite, SLOPE, baseAllowed, siteCap, permitOptions, siteBlock, capMW, fits, whyText } from "../rules.js";
import { spotCheck, ob, proOn, inTutorial, fullOn } from "../tutorial.js";
import { checkMissions } from "../missions.js";
import { slopeOf } from "../slope.js";
import { fillRes, ghiAt, cityOf, countryOf } from "../world.js";
import { parkName } from "../data/protected.js";
import { fmt$, fmtP, dots, shape, techVars } from "../utils.js";
import { AYLAR } from "../calendar.js";
import { siteMW } from "../sim.js";
import { buyLand, applyPermit, build, undoFor, undoLast, sellSite } from "../actions.js";
import { saleOffer, SALE } from "../sale.js";
import { confirmBox } from "./sheet.js";
import { toast } from "./fx.js";
import { plantStatus, statusText } from "../plantstatus.js";
import { flyToSite, orbitSite } from "./map.js";
import { EQUIP, TIERS, TIER_ORDER, capexOf, eqName, tierOf } from "../equipment.js";
import { siteWx, siteForecast } from "../wxsite.js";
import { wxLabel, dirName, expectedCF, windSpeedOf, windClass } from "../weather.js";
import { rivalNear } from "../rivals.js";
import { km } from "../world.js";
import { loanTerms, NEW_GEAR, ECON_YEAR } from "../loans.js";
import { pf } from "../finance.js";
import { CAP, DERATE, H2SUB, CFD, EEG, PREM, FERX, capDay, h2Grant, cfdGrant, cfdRate, eegGrant, eegOn, eegMV, eegLastOf, supScheme, supJoined, supToggle, premOf } from "../support.js";
import { yekEligible, yekStatus, yekApplyNext, yekJoinNow, yekYear } from "../yekdem.js";
import { hydText, hydOdds } from "../hydro.js";
import { yekaStatus } from "../yeka.js";
import { gridWay, gridLeft, gridStore, gridOpen, gridScope } from "../grid.js";
import { saleTxt, deskName } from "../country.js";

const coord=(v,p,n)=>dec(Math.abs(v),2)+"°"+(v>=0?p:n);
const near=t=>t.cityKm<5?`${cityOf(t)}`:`${cityOf(t)} (${t.cityKm} km)`;
let tab=null,tier="std"; // kurulum adımlarında seçili teknoloji ve ekipman kademesi
let wxOpen=false,detOpen=false,aboutOpen=false,loanOpen=false; // katlanır bölümler: panel yeniden çizilince açık kalır
// İngilizce gün sayısı (tekil/çoğul)
const dys=n=>n===1?"1 day":`${n} days`;

// Anlık hava (katlanır bölümün başlığı) ve açılınca günün kalan saatleri için 3 saatlik tahmin şeridi
function wxNow(t){
  const w=siteWx(t),l=wxLabel(w,shape(Math.min(S.hour,23))===0),rain=w.rain>0.25?T(" • Yağış var"," • Rain"):"";
  return `<span class="wxi">${l.i}</span><span><b>${l.t}</b> • ${T("Rüzgâr","Wind")} ${w.hub.toFixed(0)} m/s ${dirName(w.dir)} (${T("türbin yüksekliği","hub height")})${rain}</span>`;
}
const wxFc=t=>siteForecast(t,Math.min(S.hour,23)).map(({h,w})=>{const x=wxLabel(w,shape(h)===0);return `<div title="${String(h).padStart(2,"0")}:00 ${x.t}, ${T("rüzgâr","wind")} ${w.hub.toFixed(0)} m/s"><small>${String(h).padStart(2,"0")}</small><span>${x.i}</span><small>${w.hub.toFixed(0)} m/s</small></div>`;}).join("");
const wxHtml=t=>`<details class="wx fold" id="wxBox"${wxOpen?" open":""}><summary class="wxnow" id="wxNow" title="${T("Günün kalan saatleri için hava tahmini","Weather forecast for the rest of the day")}">${wxNow(t)}</summary><div class="wxfc" id="wxFc" aria-label="${T("Hava tahmini","Weather forecast")}">${wxOpen?wxFc(t):""}</div></details>`;
const pctTxt=v=>{const x=(Math.round(v*1000)/10).toLocaleString(LOC);return T("%"+x,x+"%");};

// Banka kredisi açıklaması (seçili kademe için, katlanır): borç oranı, onu sınırlayan kural, faiz, vade ve taksit
const pc=v=>v.toLocaleString(LOC,{maximumFractionDigits:2});
function loanNote(t,k,q){
  const L=loanTerms(S.sel.id,k,q);if(!L||L.debt<=0)return "";
  const why=L.bind==="new"?T(`ilk projede gerçekleşmiş üretim verisi yok, banka en çok %${Math.round(NEW_GEAR*100)} verir; bu piyasada bu teknolojide 3 günlük üretimden sonra nakit akışına göre boyutlandırılır`,
      `no actual generation data yet for the first project, so the bank lends at most ${Math.round(NEW_GEAR*100)}%; in this market and technology the loan is sized on cash flow after 3 days of generation`)
    :L.bind==="gear"?T(`üst sınır %${pf.gear}; gerçekleşen nakit akışıyla DSCR ${pc(L.dscr)}`,`cap ${pf.gear}%; DSCR ${pc(L.dscr)} on actual cash flow`)
    :T(`DSCR ${pc(pf.dscrM)} hedefi bağlıyor (gerçekleşen günlük nakit akışı ${fmt$(L.cfads)})`,`the DSCR target of ${pc(pf.dscrM)} is binding (actual daily cash flow ${fmt$(L.cfads)})`);
  return `<details class="more" data-f="loan"${loanOpen?" open":""}><summary>${T("Kredi koşulları","Loan terms")}</summary><div class="eqnote loannote">`+T(`<b>Banka kredisi:</b> borç %${Math.round(L.gear*100)} (${why}). Faiz yıllık %${pc(L.R*100)}, vade ${pf.tenor} yıl (oyunda ${L.n} gün). İlk ${L.g} gün ödemesiz: yalnızca faiz, günde ${fmt$(L.dsG)}; sonra günlük taksit ${fmt$(L.ds)}. Oyunda yatırımlar gerçeğin ~1/63'ü ve bir oyun günü ${dec(GELIR_K,2)} günlük gelir getirdiğinden 1 ekonomik yıl ≈ ${dec(ECON_YEAR,1)} oyun günü sayılır. Taksit gün sonunda nakitten düşer; ödenemezse iflas kuralı işler.`,
    `<b>Bank loan:</b> debt ${Math.round(L.gear*100)}% (${why}). Interest ${pc(L.R*100)}% a year, term ${pf.tenor} years (${dys(L.n)} in the game). First ${dys(L.g)} without repayment: interest only, ${fmt$(L.dsG)} a day; then a daily instalment of ${fmt$(L.ds)}. Investments in the game are ~1/63 of real ones and one game day brings ${dec(GELIR_K,2)} days of revenue, so 1 economic year counts as ≈ ${dec(ECON_YEAR,1)} game days. The instalment is deducted from cash at the end of the day; if it cannot be paid, the bankruptcy rule applies.`)+`</div></details>`;
}
// Özet öneri: sahanın en güçlü kaynağı (0–5 puan, paneldeki noktalarla aynı ölçek) ve ona uygun teknoloji.
// Yalnızca kaynak düzeyini söyler; kârlılık fiyata, desteğe ve maliyete de bağlıdır. Biyokütle sıralamaya girmez: noktaları
// hammadde bolluğunu gösterir, üretim verimini değil, ve santral yakıt yakar (yalnızca fiyat yakıt maliyetini aşınca çalışır).
const REC=[["ges","sun"],["spv","sun"],["res","wind"],["off","wind"],["flo","wind"],["hes","hydro"],["jes","geo"],["mar","tide"]];
const resN=r=>({sun:T("güneş","sun"),wind:T("rüzgâr","wind"),hydro:T("hidro","hydro"),geo:T("jeotermal","geothermal"),tide:T("gelgit","tide")})[r];
function recOf(t){
  const ok=allowed(t),wc=windClass(expectedCF(windSpeedOf(t))),sc={sun:Math.round((t.solar||0)*5),wind:wc,hydro:Math.round((t.hydro||0)*5),geo:Math.round((t.geo||0)*5),tide:Math.round((t.tide||0)*5)};
  const c=REC.filter(([k])=>ok.includes(k)&&!locked(k)).map(([k,r])=>({k,r,n:sc[r]}));if(!c.length)return {ks:[],top:[]};
  const m=Math.max(...c.map(x=>x.n)),top=c.filter(x=>x.n===m).filter((x,i,a)=>a.findIndex(y=>y.r===x.r)===i).slice(0,2);
  return {m,top,ks:m>=3?c.filter(x=>x.n===m).map(x=>x.k):[]};
}
function recHtml(t){
  const r=recOf(t);if(!r.top.length)return "";
  const nm=r.top.map(x=>resN(x.r)).join(T(" ve "," and ")),tk=r.top.map(x=>TECH[x.k].n).join(T(" ya da "," or "));
  return r.m>=3?`<div class="rec">${T(`<b>Özet:</b> en güçlü kaynak ${nm} (${r.m}/5). Bu sahada ${tk} öne çıkar.`,`<b>Summary:</b> the strongest resource is ${nm} (${r.m}/5). ${tk} stands out on this site.`)}</div>`
    :`<div class="rec weak">${T(`<b>Özet:</b> kaynaklar zayıf (en iyisi ${nm}, ${r.m}/5); üretim düşük olur. Potansiyel haritasında daha güçlü bir yer arayabilirsin.`,`<b>Summary:</b> resources are weak (best: ${nm}, ${r.m}/5), so generation would be low. You can look for a stronger spot on the potential map.`)}</div>`;
}
// Kurulum üç adımda: 1) teknoloji, 2) ekipman kademesi (yüzdeler "Detay" altında), 3) maliyetin göründüğü onay.
// Teknolojinin uzun açıklaması ve kredi koşulları katlanır; teknoloji kilitliyse ya da bu sahada kurulamıyorsa nedeni açık görünür.
// Destek, bağlantı ve maliyet notları açık kalır: kurulumdan önce verilecek kararı (ör. sözleşmeye katılım) etkilerler.
const stp=(n,l)=>`<div class="step"><span class="stn" aria-hidden="true">${n}</span>${l}</div>`;
const mwhOf=k=>k==="batt"?" / 10 MWh":k==="phs"?` / ${5*PHS_H} MWh`:"";
function buildHtml(t){
  const ks=allowed(t);if(!ks.length)return `<div class="status bad">${steepTxt(t)}${T(" Bu sahaya yeni tesis kurulamaz."," No new plant can be built on this site.")}</div>`;if(!ks.includes(tab))tab=ks[0];if(!TIER_ORDER.includes(tier))tier="std";
  const rk=recOf(t).ks;
  let h=stp(1,T("Teknoloji","Technology"))+`<div class="eqtabs" role="tablist">`+ks.map(k=>`<button role="tab" aria-selected="${k===tab}" class="${k===tab?"on":""}" style="${techVars(TECH[k].c)}" data-a="tab" data-k="${k}"${rk.includes(k)?` title="${T("Bu sahanın en güçlü kaynağına uygun","Suits this site's strongest resource")}"`:""}>${TECH[k].n}${rk.includes(k)?`<span class="rst" aria-label="${T("önerilen","recommended")}"> ★</span>`:""}</button>`).join("")+`</div>`;
  h+=stp(2,T("Ekipman kademesi","Equipment tier"))+`<div class="eqcards" role="radiogroup" aria-label="${T("Ekipman kademesi","Equipment tier")}">`+TIER_ORDER.map(q=>
    `<button class="eqcard t-${q}${q===tier?" on":""}" role="radio" aria-checked="${q===tier}" data-a="tier" data-q="${q}"><span class="eqtier">${TIERS[q]}</span><span class="eqname">${eqName(tab,q)}</span><span class="eqprice">${fmt$(capexOf(tab,q,t.mreg))}</span></button>`).join("")+`</div>`;
  const Q=TIER_ORDER.map(q=>EQUIP[tab][q]),row=(l,f)=>`<tr><th scope="row">${l}</th>${Q.map(e=>`<td>${f(e)}</td>`).join("")}</tr>`;
  const perf=tab==="batt"||tab==="phs"?row(T("Verim","Efficiency"),e=>pctTxt(e.rte))+row(T("Süre","Duration"),()=>`${tab==="phs"?PHS_H:2} ${T("saat","hours")}`)
    :tab==="h2"?row(T("Tüketim","Consumption"),e=>`${Math.round(H2.kwh/e.perf)} kWh/kg`):row(T("Üretim","Generation"),e=>pctTxt(e.perf));
  h+=`<details class="more eqdet" data-f="det"${detOpen?" open":""}><summary>${T("Detay: kademeleri karşılaştır","Details: compare tiers")}</summary>`+
    `<table class="eqtab"><thead><tr><th></th>${TIER_ORDER.map(q=>`<th scope="col" class="t-${q}">${TIERS[q]}</th>`).join("")}</tr></thead><tbody>`+
    perf+row(T("Arızasız gün","Availability"),e=>pctTxt(e.avail))+row(T("İşletme gideri","Operating cost"),e=>pctTxt(e.opex))+`</tbody></table>`+
    `<ul class="eqspecs">${TIER_ORDER.map((q,i)=>`<li><b>${TIERS[q]}:</b> ${Q[i].spec}</li>`).join("")}</ul>`+
    `<div class="eqnote">${T("Yüzdeler standart kademeye göre. Ekonomi aynı parayla daha çok MW kurdurur; premium 40 MW'lık saha sınırında en çok üretimi verir.",
    "Percentages are relative to the standard tier. Economy gets you more MW for the same money; premium gives the most generation within the 40 MW site limit.")}</div></details>`;
  const TN={jes:T(`Jeotermal sürekli üretir ve tahmin hatası yoktur. İlk blokta sondaj yapılır: rezervuar beklenenin %55–110'u çıkabilir${t.well!=null?` (bu sahada %${Math.round(t.well*100)})`:""}.`,
      `Geothermal generates continuously and has no forecast error. The first block includes drilling: the reservoir can turn out at 55–110% of expectations${t.well!=null?` (${Math.round(t.well*100)}% on this site)`:""}.`),
    bes:T(`Biyokütle yakıt yakar: yalnızca fiyat yakıt maliyetini aştığı saatlerde çalışır. Hammadde bolluğu yakıtı ucuzlatır.`,
      `Biomass burns fuel: it runs only in hours when the price exceeds the fuel cost. Abundant feedstock makes fuel cheaper.`),
    flo:locked("flo")?T(`Yüzer rüzgâr deneyim ister: toplam ${FLO_UNLOCK} MW kurulu güce ulaşınca açılır (şu an ${totalMW()} MW).`,`Floating wind takes experience: it unlocks when you reach ${FLO_UNLOCK} MW of total installed capacity (now ${totalMW()} MW).`)
      :T(`Çift rotorlu yüzer platform: tek nokta bağlamayla rüzgâra kendiliğinden döner, derin suya da kurulur. Yatırımı sabit tabanlının ~1,9 katı. Fırtınada türbinler durur ama tayfun sınıfı gövde hasar görmez (fırtına kartında arıza riski yok).`,
        `Twin-rotor floating platform: single-point mooring lets it turn into the wind by itself, and it can be installed in deep water too. Investment is ~1.9 times that of fixed-bottom. Turbines stop in a storm, but the typhoon-class hull is not damaged (no failure risk from the storm card).`),
    fpv:(siteBlock(S.sel.id,"fpv")==="lake"?T(`Yüzer GES baraj gölüne kurulur: önce bu sahaya HES kur. `,`Floating solar is installed on a reservoir: build hydro on this site first. `)
      :siteBlock(S.sel.id,"fpv")==="lakefull"?T(`Göl dolu: yüzer GES en çok HES'in gücü kadar kurulabilir. Daha çok HES kurarsan göl ve bağlantı büyür. `,`Reservoir full: floating solar can be at most as large as the hydro plant's capacity. Build more hydro to enlarge the reservoir and the grid connection. `):"")+
      T(`Baraj gölünde yüzer ve HES'in şebeke bağlantısını paylaşır: saha sınırına sayılmaz, gücü HES'in kurulu gücüne kadar çıkabilir. Su panelleri soğuttuğu için aynı panelden ~%${Math.round((FPV_COOL-1)*100)} fazla üretir (varsayım). Yatırımı kara GES'inin ~1,2 katı (şamandıra ve çapa).`,
        `Floats on the reservoir and shares the hydro plant's grid connection: it does not count toward the site limit, and its capacity can go up to the hydro plant's installed capacity. Water cools the panels, so the same panel generates ~${Math.round((FPV_COOL-1)*100)}% more (assumption). Investment is ~1.2 times that of ground-mounted solar (floats and anchors).`),
    spv:T(`Kıyıya yakın sığ denizde çelik kazıklar üstünde kafes platformlar (Çin'de 1 GW'lık örnekleri var). Arazi kullanmaz, kara GES'i gibi üretir; deniz yansıması ve serinlik ~%${Math.round((SPV_GAIN-1)*100)} fazla üretim getirir (varsayım). Yatırımı kara GES'inin ~1,4 katı (kazık, kafes, deniz kablosu). Yalnızca kıyıya ${SPV_KM} km'den yakın sığ denizde${t.coastKm!=null?` (bu saha kıyıya ~${Math.round(t.coastKm)} km)`:""}. Tuz, fırtına ve buz riski gerçekte var; oyunda ayrıca modellenmedi.`,
      `Lattice platforms on steel piles in shallow water near the coast (1 GW examples exist in China). It uses no land and generates like ground-mounted solar; sea reflection and cooling add ~${Math.round((SPV_GAIN-1)*100)}% generation (assumption). Investment is ~1.4 times that of ground-mounted solar (piles, lattice, subsea cable). Only in shallow water within ${SPV_KM} km of the coast${t.coastKm!=null?` (this site is ~${Math.round(t.coastKm)} km from the coast)`:""}. Salt, storm and ice risks exist in reality; the game does not model them separately.`),
    phs:T(`Ucuz saatlerde suyu alt hazneden üst hazneye basar, pahalı saatlerde türbinden geçirir: ${PHS_H} saatlik depo, bataryanın 5 katı. Çevrimde enerjinin ~%20'si kaybolur. ${deskName()}ndaki batarya modundan bağımsız, hep arbitraj yapar.`,
      `Pumps water from the lower to the upper reservoir in cheap hours and runs it through the turbine in expensive hours: ${PHS_H} hours of storage, 5 times a battery. ~20% of the energy is lost in the cycle. It always does arbitrage, independent of the battery mode on the day-ahead desk.`),
    h2:T(`Elektrolizör, satış fiyatı hidrojenden elde edilecek gelirin altına düştüğü saatlerde şebekeden elektrik alıp hidrojen üretir (standart kademe ${H2.kwh} kWh/kg; hidrojen ${H2.price} $/kg sabit alım, varsayım: başabaş ~${Math.round(1000/H2.kwh*H2.price)} $/MWh). Öğle fiyatı sıfıra düştüğünde satılamayan güneşi bedavaya hidrojene çevirir.`,
      `In hours when the power price falls below the revenue from hydrogen, the electrolyser draws electricity from the grid and produces hydrogen (standard tier ${H2.kwh} kWh/kg; hydrogen bought at a fixed ${H2.price} $/kg, assumption: break-even ~${Math.round(1000/H2.kwh*H2.price)} $/MWh). When the midday price drops to zero, it turns unsellable solar into hydrogen for free.`),
    csp:T(`Aynalar güneşi kuledeki alıcıya odaklar; ısı erimiş tuzda ${CSP.h} saat saklanır, türbin günün en pahalı saatlerinde (akşam zirvesi, gece) üretir. Yalnızca doğrudan güneş ışığı işe yarar: bulutlu havada toplama hızla düşer. Yatırımı GES'in ~5 katı.`,
      `Mirrors focus sunlight on the receiver on the tower; heat is stored in molten salt for ${CSP.h} hours, and the turbine generates in the most expensive hours of the day (evening peak, night). Only direct sunlight works: collection drops quickly in cloudy weather. Investment is ~5 times that of solar PV.`),
    mar:locked("mar")?T(`Gelişmekte olan teknoloji: toplam ${MAR_UNLOCK} MW kurulu güce ulaşınca açılır (şu an ${totalMW()} MW).`,`Emerging technology: it unlocks when you reach ${MAR_UNLOCK} MW of total installed capacity (now ${totalMW()} MW).`)
      :T(`Gelgit günde iki kez güçlenir ve önceden hesaplanır; dalga havaya bağlıdır. Üretime MWh başına +${MAR_PREMIUM} $ yenilik desteği ödenir.`,`Tides strengthen twice a day and can be calculated in advance; waves depend on the weather. An innovation subsidy of +${MAR_PREMIUM} $ per MWh is paid on generation.`)};
  h+=supportNote(t,tab)+gridNote(t,tab)+capexNote(t,tab);
  const c=capexOf(tab,tier,t.mreg),L=proOn()?loanTerms(S.sel.id,tab,tier):null; // kredi ilk satıştan sonra açılır (tutorial.js)
  h+=stp(3,T("Onay","Confirm"))+`<div class="eqgo"><div class="eqsum">+${BLOCK} MW${mwhOf(tab)} ${TECH[tab].n} • ${TIERS[tier]} <small>(${eqName(tab,tier)})</small></div><div class="eqbtns">`+
    `<button class="tech" style="${techVars(TECH[tab].c)}" data-a="build" data-k="${tab}" data-q="${tier}" data-c="${c}">${T("Kur","Build")} • ${fmt$(c)}</button>`+
    (L&&L.debt>0?`<button class="tech loan" style="${techVars(TECH[tab].c)}" data-a="build" data-loan="1" data-k="${tab}" data-q="${tier}" data-c="${L.equity}" title="${T(`${fmt$(L.debt)} banka kredisi; ilk ${L.g} gün faiz ${fmt$(L.dsG)}/gün, sonra taksit ${fmt$(L.ds)}/gün`,`${fmt$(L.debt)} bank loan; first ${dys(L.g)} interest ${fmt$(L.dsG)}/day, then instalment ${fmt$(L.ds)}/day`)}">${T(`Kredili • ${fmt$(L.equity)} peşin`,`With loan • ${fmt$(L.equity)} upfront`)}</button>`:"")+`</div></div>`;
  if(L)h+=loanNote(t,tab,tier);
  // saha dolu: düğmeler kapalı; nedeni açıkça yazılır (batarya da saha sınırına sayılır)
  const used=capMW(S.sel.id),cap=siteCap(t);
  if(tab!=="fpv"&&used+BLOCK>cap)h=`<div class="status wait sitefull">${T(`Saha dolu: ${used}/${cap} MW kurulu. Saha sınırına batarya dahil tüm tesisler sayılır; bu sahaya yeni blok eklenemez. Batarya ya da yeni santral için başka bir saha aç.`,
    `Site full: ${used}/${cap} MW installed. All facilities, batteries included, count toward the site limit; no new block can be added to this site. Open another site for a battery or a new plant.`)}</div>`+h;
  const tn=TN[tab];
  if(tn)h+=locked(tab)||siteBlock(S.sel.id,tab)?`<div class="eqnote">${tn}</div>`:`<details class="more" data-f="about"${aboutOpen?" open":""}><summary>${T(`${TECH[tab].n} hakkında`,`About ${TECH[tab].n}`)}</summary><div class="eqnote">${tn}</div></details>`;
  return `<div class="eqbuild">${h}</div>`;
}

// Piyasaya göre yatırım maliyeti notu (config.js CAPEX_M): katsayı 1 değilse
function capexNote(t,k){
  const x=capexMul(k,t.mreg);if(Math.abs(x-1)<0.005)return "";
  return `<div class="eqnote">${T(`Yatırım maliyeti: ${REG[t.mreg].n} piyasasında güneş santralleri küresel ortalamanın %${Math.round(Math.abs(x-1)*100)} ${x>1?"üstünde":"altında"} (IRENA 2024 bölge ortalaması). Fiyatlar buna göre.`,
    `Investment cost: solar plants in the ${REG[t.mreg].n} market are ${Math.round(Math.abs(x-1)*100)}% ${x>1?"above":"below"} the global average (IRENA 2024 regional average). Prices reflect this.`)}</div>`;
}
// Bağlantı kapasitesi notu (grid.js): Türkiye'de RES, GES ve deniz GES'i için kalan serbest kontenjan ve depolamalı yol;
// batarya sekmesinde bataryanın bağladığı üretim gücü
function gridNote(t,k){
  const id=S.sel.id,yr=yekYear();
  if(k==="batt"&&gridScope(id,"ges"))return `<div class="status">${T(`Bağlantı: Türkiye'de bu sahadaki her MW batarya, serbest kontenjan dışında 1 MW RES ya da GES bağlar (depolamalı). Şu an ${gridStore(id)} MW boşta.`,
    `Grid connection: in Türkiye, each MW of battery on this site connects 1 MW of wind or solar outside the free quota (with storage). ${gridStore(id)} MW free now.`)}</div>`;
  const w=gridWay(id,k);if(w===null)return "";
  if(w==="none")return `<div class="status wait">${T(`Bağlantı kapasitesi yok: ${gridOpen()?`${yr} yılı serbest kontenjanın (${GRID.quota} MW) bitti`:`serbest kontenjan ${GRID.close[1]} Eylül'de kapandı, 1 Ocak'ta yenilenir`}. Bu sahaya önce batarya kur: üretim gücü sahadaki bataryanın gücünü aşamaz (depolamalı). Ya da YEKA yarışmasına gir.`,
    `No grid connection capacity: ${gridOpen()?`your ${yr} free quota (${GRID.quota} MW) is used up`:`the free quota closed on ${GRID.close[1]} September and renews on 1 January`}. Build a battery on this site first: generation capacity cannot exceed the battery capacity on the site (with storage). Or enter a YEKA tender.`)}</div>`;
  const st=gridStore(id);
  return `<div class="status">${T(`Bağlantı kapasitesi: ${gridOpen()?`serbest kontenjanından ${gridLeft()} MW kaldı (${GRID.close[1]} Eylül'e kadar)`:`serbest kontenjan ${GRID.close[1]} Eylül'de kapandı`}${st?`; bu sahanın bataryasına ${st} MW daha bağlanabilir`:""}. ${w==="store"?"Bu blok sahadaki bataryaya bağlanır (depolamalı).":"Bu blok kontenjandan düşer."}`,
    `Grid connection capacity: ${gridOpen()?`${gridLeft()} MW of your free quota left (until ${GRID.close[1]} September)`:`the free quota closed on ${GRID.close[1]} September`}${st?`; ${st} MW more can connect to this site's battery`:""}. ${w==="store"?"This block connects to the site's battery (with storage).":"This block is deducted from the quota."}`)}</div>`;
}
// Destek mekanizması notu (support.js): depolamada kapasite ödemesi, elektrolizörde hidrojen üretim desteği; piyasada yoksa
// bu da söylenir (oyuncu nerede destek olduğunu görsün)
function supportNote(t,k){
  const m=t.mreg,nm=REG[m].n;
  if(DERATE[k]){const c=CAP[m];
    return `<div class="eqnote support">${T(`<b>Kapasite ödemesi:</b> ${c?`${nm} piyasasında 5 MW bloğa günde ${fmt$(capDay(m,k,BLOCK))} (${c.src}; gücün %${Math.round(DERATE[k]*100)}'i sayılır${k==="batt"?": 2 saatlik depo zirveyi kısa süre karşılar":""}). Tesis arızalıyken${k==="batt"?` ve batarya ${deskName()}nda boştayken`:""} ödenmez.`:`${nm} piyasasında depolamaya kapasite ödemesi yok${m==="T"?" (Türkiye'nin kapasite mekanizmasında depolamaya ilişkin hüküm bulunamadı)":""}. Avrupa ve Kuzey Amerika'da var.`}`,
      `<b>Capacity payment:</b> ${c?`in the ${nm} market, ${fmt$(capDay(m,k,BLOCK))} a day per 5 MW block (${c.src}; ${Math.round(DERATE[k]*100)}% of capacity counts${k==="batt"?": 2 hours of storage covers the peak only briefly":""}). Not paid while the plant is down${k==="batt"?" or while the battery is idle on the day-ahead desk":""}.`:`no capacity payment for storage in the ${nm} market${m==="T"?" (no provision on storage was found in Türkiye's capacity mechanism)":""}. Europe and North America have one.`}`)}</div>`;}
  if(k==="h2"){const s=H2SUB[m],g=h2Grant(m);
    return `<div class="eqnote support">${T(`<b>Hidrojen desteği:</b> ${g?`${s.src}: kg başına ${dec(g.kg,2)} $, ${s.years} ekonomik yıl. Yalnızca sahadaki rüzgâr ve güneşin o saatteki üretimiyle karşılanan elektrikten üretilen (yeşil) hidrojene ödenir: elektrolizörü güneş ya da rüzgârla aynı sahaya kur.`:s?`${s.src}; süresi geçti, yeni kurulum almaz.`:`${nm} piyasasında yürürlükte bir hidrojen üretim desteği yok${m==="T"?" (hidrojen stratejisinde hedefler var, destek mekanizması henüz yok)":""}. Avrupa ve Kuzey Amerika'da var.`}`,
      `<b>Hydrogen support:</b> ${g?`${s.src}: ${dec(g.kg,2)} $ per kg, ${s.years} economic years. Paid only on (green) hydrogen made from electricity covered by the site's own wind and solar generation in the same hour: build the electrolyser on the same site as solar or wind.`:s?`${s.src}; expired, new installations do not qualify.`:`no hydrogen production support in force in the ${nm} market${m==="T"?" (the hydrogen strategy has targets, but no support mechanism yet)":""}. Europe and North America have one.`}`)}</div>`;}
  if(k==="off"){const g=cfdGrant(m,k),s=CFD[m];
    return `<div class="eqnote support">${T(`<b>Fark sözleşmesi:</b> ${g?`${s.src}: ${dec(g.p)} $/MWh, ${s.years} ekonomik yıl (~${g.until-S.dayNo+1} gün), ilk blokla başlar. Piyasa fiyatı altındaysa fark ödenir, üstündeyse sen geri ödersin. Gerçekte ihaleyle kazanılır; oyunda ihale fiyatıyla kazanılmış sayılır.`:`${nm} piyasasında deniz üstü RES'e destek yok; Avrupa'da Britanya'nın fark sözleşmesi fiyatı var.${m==="T"?" Türkiye'nin ilk deniz üstü YEKA'sı 2027'nin ilk çeyreğine planlandı.":""}`}`,
      `<b>Contract for difference:</b> ${g?`${s.src}: ${dec(g.p)} $/MWh, ${s.years} economic years (~${dys(g.until-S.dayNo+1)}), starting with the first block. If the market price is below it, the difference is paid to you; if above, you pay it back. In reality it is won in an auction; in the game it counts as won at the auction price.`:`no support for offshore wind in the ${nm} market; in Europe there is Britain's contract for difference price.${m==="T"?" Türkiye's first offshore YEKA is planned for the first quarter of 2027.":""}`}`)}</div>`;}
  const sc=supScheme(t,k);if(sc&&sc.s.opt)return optNote(t,k,sc);
  if(EEG[k]&&EU.has(m)){const g=eegGrant(t,k),te=k==="ges"?"solar":"wind";
    return `<div class="eqnote support">${T(`<b>Piyasa primi${g?" (Almanya)":""}:</b> ${g?`${EEG[k].src}: ödül değeri ${dec(g.aw)} $/MWh, ${EEG.years} ekonomik yıl (~${g.until-S.dayNo+1} gün), ilk blokla başlar. Elektriğini piyasada satarsın; ay sonunda ${k==="ges"?"güneşin":"rüzgârın"} o ayki piyasa değeri (fiyatların ${k==="ges"?"güneş":"rüzgâr"} üretimiyle ağırlıklı ortalaması) ödülün altındaysa farkı üretimine prim olarak alırsın, üstündeyse prim yok, geri ödeme de yok. Negatif fiyatlı saatlerin üretimine prim ödenmez. Gerçekte ihaleyle kazanılır; oyunda ortalama ödül değeriyle kazanılmış sayılır.`:`${t.country||nm} için oyunda kara ${TECH[k].n} desteği tanımlı değil (veri toplanmadı). Almanya'daki sahalar piyasa primi alır; Fransa ve İtalya'da iki yönlü sözleşmeye katılabilirsin.`}`,
      `<b>Market premium${g?" (Germany)":""}:</b> ${g?`${EEG[k].src}: award value ${dec(g.aw)} $/MWh, ${EEG.years} economic years (~${dys(g.until-S.dayNo+1)}), starting with the first block. You sell your electricity on the market; at month end, if that month's market value of ${te} (the average of prices weighted by ${te} generation) is below the award, you receive the difference as a premium on your generation; if above, there is no premium and no payback either. No premium is paid on generation in negative-price hours. In reality it is won in an auction; in the game it counts as won at the average award value.`:`no support for ${TECH[k].n} on land is defined in the game for ${countryOf(t)||nm} (data not collected). Sites in Germany get a market premium; in France and Italy you can join a two-way contract.`}`)}</div>`;}
  if(k==="flo")return `<div class="eqnote support">${T(`<b>Fark sözleşmesi yok:</b> Britanya'da yüzer RES £216,49/MWh'ten sözleşme aldı (Ocak 2026), ama bu fiyat iki küçük, erken proje içindi; oyundaki yüzer RES maliyeti ticari ölçek tahmini olduğu için bu fiyat gerçekte olmayan bir kâr verirdi.`,
    `<b>No contract for difference:</b> in Britain, floating wind won contracts at £216.49/MWh (January 2026), but that price was for two small, early projects; the game's floating wind cost is a commercial-scale estimate, so this price would give a profit that does not exist in reality.`)}</div>`;
  return "";
}
// Fransa ve İtalya: iki yönlü, katılımı isteğe bağlı destek (support.js PREM.FRA, FERX). Seçim sahada o teknolojinin ilk
// bloğundan önce yapılır; karar için bu piyasada teknolojinin geçen ayki (yoksa bu ayki) piyasa değeri gösterilir
function optNote(t,k,sc){
  const s=sc.s,ferx=sc.kind==="ferx",p=ferx?s[k].p:s[k].aw,id=S.sel.id,o=S.sites[id],built=o&&S.plants.some(q=>q.t===id&&q.k===k),
    j=supJoined(o,k),tk=k==="ges"?"güneşin":"rüzgârın",te=k==="ges"?"solar":"wind",L=eegLastOf(s.m),lv=L&&L.mv?L.mv[k]:null,v=lv!=null?lv:eegMV(k,s.m);
  const ref=v!=null?T(` ${lv!=null?"Geçen ay":"Bu ay şimdiye kadar"} bu piyasada ${tk} piyasa değeri ${fmtP(v)}: bu değerle sözleşme MWh başına ${v<p?`${dec(p-v)} $ öder`:`${dec(v-p)} $ geri ödetir`}.`,
    ` ${lv!=null?`Last month the market value of ${te} in this market was`:`So far this month the market value of ${te} in this market is`} ${fmtP(v)}: at this value the contract ${v<p?`pays ${dec(p-v)} $`:`makes you pay back ${dec(v-p)} $`} per MWh.`):"";
  const how=ferx?T(`Saatlik fark sözleşmesi: üretimin her saat ${dec(p)} $/MWh'ten satılmış sayılır; fiyat altındaysa fark ödenir, üstündeyse sen geri ödersin (referans sıfırın altına inmez).`,
      `Hourly contract for difference: every hour your generation counts as sold at ${dec(p)} $/MWh; if the price is below that, the difference is paid to you; if above, you pay it back (the reference price does not go below zero).`)
    :T(`Aylık, iki yönlü: ay sonunda ${tk} piyasa değeri (fiyatların ${k==="ges"?"güneş":"rüzgâr"} üretimiyle ağırlıklı ortalaması) tarifin altındaysa farkı üretimine alırsın, üstündeyse farkı geri ödersin. Negatif fiyatlı saatlerin üretimi sayılmaz.`,
      `Monthly, two-way: at month end, if the market value of ${te} (the average of prices weighted by ${te} generation) is below the tariff, you receive the difference on your generation; if above, you pay the difference back. Generation in negative-price hours does not count.`);
  const btn=o&&!built?`<div class="actions"><button data-a="supJ" data-k="${k}">${j?T("Katılımı geri al (piyasada sat)","Withdraw (sell on the market)"):T("Sözleşmeye katıl","Join the contract")}</button></div>`:"";
  const state=built?(j?T("Bu sahada katıldın; sözleşme ilk blokla başladı.","You joined on this site; the contract started with the first block.")
      :T("Bu sahada katılmadın: üretim piyasa fiyatından satılıyor (karar ilk bloktan önce verilir).","You did not join on this site: generation is sold at the market price (the decision is made before the first block).")):
    j?T(`Katılıyorsun: ilk blokla ${s.years} ekonomik yıl başlar.`,`You are joining: ${s.years} economic years start with the first block.`)
      :T("Katılmıyorsun: üretim piyasa fiyatından satılır. Karar ilk bloktan önce; sonra değişmez.","You are not joining: generation is sold at the market price. Decide before the first block; it cannot be changed afterwards.");
  return `<div class="eqnote support"><b>${ferx?T("Fark sözleşmesi (FER X, İtalya)","Contract for difference (FER X, Italy)"):`${s.n} (${s.cn})`}:</b> ${s[k].src}: ${ferx?T("sözleşme fiyatı","contract price"):T("tarif","tariff")} ${dec(p)} $/MWh, ${T(`${s.years} ekonomik yıl, isteğe bağlı.`,`${s.years} economic years, optional.`)} ${how}${ref}${T(" Gerçekte ihaleyle kazanılır; oyunda ortalama ihale fiyatıyla kazanılmış sayılır."," In reality it is won in an auction; in the game it counts as won at the average auction price.")} <b>${state}</b>${btn}</div>`;
}
// fark sözleşmesi olan santraller (support.js): fiyat ve kalan süre
function cfdHtml(id){
  const ps=S.plants.filter(p=>p.t===id&&p.cfd);if(!ps.length)return "";
  return ps.map(p=>{const on=cfdRate(p)!=null,n=p.cfd.until-S.dayNo+1;return `<div class="status${on?" ok":""}"><b>${T("Fark sözleşmesi","Contract for difference")}${p.cfd.z?" (FER X)":""}:</b> ${TECH[p.k].n} ${p.mw} MW, ${dec(p.cfd.p)} $/MWh; ${on?T(`${n} gün kaldı. Fark günlük raporda.`,`${dys(n)} left. The difference is in the daily report.`):T("süresi doldu, üretim piyasa fiyatından satılıyor.","expired, generation is sold at the market price.")}</div>`;}).join("");
}
// piyasa primi olan santraller (support.js EEG): ödül değeri, kalan süre, bu ayın ve geçen ayın piyasa değeri
function eegHtml(id){
  const ps=S.plants.filter(p=>p.t===id&&p.eeg);if(!ps.length)return "";const o=S.sites[id],fit=o.fit&&S.dayNo<=o.fit.until;
  return ps.map(p=>{const m=p.eeg.m||"E",L=eegLastOf(m),on=eegOn(p),v=eegMV(p.k,m),lv=L&&L.mv?L.mv[p.k]:null,two=p.eeg.two,
      pr=x=>{const d=premOf(p.eeg,x);return `${fmtP(x)}${d>0?T(` (prim ${dec(d)})`,` (premium ${dec(d)})`):d<0?T(` (geri ödeme ${dec(-d)})`,` (payback ${dec(-d)})`):T(" (prim yok)"," (no premium)")}`;},n=p.eeg.until-S.dayNo+1;
    return `<div class="status${on?" ok":""}"><b>${two?T("Tamamlayıcı ödeme","Top-up payment"):T("Piyasa primi","Market premium")}:</b> ${TECH[p.k].n} ${p.mw} MW, ${two?T("tarif","tariff"):T("ödül değeri","award value")} ${dec(p.eeg.aw)} $/MWh; ${on?`${T(`${n} gün kaldı.`,`${dys(n)} left.`)}${fit?T(" Alım garantisi sürerken prim birikmez."," No premium accrues while the feed-in tariff runs."):""}${v!=null?T(` Bu ay şimdiye kadar piyasa değeri ${pr(v)}.`,` Market value so far this month ${pr(v)}.`):""}${lv!=null?T(` Geçen ay (${AYLAR[L.mo%12]}) ${pr(lv)}.`,` Last month (${AYLAR[L.mo%12]}) ${pr(lv)}.`):""} ${two?T("Fark ay sonunda ödenir ya da geri alınır.","The difference is paid or clawed back at month end."):T("Prim ay sonunda ödenir.","The premium is paid at month end.")}`:T("süresi doldu, üretim yalnızca piyasa fiyatından satılıyor.","expired, generation is sold only at the market price.")}</div>`;}).join("");
}
// Sahayı sat (sale.js): alıcı teklifinin dökümü (defter değeri ve teklif), kredi kapama, nakde geçecek tutar ve kâr/zarar.
// Kutu kapalı gelir; açıkken yeniden çizimde açık kalır (sellOpen: açık kutunun sahası). Eğitim bitince görünür.
let sellOpen=null;
const pct=v=>Math.round(v*100);
const HOW={income:T("gelir yöntemi","income approach"),young:T(`işletme geçmişi ${SALE.track} günden kısa: yatırım bedelinin %${pct(SALE.young)}'ı`,`operating history shorter than ${SALE.track} days: ${pct(SALE.young)}% of the investment cost`),
  batt:T(`arbitraj geliri kaydı yok (dengeleme ya da kapalı mod): yatırım bedelinin %${pct(SALE.young)}'ı`,`no arbitrage revenue record (balancing or off mode): ${pct(SALE.young)}% of the investment cost`),
  cap:T(`gelir yöntemi, üst sınır: yatırım bedelinin ${num(SALE.cap,2)} katı`,`income approach, upper limit: ${num(SALE.cap,2)} times the investment cost`),
  floor:T(`nakit akışı zayıf, alt sınır: yatırım bedelinin %${pct(SALE.floor)}'si`,`weak cash flow, lower limit: ${pct(SALE.floor)}% of the investment cost`)};
function sellHtml(id,o){
  const f=saleOffer(id);if(!f)return "";
  const landNote=f.items.length?"":o.permit==="ok"?T(`izinli, inşaata hazır proje: arazi bedelinin ${num(SALE.rtb,2)} katı`,`permitted, ready-to-build project: ${num(SALE.rtb,2)} times the land cost`):T(`izinsiz arazi: bedelin %${pct(SALE.raw)}'i`,`land without a permit: ${pct(SALE.raw)}% of its cost`);
  const rows=f.items.map(x=>`<tr><th scope="row">${TECH[x.p.k].n} ${x.p.mw} MW<small>${HOW[x.how]}${x.cf!=null?T(`; günlük nakit akışı ${fmt$(x.cf)}`,`; daily cash flow ${fmt$(x.cf)}`):""}</small></th><td>${fmt$(x.book)}</td><td>${fmt$(x.v)}</td></tr>`).join("");
  const g=f.gain,gl=Math.abs(g)<1?T("Defter değeriyle aynı: portföy değeri değişmez.","Same as book value: portfolio value does not change.")
    :T(`Defter değerine göre <b class="${g>0?"pos":"neg"}">${g>0?"kâr":"zarar"} ${fmt$(Math.abs(g))}</b>: portföy değeri bu kadar ${g>0?"artar":"azalır"}.`,`Against book value: <b class="${g>0?"pos":"neg"}">${g>0?"gain":"loss"} ${fmt$(Math.abs(g))}</b>: portfolio value ${g>0?"rises":"falls"} by this amount.`);
  return `<details class="sell"${sellOpen===id?" open":""}><summary>${T("Sahayı sat","Sell the site")}</summary>
    <p class="sellp">${T(`Bir altyapı fonu bu sahaya <b>${fmt$(f.price)}</b> teklif ediyor.`,`An infrastructure fund offers <b>${fmt$(f.price)}</b> for this site.`)}</p>
    <table class="pfmini selltab"><thead><tr><th></th><th>${T("Defter","Book")}</th><th>${T("Teklif","Offer")}</th></tr></thead><tbody>${rows}
      <tr><th scope="row">${o.sea?T("Deniz alanı","Sea area"):T("Arazi","Land")}${landNote?`<small>${landNote}</small>`:""}</th><td>${fmt$(f.land)}</td><td>${fmt$(f.landV)}</td></tr>
      <tr class="sum"><th scope="row">${T("Toplam","Total")}</th><td>${fmt$(f.book)}</td><td>${fmt$(f.gross)}</td></tr>
      <tr><th scope="row">${T(`İşlem masrafı %${pct(SALE.fee)}`,`Transaction fee ${pct(SALE.fee)}%`)}</th><td></td><td>−${fmt$(f.fee)}</td></tr>
      <tr class="sum"><th scope="row">${T("Satış bedeli","Sale price")}</th><td></td><td>${fmt$(f.price)}</td></tr>
      ${f.debt>0?`<tr><th scope="row">${T("Kredi kapama","Loan repayment")}</th><td></td><td>−${fmt$(f.debt)}</td></tr><tr class="sum"><th scope="row">${T("Nakde geçecek","Net to cash")}</th><td></td><td>${fmt$(f.net)}</td></tr>`:""}
    </tbody></table>
    <p class="sellp">${gl}</p>
    <p class="sellnote">${T(`Alıcı her santralin oyunda gerçekleşen günlük nakit akışını (gelir − yakıt − işletme gideri) bir yıla çevirip ömrü boyunca %${pct(SALE.wacc)} iskonto oranıyla bugüne indirger (1 ekonomik yıl ≈ ${dec(ECON_YEAR,1)} oyun günü). Alım garantisi ve dengesizlik maliyeti hesaba katılmaz. Satış geri alınamaz; saha, santralleri ve kredileri portföyden çıkar.`,
      `The buyer annualises each plant's actual daily cash flow in the game (revenue − fuel − operating cost) and discounts it over the plant's lifetime at a ${pct(SALE.wacc)}% discount rate (1 economic year ≈ ${dec(ECON_YEAR,1)} game days). The feed-in tariff and imbalance cost are not taken into account. The sale cannot be undone; the site, its plants and its loans leave the portfolio.`)} <button type="button" class="hlink" data-gloss="book">${T("Defter değeri nedir?","What is book value?")}</button></p>
    ${f.ok?"":`<div class="status bad">${T(`Nakit, sahanın kredisini kapatmaya yetmiyor (${fmt$(-f.net)} eksik).`,`Your cash is not enough to repay the site's loan (${fmt$(-f.net)} short).`)}</div>`}
    <div class="actions"><button class="dangerbtn" data-a="sell"${f.ok?"":" disabled"}>${T("Teklifi kabul et","Accept the offer")} • ${f.net>=0?"+":""}${fmt$(f.net)}</button></div></details>`;
}
async function askSell(id){
  const f=saleOffer(id),o=S.sites[id];if(!f||!o)return;
  const r=await confirmBox(T("Sahayı sat","Sell the site"),T(`${o.city||o.country} sahası ${fmt$(f.price)} bedelle satılsın mı?${f.debt>0?` ${fmt$(f.debt)} kredi bedelden kapanır, nakde ${fmt$(f.net)} geçer.`:""} ${f.gain>=0?"Kâr":"Zarar"}: ${fmt$(Math.abs(f.gain))}. Bu işlem geri alınamaz.`,
    `Sell the ${cityOf(o)||countryOf(o)} site for ${fmt$(f.price)}?${f.debt>0?` ${fmt$(f.debt)} of loans is repaid from the price, ${fmt$(f.net)} goes to cash.`:""} ${f.gain>=0?"Gain":"Loss"}: ${fmt$(Math.abs(f.gain))}. This cannot be undone.`),T("Sat","Sell"),true);
  if(!r)return;const x=sellSite(id);if(!x)return;sellOpen=null;
  toast(T("Saha satıldı","Site sold"),T(`Nakde ${fmt$(x.net)} geçti • ${x.gain>=0?"kâr":"zarar"} ${fmt$(Math.abs(x.gain))}`,`${fmt$(x.net)} added to cash • ${x.gain>=0?"gain":"loss"} ${fmt$(Math.abs(x.gain))}`),x.gain>=0?"win":"");
}

// Arazi eğimi: panelde ölçülen değer; düz arazi isteyen teknolojiler eğimli yerde çıkar (rules.js)
function slopeRow(t){
  const s=slopeOfSite(t);
  if(s===undefined)return `<span class="muted">${T("ölçülüyor…","measuring…")}</span>`;
  if(s===null)return `<span class="muted">${T("ölçülemedi (yükseklik verisine ulaşılamadı; eğim kuralı uygulanmıyor)","could not be measured (elevation data unavailable; the slope rule does not apply)")}</span>`;
  const d=s.mean<=5?T("düz","flat"):s.mean<=SLOPE.flat?T("hafif eğimli","gently sloping"):s.mean<=SLOPE.res?T("eğimli","sloping"):T("sarp","steep"),m=s.mean.toLocaleString(LOC);
  return `${T("%"+m,m+"%")} • ${d}${s.south&&s.mean>5?T(", güneye bakan yamaç",", south-facing slope"):""} <small class="rv">${T("250 m çevrenin ortalaması","average within 250 m")}</small>`;
}
function steepTxt(t){
  const s=slopeOfSite(t),ks=baseAllowed(t).filter(k=>tooSteep(k,t));if(!s||!ks.length)return "";
  const lim={ges:T(`GES en çok %${SLOPE.flat}, güneye bakan yamaçta %${SLOPE.south}`,`solar at most ${SLOPE.flat}%, ${SLOPE.south}% on a south-facing slope`),res:T(`rüzgâr türbini yolu ve platformu en çok %${SLOPE.res}`,`wind turbine access road and pad at most ${SLOPE.res}%`),
    batt:T(`batarya en çok %${SLOPE.flat}`,`battery at most ${SLOPE.flat}%`),bes:T(`biyokütle santrali en çok %${SLOPE.flat}`,`biomass plant at most ${SLOPE.flat}%`),jes:T(`jeotermal santral en çok %${SLOPE.flat}`,`geothermal plant at most ${SLOPE.flat}%`),
    h2:T(`elektrolizör en çok %${SLOPE.flat}`,`electrolyser at most ${SLOPE.flat}%`),csp:T(`CSP ayna alanı en çok %${SLOPE.flat}`,`CSP mirror field at most ${SLOPE.flat}%`)};
  return T(`Arazi eğimi %${s.mean.toLocaleString(LOC)}: ${ks.map(k=>TECH[k].n).join(", ")} için fazla eğimli (${ks.map(k=>lim[k]).join("; ")}).`,
    `Land slope ${s.mean.toLocaleString(LOC)}%: too steep for ${ks.map(k=>TECH[k].n).join(", ")} (${ks.map(k=>lim[k]).join("; ")}).`);
}
// seçili noktanın eğimi henüz ölçülmediyse ölç; satın alınmış sahaya kaydet
function measureSlope(t,id){
  if(t.sea||t.reg==="X"||t.reg==="G"||slopeOfSite(t)!==undefined)return;
  slopeOf(t.lat,t.lon).then(r=>{const o=id&&S.sites[id];if(o&&r&&o.slope===undefined){o.slope=r;save();}
    const c=selSite();if(c&&c.lat===t.lat&&c.lon===t.lon)renderPanel();});
}

// YEKDEM (Türkiye, yekdem.js): bu yılın durumu, ertesi yıl başvurusu; karar için sahanın piyasadaki ortalama satış fiyatı
function yekHtml(id){
  const s=yekStatus(id);let h=`<div class="status${s.on?" ok":""}"><b>YEKDEM ${s.y}:</b> `;
  h+=s.on?T(`katılıyor; üretim ${dec(YEKDEM.p)} $/MWh sabit fiyattan satılıyor, yıl içinde çıkılamaz.`,`joined; generation is sold at a fixed ${dec(YEKDEM.p)} $/MWh, and you cannot leave during the year.`)
    :T(`katılmıyor; üretim piyasa fiyatından satılıyor.`,`not joined; generation is sold at the market price.`);
  if(s.price!=null)h+=T(` Bu sahanın piyasadaki ortalama satış fiyatı ${dec(s.price)} $/MWh.`,` This site's average selling price on the market is ${dec(s.price)} $/MWh.`);
  h+=s.battery?T(` Sahadaki bataryanın sahanın kendi üretiminden doldurup verdiği enerji ${dec(YEKDEM.store)} $/MWh alır.`,` Energy that the site's battery charges from the site's own generation and discharges earns ${dec(YEKDEM.store)} $/MWh.`)
    :T(` Sahaya batarya eklersen, kendi üretiminden depolayıp verdiği enerji ${dec(YEKDEM.store)} $/MWh alır.`,` If you add a battery to the site, energy it stores from the site's own generation and discharges earns ${dec(YEKDEM.store)} $/MWh.`);
  h+=s.open?T(` ${s.y+1} için son başvuru ${s.deadline} (yaklaşık ${s.daysLeft} oyun günü)${s.next?"; başvurun var":""}.`,` Deadline to apply for ${s.y+1}: ${s.deadline} (about ${s.daysLeft===1?"1 game day":`${s.daysLeft} game days`})${s.next?"; you have applied":""}.`)
    :T(` ${s.y+1} başvuru dönemi kapandı${s.next?"; başvurun var":""}.`,` The application period for ${s.y+1} has closed${s.next?"; you have applied":""}.`);
  if(s.canNow)h+=T(` Yeni saha: ilk santralin işletmeye girdiği yıl için ${YEKDEM.newDays} gün içinde hemen katılabilirsin.`,` New site: for the year your first plant starts operating, you can join right away within ${YEKDEM.newDays} days.`);
  if(s.fit)h+=T(" Başlangıç desteği süren saha bu yıl katılamaz; ertesi yıl katılırsa destek biter."," A site whose starter support is still running cannot join this year; if it joins next year, the support ends.");
  h+=`</div>`+hydHtml(s.y,s.open);
  const b=[];if(s.canNow)b.push(`<button data-a="yekNow">${T(`${s.y} için şimdi katıl`,`Join now for ${s.y}`)}</button>`);
  if(s.open)b.push(`<button data-a="yekNext">${s.next?T(`${s.y+1} başvurusunu geri çek`,`Withdraw the ${s.y+1} application`):T(`${s.y+1} için başvur`,`Apply for ${s.y+1}`)}</button>`);
  return h+(b.length?`<div class="actions">${b.join("")}</div>`:"");
}
// YEKA sahası (yeka.js): sözleşmenin dönemi ve fiyatı
function yekaHtml(o){
  const s=yekaStatus(o);if(!s)return "";const tk=s.k==="res"?"RES":"GES",te=s.k==="res"?"wind":"solar";
  const ph=s.phase==="merch"?T(`Serbest piyasa dönemi: ${s.daysToFix} gün sonra ${tk} üretimi ${dec(s.p)} $/MWh sabit fiyata geçer ve ${s.fixDays} gün öyle kalır.`,`Merchant period: in ${dys(s.daysToFix)}, ${te} generation switches to a fixed price of ${dec(s.p)} $/MWh and stays there for ${dys(s.fixDays)}.`)
    :s.phase==="fixed"?T(`Sabit fiyat dönemi: ${tk} üretimi ${dec(s.p)} $/MWh'ten satılıyor (fark günlük raporda "YEKA farkı"); ${s.daysLeft} gün kaldı.`,`Fixed-price period: ${te} generation is sold at ${dec(s.p)} $/MWh (the difference appears in the daily report as "YEKA difference"); ${dys(s.daysLeft)} left.`)
    :T("Sözleşme bitti; üretim piyasa fiyatından satılıyor.","The contract has ended; generation is sold at the market price.");
  return `<div class="status${s.phase==="fixed"?" ok":""}"><b>YEKA ${s.n}:</b> ${ph}${T(` Katkı payı ${fmt$(s.fee)} (${s.bid} bin €/MW) ödendi. YEKDEM'e ayrıca başvurulamaz.`,` Contribution fee of ${fmt$(s.fee)} (${s.bid} thousand €/MW) paid. You cannot also apply for YEKDEM.`)}</div>`;
}
// Hidrolojik yıl (hydro.js): bu yılın durumu; YEKDEM kararı için ertesi yılın geçmiş yıllara göre olasılığı
const HYD_EN={kurak:"dry",normal:"normal","yağışlı":"wet","çok yağışlı":"very wet"};
function hydHtml(y,next){
  const x=hydText(y);if(!x)return "";let h=`<div class="status"><b>${x.c.i} ${T("Hidroloji","Hydrology")} ${y}:</b> ${x.t}`;
  if(next){const o=hydOdds(),ks=["kurak","normal","yağışlı","çok yağışlı"].filter(k=>o.c[k]);
    h+=T(` ${y+1} hidrolojisi 1 Ocak'ta belli olur (${o.first}–${o.last}: ${ks.map(k=>`${o.c[k]} ${k}`).join(", ")} yıl).`,` ${y+1} hydrology is revealed on 1 January (${o.first}–${o.last}: ${ks.map(k=>`${o.c[k]} ${HYD_EN[k]}`).join(", ")} years).`);}
  return h+`</div>`;
}
export function renderPanel(){const t=performance.now();renderPanelImpl();wp("renderPanel (saha paneli)",t);}
function renderPanelImpl(){
  const t=selSite(),id=S.sel.id,o=id?S.sites[id]:null,el=document.getElementById("panel");
  const latS=coord(t.lat,EN?"N":"K",EN?"S":"G"),lonS=coord(t.lon,EN?"E":"D",EN?"W":"B");
  let title,html="";
  // mobilde kapalı kartın tutamağında görünen kısa özet
  const ps=document.getElementById("peekSum");
  if(ps)ps.textContent=t.sea&&!t.shallow&&!t.deep?T("Açık okyanus","Open ocean"):t.reg==="X"?T("Antarktika","Antarctica"):t.reg==="G"?T("Grönland buz örtüsü","Greenland ice sheet"):
    o?`${cityOf(o)} • ${siteMW(id)?siteMW(id)+" MW":T("santral yok","no plant")} • ${{ok:T("izinli","permitted"),pending:T("izin bekliyor","permit pending"),rejected:T("izin reddedildi","permit rejected")}[o.permit]||T("izin yok","no permit")}`:
    `${t.urban?T("Yerleşim alanı","Built-up area"):t.sea?(t.deep?T("Derin deniz","Deep sea"):T("Sığ deniz","Shallow sea")):TER_N[t.ter]} • ${near(t)} • ${fmt$(landCost(t))}`;
  const nearS=T("En yakın şehir:","Nearest city:");
  if(t.sea&&!t.shallow&&!t.deep){el.innerHTML=`<h3>${T("Açık okyanus","Open ocean")}</h3><div class="loc">${latS} ${lonS} • ${nearS} ${near(t)}</div><div class="status bad">${T(`Kıyıya ${FLOAT_KM} km'den uzak: şebeke bağlantısı kurulamaz. Kıyıya 200 km'ye kadar sığ sularda sabit tabanlı ya da yüzer türbin, ${FLOAT_KM} km'ye kadar derin suda yüzer türbin kurulabilir.`,
    `More than ${FLOAT_KM} km from the coast: no grid connection is possible. Fixed-bottom or floating turbines can be built in shallow water up to 200 km from the coast, and floating turbines in deep water up to ${FLOAT_KM} km.`)}</div>`;return;}
  if(t.reg==="X"){el.innerHTML=`<h3>${T("Antarktika","Antarctica")}</h3><div class="loc">${latS} ${lonS}</div><div class="status bad">${T("Antarktika Antlaşması gereği ticari enerji tesisi kurulamaz. Arazi satışa kapalı.","Under the Antarctic Treaty, no commercial energy facility can be built. Land is not for sale.")}</div>`;return;}
  if(t.reg==="G"){el.innerHTML=`<h3>${T("Grönland buz örtüsü","Greenland ice sheet")}</h3><div class="loc">${latS} ${lonS}</div><div class="status bad">${T("Buz örtüsü üzerinde tesis izni verilmez ve şebeke bağlantısı yok.","No plant permits are granted on the ice sheet, and there is no grid connection.")}</div>`;return;}
  const cn=countryOf(t);
  title=t.urban&&!o?`${cn} • ${T("Yerleşim alanı","Built-up area")}`:t.sea?`${cn} • ${t.deep?T("Derin deniz","Deep sea"):T("Sığ deniz","Shallow sea")}`:`${cn} • ${TER_N[t.ter]}${t.park?" ("+parkName(t.park)+")":""}`;
  html+=`<h3>${title}</h3><div class="loc">${latS} ${lonS} • ${nearS} ${near(t)} • ${saleTxt(t)}</div>`;
  const u=o&&undoFor(id);
  if(u)html+=`<div class="undo" role="status"><span>${u.kind==="land"?(t.sea?T("Deniz alanı kiralandı","Sea area leased"):T("Arazi alındı","Land bought")):T(`+${BLOCK} MW ${TECH[u.k].n} kuruldu`,`+${BLOCK} MW ${TECH[u.k].n} built`)} (${fmt$(u.c)}). ${T("Yanlışlıkla mı? Birkaç saniye içinde tam iadeyle geri alabilirsin.","By mistake? You can undo it within a few seconds for a full refund.")}</span><button data-a="undo">${T("Geri al","Undo")}</button></div>`;
  fillRes(t);
  // noktaların yanında değer: yıllık ortalama ışınım (NASA POWER) ve rüzgârda göbek yüksekliğinde (100 m) yıllık ortalama hız
  // ile beklenen kapasite faktörü (KF). Rüzgâr noktaları KF sınıfıdır: ●●●○○ Türkiye filo ortalaması (~%33) düzeyidir.
  const ghi=`<small class="rv">${dec(ghiAt(t.lat,t.lon))} ${T("kWh/m²/gün","kWh/m²/day")}</small>`,wv=windSpeedOf(t),cf=expectedCF(wv),wc=windClass(cf),
    wd="●".repeat(wc)+"○".repeat(5-wc),
    ws=`<small class="rv" title="${T("Kapasite faktörü (KF): yıllık üretimin, santral tam güçte çalışsaydı üreteceğine oranı. Türkiye filo ortalaması ~%33 (TEİAŞ 2025).","Capacity factor (CF): annual generation as a share of what the plant would generate running at full power. Türkiye fleet average ~33% (TEİAŞ 2025).")}">${dec(wv)} m/s • ${T(`KF ≈%${Math.round(cf*100)}`,`CF ≈${Math.round(cf*100)}%`)}</small>`;
  const sunL=`<span>${T("Güneş","Sun")}</span>`,windL=`<span>${T("Rüzgâr","Wind")}</span>`;
  // yerleşim alanı (kıyı kentinde kaba kıyı çizgisi yüzünden deniz de sayılabilir): yalnızca güneş ve rüzgâr; gelgit ve eğim yok
  if(t.urban&&!o)html+=`<div class="res">${sunL}<span class="dots">${dots(t.solar||0)} ${ghi}</span>${windL}<span class="dots">${wd} ${ws}</span></div>`;
  else html+=`<div class="res">`+(t.sea?`${windL}<span class="dots">${wd} ${ws}</span>`+(t.deep?`<span>${T("Temel","Foundation")}</span><span>${T("derin su: yalnızca yüzer platform","deep water: floating platform only")}</span>`:`${sunL}<span class="dots">${dots(t.solar||0)} ${ghi}</span><span>${T("Gelgit","Tide")}</span><span class="dots">${dots(t.tide)}</span>`+
      `<span>${T("Kıyıya","To coast")}</span><span>~${Math.round(t.coastKm)} km${t.coastKm<=SPV_KM?T(" (deniz GES'i kurulabilir)"," (offshore solar possible)"):T(` (deniz GES'i en çok ${SPV_KM} km)`,` (offshore solar up to ${SPV_KM} km)`)}</span>`):
    `${sunL}<span class="dots">${dots(t.solar)} ${ghi}</span>${windL}<span class="dots">${wd} ${ws}</span><span>${T("Hidro","Hydro")}</span><span class="dots">${t.hydro?dots(t.hydro):T("–  (yalnızca dağlık bölgeler)","–  (mountainous regions only)")}</span>`+
    `<span>${T("Jeotermal","Geothermal")}</span><span class="dots">${t.geo>=0.3?dots(t.geo):T("–  (yalnızca jeotermal kuşaklar)","–  (geothermal belts only)")}</span><span>${T("Biyokütle","Biomass")}</span><span class="dots">${t.bio>=0.4?dots(t.bio):T("–  (hammadde yok)","–  (no feedstock)")}</span>`+
    `<span>${T("Eğim","Slope")}</span><span>${slopeRow(t)}</span>`)+`</div>`;
  if(!(t.urban&&!o)){measureSlope(t,id);html+=recHtml(t);}
  html+=wxHtml(t);
  const p=permitProb(t),rv=o?null:rivalNear(t.lat,t.lon);
  if(rv){const {r,s:x}=rv,d=km(t.lat,t.lon,x.lat,x.lon);
    html+=`<div class="rival" style="--rc:${r.c}"><b>${r.n}</b> • ${x.mw} MW ${TECH[x.k].n} ${x.build>0?T(`(inşaat, ${x.build} gün)`,`(under construction, ${dys(x.build)})`):T(`(Gün ${x.day}'den beri işletmede)`,`(operating since day ${x.day})`)}<br><small>${T(`${x.city} yakını, ${x.country} • ${REG[x.mreg].n} piyasası${d>=1?` • ${d.toFixed(0)} km uzakta`:""}`,`near ${cityOf(x)}, ${countryOf(x)} • ${REG[x.mreg].n} market${d>=1?` • ${d.toFixed(0)} km away`:""}`)}</small></div>`;
    html+=`<div class="status bad">${T(`Bu bölge rakip şirketin sahasına çok yakın: ${SITE_MIN_KM} km içinde yeni saha açılamaz.`,`This area is too close to a rival's site: no new site can be opened within ${SITE_MIN_KM} km.`)}</div>`;}
  else if(!o&&t.urban){
    html+=`<div class="status bad">${T(`Yerleşim alanı${t.cityKm<5?` (${t.city})`:""}: şehir ve kasabaların yapılaşmış bölgelerinde santral için arazi satın alınamaz. Kentin dışındaki tarım arazisi, mera ya da sanayi bölgelerine bak.`,
      `Built-up area${t.cityKm<5?` (${cityOf(t)})`:""}: land for plants cannot be bought in the built-up parts of cities and towns. Look at farmland, pasture or industrial zones outside the city.`)}</div>`;
  }else if(!o&&t.shore){
    html+=`<div class="status bad">${T(`Kıyı şeridi: kıyıya 1 km'den yakın noktalarda saha açılamaz. ${t.sea?"Biraz daha açığa":"Biraz daha içeriye"} bak. (Gerçekte kıyı kenar çizgisinden itibaren 100 m'lik sahil şeridinde yapılaşma yasak; oyundaki 1 km, kıyı verisinin çözünürlüğü için pay.)`,
      `Coastal strip: no site can be opened within 1 km of the coast. Look a little further ${t.sea?"offshore":"inland"}. (In reality, building is banned in a 100 m strip from the shoreline; the game's 1 km is a margin for the resolution of the coastline data.)`)}</div>`;
  }else if(!o&&t.deep&&locked("flo")){
    html+=`<div class="status bad">${T(`Derin deniz: yalnızca yüzer rüzgâr kurulabilir, o da toplam ${FLO_UNLOCK} MW kurulu güce ulaşınca açılır (şu an ${totalMW()} MW). Şimdilik kıyıya 200 km'ye kadar sığ sulara bak.`,
      `Deep sea: only floating wind can be built here, and it unlocks when you reach ${FLO_UNLOCK} MW of total installed capacity (now ${totalMW()} MW). For now, look at shallow water up to 200 km from the coast.`)}</div>`;
  }else if(!o&&!t.sea&&!allowed(t).length){
    html+=`<div class="status bad">${steepTxt(t)}${T(" Bu noktada kurulabilecek tesis yok: araziyi almak için daha düz bir yer seç."," No plant can be built at this point: pick flatter land to buy.")}</div>`;
  }else if(!o){
    if(steepTxt(t))html+=`<div class="status wait">${steepTxt(t)}</div>`;
    // eğitimde ilk arazi: seçilen yer ilk proje için uygun mu (uygun değilse satın almadan önce açıkça uyarılır)
    if(inTutorial()&&!Object.keys(S.sites).length){const sc=spotCheck(t);
      html+=sc.ok?`<div class="status ok tutspot">${T(`İlk proje için iyi bir yer: ${[sc.sun&&"güneş",sc.wind&&"rüzgâr"].filter(Boolean).join(" ve ")} güçlü, izin ihtimali yüksek.`,`A good spot for your first project: strong ${[sc.sun&&"sun",sc.wind&&"wind"].filter(Boolean).join(" and ")}, high permit odds.`)}</div>`
        :`<div class="status bad tutspot">${sc.low?T("İlk projen için uygun değil. ","Not suitable for your first project. "):""}${sc.why}${sc.low?T(" Ova, bozkır ya da çölde bir yer seç."," Pick a spot on plains, steppe or desert."):""}</div>`;}
    html+=`<div class="status">${T(`${t.sea?"Deniz alanı tahsisi":"Arazi"}: <b>${fmt$(landCost(t))}</b>. Satın aldıktan sonra izin gerekir: ${ministry(t)}. Tahmini izin ihtimali: <b>${oddsTxt(p)}</b>.${t.ter==="p"?" Korunan alanda izin neredeyse hiç verilmez.":t.ter==="f"?" Orman alanlarında izin zor çıkar.":""}`,
      `${t.sea?"Sea area allocation":"Land"}: <b>${fmt$(landCost(t))}</b>. After buying, you need a permit: ${ministry(t)}. Estimated permit odds: <b>${oddsTxt(p)}</b>.${t.ter==="p"?" Permits are almost never granted in protected areas.":t.ter==="f"?" Permits are hard to get in forest areas.":""}`)}</div>`;
    // eğim ölçülmeden arazi satılmaz: eğim uyarısı satın almadan önce görünsün (ölçüm başarısızsa düğme açılır)
    const sw=!t.sea&&slopeOfSite(t)===undefined;
    html+=`<div class="actions"><button class="pri" data-a="land" data-c="${landCost(t)}"${sw?' data-wait="1" disabled':""}>${sw?T("Eğim ölçülüyor…","Measuring slope…"):t.sea?T("Deniz alanını kirala","Lease the sea area"):T("Araziyi satın al","Buy the land")}</button></div>`;
  }else if(o.permit==="none"||o.permit==="rejected"){
    if(steepTxt(t))html+=`<div class="status wait">${steepTxt(t)}</div>`;
    if(o.permit==="rejected"){
      // ret: başvuru yolu seçilir; maliyet, süre ve tahmini onay ihtimali önceden görünür (rules.js permitOptions)
      html+=`<div class="status bad">${T(`İzin reddedildi: ${whyText(o)}. Nasıl devam edeceğini seç:`,`Permit rejected: ${whyText(o)}. Choose how to proceed:`)}</div><div class="popts">`+permitOptions(t).map(x=>{
        const dd=x.d[0]===x.d[1]?T(`${x.d[0]} gün`,dys(x.d[0])):T(`${x.d[0]}–${x.d[1]} gün`,`${x.d[0]}–${x.d[1]} days`),pp=Math.round(x.p*100);
        return `<button class="popt" data-a="permit" data-o="${x.k}" data-c="${x.fee}" aria-label="${T(`${x.l}: ${fmt$(x.fee)}, ${dd} inceleme, tahmini onay ihtimali yüzde ${pp}`,`${x.l}: ${fmt$(x.fee)}, ${dd} review, estimated approval chance ${pp} percent`)}"><b>${x.l}</b><span>${x.sub}</span><span class="pmeta">${fmt$(x.fee)} • ${dd} • ${T(`onay ~%${pp}`,`approval ~${pp}%`)}</span></button>`;}).join("")+`</div>`;}
    else{html+=`<div class="status">${T(`Arazi senin. İzin olmadan kurulum yapılamaz: ${ministry(t)}. İzin ihtimali: <b>${oddsTxt(p)}</b>.`,`The land is yours. Nothing can be built without a permit: ${ministry(t)}. Permit odds: <b>${oddsTxt(p)}</b>.`)}</div>`;
      html+=`<div class="actions"><button class="pri" data-a="permit" data-c="${permitFee(t)}">${T(`İzin başvurusu yap (${fmt$(permitFee(t))})`,`Apply for a permit (${fmt$(permitFee(t))})`)}</button></div>`;}
  }else if(o.permit==="pending"){
    html+=`<div class="status wait">${T(`İzin inceleniyor: yaklaşık ${o.days} gün kaldı.`,`Permit under review: about ${dys(o.days)} left.`)}</div>`;
  }else{
    const mw=siteMW(id),list=S.plants.filter(q=>q.t===id).map(q=>`${TECH[q.k].n} ${q.mw} MW${q.k==="batt"?` / ${q.mw*2} MWh`:q.k==="phs"?` / ${q.mw*PHS_H} MWh`:""} (${eqName(q.k,tierOf(q))}${q.down?T(", arızalı",", broken down"):""})`).join(", ");
    const fpv=mw-capMW(id);
    html+=`<div class="status ok">${T(`İzin var. Bu sahada ${mw-fpv}/${siteCap(o)} MW kurulu${o.yeka?" (YEKA sahası)":o.cap?" (küçültülmüş proje)":""}${fpv?`, gölde ayrıca ${fpv} MW yüzer GES (saha sınırına sayılmaz)`:""}${list?": "+list:""}.`,
      `Permitted. ${mw-fpv}/${siteCap(o)} MW installed on this site${o.yeka?" (YEKA site)":o.cap?" (downsized project)":""}${fpv?`, plus ${fpv} MW of floating solar on the reservoir (not counted toward the site limit)`:""}${list?": "+list:""}.`)}</div>`;
    if(mw)html+=`<div class="live" id="liveStatus">${statusText(plantStatus(id))}</div>`;
    if(o.fit&&S.dayNo<=o.fit.until){const n=o.fit.until-S.dayNo+1;html+=`<div class="status ok">${T(`Alım garantisi (başlangıç desteği): piyasa fiyatı ${o.fit.p} $/MWh'nin altında kalan saatlerde fark ödenir. ${n} gün kaldı.`,`Feed-in tariff (starter support): in hours when the market price is below ${o.fit.p} $/MWh, the difference is paid to you. ${dys(n)} left.`)}</div>`;}
    if(o.yeka)html+=yekaHtml(o);
    html+=cfdHtml(id)+eegHtml(id);
    if(fullOn()&&yekEligible(id))html+=yekHtml(id);
    else if(fullOn()&&o.mreg==="T"&&S.plants.some(q=>q.t===id&&q.k==="hes"))html+=hydHtml(yekYear(),false);
    if(mw)html+=`<div class="actions"><button data-a="fly">${T("3D yakından bak","Close-up in 3D")}</button><button data-a="cine">🎬 ${T("Sinematik tur","Cinematic tour")}</button></div>`;
    if(steepTxt(t)&&allowed(t).length)html+=`<div class="status wait">${steepTxt(t)}</div>`;
    html+=buildHtml(t);
  }
  if(o&&fullOn())html+=sellHtml(id,o);
  el.innerHTML=html;
  const sd=el.querySelector("details.sell");if(sd)sd.ontoggle=()=>{sellOpen=sd.open?id:null;};
  const wb=el.querySelector("#wxBox");if(wb)wb.ontoggle=()=>{wxOpen=wb.open;if(wb.open)document.getElementById("wxFc").innerHTML=wxFc(t);};
  el.querySelectorAll("details[data-f]").forEach(d=>{d.ontoggle=()=>{const v=d.open,f=d.dataset.f;if(f==="det")detOpen=v;else if(f==="about")aboutOpen=v;else if(f==="loan")loanOpen=v;};});
  el.querySelectorAll("button[data-a]").forEach(b=>{b.onclick=()=>{const a=b.dataset.a;if(a==="fly")flyToSite(S.sel.id);else if(a==="cine")orbitSite(S.sel.id);else if(a==="land")buyLand();else if(a==="undo")undoLast();else if(a==="permit")applyPermit(S.sel.id,b.dataset.o);else if(a==="sell")askSell(S.sel.id);else if(a==="supJ"){supToggle(S.sel.id,b.dataset.k);renderPanel();}else if(a==="yekNow"){yekJoinNow(S.sel.id);renderPanel();}else if(a==="yekNext"){yekApplyNext(S.sel.id);renderPanel();}
    else if(a==="tab"){tab=b.dataset.k;if(o&&o.permit==="ok"&&!ob().tech){ob().tech=1;checkMissions();}renderPanel();}
    else if(a==="tier"){tier=b.dataset.q;renderPanel();document.querySelector(`#panel .eqcard.t-${tier}`)?.focus();}else build(S.sel.id,b.dataset.k,b.dataset.q,b.dataset.loan==="1");};});
  updateButtons();
}
export function updateButtons(){const wn=document.getElementById("wxNow");if(wn){const t=selSite();if(t&&t.lat!=null){wn.innerHTML=wxNow(t);if(wxOpen)document.getElementById("wxFc").innerHTML=wxFc(t);}}const ls=document.getElementById("liveStatus");if(ls&&S.sel.id)ls.textContent=statusText(plantStatus(S.sel.id));document.querySelectorAll("#panel button[data-c]").forEach(b=>{let d=S.money<+b.dataset.c||!!b.dataset.wait;if(b.dataset.a==="build"&&(!fits(S.sel.id,b.dataset.k,BLOCK)||locked(b.dataset.k)||siteBlock(S.sel.id,b.dataset.k)))d=true;b.disabled=d;});}
