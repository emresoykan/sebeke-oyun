import { moveCash } from "./state.js";
import { draw } from "./random.js";
// --- Aksiyonlar ---
import { LOC, T } from "./i18n.js";
import { BLOCK, REG, TECH, UNDO_MS, FIT } from "./config.js";
import { describe, placeName } from "./world.js";
import { S, save, addLog } from "./state.js";
import { landCost, permitFee, permitDays, allowed, permitOptions, SHRINK_MW, siteBlock, fits } from "./rules.js";
import { easyPermit, ob } from "./tutorial.js";
import { slopeCached } from "./slope.js";
import { siteMW, newDayHydro, planBio, planStore, planH2, planCSP, awardAch } from "./sim.js";
import { locked } from "./rules.js";
import { capexOf, eqName, TIERS } from "./equipment.js";
import { checkMissions } from "./missions.js";
import { sfx } from "./ui/fx.js";
import { fmt$ } from "./utils.js";
import { siteWx } from "./wxsite.js";
import { dirName } from "./weather.js";
import { h2Grant, cfdGrant, eegGrant, ferxGrant, EEG, FERX } from "./support.js";
import { rivalNear } from "./rivals.js";
import { loanTerms, openLoan, dropLoan, ECON_YEAR } from "./loans.js";
import { saleOffer } from "./sale.js";
import { yekBuilt } from "./yekdem.js";
import { gridUse } from "./grid.js";
import { render } from "./ui/hud.js";
import { renderPanel } from "./ui/panel.js";
import { drawMap } from "./ui/map.js";

function refresh(){awardAch();checkMissions();save();renderPanel();drawMap();render();}

// --- Geri alma: son satın alma (arazi veya +5 MW blok) kısa süre içinde tam iadeyle geri alınabilir ---
// Yalnızca en son satın alma geri alınır; arazide izin başvurusu yapıldıysa veya santral kurulduysa artık alınamaz.
// JES'te ilk blok sondajı yaptığı için geri alınamaz (sondaj sonucu öğrenilip para geri istenemez).
let U=null,uT=0;
function markUndo(u){U={...u,at:performance.now()};clearTimeout(uT);uT=setTimeout(()=>{U=null;renderPanel();},UNDO_MS);}
function undoValid(){
  if(!U||performance.now()-U.at>UNDO_MS)return false;const o=S.sites[U.id];if(!o)return false;
  if(U.kind==="land")return o.permit==="none"&&!S.plants.some(p=>p.t===U.id);
  const p=S.plants.find(x=>x.t===U.id&&x.k===U.k&&x.q===U.q);return !!p&&p.mw>=BLOCK;
}
// panel için: seçili sahada geri alınabilir bir satın alma varsa açıklaması
export function undoFor(id){return undoValid()&&U.id===id?U:null;}
export function undoLast(){
  if(!undoValid())return;const u=U;U=null;clearTimeout(uT);moveCash("investment",u.c);
  if(u.kind==="land"){const o=S.sites[u.id];delete S.sites[u.id];S.sel={id:null,lat:o.lat,lon:o.lon};
    addLog(T(`${o.sea?"Deniz alanı tahsisi":"Arazi alımı"} geri alındı: ${placeName(o)}. ${fmt$(u.c)} iade edildi.`,`${o.sea?"Sea area allocation":"Land purchase"} undone: ${placeName(o)}. ${fmt$(u.c)} refunded.`));}
  else{const i=S.plants.findIndex(x=>x.t===u.id&&x.k===u.k&&x.q===u.q),p=S.plants[i];p.mw-=BLOCK;p.cost=(p.cost||0)-(u.cost??u.c);if(p.mw<=0)S.plants.splice(i,1);if(u.loan)dropLoan(u.loan);
    const t=S.sites[u.id];
    if(u.firstFit && !S.ob?.prod){delete t.fit;delete S.fitDone;}
    if(u.previousNew==null)t.yekNew=undefined;
    if(!S.plants.length && S.mi===5 && !S.ob?.prod){
      S.mi=4;
      (S.paidMissions??={})[4]=true;
    }
    if(u.grid==="quota"&&S.grid)S.grid.used=Math.max(0,S.grid.used-BLOCK);else if(u.grid==="store"){const o=S.sites[u.id];o.depMW=Math.max(0,(o.depMW||0)-BLOCK);}
    addLog(T(`${placeName(S.sites[u.id])}: +${BLOCK} MW ${TECH[u.k].n} geri alındı. ${fmt$(u.c)} iade edildi.`,`${placeName(S.sites[u.id])}: +${BLOCK} MW ${TECH[u.k].n} undone. ${fmt$(u.c)} refunded.`));}
  refresh();window.dispatchEvent(new CustomEvent("sebeke:land"));
}

// Seçili noktada yeni saha aç (arazi satın al / deniz alanı kirala)
export function buyLand(){const t=describe(S.sel.lat,S.sel.lon),c=landCost(t);if((S.challenge?.kind==="turkey"&&t.mreg!=="T")||S.money<c||rivalNear(t.lat,t.lon)||t.urban||t.shore||(!t.sea&&!allowed(t).length)||(t.deep&&locked("flo")))return;moveCash("investment",-c);
  const id="s"+(S.nextId++),sl=slopeCached(t.lat,t.lon);S.sites[id]={...t,permit:"none"};if(sl)S.sites[id].slope=sl;S.sel={id,lat:t.lat,lon:t.lon};
  addLog(T(`${t.sea?"Deniz alanı tahsisi":"Arazi"} alındı: ${placeName(t)} (${REG[t.mreg].n} piyasası). Sıradaki adım: izin başvurusu.`,`${t.sea?"Sea area allocated":"Land bought"}: ${placeName(t)} (${REG[t.mreg].n} market). Next step: permit application.`));markUndo({kind:"land",id,c});refresh();window.dispatchEvent(new CustomEvent("sebeke:land"));}
// opt: reddedilen başvurudan sonra seçilen yol (rules.js permitOptions); yoksa normal başvuru.
// Eğitimde uygun ilk sahanın ilk başvurusu onaylanır ve kısa sürer (tutorial.js easyPermit; t.tg sonuçlanınca silinir).
export function applyPermit(id,opt="n"){const t=S.sites[id];if(!t||(t.permit!=="none"&&t.permit!=="rejected"))return;
  const o=permitOptions(t).find(x=>x.k===opt)||permitOptions(t)[0],c=o.fee;if(S.money<c)return;moveCash("investment",-c);
  const easy=t.permit==="none"&&easyPermit(t),d=easy?2:permitDays(t,o.d);delete t.why;
  if(easy){t.tg=1;ob().g=1;}
  if(o.k==="small")t.cap=SHRINK_MW;
  Object.assign(t,{permit:"pending",days:d,pk:o.k});
  const how=T({ced:" Ek ÇED çalışmasıyla.",small:` Proje ${SHRINK_MW} MW'a küçültüldü.`,local:" Yerel ortakla."},{ced:" With an additional EIA (ÇED) study.",small:` Project scaled down to ${SHRINK_MW} MW.`,local:" With a local partner."})[o.k]||"";
  addLog(T(`${placeName(t)}: izin başvurusu yapıldı, inceleme yaklaşık ${d} gün sürecek.${how}`,`${placeName(t)}: permit application filed, the review will take about ${d===1?"1 day":`${d} days`}.${how}`));refresh();window.dispatchEvent(new CustomEvent("sebeke:permit"));}
// Santral kur: aynı sahada aynı teknoloji ve ekipman kademesi tek kayıtta birikir; yatırılan tutar (cost) portföy değerine girer.
// loan: yatırımın bir kısmı banka kredisiyle (loans.js); nakitten yalnızca özsermaye payı düşer, borç portföy değerinden çıkar
export function build(id,k,q="std",loan=false){const lt=loan?loanTerms(id,k,q):null;if(loan&&!(lt&&lt.debt>0))return;
  const c=capexOf(k,q,S.sites[id]&&S.sites[id].mreg),pay=lt?lt.equity:c;if(S.money<pay||!fits(id,k,BLOCK)||locked(k)||siteBlock(id,k)||!allowed(S.sites[id]).includes(k))return;moveCash("investment",-pay);
  const L=lt?openLoan(id,k,q,lt):null,gw=gridUse(id,k); // bağlantı kapasitesi (grid.js): kontenjandan ya da depolamadan
  const wasSupported=!!S.fitDone,previousNew=S.sites[id].yekNew;
  const o=S.sites[id],drill=k==="jes"&&o.well==null;
  // JES: ilk kuyu sondajı rezervuarın verimini ortaya çıkarır (sondaj riski); sahadaki sonraki bloklar aynı rezervuarı kullanır
  if(k==="jes"&&o.well==null){o.well=+(0.55+draw("operations")*0.55).toFixed(2);
    const r=o.well>=0.95?T("beklenenden iyi","better than expected"):o.well>=0.8?T("beklendiği gibi","as expected"):o.well>=0.68?T("beklenenden zayıf","weaker than expected"):T("hayal kırıklığı","disappointing");
    addLog(T(`${placeName(o)}: jeotermal sondaj tamamlandı, rezervuar ${r} (beklenenin %${Math.round(o.well*100)}'i). Sahadaki tüm JES blokları bu verimle üretir.`,`${placeName(o)}: geothermal drilling complete, reservoir ${r} (${Math.round(o.well*100)}% of expected). All geothermal blocks at this site generate at this yield.`));}
  let p=S.plants.find(x=>x.t===id&&x.k===k&&x.q===q);
  if(p){p.mw+=BLOCK;p.cost=(p.cost||0)+c;}else{p={t:id,k,q,mw:BLOCK,soc:0,cost:c,m:o.mreg};S.plants.push(p);} // m: piyasa (proje ekonomisinde yatırım katsayısı)
  yekBuilt(id,k); // YEKDEM: sahanın ilk uygun santralinin işletmeye girdiği tarih (yeni saha o yıl da katılabilir)
  // ilk yenilenebilir santral: sahası alım garantisi kapsamına girer (config.js FIT)
  if(!S.fitDone&&["ges","res","off","flo","mar","fpv","spv"].includes(k)){S.fitDone=1;const days=Math.round(FIT.years*ECON_YEAR);o.fit={p:FIT.p,until:S.dayNo+days};
    addLog(T(`${placeName(o)}: ilk projen alım garantisi kapsamında. Piyasa fiyatı ${FIT.p} $/MWh'nin altına düştüğü saatlerde fark ödenir (${FIT.years} ekonomik yıl, ${days} oyun günü).`,`${placeName(o)}: your first project is covered by a feed-in tariff. In hours when the market price falls below ${FIT.p} $/MWh, the difference is paid to you (${FIT.years} economic years, ${days} game days).`));}
  // rüzgâr santrali kurulurken türbinler o saatte esen rüzgâra bakacak şekilde dizilir (sitemodel.js buildSite); sahadaki
  // sonraki bloklar aynı yönde eklenir
  let wd="";if((k==="res"||k==="off"||k==="flo")&&o.wdir==null){o.wdir=Math.round(siteWx(o).dir);wd=T(`; türbinler ${dirName(o.wdir)} rüzgârına dönük dizildi`,`; turbines lined up facing the ${dirName(o.wdir)} wind`);}
  if(k==="hes")newDayHydro(p);
  if(k==="bes")planBio(p,S.hour);
  if(k==="phs")planStore(p);
  // hidrojen desteği hakkı ilk kurulumda belirlenir (piyasa ve tarih; support.js)
  if(k==="h2"&&p.h2s===undefined)p.h2s=h2Grant(o.mreg);
  if(k==="off"&&p.cfd===undefined)p.cfd=cfdGrant(o.mreg,k); // fark sözleşmesi (support.js): ilk blokta belirlenir
  if(EEG[k]&&p.eeg===undefined)p.eeg=eegGrant(o,k); // Almanya piyasa primi, Fransa tamamlayıcı ödemesi (support.js): ilk blokta belirlenir
  if(FERX[k]&&p.cfd===undefined)p.cfd=ferxGrant(o,k); // İtalya FER X fark sözleşmesi (support.js; katılım seçildiyse): ilk blokta
  if(k==="h2")planH2(p,S.hour);
  if(k==="csp")planCSP(p,S.hour);
  sfx("build");
  addLog(T(`${placeName(S.sites[id])}: +${BLOCK} MW ${TECH[k].n} kuruldu (${eqName(k,q)}, ${TIERS[q].toLocaleLowerCase(LOC)})${L?`; ${fmt$(L.P)} banka kredisi (%${Math.round(lt.gear*100)} borç, ${L.n} gün vade, ilk ${L.g} gün yalnızca faiz, sonra günlük taksit ${fmt$(L.ds)})`:""}${wd}.`,
    `${placeName(S.sites[id])}: +${BLOCK} MW ${TECH[k].n} built (${eqName(k,q)}, ${TIERS[q].toLocaleLowerCase(LOC)})${L?`; ${fmt$(L.P)} bank loan (${Math.round(lt.gear*100)}% debt, ${L.n}-day term, interest only for the first ${L.g} days, then a daily instalment of ${fmt$(L.ds)})`:""}${wd}.`));
  if(drill){U=null;clearTimeout(uT);}else markUndo({kind:"build",id,k,q,previousNew,firstFit:!wasSupported&&!!S.fitDone,c:pay,cost:c,loan:L?L.id:null,grid:gw});
  refresh();window.dispatchEvent(new CustomEvent("sebeke:build"));}

// Sahayı sat (sale.js saleOffer): bedel nakde girer, sahaya bağlı krediler bedelden kapanır; saha, santralleri ve
// kredileri portföyden çıkar. Nakit kredileri kapatmaya yetmiyorsa satış yapılmaz. Geri alınamaz.
export function sellSite(id){const f=saleOffer(id);if(!f||!f.ok)return null;const o=S.sites[id];
  moveCash("sales",f.net);S.loans=(S.loans||[]).filter(L=>L.t!==id);
  for(let i=S.plants.length-1;i>=0;i--)if(S.plants[i].t===id)S.plants.splice(i,1);
  delete S.sites[id];if(U&&U.id===id){U=null;clearTimeout(uT);}
  if(S.sel.id===id)S.sel={id:null,lat:o.lat,lon:o.lon};
  const st=S.stats;st.sold=(st.sold||0)+1;st.saleGain=(st.saleGain||0)+f.gain;
  addLog(T(`${placeName(o)} satıldı: ${fmt$(f.price)}${f.debt>0?`, ${fmt$(f.debt)} kredi kapatıldı, nakde ${fmt$(f.net)} geçti`:""}. Defter değerine göre ${f.gain>=0?"kâr":"zarar"}: ${fmt$(Math.abs(f.gain))}.`,
    `${placeName(o)} sold: ${fmt$(f.price)}${f.debt>0?`, ${fmt$(f.debt)} of loans repaid, ${fmt$(f.net)} added to cash`:""}. ${f.gain>=0?"Gain":"Loss"} against book value: ${fmt$(Math.abs(f.gain))}.`));
  sfx("coin");refresh();window.dispatchEvent(new CustomEvent("sebeke:sell",{detail:f}));return f;}
