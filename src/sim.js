// Simülasyon: günlük fiyat üretimi, saatlik tick, gün sonu kapanışı
import { BASE, EFF, BLOCK, REG, MARKETS, TECH, PROD, GEO_CF, BIO_FUEL, MAR_PREMIUM, BANKRUPT_DAYS, PRICE, PHS_H, H2, CSP, FLEET_CF, YEKDEM, priceCap, priceFloor } from "./config.js";
import { finishDay, recordResult } from "./modes.js";
import { dayNet, closeLedger, contractDifference } from "./economy.js";
import { validDay } from "./checkpoint.js";
import { draw } from "./random.js";
import { payLoans, totalDebt } from "./loans.js";
import { placeName } from "./world.js";
import { S, D, setD, save, addLog } from "./state.js";
import { optProb, rejectWhy, landCost } from "./rules.js";
import { noteHour, ob } from "./tutorial.js";
import { rnd, clamp, shape, fmt$, fmtP } from "./utils.js";
import { num, T } from "./i18n.js";
import { render, renderReport, showLose } from "./ui/hud.js";
import { renderPanel } from "./ui/panel.js";
import { drawMap } from "./ui/map.js";
import { eqOf, eqName } from "./equipment.js";
import { spec, checkAch } from "./profile.js";
import { renderProfileChip } from "./ui/profile.js";
import { factor, salePrice, priceMods, ageMods } from "./mods.js";
import { maybeEvent } from "./events.js";
import { checkMissions } from "./missions.js";
import { dayFx, celebrate, toast } from "./ui/fx.js";
import { initWx, stepWx, forecast, sampleWx, clearFactor, setSeason } from "./weather.js";
import { CAL, setCalendar, noonAmp, demandOf, seasonOf, fmtDate, doyOf, AYLAR } from "./calendar.js";
import { MREF, siteWx, clock, fleetWind } from "./wxsite.js";
import { RENEW, PV, production, cspHeat, dayAhead, settle, deskSummary } from "./market.js";
import { openDesk } from "./ui/desk.js";
import { acc } from "./finance.js";
import { rivalsDay, rivalCap } from "./rivals.js";
import { news, realNews } from "./news.js";
import { leagueDay } from "./league.js";
import { capDay, DERATE, h2Rate, cfdRate, cfdMigrate, EEG, PREM, eegOn, eegMigrate, eegDay, eegSettle } from "./support.js";
import { yekYear, yekOn, yekSettle, yekBatt, yekDay } from "./yekdem.js";
import { hydDay, hydShift, hydVol } from "./hydro.js";
import { dayFactor, dayNews } from "./daytype.js";
import { yekaOn, yekaSettle, yekaDay } from "./yeka.js";
import { gridDay } from "./grid.js";
import { mktOn } from "./country.js";

const site=id=>S.sites[id];
const SEASON_NOTE=T({spr:"Kar erimesiyle HES'lere bol su geliyor, talep düşük: fiyatlar gevşer.",sum:"Uzun günler GES'i parlatıyor; sıcak hava akşam talebini artırır, Ege'de meltem esiyor.",aut:"Günler kısalıyor, yağışlar başlıyor.",win:"Kısa günler GES üretimini düşürür; fırtınalar ve kar artar, rüzgâr güçlenir, ısınma talebi fiyatları yükseltir."},
  {spr:"Snowmelt brings plenty of water to hydro plants and demand is low: prices ease.",sum:"Long days make solar shine; hot weather lifts evening demand and the meltemi blows over the Aegean.",aut:"Days are getting shorter and the rains begin.",win:"Short days cut solar generation; storms and snow increase, the wind picks up and heating demand pushes prices up."});

export function resumeDay(){
  const checkpoint=S.checkpoint;
  const resume=validDay(S,MARKETS);
  delete S.checkpoint;
  if(resume){
    setCalendar(S.dayNo);
    setSeason(CAL.decl,doyOf(CAL.date));
    setD({...checkpoint.data,wxf:forecast(checkpoint.weather,24)});
    Object.assign(LIVE,D.live||{});
    return;
  }
  // Eski dosyalarda günlük toplamlar eksik. Geçmiş saatleri tekrar oynatma.
  const legacy=S.newsDay===S.dayNo && S.wx;
  S.hour=legacy?Math.min(23,Math.max(0,Math.floor(S.hour||0))):0;
  newDay(!!legacy);
}

export function newDay(legacy=false){
  // takvim ve mevsim: gün uzunluğu, güneş yüksekliği, hava sistemlerinin enlemi ve talep
  const prev=seasonOf(CAL.date);setCalendar(S.dayNo);setSeason(CAL.decl,doyOf(CAL.date));
  const sn=seasonOf(CAL.date);if(S.dayNo>1&&sn.k!==prev.k&&S.seasonSeen!==sn.k){S.seasonSeen=sn.k;addLog(T(`${sn.i} ${sn.n} geldi (${fmtDate(CAL.date)}). ${SEASON_NOTE[sn.k]}`,`${sn.i} ${sn.n} has arrived (${fmtDate(CAL.date)}). ${SEASON_NOTE[sn.k]}`));toast(T(`${sn.i} ${sn.n} geldi`,`${sn.i} ${sn.n} has arrived`),SEASON_NOTE[sn.k]);news(sn.i,T(`${sn.n} geldi. ${SEASON_NOTE[sn.k]}`,`${sn.n} has arrived. ${SEASON_NOTE[sn.k]}`),"season");}
  const fresh=S.newsDay!==S.dayNo;S.newsDay=S.dayNo; // sayfa yeniden yüklenince aynı günün haberleri ve rakip hamleleri tekrarlanmasın
  S.plants.forEach(p=>{if(!p.m&&S.sites[p.t])p.m=S.sites[p.t].mreg;}); // eski kayıt: santralin piyasası (proje ekonomisi)
  yekDay();hydDay();gridDay();cfdMigrate();eegMigrate();realNews();if(mktOn("T"))dayNews(CAL.date,S,news); // YEKDEM yıl geçişi ve son başvuru hatırlatması; yılın hidrolojisi; bağlantı kontenjanı; gerçek dünyadan tarihli haberler; Türkiye'nin tatil haberi (Türkiye'de sahası olana)
  if(fresh)rivalsDay();
  if(!S.wx)S.wx=initWx(Math.floor(draw("weather")*2**31));
  const z=()=>Object.fromEntries(PROD.map(k=>[k,0]));
  setD({dayNo:S.dayNo,opening:S.money,st:{E:z(),R:z(),imb:0,bNet:0,pNet:0,cap:0,h2kg:0,h2R:0,h2C:0,h2Z:0,h2Sub:0,h2G:0,curt:0,opex:0,sBase:0,da:0,dev:0,short:0,surp:0,bBal:0,fcErr:0,fcE:0,fee:0,fuel:0,fit:0,yek:0,yeka:0,cfd:0,mp:0},wxf:forecast(S.wx,24)});
  eegPay(); // Almanya piyasa primi: ay değiştiyse biten ayın primi (support.js)
  MARKETS.forEach(k=>{
    // piyasanın temsilî noktasındaki saatlik hava tahmini: bulut güneş üretimini, rüzgâr rüzgâr üretimini, sıcak hava akşam talebini belirler
    const [la,lo]=MREF[k],ws=D.wxf.slice(0,24).map(x=>sampleWx(x,la,lo));
    // rüzgâr: filosu tanımlı piyasada filonun saatlik kapasite oranı, uzun dönem ortalamasına bölünmüş (ortalama ~1); diğerlerinde
    // temsilî noktanın rüzgâr hızı
    let fw=Array.from({length:24},(_,h)=>fleetWind(k,h));if(fw[0]==null)fw=null;
    const sunH=ws.map(w=>clamp(clearFactor(w.c)/0.8,0.25,1.1)),windH=fw&&FLEET_CF[k]?fw.map(f=>clamp(f/FLEET_CF[k],0,3)):ws.map(w=>clamp(w.v/7,0.3,1.8));
    const solarMW=S.plants.filter(p=>PV.includes(p.k)&&site(p.t).mreg===k).reduce((a,p)=>a+p.mw,0);
    // rakiplerin işletmedeki güneşi öğle fiyatını, rüzgârı rüzgârlı saatlerin fiyatını düşürür; Türkiye'de yılın hidrolojisi
    // (hydro.js) saatlik fiyattan bir tutar düşürür ya da ekler (yağışlı yılda akşam zirvesinde az). Türkiye'de güneş etkisi
    // aya göre değişir (REG.T.sm) ve fiyat azami fiyatı (REG.T.cap) aşmaz
    const rc=rivalCap(k),mS=Math.min(S.mSolar[k],solarCap(k))+solarMW/200+rc.ges/(REG[k].rg||1000), mult=REG[k].mult, dem=REG[k].dem?REG[k].dem[CAL.date.getUTCMonth()]:demandOf(CAL.date,la), amp=noonAmp(la,CAL.decl), wk=PRICE.wind*(REG[k].wk||1)*(1+rc.res/400),sk=PRICE.solar*(REG[k].sk||1)*(REG[k].sm?REG[k].sm[CAL.date.getUTCMonth()]:1),hy=k==="T"?BASE.map((_,h)=>hydShift(CAL.date,h)):null;
    const nz=REG[k].nz??0.16,dtf=REG[k].dt?dayFactor(CAL.date,REG[k].dt):null; // hafta sonu ve tatilde gündüz talebi düşük (daytype.js)
    // ham fiyat (kalibrasyon ölçümü için saklanır); taban 0, Avrupa ve İberya'da negatif (priceFloor), tavan priceCap
    const raw=BASE.map((b,h)=>mult*(PRICE.lvl*b*dem*(dtf?dtf[h]:1)*(1-nz/2+nz*draw("market"))*(h>=17&&h<=22?1+PRICE.heat*ws[h].heat:1)-sk*mS*shape(h)*amp*sunH[h]-wk*windH[h]-(hy?hy[h]:0))),price=raw.map(x=>Math.min(priceCap(k),priceFloor(k,x)));
    const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
    // fleet ve sunP: filonun saatlik rüzgâr kapasite oranı ve piyasanın güneş üretim profili (kalibrasyon ölçümleri için)
    D[k]={sun:avg(sunH.filter((_,h)=>shape(h)>0)),windDay:avg(windH),fleet:fw,sunP:sunH.map((s,h)=>shape(h)*amp*s),price,raw,gen:Array.from({length:24},()=>({s:0,w:0,h:0,b:0,j:0,o:0,m:0,c:0}))};
    priceMods(k,D[k]); // olay etkileri, günlük ortalama ve batarya planı
  });
  S.plants.forEach(p=>{if(p.k!=="hes")return;const t=site(p.t),pr=D[t.mreg].price;
    let budget=p.down?0:p.mw*24*t.hydro*(0.25+rnd()*0.3)*eqOf(p).perf*factor("out",t.mreg,"hes")*(0.6+1.2*(p.wet??0.35))*(t.mreg==="T"?hydVol():1);p.plan=Array(24).fill(0); // son günlerin yağışı ve kar erimesi; Türkiye'de yılın hidrolojisi
    [...Array(24).keys()].filter(h=>pr[h]>=0).sort((a,b)=>pr[b]-pr[a]).forEach(h=>{const e=Math.min(p.mw,budget);p.plan[h]=e;budget-=e;});}); // negatif fiyatlı saatte su saklanır
  S.plants.forEach(p=>{if(p.k==="bes")planBio(p);else if(p.k==="phs")planStore(p);else if(p.k==="h2")planH2(p);else if(p.k==="csp")planCSP(p);});
  if(fresh)dailyNews();
  yekaDay(); // YEKA yarışması (yeka.js): her yıl 2 Kasım'dan sonra bir kez; bugünün fiyatları hesaplandıktan sonra
  dayAhead(); // GÖP: üretim tahmini ve teklif
  if(!legacy&&S.desk.fc==="pre"){const f=deskSummary().fee;S.money-=f;D.st.fee=f;}
}

// Günün haberleri: oyuncu sahaları için hava uyarıları, piyasa fiyat rekorları ve sıfır fiyat
function dailyNews(){
  let warn=0;
  Object.values(S.sites).forEach(t=>{if(warn>=2)return;const ks=new Set(S.plants.filter(p=>site(p.t)===t).map(p=>p.k));if(!ks.size)return;
    let mx=0,hm=0,snow=false;for(let h=0;h<24;h++){const w=siteWx(t,h);if(w.hub>mx){mx=w.hub;hm=h;}if(w.snow)snow=true;}
    if((ks.has("res")||ks.has("off")||ks.has("flo"))&&mx>25){news("⛈️",T(`Fırtına uyarısı: ${placeName(t)} için saat ${String(hm).padStart(2,"0")}:00 civarı ${mx.toFixed(0)} m/s rüzgâr bekleniyor, türbinler durabilir.`,`Storm warning: winds of ${mx.toFixed(0)} m/s expected at ${placeName(t)} around ${String(hm).padStart(2,"0")}:00; turbines may stop.`),"wx");warn++;}
    else if((ks.has("ges")||ks.has("fpv")||ks.has("spv"))&&snow&&!(t.snowDays>0)){news("🌨️",T(`Kar uyarısı: ${placeName(t)} için kar bekleniyor, paneller örtülebilir.`,`Snow warning: snow expected at ${placeName(t)}; panels may get covered.`),"wx");warn++;}});
  if(!S.rec)S.rec={};
  // fiyat haberleri oyuncunun santrali olan piyasalardan; Türkiye ayrıca orada sahası varsa ya da henüz hiç sahası yoksa
  const pm=S.plants.map(p=>site(p.t).mreg),mk=new Set(mktOn("T")?["T",...pm]:pm);
  mk.forEach(k=>{const pr=D[k].price,mx=Math.max(...pr),h=pr.indexOf(mx),r=S.rec[k];
    if(!r){S.rec[k]={max:mx,z:-99};return;}
    if(mx>r.max){r.max=mx;if(S.dayNo>3)news("📈",T(`${REG[k].n} piyasasında rekor: saat ${String(h).padStart(2,"0")}:00 için ${Math.round(mx)} $/MWh.`,`Record in the ${REG[k].n} market: ${Math.round(mx)} $/MWh for ${String(h).padStart(2,"0")}:00.`),"price");}
    const mn=Math.min(...pr);
    if(mn<0&&!r.neg){r.neg=1;r.z=S.dayNo;news("📉",T(`${REG[k].n} piyasasında fiyat eksiye indi (${fmtP(mn)}): üreten para öder. GES ve RES bu saatlerde üretmez; batarya ve elektrolizör şebekeden elektrik alırken para kazanır.`,`The price in the ${REG[k].n} market went negative (${fmtP(mn)}): generators pay to produce. Solar and wind plants do not generate in these hours; batteries and electrolysers earn money while drawing power from the grid.`),"price");}
    else if(pr.some(v=>v<=0.5)&&S.dayNo-r.z>=7){r.z=S.dayNo;news(mn<0?"📉":"☀️",mn<0?T(`${REG[k].n} piyasasında öğle fiyatı yine eksiye iniyor (${fmtP(mn)}): güneş ve rüzgâr arzı talebi aşıyor.`,`The midday price in the ${REG[k].n} market is going negative again (${fmtP(mn)}): solar and wind supply exceeds demand.`):T(`${REG[k].n} piyasasında öğle fiyatı sıfıra iniyor: güneş arzı talebi aşıyor.`,`The midday price in the ${REG[k].n} market is dropping to zero: solar supply exceeds demand.`),"price");}});
}

// Haritadaki canlı görünüm için son oyun saatinin saha başına üretimi (MW; batarya şarjı eksi), satış geliri ($) ve o saatte
// çalışan ünite sayısı (u: üreten, şarj/deşarj eden ya da elektrik çeken santralin 5 MW'lık blokları)
export const LIVE={};
const live=(id,e,r,p)=>{const o=LIVE[id]||(LIVE[id]={mw:0,r:0,u:0});o.mw+=e;o.r+=r;if(p&&Math.abs(e)>0.01)o.u+=Math.max(1,Math.round(p.mw/BLOCK));};
export function tick({paint=true}={}){
  if(S.challenge?.result)return;
  const h=S.hour, st=D.st; let cash=0;
  const output=()=>PROD.reduce((n,k)=>n+st.E[k],0);
  const prev={mwh:output(),opex:st.opex,imb:st.imb,ppa:st.ppa||0};
  for(const k in LIVE)delete LIVE[k];
  const dev={},val={},batts={},bm=S.desk?S.desk.batt:"arb"; // piyasa başına sapma (gerçek − taahhüt) ve değeri
  const ren={},h2s=[]; // saha başına bu saatin rüzgâr/güneş/deniz üretimi (kısıntı öncesi) ve elektrolizörler (yeşil hidrojen desteği)
  const Y=yekYear(),yg={},yv={},yev=[]; // YEKDEM (yekdem.js): saha başına uygun üretim ve satış değeri, batarya olayları
  const ag={},av={}; // YEKA (yeka.js): sabit fiyat dönemindeki sahalar
  S.plants.forEach(p=>{
    const t=site(p.t), M=D[t.mreg], m=t.mreg, pr=M.price[h], g=M.gen[h], q=eqOf(p), ac=acc(p);
    const ox=TECH[p.k].opex*q.opex*p.mw/BLOCK/24;st.opex+=ox;cash-=ox;
    ac.cap+=p.mw;ac.h++; // proje ekonomisi kaydı (finance.js): arızalı saatler de sayılır, kapasite faktörünü düşürür
    const sp=salePrice(m,p.k,h,pr);
    if(p.down){ // arızalı santral üretmez, işletme gideri sürer; GÖP'te sattığı miktar eksik üretim olarak dengesizliğe düşer
      const c=p.cm?p.cm[h]:0;if(c){cash+=c*sp;st.da+=c*sp;dev[m]=(dev[m]||0)-c;val[m]=(val[m]||0)-c*sp;}return;}
    // kapasite ödemesi (support.js): depolama kullanılabilir olduğu her saat; GÖP masasında "boşta" batarya almaz
    if(DERATE[p.k]&&!(p.k==="batt"&&bm==="off")){const c=capDay(m,p.k,p.mw)/24;if(c){cash+=c;st.cap+=c;ac.r+=c;ac.cp=(ac.cp||0)+c;}}
    const w=siteWx(t,h);
    if(p.k==="hes"){if(w.snow)p.snowAcc=(p.snowAcc||0)+w.rain;else p.wetAcc=(p.wetAcc||0)+w.rain;}
    if(w.snow&&PV.includes(p.k))t.snowDays=2; // paneller karla kaplanır
    if(RENEW.includes(p.k)){
      let {e,v}=production(p,h);if(p.k==="res"||p.k==="off"||p.k==="flo")stormCheck(p,t,v);ren[p.t]=(ren[p.t]||0)+e;
      if(sp<0||(PV.includes(p.k)&&sp<=0)){st.curt+=e;e=0;} // negatif fiyatta (Avrupa, İberya) üreten para öder: bütün yenilenebilirler kısar
      const c=p.cm?p.cm[h]:e; // GÖP taahhüdü (gün ortasında kurulan santralde üretimin kendisi)
      cash+=c*sp;st.da+=c*sp;dev[m]=(dev[m]||0)+e-c;val[m]=(val[m]||0)+(e-c)*sp;
      ac.spot=(ac.spot??ac.r)+e*sp;ac.e+=e;ac.r+=e*sp;live(p.t,e,e*sp,p);st.E[p.k]+=e;st.R[p.k]+=e*sp;st.fcErr+=Math.abs(e-(p.fc?p.fc[h]:e));st.fcE+=e;
      if(p.k==="mar"){const x=e*MAR_PREMIUM;cash+=x;st.R.mar+=x;ac.r+=x;} // yenilik desteği gerçekleşen üretime ödenir
      // fark sözleşmesi (support.js, deniz üstü RES): gerçekleşen üretim sözleşme fiyatıyla satış fiyatı arasındaki farkı alır ya da
      // öder; proje gelirine (ac) katılır
      // İtalya FER X (z): referans sıfırın altına inmez; alım garantisi sürerken uzlaştırılmaz (iki destek üst üste binmez)
      const cf=cfdRate(p);if(cf!=null&&e>0&&!(p.cfd.z&&t.fit&&S.dayNo<=t.fit.until)){const x=e*(cf-(p.cfd.z?Math.max(0,sp):sp));cash+=x;st.cfd+=x;ac.r+=x;ac.cf=(ac.cf||0)+x;live(p.t,0,x);}
      // piyasa primi (support.js EEG, Almanya): uygun üretim ay boyunca birikir, prim ay sonunda ödenir (eegPay). Negatif fiyatlı
      // saat ve başlangıç desteği (alım garantisi) süresi sayılmaz
      if(e>0&&pr>=0&&eegOn(p)&&!(t.fit&&S.dayNo<=t.fit.until))p.eegE=(p.eegE||0)+e;
      // alım garantisi (ilk proje, config.js FIT): piyasa fiyatı tabanın altındaysa fark gerçekleşen üretime ödenir. Proje
      // ekonomisine (ac) katılmaz: ömür boyu getiri hesabı desteksiz piyasa fiyatıyla kalır
      // YEKDEM ve YEKA (sabit fiyat; saatlik fark gün sonunda uzlaştırılır)
      const yk=YEKDEM.kinds.includes(p.k)&&yekOn(p.t,Y),ya=!yk&&yekaOn(t,p.k);
      // Sözleşme piyasa fiyatı üzerinden gerçekleşen fiziksel teslimatı sabitler.
      const floor=t.fit&&S.dayNo<=t.fit.until;
      const covered=!yk&&!ya&&!floor&&!p.cfd&&!eegOn(p)&&t.ppa?.k===p.k&&t.ppa.from<=S.dayNo&&S.dayNo<=t.ppa.until;
      if(covered){
        const diff=contractDifference(t.ppa,S.dayNo,e,sp);
        st.ppa=(st.ppa||0)+diff;cash+=diff;ac.r+=diff;live(p.t,0,diff);
      }else if(!yk&&!ya&&!floor&&!p.cfd)st.exposure=(st.exposure||0)+e*sp;
      if(yk){yg[p.t]=(yg[p.t]||0)+e;yv[p.t]=(yv[p.t]||0)+e*sp;}else if(ya){ag[p.t]=(ag[p.t]||0)+e;av[p.t]=(av[p.t]||0)+e*sp;}
      if(t.fit&&S.dayNo<=t.fit.until&&e>0&&sp<t.fit.p&&!yk&&!ya){const x=e*(t.fit.p-Math.max(0,sp));cash+=x;st.fit+=x;
        const floors=st.floors??={};
        const f=floors[p.t]??={until:t.fit.until,amount:0};
        f.amount+=x;}
      if(p.k==="ges"){st.sBase+=e*M.avg;g.s+=e;}else if(p.k==="fpv"||p.k==="spv")g.s+=e;else if(p.k==="mar")g.m+=e;else g.w+=e;}
    else if(p.k==="hes"){const e=p.plan?p.plan[h]:0;ac.e+=e;ac.r+=e*sp;live(p.t,e,e*sp,p);st.E.hes+=e;st.R.hes+=e*sp;st.da+=e*sp;g.h+=e;cash+=e*sp;}
    // JES negatif fiyatlı saatte üretimi durdurur (üreten para öder)
    else if(p.k==="jes"){const e=sp<0?0:geoOut(p,h);ac.e+=e;ac.r+=e*sp;live(p.t,e,e*sp,p);st.E.jes+=e;st.R.jes+=e*sp;st.da+=e*sp;g.j+=e;cash+=e*sp;}
    // CSP: heliostatlar saatin ısısını erimiş tuz deposuna doldurur; türbin plandaki (en pahalı) saatlerde depodan üretir.
    // Depo taşacaksa türbin plan dışı saatte de çalışır (ısı boşa gitmesin); taşan kısım odak dışına alınır (kayıp)
    else if(p.k==="csp"){const cap=p.mw*CSP.h;p.tank=(p.tank||0)+cspHeat(p,h);let e=p.plan&&p.plan[h]?Math.min(p.mw,p.tank):0;
      if(p.tank-e>cap)e=Math.min(p.mw,p.tank-cap);p.tank=Math.min(cap,p.tank-e);
      ac.e+=e;ac.r+=e*sp;live(p.t,e,e*sp,p);st.E.csp+=e;st.R.csp+=e*sp;st.da+=e*sp;g.c+=e;cash+=e*sp;}
    // Pompaj HES: plandaki ucuz saatte su üst hazneye basılır (şebekeden alınan enerji depoya), pahalı saatte türbinden geçer
    // (çevrim verimi kadarı satılır). Batarya masasının modundan bağımsız, hep arbitraj yapar
    else if(p.k==="phs"){p.soc=p.soc||0;const cap=p.mw*PHS_H,pl=p.plan?p.plan[h]:0;
      if(pl===1){const e=Math.min(p.mw,cap-p.soc);p.soc+=e;ac.r-=e*pr;live(p.t,-e,-e*pr,p);st.pNet-=e*pr;cash-=e*pr;g.b-=e;}
      else if(pl===-1){const r=q.rte||0.8,e=Math.min(p.mw,p.soc);p.soc-=e;ac.r+=e*r*pr;live(p.t,e*r,e*r*pr,p);st.pNet+=e*r*pr;cash+=e*r*pr;g.b+=e*r;}}
    // Elektrolizör: plandaki saatte şebekeden (o saatin satış fiyatıyla) elektrik alır, hidrojeni sabit fiyattan satar.
    // Gelir net kaydedilir (proje ekonomisi depolama gibi); fiyatı sıfır olan saatler (satılamayan güneş) ayrıca sayılır
    else if(p.k==="h2"){const e=p.plan?p.plan[h]:0;if(e>0){const kg=e*1000/H2.kwh*q.perf,r=kg*H2.price,c=e*sp; // negatif fiyatta şebekeden alırken para alır
      ac.r+=r-c;live(p.t,-e,r-c,p);st.h2kg+=kg;st.h2R+=r;st.h2C+=c;if(sp<=0)st.h2Z+=e;cash+=r-c;h2s.push({p,e,kg,ac});}}
    else if(p.k==="bes"){const e=p.plan?p.plan[h]:0,f=e*bioFuel(p);ac.e+=e;ac.r+=e*sp;live(p.t,e,e*sp,p);ac.f+=f;st.E.bes+=e;st.R.bes+=e*sp;st.da+=e*sp;st.fuel+=f;g.o+=e;cash+=e*sp-f;}
    else if(p.k==="batt"){p.soc=p.soc||0;const cap=p.mw*2;
      if(bm==="bal"){(batts[m]=batts[m]||[]).push(p);return;}if(bm==="off")return;
      if(M.plan[h]===1){const e=Math.min(p.mw,cap-p.soc);yekBatt(yev,p,e,true,p.soc,0,pr,Y);p.soc+=e;ac.r-=e*pr;live(p.t,-e,-e*pr,p);st.bNet-=e*pr;cash-=e*pr;g.b-=e;}
      else if(M.plan[h]===-1){const r=q.rte||EFF,e=Math.min(p.mw,p.soc);yekBatt(yev,p,e,false,p.soc,r,pr,Y);p.soc-=e;ac.r+=e*r*pr;live(p.t,e*r,e*r*pr,p);st.bNet+=e*r*pr;cash+=e*r*pr;g.b+=e*r;}}
  });
  // yeşil hidrojen desteği (support.js): sahanın bu saatteki rüzgâr/güneş/deniz üretimiyle karşılanan elektrikten üretilen
  // kg'a ödenir; sahada birden çok elektrolizör kaydı varsa üretim tüketimleri oranında paylaştırılır
  if(h2s.length){const use={};h2s.forEach(x=>use[x.p.t]=(use[x.p.t]||0)+x.e);
    h2s.forEach(({p,kg,ac})=>{const g=Math.min(1,(ren[p.t]||0)/use[p.t]),kgG=kg*g,x=kgG*h2Rate(p);st.h2G+=kgG;
      if(x>0){cash+=x;st.h2Sub+=x;ac.r+=x;ac.sub=(ac.sub||0)+x;}});}
  // YEKDEM: sahanın şebekeye verdiği uygun üretim sabit fiyattan, bataryanın sahanın kendi üretiminden doldurup verdiği
  // enerji depolama fiyatından (fark nakde eklenir ya da düşülür; yekdem.js)
  if(yev.length||Object.keys(yg).length){const x=yekSettle(yg,yv,yev);if(x){cash+=x;st.yek+=x;}}
  if(Object.keys(ag).length){const x=yekaSettle(ag,av);if(x){cash+=x;st.yeka+=x;}}
  // dengesizlik uzlaştırması: piyasa başına net sapma; dengeleme modundaki batarya önce sapmayı kapatır
  for(const m in dev){const c=settle(m,dev[m],D[m].price[h],batts[m]||[],st);st.dev+=Math.abs(dev[m]);cash+=c;st.imb+=val[m]-c;}
  S.money+=cash;
  const receipt={h,mwh:output()-prev.mwh,opex:st.opex-prev.opex,imb:st.imb-prev.imb,
    ppa:(st.ppa||0)-prev.ppa,cash};
  (D.hourly??=[]).push(receipt);
  D.live={...LIVE};S.hour++;stepWx(S.wx,1);clock.at=performance.now();
  if(noteHour(h,LIVE)){checkMissions();if(ob().sale&&!ob().card)window.dispatchEvent(new CustomEvent("sebeke:firstsale"));}
  if(S.hour>=24)endDay();
  else{
    if(S.hour%4===0)save();
    if(paint)render();
  }
  return receipt;
}

// piyasanın güneş doygunluğu tavanı (eski kayıtlarda daha yüksek kalmış değer de buna indirgenir)
const solarCap=k=>Math.min(1.6,REG[k].s0*PRICE.capK);

export function endDay(){
  const st=D.st, E=st.E, R=st.R;
  const net=dayNet(st);
  const sRate=E.ges>0?(R.ges/E.ges)/(st.sBase/E.ges):(()=>{const M=D.T;let a=0,b=0;M.price.forEach((p,h)=>{a+=p*shape(h);b+=shape(h);});return(a/b)/M.avg;})();
  S.last={dayNo:S.dayNo,E:{...E},R:{...R},fuel:st.fuel,imb:st.imb,bNet:st.bNet,pNet:st.pNet,cap:st.cap,h2:{kg:st.h2kg,r:st.h2R,c:st.h2C,z:st.h2Z,s:st.h2Sub,g:st.h2G},curt:st.curt,opex:st.opex,net,sRate,da:st.da,short:st.short,surp:st.surp,bBal:st.bBal,fee:st.fee,fit:st.fit,yek:st.yek,yeka:st.yeka,cfd:st.cfd,mp:st.mp,err:st.fcE>0?st.fcErr/st.fcE:0};
  S.hist.push(sRate);if(S.hist.length>14)S.hist.shift();
  S.nh=(S.nh||[]).concat(net).slice(-7); // son 7 günün neti: görev ödülü (missions.js rewardOf)
  eegDay(D.E,"E");eegDay(D.R,"R");eegDay(D.L,"L"); // Avrupa, Fransa, İtalya: bugünkü fiyatlar ayın teknoloji piyasa değerine (support.js)
  MARKETS.forEach(k=>S.mSolar[k]=Math.min(solarCap(k),S.mSolar[k]+PRICE.grow));
  // izin süreçleri
  Object.values(S.sites).forEach(o=>{
    if(o.permit!=="pending")return;o.days--;
    if(o.days<=0){const nm=placeName(o);
      const okP=o.tg||rnd()<optProb(o,o.pk);delete o.tg;delete o.pk;
      if(okP){o.permit="ok";addLog(T(`${nm} için izin çıktı. Artık santral kurabilirsin.`,`Permit granted for ${nm}. You can now build plants.`));}
      else{o.permit="rejected";o.why=rejectWhy(o);addLog(T(`${nm} için izin reddedildi: ${o.why}.`,`Permit rejected for ${nm}: ${o.why}.`));}}
  });
  // istatistikler
  const mwh=PROD.reduce((a,k)=>a+E[k],0),ss=S.stats;ss.mwh+=mwh;ss.net+=net;if(st.fit)ss.fit=(ss.fit||0)+st.fit;if(!ss.best||net>ss.best.net)ss.best={day:S.dayNo,net};
  // HES: günün yağışı rezervuarı besler (yavaş değişen nem göstergesi); kışın kar birikir, ilkbaharda erir ve suya dönüşür
  const melt=CAL.decl>-4&&CAL.decl<18;
  S.plants.forEach(p=>{if(p.k!=="hes")return;p.snowpack=(p.snowpack||0)+(p.snowAcc||0)/24*3;p.snowAcc=0;
    const m=melt?p.snowpack*0.18:0;p.snowpack-=m;
    p.wet=0.75*(p.wet??0.35)+0.25*Math.min(1.4,(p.wetAcc||0)/24*3+m);p.wetAcc=0;});
  Object.values(S.sites).forEach(o=>{if(o.snowDays>0)o.snowDays--;});
  rollOutages();ageMods();
  // banka kredisi taksitleri (loans.js): gün sonunda nakitten düşer, iflas denetiminden önce
  S.last.loan=payLoans();
  S.last.ppa=st.ppa||0;
  S.last.hourly=D.hourly||[];
  S.last.cash=closeLedger(D.opening,S.money,net,S.last.loan,D.moves);
  S.cashHistory=[...(S.cashHistory||[]),{day:S.dayNo,net,fee:st.fee,exposure:st.exposure||0,
    floors:Object.values(st.floors||{}),delta:S.last.cash.delta,closing:S.money}].slice(-7);
  finishDay(S,S.last,netWorth(),PROD,BANKRUPT_DAYS);
  if(S.challenge?.result){
    S.hour=24;S.over=true;
    recordResult(S.challenge.result);
    save();renderReport();render();
    window.dispatchEvent(new CustomEvent("wattlas:planner",{detail:"career"}));
    return;
  }
  if(ob().sale&&mwh>0)ob().repReady=1; // ilk satıştan sonra üretimli ilk gün: rapor görevi açılır
  S.dayNo++;S.hour=0;newDay();awardAch();checkMissions();
  // iflas: gün sonu nakit (görev ve rozet ödüllerinden sonra) art arda BANKRUPT_DAYS gün eksi kalırsa şirket batar
  let warn=0;
  if(S.money<0){S.debt=(S.debt||0)+1;if(S.debt>=BANKRUPT_DAYS)S.over=true;else{warn=BANKRUPT_DAYS-S.debt;
    addLog(T(`Nakit eksi (${fmt$(S.money)}). ${warn} gün içinde artıya dönmezse şirket iflas eder.`,`Cash is negative (${fmt$(S.money)}). If it is not positive again within ${warn===1?"1 day":`${warn} days`}, the company goes bankrupt.`));}}
  else S.debt=0;
  renderReport();renderPanel();drawMap();render();
  if(S.over){save();showLose();return;}
  dayFx(S.last);if(warn)toast(T("Nakit eksi","Negative cash"),T(`${warn} gün içinde düzelmezse iflas`,`Bankruptcy unless fixed within ${warn===1?"1 day":`${warn} days`}`),"neg");
  maybeEvent();save();openDesk();leagueDay();window.dispatchEvent(new CustomEvent("sebeke:dayend"));
}

// Arızalar: her santral her gün ekipmanının arızasız gün olasılığına göre bozulabilir; 1-2 gün üretmez.
// Mühendis uzmanlığı arıza olasılığını yarıya indirir.
function rollOutages(){
  const k=spec()==="eng"?0.5:1;
  S.plants.forEach(p=>{
    if(p.down){p.down--;if(!p.down)addLog(T(`${placeName(site(p.t))}: ${TECH[p.k].n} (${eqName(p.k,p.q)}) onarıldı, yeniden üretimde.`,`${placeName(site(p.t))}: ${TECH[p.k].n} (${eqName(p.k,p.q)}) repaired, back in operation.`));return;}
    if(rnd()<(1-eqOf(p).avail)*k*factor("risk",site(p.t).mreg,p.k)){p.down=1+(rnd()<0.4?1:0);S.stats.outages++;
      addLog(T(`${placeName(site(p.t))}: ${TECH[p.k].n} ${p.mw} MW arızalandı (${eqName(p.k,p.q)}), ${p.down} gün üretim yok.`,`${placeName(site(p.t))}: ${TECH[p.k].n} ${p.mw} MW broke down (${eqName(p.k,p.q)}), no generation for ${p.down===1?"1 day":`${p.down} days`}.`));}
  });
}

// Fırtına: rüzgâr kesme hızını (25 m/s) aşınca türbinler kendini durdurur; sahada günde bir kez bildirilir
function stormCheck(p,t,v){
  if(v<=25||t.stormDay===S.dayNo)return;t.stormDay=S.dayNo;
  const m=T(`${placeName(t)}: rüzgâr ${Math.round(v)} m/s, ${TECH[p.k].n} türbinleri kesme hızında durdu`,`${placeName(t)}: wind ${Math.round(v)} m/s, ${TECH[p.k].n} turbines stopped at cut-out speed`);addLog(m+".");toast(T("Fırtına","Storm"),m,"neg");
}

// Yeni rozetleri aç ve bildir
export function awardAch(){
  checkAch(S,netWorth()).forEach(a=>{addLog(T(`Rozet kazandın: ${a.n}. ${a.d}`,`Badge earned: ${a.n}. ${a.d}`));celebrate(T(`Rozet: ${a.n}`,`Badge: ${a.n}`),a.d);});
  renderProfileChip();
}

export function netWorth(){let v=S.money-totalDebt();Object.values(S.sites).forEach(o=>v+=landCost(o));S.plants.forEach(p=>v+=p.cost??TECH[p.k].capex*p.mw/BLOCK);return v;}
export function siteMW(id){return S.plants.filter(p=>p.t===id).reduce((a,p)=>a+p.mw,0);}

// Almanya piyasa primi (support.js EEG): ay değişince biten ayın uygun üretimine prim = max(0, ödül değeri − teknolojinin
// piyasa değeri) ödenir; proje gelirine (ac) katılır. ac.mq ve ac.mv (uygun üretim ve piyasa değeriyle çarpımı) proje
// ekonomisinin fiyat stresinde primi yeniden hesaplaması için (finance.js)
// Fransa'nın tamamlayıcı ödemesi aynı yolla, iki yönlü: piyasa değeri tarifin üstündeyse fark geri ödenir (eksi)
function eegPay(){const r=eegSettle();if(!r||!r.length)return;let tot=0;
  r.forEach(({p,q,mv,x})=>{const ac=acc(p);ac.mp=(ac.mp||0)+x;ac.mq=(ac.mq||0)+q;ac.mv=(ac.mv||0)+q*mv;ac.r+=x;tot+=x;});
  S.money+=tot;D.st.mp+=tot;
  Object.values(PREM).forEach(s=>{const rs=r.filter(o=>(o.m||"E")===s.m&&o.p.eeg&&(s.two?o.p.eeg.two:!o.p.eeg.two));if(!rs.length)return;
    const L=S.eegLast[s.m],ks=[...new Set(rs.map(o=>o.p.k))],x=rs.reduce((a,o)=>a+o.x,0);
    addLog(T(`${s.n} (${s.cn}), ${AYLAR[L.mo%12]}: ${ks.map(k=>`${k==="ges"?"güneşin":"rüzgârın"} piyasa değeri ${fmtP(L.mv[k])}, ${s.two?"tarif":"ödül değeri"} ${num(s[k].aw,3)} $/MWh`).join("; ")}. ${x>0?`${fmt$(x)} ${s.two?"ödendi":"prim ödendi"}.`:x<0?`Piyasa değeri tarifin üstünde: ${fmt$(-x)} geri ödendi.`:"Piyasa değeri ödülün üstünde: prim yok."}`,
      `${s.n} (${s.cn}), ${AYLAR[L.mo%12]}: ${ks.map(k=>`${k==="ges"?"solar":"wind"} market value ${fmtP(L.mv[k])}, ${s.two?"tariff":"award value"} ${num(s[k].aw,3)} $/MWh`).join("; ")}. ${x>0?`${fmt$(x)} ${s.two?"paid":"premium paid"}.`:x<0?`Market value above the tariff: ${fmt$(-x)} paid back.`:"Market value above the award value: no premium."}`));});}

// Günün net kazancı: satış gelirleri (destek primleri dahil) − dengesizlik + batarya ve pompaj − işletme − tahmin servisi
// − yakıt + hidrojen geliri − elektrolizörün elektriği + kapasite ödemesi + hidrojen desteği
export { dayNet };

// JES: rezervuar verimine (ilk sondajda belli olur) bağlı sabit, hava ve saatten bağımsız üretim
function geoOut(p,h){const t=site(p.t);return p.mw*Math.min(0.96,GEO_CF*(t.well??1)*eqOf(p).perf)*factor("out",t.mreg,"jes",h);}
// BES: yakıt maliyeti; yerel hammadde bolluğu (bio) ucuzlatır, verimli santral az yakar
export const bioFuel=p=>BIO_FUEL*(1.35-0.45*(site(p.t).bio??0.8))/eqOf(p).perf;
// BES yalnızca satış fiyatı yakıt maliyetini aştığı saatlerde çalışır (marjinal maliyetle devreye girme)
export function planBio(p,from=0){const t=site(p.t),pr=D[t.mreg].price,f=bioFuel(p);p.plan=Array(24).fill(0);
  if(p.down)return;for(let h=from;h<24;h++)if(salePrice(t.mreg,"bes",h,pr[h])>f)p.plan[h]=p.mw*0.95;}

// Pompaj HES: en ucuz saatlerde pompala, en pahalılarda üret; her çift satış × verim, alışı %5 marjla aşıyorsa eklenir
// (en çok PHS_H çift; saat sırası gözetilmez, depo seviyesi tick'te sınırlar ve günler arasında taşınır)
export function planStore(p){const t=site(p.t),pr=D[t.mreg].price,r=eqOf(p).rte||0.8,idx=[...Array(24).keys()].sort((a,b)=>pr[a]-pr[b]);
  p.plan=Array(24).fill(0);if(p.down)return;
  for(let i=0;i<Math.min(PHS_H,12);i++){const c=idx[i],d=idx[23-i];if(pr[d]*r<=pr[c]*1.05)break;p.plan[c]=1;p.plan[d]=-1;}}
// Elektrolizör: satış fiyatının hidrojenden elde edilecek gelirin (MWh başına) altında kaldığı saatlerde tam güç çalışır
export const h2Value=p=>1000/H2.kwh*eqOf(p).perf*H2.price; // 1 MWh elektrikten hidrojen geliri ($)
// destek hakkı varsa saatin değerine eklenir: sahanın o saatte beklenen rüzgâr/güneş üretiminin elektrolizörleri
// karşılayacağı oranda (hava bugün için biliniyor)
export function planH2(p,from=0){const t=site(p.t),pr=D[t.mreg].price,v=h2Value(p),sub=h2Rate(p)*1000/H2.kwh*eqOf(p).perf;p.plan=Array(24).fill(0);
  if(p.down)return;const mine=S.plants.filter(q=>q.t===p.t),use=mine.filter(q=>q.k==="h2"&&!q.down).reduce((a,q)=>a+q.mw,0)||p.mw;
  for(let h=from;h<24;h++){const g=sub?Math.min(1,mine.reduce((a,q)=>a+(RENEW.includes(q.k)&&!q.down?production(q,h).e:0),0)/use):0;
    if(salePrice(t.mreg,"h2",h,pr[h])<v+sub*g)p.plan[h]=p.mw;}}
// CSP: depodaki ve gün içinde toplanacak ısıyla kaç saat tam güç üretilebileceği bulunur, en pahalı o kadar saat seçilir
// (hava bugün için bilindiği gibi, HES planı gibi). Kalan ısı depoda ertesi sabaha kalır
export function planCSP(p,from=0){const t=site(p.t),pr=D[t.mreg].price;p.plan=Array(24).fill(0);if(p.down)return;
  let heat=p.tank||0;for(let h=from;h<24;h++)heat+=cspHeat(p,h);
  const n=Math.min(24-from,Math.round(heat/p.mw));
  [...Array(24).keys()].filter(h=>h>=from).sort((a,b)=>pr[b]-pr[a]).slice(0,n).forEach(h=>p.plan[h]=1);}

export function newDayHydro(p){const t=site(p.t),pr=D[t.mreg].price;let b=p.down?0:p.mw*24*t.hydro*0.4*eqOf(p).perf*(t.mreg==="T"?hydVol():1);p.plan=Array(24).fill(0);
  [...Array(24).keys()].filter(h=>h>=S.hour&&pr[h]>=0).sort((a,c)=>pr[c]-pr[a]).forEach(h=>{const e=Math.min(p.mw,b);p.plan[h]=e;b-=e;});}
