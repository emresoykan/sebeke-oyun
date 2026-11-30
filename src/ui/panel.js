// --- Panel ---
import { wp } from "../perfmark.js";
import { EU, BLOCK, SITE_MIN_KM, REG, TECH, TER_N, MAR_UNLOCK, MAR_PREMIUM, FLO_UNLOCK, FLOAT_KM, PHS_H, H2, CSP, FPV_COOL, SPV_GAIN, SPV_KM, YEKDEM, GRID, capexMul } from "../config.js";
import { S, selSite, save } from "../state.js";
import { allowed, locked, totalMW, landCost, permitFee, permitProb, oddsTxt, ministry, tooSteep, slopeOfSite, SLOPE, baseAllowed, siteCap, permitOptions, siteBlock, capMW, fits } from "../rules.js";
import { spotCheck, ob, proOn, inTutorial, fullOn } from "../tutorial.js";
import { checkMissions } from "../missions.js";
import { slopeOf } from "../slope.js";
import { fillRes, ghiAt } from "../world.js";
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
import { loanTerms, NEW_GEAR } from "../loans.js";
import { pf } from "../finance.js";
import { CAP, DERATE, H2SUB, CFD, EEG, PREM, FERX, capDay, h2Grant, cfdGrant, cfdRate, eegGrant, eegOn, eegMV, eegLastOf, supScheme, supJoined, supToggle, premOf } from "../support.js";
import { yekEligible, yekStatus, yekApplyNext, yekJoinNow, yekYear } from "../yekdem.js";
import { hydText, hydOdds } from "../hydro.js";
import { yekaStatus } from "../yeka.js";
import { gridWay, gridLeft, gridStore, gridOpen, gridScope } from "../grid.js";
import { saleTxt, deskName } from "../country.js";

const coord=(v,p,n)=>Math.abs(v).toFixed(2).replace(".",",")+"°"+(v>=0?p:n);
const near=t=>t.cityKm<5?`${t.city}`:`${t.city} (${t.cityKm} km)`;
let tab=null; // ekipman kartlarında seçili teknoloji

// Anlık hava ve günün kalan saatleri için 3 saatlik tahmin şeridi
function wxHtml(t){
  const w=siteWx(t),l=wxLabel(w,shape(Math.min(S.hour,23))===0),rain=w.rain>0.25?" • Yağış var":"";
  const fc=siteForecast(t,Math.min(S.hour,23)).map(({h,w})=>{const x=wxLabel(w,shape(h)===0);return `<div title="${String(h).padStart(2,"0")}:00 ${x.t}, rüzgâr ${w.hub.toFixed(0)} m/s"><small>${String(h).padStart(2,"0")}</small><span>${x.i}</span><small>${w.hub.toFixed(0)} m/s</small></div>`;}).join("");
  return `<div class="wx"><div class="wxnow"><span class="wxi">${l.i}</span><span><b>${l.t}</b> • Rüzgâr ${w.hub.toFixed(0)} m/s ${dirName(w.dir)} (türbin yüksekliği)${rain}</span></div><div class="wxfc" aria-label="Hava tahmini">${fc}</div></div>`;
}
const pctTxt=v=>"%"+(Math.round(v*1000)/10).toLocaleString("tr-TR");

// Banka kredisi açıklaması (standart kademe için): borç oranı, onu sınırlayan kural, faiz, vade ve taksit
const pc=v=>v.toLocaleString("tr-TR",{maximumFractionDigits:2});
function loanNote(t,k){
  const L=loanTerms(S.sel.id,k,"std");if(!L||L.debt<=0)return "";
  const why=L.bind==="new"?`ilk projede gerçekleşmiş üretim verisi yok, banka en çok %${Math.round(NEW_GEAR*100)} verir; bu piyasada bu teknolojide 3 günlük üretimden sonra nakit akışına göre boyutlandırılır`
    :L.bind==="gear"?`üst sınır %${pf.gear}; gerçekleşen nakit akışıyla DSCR ${pc(L.dscr)}`:`DSCR ${pc(pf.dscrM)} hedefi bağlıyor (gerçekleşen günlük nakit akışı ${fmt$(L.cfads)})`;
  return `<div class="eqnote loannote"><b>Banka kredisi:</b> borç %${Math.round(L.gear*100)} (${why}). Faiz yıllık %${pc(L.R*100)}, vade ${pf.tenor} yıl (oyunda ${L.n} gün). İlk ${L.g} gün ödemesiz: yalnızca faiz, günde ${fmt$(L.dsG)}; sonra günlük taksit ${fmt$(L.ds)}. Oyunda yatırımlar gerçeğin ~1/63'ü olduğundan 1 ekonomik yıl ≈ 5,8 oyun günü sayılır. Taksit gün sonunda nakitten düşer; ödenemezse iflas kuralı işler.</div>`;
}
// Ekipman seçimi: teknoloji sekmeleri ve her kademe için bir kart (marka, özellik, üretim, arıza riski, maliyet)
function buildHtml(t){
  const ks=allowed(t);if(!ks.length)return `<div class="status bad">${steepTxt(t)} Bu sahaya yeni tesis kurulamaz.</div>`;if(!ks.includes(tab))tab=ks[0];
  let h=`<div class="eqtabs" role="tablist">`+ks.map(k=>`<button role="tab" aria-selected="${k===tab}" class="${k===tab?"on":""}" style="${techVars(TECH[k].c)}" data-a="tab" data-k="${k}">${TECH[k].n}</button>`).join("")+`</div>`;
  h+=`<div class="eqcards">`+TIER_ORDER.map(q=>{const e=EQUIP[tab][q],c=capexOf(tab,q,t.mreg);
    const perf=tab==="batt"||tab==="phs"?`<span>Verim</span><b>${pctTxt(e.rte)}</b><span>Süre</span><b>${tab==="phs"?PHS_H:2} saat</b>`:tab==="h2"?`<span>Tüketim</span><b>${Math.round(H2.kwh/e.perf)} kWh/kg</b>`:`<span>Üretim</span><b>${pctTxt(e.perf)}</b>`;
    return `<div class="eqcard t-${q}"><div class="eqtier">${TIERS[q]}</div><div class="eqname">${eqName(tab,q)}</div><div class="eqspec">${e.spec}</div>
      <div class="eqstats">${perf}<span>Arızasız gün</span><b>${pctTxt(e.avail)}</b><span>İşletme gideri</span><b>${pctTxt(e.opex)}</b></div>
      <button class="tech" style="${techVars(TECH[tab].c)}" data-a="build" data-k="${tab}" data-q="${q}" data-c="${c}">+5 MW${tab==="batt"?" / 10 MWh":tab==="phs"?` / ${5*PHS_H} MWh`:""} • ${fmt$(c)}</button>${(()=>{if(!proOn())return "";const L=loanTerms(S.sel.id,tab,q);return L&&L.debt>0?`<button class="tech loan" style="${techVars(TECH[tab].c)}" data-a="build" data-loan="1" data-k="${tab}" data-q="${q}" data-c="${L.equity}" title="${fmt$(L.debt)} banka kredisi; ilk ${L.g} gün faiz ${fmt$(L.dsG)}/gün, sonra taksit ${fmt$(L.ds)}/gün">Kredili • ${fmt$(L.equity)} peşin</button>`:"";})()}</div>`;}).join("")+`</div>`;
  const TN={jes:`Jeotermal sürekli üretir ve tahmin hatası yoktur. İlk blokta sondaj yapılır: rezervuar beklenenin %55–110'u çıkabilir${t.well!=null?` (bu sahada %${Math.round(t.well*100)})`:""}.`,
    bes:`Biyokütle yakıt yakar: yalnızca fiyat yakıt maliyetini aştığı saatlerde çalışır. Hammadde bolluğu yakıtı ucuzlatır.`,
    flo:locked("flo")?`Yüzer rüzgâr deneyim ister: toplam ${FLO_UNLOCK} MW kurulu güce ulaşınca açılır (şu an ${totalMW()} MW).`:`Çift rotorlu yüzer platform: tek nokta bağlamayla rüzgâra kendiliğinden döner, derin suya da kurulur. Yatırımı sabit tabanlının ~1,9 katı. Fırtınada türbinler durur ama tayfun sınıfı gövde hasar görmez (fırtına kartında arıza riski yok).`,
    fpv:(siteBlock(S.sel.id,"fpv")==="lake"?`Yüzer GES baraj gölüne kurulur: önce bu sahaya HES kur. `:siteBlock(S.sel.id,"fpv")==="lakefull"?`Göl dolu: yüzer GES en çok HES'in gücü kadar kurulabilir. Daha çok HES kurarsan göl ve bağlantı büyür. `:"")+
      `Baraj gölünde yüzer ve HES'in şebeke bağlantısını paylaşır: saha sınırına sayılmaz, gücü HES'in kurulu gücüne kadar çıkabilir. Su panelleri soğuttuğu için aynı panelden ~%${Math.round((FPV_COOL-1)*100)} fazla üretir (varsayım). Yatırımı kara GES'inin ~1,2 katı (şamandıra ve çapa).`,
    spv:`Kıyıya yakın sığ denizde çelik kazıklar üstünde kafes platformlar (Çin'de 1 GW'lık örnekleri var). Arazi kullanmaz, kara GES'i gibi üretir; deniz yansıması ve serinlik ~%${Math.round((SPV_GAIN-1)*100)} fazla üretim getirir (varsayım). Yatırımı kara GES'inin ~1,4 katı (kazık, kafes, deniz kablosu). Yalnızca kıyıya ${SPV_KM} km'den yakın sığ denizde${t.coastKm!=null?` (bu saha kıyıya ~${Math.round(t.coastKm)} km)`:""}. Tuz, fırtına ve buz riski gerçekte var; oyunda ayrıca modellenmedi.`,
    phs:`Ucuz saatlerde suyu alt hazneden üst hazneye basar, pahalı saatlerde türbinden geçirir: ${PHS_H} saatlik depo, bataryanın 5 katı. Çevrimde enerjinin ~%20'si kaybolur. ${deskName()}ndaki batarya modundan bağımsız, hep arbitraj yapar.`,
    h2:`Elektrolizör, satış fiyatı hidrojenden elde edilecek gelirin altına düştüğü saatlerde şebekeden elektrik alıp hidrojen üretir (standart kademe ${H2.kwh} kWh/kg; hidrojen ${H2.price} $/kg sabit alım, varsayım: başabaş ~${Math.round(1000/H2.kwh*H2.price)} $/MWh). Öğle fiyatı sıfıra düştüğünde satılamayan güneşi bedavaya hidrojene çevirir.`,
    csp:`Aynalar güneşi kuledeki alıcıya odaklar; ısı erimiş tuzda ${CSP.h} saat saklanır, türbin günün en pahalı saatlerinde (akşam zirvesi, gece) üretir. Yalnızca doğrudan güneş ışığı işe yarar: bulutlu havada toplama hızla düşer. Yatırımı GES'in ~5 katı.`,
    mar:locked("mar")?`Gelişmekte olan teknoloji: toplam ${MAR_UNLOCK} MW kurulu güce ulaşınca açılır (şu an ${totalMW()} MW).`:`Gelgit günde iki kez güçlenir ve önceden hesaplanır; dalga havaya bağlıdır. Üretime MWh başına +${MAR_PREMIUM} $ yenilik desteği ödenir.`};
  if(proOn())h+=loanNote(t,tab); // kredi ilk satıştan sonra açılır (tutorial.js)
  h+=supportNote(t,tab)+gridNote(t,tab)+capexNote(t,tab);
  // saha dolu: düğmeler kapalı; nedeni açıkça yazılır (batarya da saha sınırına sayılır)
  const used=capMW(S.sel.id),cap=siteCap(t);
  if(tab!=="fpv"&&used+BLOCK>cap)h=`<div class="status wait sitefull">Saha dolu: ${used}/${cap} MW kurulu. Saha sınırına batarya dahil tüm tesisler sayılır; bu sahaya yeni blok eklenemez. Batarya ya da yeni santral için başka bir saha aç.</div>`+h;
  return h+`<div class="eqnote">${TN[tab]?TN[tab]+" ":""}Yüzdeler standart kademeye göre. Ekonomi aynı parayla daha çok MW kurdurur; premium 40 MW'lık saha sınırında en çok üretimi verir.</div>`;
}

// Piyasaya göre yatırım maliyeti notu (config.js CAPEX_M): katsayı 1 değilse
function capexNote(t,k){
  const x=capexMul(k,t.mreg);if(Math.abs(x-1)<0.005)return "";
  return `<div class="eqnote">Yatırım maliyeti: ${REG[t.mreg].n} piyasasında güneş santralleri küresel ortalamanın %${Math.round(Math.abs(x-1)*100)} ${x>1?"üstünde":"altında"} (IRENA 2024 bölge ortalaması). Fiyatlar buna göre.</div>`;
}
// Bağlantı kapasitesi notu (grid.js): Türkiye'de RES, GES ve deniz GES'i için kalan serbest kontenjan ve depolamalı yol;
// batarya sekmesinde bataryanın bağladığı üretim gücü
function gridNote(t,k){
  const id=S.sel.id,yr=yekYear();
  if(k==="batt"&&gridScope(id,"ges"))return `<div class="status">Bağlantı: Türkiye'de bu sahadaki her MW batarya, serbest kontenjan dışında 1 MW RES ya da GES bağlar (depolamalı). Şu an ${gridStore(id)} MW boşta.</div>`;
  const w=gridWay(id,k);if(w===null)return "";
  if(w==="none")return `<div class="status wait">Bağlantı kapasitesi yok: ${gridOpen()?`${yr} yılı serbest kontenjanın (${GRID.quota} MW) bitti`:`serbest kontenjan ${GRID.close[1]} Eylül'de kapandı, 1 Ocak'ta yenilenir`}. Bu sahaya önce batarya kur: üretim gücü sahadaki bataryanın gücünü aşamaz (depolamalı). Ya da YEKA yarışmasına gir.</div>`;
  const st=gridStore(id);
  return `<div class="status">Bağlantı kapasitesi: ${gridOpen()?`serbest kontenjanından ${gridLeft()} MW kaldı (${GRID.close[1]} Eylül'e kadar)`:`serbest kontenjan ${GRID.close[1]} Eylül'de kapandı`}${st?`; bu sahanın bataryasına ${st} MW daha bağlanabilir`:""}. ${w==="store"?"Bu blok sahadaki bataryaya bağlanır (depolamalı).":"Bu blok kontenjandan düşer."}</div>`;
}
// Destek mekanizması notu (support.js): depolamada kapasite ödemesi, elektrolizörde hidrojen üretim desteği; piyasada yoksa
// bu da söylenir (oyuncu nerede destek olduğunu görsün)
function supportNote(t,k){
  const m=t.mreg,nm=REG[m].n;
  if(DERATE[k]){const c=CAP[m];
    return `<div class="eqnote support"><b>Kapasite ödemesi:</b> ${c?`${nm} piyasasında 5 MW bloğa günde ${fmt$(capDay(m,k,BLOCK))} (${c.src}; gücün %${Math.round(DERATE[k]*100)}'i sayılır${k==="batt"?": 2 saatlik depo zirveyi kısa süre karşılar":""}). Tesis arızalıyken${k==="batt"?` ve batarya ${deskName()}nda boştayken`:""} ödenmez.`:`${nm} piyasasında depolamaya kapasite ödemesi yok${m==="T"?" (Türkiye'nin kapasite mekanizmasında depolamaya ilişkin hüküm bulunamadı)":""}. Avrupa ve Kuzey Amerika'da var.`}</div>`;}
  if(k==="h2"){const s=H2SUB[m],g=h2Grant(m);
    return `<div class="eqnote support"><b>Hidrojen desteği:</b> ${g?`${s.src}: kg başına ${g.kg.toFixed(2).replace(".",",")} $, ${s.years} ekonomik yıl. Yalnızca sahadaki rüzgâr ve güneşin o saatteki üretimiyle karşılanan elektrikten üretilen (yeşil) hidrojene ödenir: elektrolizörü güneş ya da rüzgârla aynı sahaya kur.`:s?`${s.src}; süresi geçti, yeni kurulum almaz.`:`${nm} piyasasında yürürlükte bir hidrojen üretim desteği yok${m==="T"?" (hidrojen stratejisinde hedefler var, destek mekanizması henüz yok)":""}. Avrupa ve Kuzey Amerika'da var.`}</div>`;}
  if(k==="off"){const g=cfdGrant(m,k),s=CFD[m];
    return `<div class="eqnote support"><b>Fark sözleşmesi:</b> ${g?`${s.src}: ${dec(g.p)} $/MWh, ${s.years} ekonomik yıl (~${g.until-S.dayNo+1} gün), ilk blokla başlar. Piyasa fiyatı altındaysa fark ödenir, üstündeyse sen geri ödersin. Gerçekte ihaleyle kazanılır; oyunda ihale fiyatıyla kazanılmış sayılır.`:`${nm} piyasasında deniz üstü RES'e destek yok; Avrupa'da Britanya'nın fark sözleşmesi fiyatı var.${m==="T"?" Türkiye'nin ilk deniz üstü YEKA'sı 2027'nin ilk çeyreğine planlandı.":""}`}</div>`;}
  const sc=supScheme(t,k);if(sc&&sc.s.opt)return optNote(t,k,sc);
  if(EEG[k]&&EU.has(m)){const g=eegGrant(t,k);
    return `<div class="eqnote support"><b>Piyasa primi${g?" (Almanya)":""}:</b> ${g?`${EEG[k].src}: ödül değeri ${dec(g.aw)} $/MWh, ${EEG.years} ekonomik yıl (~${g.until-S.dayNo+1} gün), ilk blokla başlar. Elektriğini piyasada satarsın; ay sonunda ${k==="ges"?"güneşin":"rüzgârın"} o ayki piyasa değeri (fiyatların ${k==="ges"?"güneş":"rüzgâr"} üretimiyle ağırlıklı ortalaması) ödülün altındaysa farkı üretimine prim olarak alırsın, üstündeyse prim yok, geri ödeme de yok. Negatif fiyatlı saatlerin üretimine prim ödenmez. Gerçekte ihaleyle kazanılır; oyunda ortalama ödül değeriyle kazanılmış sayılır.`:`${t.country||nm} için oyunda kara ${TECH[k].n} desteği tanımlı değil (veri toplanmadı). Almanya'daki sahalar piyasa primi alır; Fransa ve İtalya'da iki yönlü sözleşmeye katılabilirsin.`}</div>`;}
  if(k==="flo")return `<div class="eqnote support"><b>Fark sözleşmesi yok:</b> Britanya'da yüzer RES £216,49/MWh'ten sözleşme aldı (Ocak 2026), ama bu fiyat iki küçük, erken proje içindi; oyundaki yüzer RES maliyeti ticari ölçek tahmini olduğu için bu fiyat gerçekte olmayan bir kâr verirdi.</div>`;
  return "";
}
// Fransa ve İtalya: iki yönlü, katılımı isteğe bağlı destek (support.js PREM.FRA, FERX). Seçim sahada o teknolojinin ilk
// bloğundan önce yapılır; karar için bu piyasada teknolojinin geçen ayki (yoksa bu ayki) piyasa değeri gösterilir
function optNote(t,k,sc){
  const s=sc.s,ferx=sc.kind==="ferx",p=ferx?s[k].p:s[k].aw,id=S.sel.id,o=S.sites[id],built=o&&S.plants.some(q=>q.t===id&&q.k===k),
    j=supJoined(o,k),tk=k==="ges"?"güneşin":"rüzgârın",L=eegLastOf(s.m),lv=L&&L.mv?L.mv[k]:null,v=lv!=null?lv:eegMV(k,s.m);
  const ref=v!=null?` ${lv!=null?"Geçen ay":"Bu ay şimdiye kadar"} bu piyasada ${tk} piyasa değeri ${fmtP(v)}: bu değerle sözleşme MWh başına ${v<p?`${dec(p-v)} $ öder`:`${dec(v-p)} $ geri ödetir`}.`:"";
  const how=ferx?`Saatlik fark sözleşmesi: üretimin her saat ${dec(p)} $/MWh'ten satılmış sayılır; fiyat altındaysa fark ödenir, üstündeyse sen geri ödersin (referans sıfırın altına inmez).`
    :`Aylık, iki yönlü: ay sonunda ${tk} piyasa değeri (fiyatların ${k==="ges"?"güneş":"rüzgâr"} üretimiyle ağırlıklı ortalaması) tarifin altındaysa farkı üretimine alırsın, üstündeyse farkı geri ödersin. Negatif fiyatlı saatlerin üretimi sayılmaz.`;
  const btn=o&&!built?`<div class="actions"><button data-a="supJ" data-k="${k}">${j?"Katılımı geri al (piyasada sat)":"Sözleşmeye katıl"}</button></div>`:"";
  const state=built?(j?"Bu sahada katıldın; sözleşme ilk blokla başladı.":"Bu sahada katılmadın: üretim piyasa fiyatından satılıyor (karar ilk bloktan önce verilir)."):
    j?`Katılıyorsun: ilk blokla ${s.years} ekonomik yıl başlar.`:"Katılmıyorsun: üretim piyasa fiyatından satılır. Karar ilk bloktan önce; sonra değişmez.";
  return `<div class="eqnote support"><b>${ferx?"Fark sözleşmesi (FER X, İtalya)":`${s.n} (${s.cn})`}:</b> ${s[k].src}: ${ferx?"sözleşme fiyatı":"tarif"} ${dec(p)} $/MWh, ${s.years} ekonomik yıl, isteğe bağlı. ${how}${ref} Gerçekte ihaleyle kazanılır; oyunda ortalama ihale fiyatıyla kazanılmış sayılır. <b>${state}</b>${btn}</div>`;
}
// fark sözleşmesi olan santraller (support.js): fiyat ve kalan süre
function cfdHtml(id){
  const ps=S.plants.filter(p=>p.t===id&&p.cfd);if(!ps.length)return "";
  return ps.map(p=>{const on=cfdRate(p)!=null;return `<div class="status${on?" ok":""}"><b>Fark sözleşmesi${p.cfd.z?" (FER X)":""}:</b> ${TECH[p.k].n} ${p.mw} MW, ${dec(p.cfd.p)} $/MWh; ${on?`${p.cfd.until-S.dayNo+1} gün kaldı. Fark günlük raporda.`:"süresi doldu, üretim piyasa fiyatından satılıyor."}</div>`;}).join("");
}
// piyasa primi olan santraller (support.js EEG): ödül değeri, kalan süre, bu ayın ve geçen ayın piyasa değeri
function eegHtml(id){
  const ps=S.plants.filter(p=>p.t===id&&p.eeg);if(!ps.length)return "";const o=S.sites[id],fit=o.fit&&S.dayNo<=o.fit.until;
  return ps.map(p=>{const m=p.eeg.m||"E",L=eegLastOf(m),on=eegOn(p),v=eegMV(p.k,m),lv=L&&L.mv?L.mv[p.k]:null,two=p.eeg.two,
      pr=x=>{const d=premOf(p.eeg,x);return `${fmtP(x)}${d>0?` (prim ${dec(d)})`:d<0?` (geri ödeme ${dec(-d)})`:" (prim yok)"}`;};
    return `<div class="status${on?" ok":""}"><b>${two?"Tamamlayıcı ödeme":"Piyasa primi"}:</b> ${TECH[p.k].n} ${p.mw} MW, ${two?"tarif":"ödül değeri"} ${dec(p.eeg.aw)} $/MWh; ${on?`${p.eeg.until-S.dayNo+1} gün kaldı.${fit?" Alım garantisi sürerken prim birikmez.":""}${v!=null?` Bu ay şimdiye kadar piyasa değeri ${pr(v)}.`:""}${lv!=null?` Geçen ay (${AYLAR[L.mo%12]}) ${pr(lv)}.`:""} ${two?"Fark ay sonunda ödenir ya da geri alınır.":"Prim ay sonunda ödenir."}`:"süresi doldu, üretim yalnızca piyasa fiyatından satılıyor."}</div>`;}).join("");
}
// Sahayı sat (sale.js): alıcı teklifinin dökümü (defter değeri ve teklif), kredi kapama, nakde geçecek tutar ve kâr/zarar.
// Kutu kapalı gelir; açıkken yeniden çizimde açık kalır (sellOpen: açık kutunun sahası). Eğitim bitince görünür.
let sellOpen=null;
const pct=v=>Math.round(v*100);
const HOW={income:"gelir yöntemi",young:`işletme geçmişi ${SALE.track} günden kısa: yatırım bedelinin %${pct(SALE.young)}'ı`,
  batt:`arbitraj geliri kaydı yok (dengeleme ya da kapalı mod): yatırım bedelinin %${pct(SALE.young)}'ı`,
  cap:`gelir yöntemi, üst sınır: yatırım bedelinin ${String(SALE.cap).replace(".",",")} katı`,floor:`nakit akışı zayıf, alt sınır: yatırım bedelinin %${pct(SALE.floor)}'si`};
function sellHtml(id,o){
  const f=saleOffer(id);if(!f)return "";
  const landNote=f.items.length?"":o.permit==="ok"?`izinli, inşaata hazır proje: arazi bedelinin ${String(SALE.rtb).replace(".",",")} katı`:`izinsiz arazi: bedelin %${pct(SALE.raw)}'i`;
  const rows=f.items.map(x=>`<tr><th scope="row">${TECH[x.p.k].n} ${x.p.mw} MW<small>${HOW[x.how]}${x.cf!=null?`; günlük nakit akışı ${fmt$(x.cf)}`:""}</small></th><td>${fmt$(x.book)}</td><td>${fmt$(x.v)}</td></tr>`).join("");
  const g=f.gain,gl=Math.abs(g)<1?"Defter değeriyle aynı: portföy değeri değişmez.":`Defter değerine göre <b class="${g>0?"pos":"neg"}">${g>0?"kâr":"zarar"} ${fmt$(Math.abs(g))}</b>: portföy değeri bu kadar ${g>0?"artar":"azalır"}.`;
  return `<details class="sell"${sellOpen===id?" open":""}><summary>Sahayı sat</summary>
    <p class="sellp">Bir altyapı fonu bu sahaya <b>${fmt$(f.price)}</b> teklif ediyor.</p>
    <table class="pfmini selltab"><thead><tr><th></th><th>Defter</th><th>Teklif</th></tr></thead><tbody>${rows}
      <tr><th scope="row">${o.sea?"Deniz alanı":"Arazi"}${landNote?`<small>${landNote}</small>`:""}</th><td>${fmt$(f.land)}</td><td>${fmt$(f.landV)}</td></tr>
      <tr class="sum"><th scope="row">Toplam</th><td>${fmt$(f.book)}</td><td>${fmt$(f.gross)}</td></tr>
      <tr><th scope="row">İşlem masrafı %${pct(SALE.fee)}</th><td></td><td>−${fmt$(f.fee)}</td></tr>
      <tr class="sum"><th scope="row">Satış bedeli</th><td></td><td>${fmt$(f.price)}</td></tr>
      ${f.debt>0?`<tr><th scope="row">Kredi kapama</th><td></td><td>−${fmt$(f.debt)}</td></tr><tr class="sum"><th scope="row">Nakde geçecek</th><td></td><td>${fmt$(f.net)}</td></tr>`:""}
    </tbody></table>
    <p class="sellp">${gl}</p>
    <p class="sellnote">Alıcı her santralin oyunda gerçekleşen günlük nakit akışını (gelir − yakıt − işletme gideri) bir yıla çevirip ömrü boyunca %${pct(SALE.wacc)} iskonto oranıyla bugüne indirger (1 ekonomik yıl ≈ 5,8 oyun günü). Alım garantisi ve dengesizlik maliyeti hesaba katılmaz. Satış geri alınamaz; saha, santralleri ve kredileri portföyden çıkar. <button type="button" class="hlink" data-gloss="book">Defter değeri nedir?</button></p>
    ${f.ok?"":`<div class="status bad">Nakit, sahanın kredisini kapatmaya yetmiyor (${fmt$(-f.net)} eksik).</div>`}
    <div class="actions"><button class="dangerbtn" data-a="sell"${f.ok?"":" disabled"}>Teklifi kabul et • ${f.net>=0?"+":""}${fmt$(f.net)}</button></div></details>`;
}
async function askSell(id){
  const f=saleOffer(id),o=S.sites[id];if(!f||!o)return;
  const r=await confirmBox("Sahayı sat",`${o.city||o.country} sahası ${fmt$(f.price)} bedelle satılsın mı?${f.debt>0?` ${fmt$(f.debt)} kredi bedelden kapanır, nakde ${fmt$(f.net)} geçer.`:""} ${f.gain>=0?"Kâr":"Zarar"}: ${fmt$(Math.abs(f.gain))}. Bu işlem geri alınamaz.`,"Sat",true);
  if(!r)return;const x=sellSite(id);if(!x)return;sellOpen=null;
  toast("Saha satıldı",`Nakde ${fmt$(x.net)} geçti • ${x.gain>=0?"kâr":"zarar"} ${fmt$(Math.abs(x.gain))}`,x.gain>=0?"win":"");
}

// Arazi eğimi: panelde ölçülen değer; düz arazi isteyen teknolojiler eğimli yerde çıkar (rules.js)
function slopeRow(t){
  const s=slopeOfSite(t);
  if(s===undefined)return `<span class="muted">ölçülüyor…</span>`;
  if(s===null)return `<span class="muted">ölçülemedi (yükseklik verisine ulaşılamadı; eğim kuralı uygulanmıyor)</span>`;
  const d=s.mean<=5?"düz":s.mean<=SLOPE.flat?"hafif eğimli":s.mean<=SLOPE.res?"eğimli":"sarp";
  return `%${s.mean.toLocaleString("tr-TR")} • ${d}${s.south&&s.mean>5?", güneye bakan yamaç":""} <small class="rv">250 m çevrenin ortalaması</small>`;
}
function steepTxt(t){
  const s=slopeOfSite(t),ks=baseAllowed(t).filter(k=>tooSteep(k,t));if(!s||!ks.length)return "";
  const lim={ges:`GES en çok %${SLOPE.flat}, güneye bakan yamaçta %${SLOPE.south}`,res:`rüzgâr türbini yolu ve platformu en çok %${SLOPE.res}`,
    batt:`batarya en çok %${SLOPE.flat}`,bes:`biyokütle santrali en çok %${SLOPE.flat}`,jes:`jeotermal santral en çok %${SLOPE.flat}`,
    h2:`elektrolizör en çok %${SLOPE.flat}`,csp:`CSP ayna alanı en çok %${SLOPE.flat}`};
  return `Arazi eğimi %${s.mean.toLocaleString("tr-TR")}: ${ks.map(k=>TECH[k].n).join(", ")} için fazla eğimli (${ks.map(k=>lim[k]).join("; ")}).`;
}
// seçili noktanın eğimi henüz ölçülmediyse ölç; satın alınmış sahaya kaydet
function measureSlope(t,id){
  if(t.sea||t.reg==="X"||t.reg==="G"||slopeOfSite(t)!==undefined)return;
  slopeOf(t.lat,t.lon).then(r=>{const o=id&&S.sites[id];if(o&&r&&o.slope===undefined){o.slope=r;save();}
    const c=selSite();if(c&&c.lat===t.lat&&c.lon===t.lon)renderPanel();});
}

// YEKDEM (Türkiye, yekdem.js): bu yılın durumu, ertesi yıl başvurusu; karar için sahanın piyasadaki ortalama satış fiyatı
const dec=x=>x.toFixed(1).replace(".",",");
function yekHtml(id){
  const s=yekStatus(id);let h=`<div class="status${s.on?" ok":""}"><b>YEKDEM ${s.y}:</b> `;
  h+=s.on?`katılıyor; üretim ${dec(YEKDEM.p)} $/MWh sabit fiyattan satılıyor, yıl içinde çıkılamaz.`:`katılmıyor; üretim piyasa fiyatından satılıyor.`;
  if(s.price!=null)h+=` Bu sahanın piyasadaki ortalama satış fiyatı ${dec(s.price)} $/MWh.`;
  h+=s.battery?` Sahadaki bataryanın sahanın kendi üretiminden doldurup verdiği enerji ${dec(YEKDEM.store)} $/MWh alır.`
    :` Sahaya batarya eklersen, kendi üretiminden depolayıp verdiği enerji ${dec(YEKDEM.store)} $/MWh alır.`;
  h+=s.open?` ${s.y+1} için son başvuru ${s.deadline} (yaklaşık ${s.daysLeft} oyun günü)${s.next?"; başvurun var":""}.`:` ${s.y+1} başvuru dönemi kapandı${s.next?"; başvurun var":""}.`;
  if(s.canNow)h+=` Yeni saha: ilk santralin işletmeye girdiği yıl için ${YEKDEM.newDays} gün içinde hemen katılabilirsin.`;
  if(s.fit)h+=" Başlangıç desteği süren saha bu yıl katılamaz; ertesi yıl katılırsa destek biter.";
  h+=`</div>`+hydHtml(s.y,s.open);
  const b=[];if(s.canNow)b.push(`<button data-a="yekNow">${s.y} için şimdi katıl</button>`);
  if(s.open)b.push(`<button data-a="yekNext">${s.next?`${s.y+1} başvurusunu geri çek`:`${s.y+1} için başvur`}</button>`);
  return h+(b.length?`<div class="actions">${b.join("")}</div>`:"");
}
// YEKA sahası (yeka.js): sözleşmenin dönemi ve fiyatı
function yekaHtml(o){
  const s=yekaStatus(o);if(!s)return "";const tk=s.k==="res"?"RES":"GES";
  const ph=s.phase==="merch"?`Serbest piyasa dönemi: ${s.daysToFix} gün sonra ${tk} üretimi ${dec(s.p)} $/MWh sabit fiyata geçer ve ${s.fixDays} gün öyle kalır.`
    :s.phase==="fixed"?`Sabit fiyat dönemi: ${tk} üretimi ${dec(s.p)} $/MWh'ten satılıyor (fark günlük raporda "YEKA farkı"); ${s.daysLeft} gün kaldı.`
    :"Sözleşme bitti; üretim piyasa fiyatından satılıyor.";
  return `<div class="status${s.phase==="fixed"?" ok":""}"><b>YEKA ${s.n}:</b> ${ph} Katkı payı ${fmt$(s.fee)} (${s.bid} bin €/MW) ödendi. YEKDEM'e ayrıca başvurulamaz.</div>`;
}
// Hidrolojik yıl (hydro.js): bu yılın durumu; YEKDEM kararı için ertesi yılın geçmiş yıllara göre olasılığı
function hydHtml(y,next){
  const x=hydText(y);if(!x)return "";let h=`<div class="status"><b>${x.c.i} Hidroloji ${y}:</b> ${x.t}`;
  if(next){const o=hydOdds();h+=` ${y+1} hidrolojisi 1 Ocak'ta belli olur (${o.first}–${o.last}: ${["kurak","normal","yağışlı","çok yağışlı"].filter(k=>o.c[k]).map(k=>`${o.c[k]} ${k}`).join(", ")} yıl).`;}
  return h+`</div>`;
}
export function renderPanel(){const t=performance.now();renderPanelImpl();wp("renderPanel (saha paneli)",t);}
function renderPanelImpl(){
  const t=selSite(),id=S.sel.id,o=id?S.sites[id]:null,el=document.getElementById("panel");
  const latS=coord(t.lat,"K","G"),lonS=coord(t.lon,"D","B");
  let title,html="";
  // mobilde kapalı kartın tutamağında görünen kısa özet
  const ps=document.getElementById("peekSum");
  if(ps)ps.textContent=t.sea&&!t.shallow&&!t.deep?"Açık okyanus":t.reg==="X"?"Antarktika":t.reg==="G"?"Grönland buz örtüsü":
    o?`${o.city} • ${siteMW(id)?siteMW(id)+" MW":"santral yok"} • ${{ok:"izinli",pending:"izin bekliyor",rejected:"izin reddedildi"}[o.permit]||"izin yok"}`:
    `${t.urban?"Yerleşim alanı":t.sea?(t.deep?"Derin deniz":"Sığ deniz"):TER_N[t.ter]} • ${near(t)} • ${fmt$(landCost(t))}`;
  if(t.sea&&!t.shallow&&!t.deep){el.innerHTML=`<h3>Açık okyanus</h3><div class="loc">${latS} ${lonS} • En yakın şehir: ${near(t)}</div><div class="status bad">Kıyıya ${FLOAT_KM} km'den uzak: şebeke bağlantısı kurulamaz. Kıyıya 200 km'ye kadar sığ sularda sabit tabanlı ya da yüzer türbin, ${FLOAT_KM} km'ye kadar derin suda yüzer türbin kurulabilir.</div>`;return;}
  if(t.reg==="X"){el.innerHTML=`<h3>Antarktika</h3><div class="loc">${latS} ${lonS}</div><div class="status bad">Antarktika Antlaşması gereği ticari enerji tesisi kurulamaz. Arazi satışa kapalı.</div>`;return;}
  if(t.reg==="G"){el.innerHTML=`<h3>Grönland buz örtüsü</h3><div class="loc">${latS} ${lonS}</div><div class="status bad">Buz örtüsü üzerinde tesis izni verilmez ve şebeke bağlantısı yok.</div>`;return;}
  title=t.urban&&!o?`${t.country} • Yerleşim alanı`:t.sea?`${t.country} • ${t.deep?"Derin deniz":"Sığ deniz"}`:`${t.country} • ${TER_N[t.ter]}${t.park?" ("+t.park+")":""}`;
  html+=`<h3>${title}</h3><div class="loc">${latS} ${lonS} • En yakın şehir: ${near(t)} • ${saleTxt(t)}</div>`;
  const u=o&&undoFor(id);
  if(u)html+=`<div class="undo" role="status"><span>${u.kind==="land"?(t.sea?"Deniz alanı kiralandı":"Arazi alındı"):`+${BLOCK} MW ${TECH[u.k].n} kuruldu`} (${fmt$(u.c)}). Yanlışlıkla mı? Birkaç saniye içinde tam iadeyle geri alabilirsin.</span><button data-a="undo">Geri al</button></div>`;
  fillRes(t);
  // noktaların yanında değer: yıllık ortalama ışınım (NASA POWER) ve rüzgârda göbek yüksekliğinde (100 m) yıllık ortalama hız
  // ile beklenen kapasite faktörü (KF). Rüzgâr noktaları KF sınıfıdır: ●●●○○ Türkiye filo ortalaması (~%33) düzeyidir.
  const ghi=`<small class="rv">${ghiAt(t.lat,t.lon).toFixed(1).replace(".",",")} kWh/m²/gün</small>`,wv=windSpeedOf(t),cf=expectedCF(wv),wc=windClass(cf),
    wd="●".repeat(wc)+"○".repeat(5-wc),
    ws=`<small class="rv" title="Kapasite faktörü (KF): yıllık üretimin, santral tam güçte çalışsaydı üreteceğine oranı. Türkiye filo ortalaması ~%33 (TEİAŞ 2025).">${wv.toFixed(1).replace(".",",")} m/s • KF ≈%${Math.round(cf*100)}</small>`;
  // yerleşim alanı (kıyı kentinde kaba kıyı çizgisi yüzünden deniz de sayılabilir): yalnızca güneş ve rüzgâr; gelgit ve eğim yok
  if(t.urban&&!o)html+=`<div class="res"><span>Güneş</span><span class="dots">${dots(t.solar||0)} ${ghi}</span><span>Rüzgâr</span><span class="dots">${wd} ${ws}</span></div>`;
  else html+=`<div class="res">`+(t.sea?`<span>Rüzgâr</span><span class="dots">${wd} ${ws}</span>`+(t.deep?`<span>Temel</span><span>derin su: yalnızca yüzer platform</span>`:`<span>Güneş</span><span class="dots">${dots(t.solar||0)} ${ghi}</span><span>Gelgit</span><span class="dots">${dots(t.tide)}</span>`+
      `<span>Kıyıya</span><span>~${Math.round(t.coastKm)} km${t.coastKm<=SPV_KM?" (deniz GES'i kurulabilir)":` (deniz GES'i en çok ${SPV_KM} km)`}</span>`):
    `<span>Güneş</span><span class="dots">${dots(t.solar)} ${ghi}</span><span>Rüzgâr</span><span class="dots">${wd} ${ws}</span><span>Hidro</span><span class="dots">${t.hydro?dots(t.hydro):"–  (yalnızca dağlık bölgeler)"}</span>`+
    `<span>Jeotermal</span><span class="dots">${t.geo>=0.3?dots(t.geo):"–  (yalnızca jeotermal kuşaklar)"}</span><span>Biyokütle</span><span class="dots">${t.bio>=0.4?dots(t.bio):"–  (hammadde yok)"}</span>`+
    `<span>Eğim</span><span>${slopeRow(t)}</span>`)+`</div>`;
  if(!(t.urban&&!o))measureSlope(t,id);
  html+=`<div id="wxBox">${wxHtml(t)}</div>`;
  const p=permitProb(t),rv=o?null:rivalNear(t.lat,t.lon);
  if(rv){const {r,s:x}=rv,d=km(t.lat,t.lon,x.lat,x.lon);
    html+=`<div class="rival" style="--rc:${r.c}"><b>${r.n}</b> • ${x.mw} MW ${TECH[x.k].n} ${x.build>0?`(inşaat, ${x.build} gün)`:`(Gün ${x.day}'den beri işletmede)`}<br><small>${x.city} yakını, ${x.country} • ${REG[x.mreg].n} piyasası${d>=1?` • ${d.toFixed(0)} km uzakta`:""}</small></div>`;
    html+=`<div class="status bad">Bu bölge rakip şirketin sahasına çok yakın: ${SITE_MIN_KM} km içinde yeni saha açılamaz.</div>`;}
  else if(!o&&t.urban){
    html+=`<div class="status bad">Yerleşim alanı${t.cityKm<5?` (${t.city})`:""}: şehir ve kasabaların yapılaşmış bölgelerinde santral için arazi satın alınamaz. Kentin dışındaki tarım arazisi, mera ya da sanayi bölgelerine bak.</div>`;
  }else if(!o&&t.shore){
    html+=`<div class="status bad">Kıyı şeridi: kıyıya 1 km'den yakın noktalarda saha açılamaz. ${t.sea?"Biraz daha açığa":"Biraz daha içeriye"} bak. (Gerçekte kıyı kenar çizgisinden itibaren 100 m'lik sahil şeridinde yapılaşma yasak; oyundaki 1 km, kıyı verisinin çözünürlüğü için pay.)</div>`;
  }else if(!o&&t.deep&&locked("flo")){
    html+=`<div class="status bad">Derin deniz: yalnızca yüzer rüzgâr kurulabilir, o da toplam ${FLO_UNLOCK} MW kurulu güce ulaşınca açılır (şu an ${totalMW()} MW). Şimdilik kıyıya 200 km'ye kadar sığ sulara bak.</div>`;
  }else if(!o&&!t.sea&&!allowed(t).length){
    html+=`<div class="status bad">${steepTxt(t)} Bu noktada kurulabilecek tesis yok: araziyi almak için daha düz bir yer seç.</div>`;
  }else if(!o){
    if(steepTxt(t))html+=`<div class="status wait">${steepTxt(t)}</div>`;
    // eğitimde ilk arazi: seçilen yer ilk proje için uygun mu (uygun değilse satın almadan önce açıkça uyarılır)
    if(inTutorial()&&!Object.keys(S.sites).length){const sc=spotCheck(t);
      html+=sc.ok?`<div class="status ok tutspot">İlk proje için iyi bir yer: ${[sc.sun&&"güneş",sc.wind&&"rüzgâr"].filter(Boolean).join(" ve ")} güçlü, izin ihtimali yüksek.</div>`
        :`<div class="status bad tutspot">${sc.low?"İlk projen için uygun değil. ":""}${sc.why}${sc.low?" Ova, bozkır ya da çölde bir yer seç.":""}</div>`;}
    html+=`<div class="status">${t.sea?"Deniz alanı tahsisi":"Arazi"}: <b>${fmt$(landCost(t))}</b>. Satın aldıktan sonra izin gerekir: ${ministry(t)}. Tahmini izin ihtimali: <b>${oddsTxt(p)}</b>.${t.ter==="p"?" Korunan alanda izin neredeyse hiç verilmez.":t.ter==="f"?" Orman alanlarında izin zor çıkar.":""}</div>`;
    // eğim ölçülmeden arazi satılmaz: eğim uyarısı satın almadan önce görünsün (ölçüm başarısızsa düğme açılır)
    const sw=!t.sea&&slopeOfSite(t)===undefined;
    html+=`<div class="actions"><button class="pri" data-a="land" data-c="${landCost(t)}"${sw?' data-wait="1" disabled':""}>${sw?"Eğim ölçülüyor…":t.sea?"Deniz alanını kirala":"Araziyi satın al"}</button></div>`;
  }else if(o.permit==="none"||o.permit==="rejected"){
    if(steepTxt(t))html+=`<div class="status wait">${steepTxt(t)}</div>`;
    if(o.permit==="rejected"){
      // ret: başvuru yolu seçilir; maliyet, süre ve tahmini onay ihtimali önceden görünür (rules.js permitOptions)
      html+=`<div class="status bad">İzin reddedildi: ${o.why}. Nasıl devam edeceğini seç:</div><div class="popts">`+permitOptions(t).map(x=>{
        const dd=x.d[0]===x.d[1]?`${x.d[0]} gün`:`${x.d[0]}–${x.d[1]} gün`,pp=Math.round(x.p*100);
        return `<button class="popt" data-a="permit" data-o="${x.k}" data-c="${x.fee}" aria-label="${x.l}: ${fmt$(x.fee)}, ${dd} inceleme, tahmini onay ihtimali yüzde ${pp}"><b>${x.l}</b><span>${x.sub}</span><span class="pmeta">${fmt$(x.fee)} • ${dd} • onay ~%${pp}</span></button>`;}).join("")+`</div>`;}
    else{html+=`<div class="status">Arazi senin. İzin olmadan kurulum yapılamaz: ${ministry(t)}. İzin ihtimali: <b>${oddsTxt(p)}</b>.</div>`;
      html+=`<div class="actions"><button class="pri" data-a="permit" data-c="${permitFee(t)}">İzin başvurusu yap (${fmt$(permitFee(t))})</button></div>`;}
  }else if(o.permit==="pending"){
    html+=`<div class="status wait">İzin inceleniyor: yaklaşık ${o.days} gün kaldı.</div>`;
  }else{
    const mw=siteMW(id),list=S.plants.filter(q=>q.t===id).map(q=>`${TECH[q.k].n} ${q.mw} MW${q.k==="batt"?` / ${q.mw*2} MWh`:q.k==="phs"?` / ${q.mw*PHS_H} MWh`:""} (${eqName(q.k,tierOf(q))}${q.down?", arızalı":""})`).join(", ");
    const fpv=mw-capMW(id);
    html+=`<div class="status ok">İzin var. Bu sahada ${mw-fpv}/${siteCap(o)} MW kurulu${o.yeka?" (YEKA sahası)":o.cap?" (küçültülmüş proje)":""}${fpv?`, gölde ayrıca ${fpv} MW yüzer GES (saha sınırına sayılmaz)`:""}${list?": "+list:""}.</div>`;
    if(mw)html+=`<div class="live" id="liveStatus">${statusText(plantStatus(id))}</div>`;
    if(o.fit&&S.dayNo<=o.fit.until)html+=`<div class="status ok">Alım garantisi (başlangıç desteği): piyasa fiyatı ${o.fit.p} $/MWh'nin altında kalan saatlerde fark ödenir. ${o.fit.until-S.dayNo+1} gün kaldı.</div>`;
    if(o.yeka)html+=yekaHtml(o);
    html+=cfdHtml(id)+eegHtml(id);
    if(fullOn()&&yekEligible(id))html+=yekHtml(id);
    else if(fullOn()&&o.mreg==="T"&&S.plants.some(q=>q.t===id&&q.k==="hes"))html+=hydHtml(yekYear(),false);
    if(mw)html+=`<div class="actions"><button data-a="fly">3D yakından bak</button><button data-a="cine">🎬 Sinematik tur</button></div>`;
    if(steepTxt(t)&&allowed(t).length)html+=`<div class="status wait">${steepTxt(t)}</div>`;
    html+=buildHtml(t);
  }
  if(o&&fullOn())html+=sellHtml(id,o);
  el.innerHTML=html;
  const sd=el.querySelector("details.sell");if(sd)sd.ontoggle=()=>{sellOpen=sd.open?id:null;};
  el.querySelectorAll("button[data-a]").forEach(b=>{b.onclick=()=>{const a=b.dataset.a;if(a==="fly")flyToSite(S.sel.id);else if(a==="cine")orbitSite(S.sel.id);else if(a==="land")buyLand();else if(a==="undo")undoLast();else if(a==="permit")applyPermit(S.sel.id,b.dataset.o);else if(a==="sell")askSell(S.sel.id);else if(a==="supJ"){supToggle(S.sel.id,b.dataset.k);renderPanel();}else if(a==="yekNow"){yekJoinNow(S.sel.id);renderPanel();}else if(a==="yekNext"){yekApplyNext(S.sel.id);renderPanel();}
    else if(a==="tab"){tab=b.dataset.k;if(o&&o.permit==="ok"&&!ob().tech){ob().tech=1;checkMissions();}renderPanel();}else build(S.sel.id,b.dataset.k,b.dataset.q,b.dataset.loan==="1");};});
  updateButtons();
}
export function updateButtons(){const wb=document.getElementById("wxBox");if(wb){const t=selSite();if(t&&t.lat!=null)wb.innerHTML=wxHtml(t);}const ls=document.getElementById("liveStatus");if(ls&&S.sel.id)ls.textContent=statusText(plantStatus(S.sel.id));document.querySelectorAll("#panel button[data-c]").forEach(b=>{let d=S.money<+b.dataset.c||!!b.dataset.wait;if(b.dataset.a==="build"&&(!fits(S.sel.id,b.dataset.k,BLOCK)||locked(b.dataset.k)||siteBlock(S.sel.id,b.dataset.k)))d=true;b.disabled=d;});}
