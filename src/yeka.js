import { moveCash } from "./state.js";
import { draw } from "./random.js";
const rnd=()=>draw("auction");
// --- YEKA (Türkiye): Yenilenebilir Enerji Kaynak Alanı yarışmaları ---
// Gerçekte: Bakanlık belirli illerde saha ve şebeke bağlantı kapasitesi için yarışma açar. 2026'da RES (2 Kasım) ve GES
// (3 Kasım) yarışmalarının hepsi taban fiyatta kapandı; kazananı MW başına katkı payı belirledi. Kazanan imzadan sonra RES'te
// 72, GES'te 60 ay serbest piyasada satar, ardından 20 yıl yarışma fiyatından (YEKDEM kapsamında) satar.
// Oyunda: her yıl 2 Kasım'dan sonra bir kez (eğitim bittiyse, santralin ve Türkiye'de sahan varsa) bir YEKA kartı çıkar: RES ya da GES,
// 2026 yarışmalarının illerinden biri. Fiyat taban fiyattır; oyuncu yalnızca katkı payını seçer. Rakibin en iyi teklifi 2026'nın
// gerçek kazanan katkı paylarından biridir; ondan yüksek teklif kazanır. Kazanınca izni hazır, sınırı yarışmaya göre bir saha
// gelir. Serbest piyasa dönemi ve sabit fiyat süresi ekonomik yılla ölçülür (loans.js ECON_YEAR, başlangıç desteği gibi);
// katkı payı yatırım maliyetiyle aynı ölçekte (gerçek tutar × ECON_YEAR/365). Sabit fiyat oranla taşınır (config.js YEKA).
// Basitleştirmeler: başvuru ve teminat yok, yapım yükümlülüğü yok, katkı payı kazanınca bir kerede ödenir; YEKA sahası
// YEKDEM'e ayrıca başvuramaz; sözleşme yalnızca yarışmanın teknolojisine (RES ya da GES) uygulanır.
import { S, D, addLog, save } from "./state.js";
import { CAL, fmtDate } from "./calendar.js";
import { YEKA, SITE_MIN_KM } from "./config.js";
import { ECON_YEAR } from "./loans.js";
import { describe, km } from "./world.js";
import { rivalSites } from "./rivals.js";
import { fullOn } from "./tutorial.js";
import { fmt$ } from "./utils.js";
import { dec, T as TL } from "./i18n.js";
import { news } from "./news.js";
import { showEvent } from "./ui/eventcard.js";
import { hasMkt } from "./country.js";

const trn=(x,d=1)=>dec(x,d); // dilin ondalık ayırıcısıyla
export const yekaPrice=k=>YEKA[k].p; // $/MWh (config.js)
export const yekaCap=mw=>Math.max(10,Math.round(mw/3/5)*5);
const feeGame=(kEur,mw)=>Math.round(kEur*1000*YEKA.eur*mw*ECON_YEAR/365); // oyun $
// rakibin en iyi teklifinden yüksek teklif kazanır (rakip: 2026'nın gerçek kazanan katkı paylarından biri)
export const winOdds=(k,bid)=>YEKA[k].fees.filter(f=>f<bid).length/YEKA[k].fees.length;

// sahada bu saat YEKA sabit fiyatı geçerli mi (yarışmanın teknolojisi, serbest piyasa döneminden sonra, süre içinde)
export const yekaOn=(t,k)=>!!(t&&t.yeka&&t.yeka.k===k&&S.dayNo>=t.yeka.from&&S.dayNo<=t.yeka.until);
// saatlik uzlaştırma (sim.js): saha başına sabit fiyattaki üretim (MWh) ve piyasadaki satış değeri ($) → nakde eklenecek fark
export function yekaSettle(gen,val){let x=0;for(const id in gen){const t=S.sites[id];if(t&&t.yeka)x+=gen[id]*t.yeka.p-val[id];}return x;}

// panel için durum
export function yekaStatus(t){
  const y=t.yeka,now=S.dayNo;if(!y)return null;
  return {...y,phase:now<y.from?"merch":now<=y.until?"fixed":"done",daysToFix:Math.max(0,y.from-now),daysLeft:Math.max(0,y.until-now+1),fixDays:y.until-y.from+1};
}

// yarışma sahası: 2026 listesinden, oyuncunun ya da rakiplerin sahasına SITE_MIN_KM'den yakın olmayan biri
function pickSite(k,rnd){
  const taken=[...Object.values(S.sites).map(o=>[o.lat,o.lon]),...rivalSites().map(x=>[x.s.lat,x.s.lon])];
  const free=YEKA[k].sites.filter(([,,la,lo])=>taken.every(([a,b])=>km(la,lo,a,b)>=SITE_MIN_KM));
  return free.length?free[Math.floor(rnd()*free.length)]:null;
}

// kazanınca: izni hazır saha ve sözleşme
function award(k,s,bid,y){
  const [nm,mw,la,lo]=s,cap=yekaCap(mw),fee=feeGame(bid,cap),id="s"+(S.nextId++);moveCash("investment",-fee);
  const from=S.dayNo+Math.round(YEKA[k].merch*ECON_YEAR),until=from+Math.round(YEKA.years*ECON_YEAR)-1;
  S.sites[id]={...describe(la,lo),permit:"ok",cap,yeka:{k,p:yekaPrice(k),from,until,fee,bid,y,n:`${YEKA[k].n}-${y} ${nm}`}};
  return {id,cap,fee};
}

// Bekleyen ihaleyi aynı teknoloji ve aynı sahayla geri aç.
export function resumeTender(){
  const p=S.pendingTender;
  if(!p)return;
  const site=["res","ges"].includes(p.k)&&Number.isInteger(p.site)&&YEKA[p.k].sites[p.site];
  if(p.day!==S.dayNo||!site){delete S.pendingTender;return;}
  yekaCard(p.k,rnd,site);
}

// kart: yılın yarışması (yalnızca bir kez); çıkmazsa false
export function yekaCard(k,random=rnd,site=null){
  const rnd=random;
  k??=rnd()<0.5?"res":"ges";
  const y=CAL.date.getUTCFullYear(),s=site??pickSite(k,rnd);if(!s)return false;
  S.pendingTender={day:S.dayNo,k,site:YEKA[k].sites.indexOf(s)};
  const [nm,mw]=s,cap=yekaCap(mw),P=yekaPrice(k),T=YEKA[k],merchD=Math.round(T.merch*ECON_YEAR),fixD=Math.round(YEKA.years*ECON_YEAR);
  const real=T.ec*10*YEKA.eur,avg=D.T?D.T.avg:null,title=`YEKA ${T.n}-${y}: ${nm}`;
  const text=TL(`Bakanlık ${nm} için ${mw} MWe'lık bir ${k==="res"?"rüzgâr":"güneş"} sahası ve şebeke bağlantı kapasitesi tahsis ediyor (oyunda ${cap} MW). Teklifler 5,50 €c/kWh tavandan iner; 2026'da bütün yarışmalar taban fiyatta (${trn(T.ec,2)} €c/kWh) kapandı, kazananı MW başına katkı payı belirledi. Kazanırsan izni hazır sahayı alırsın (bağlantı kontenjanına sayılmaz): ${T.merch} ekonomik yıl (~${merchD} gün) serbest piyasada satarsın, sonra ${YEKA.years} yıl (~${fixD} gün) ${trn(P)} $/MWh sabit fiyat${avg!=null?`; bugün Türkiye ortalaması ${trn(avg)} $/MWh`:""}.${y>2026?" Koşullar 2026 yarışmalarındaki gibi varsayıldı.":""}`,
    `The Ministry is allocating a ${mw} MWe ${k==="res"?"wind":"solar"} site and grid connection capacity in ${nm} (${cap} MW in the game). Bids go down from a ceiling of 5.50 €c/kWh; in 2026 every tender closed at the floor price (${trn(T.ec,2)} €c/kWh) and the contribution fee per MW decided the winner. If you win, you get the site with its permit ready (it does not count toward your grid connection quota): you sell on the open market for ${T.merch} economic years (~${merchD} days), then at a fixed price of ${trn(P)} $/MWh for ${YEKA.years} years (~${fixD} days)${avg!=null?`; today's Türkiye average is ${trn(avg)} $/MWh`:""}.${y>2026?" Conditions are assumed to be the same as in the 2026 tenders.":""}`);
  const learn=TL(`YEKA'da devlet sahayı ve bağlantı kapasitesini hazırlar, yatırımcılar yarışır. 2026'da RES (1.500 MWe) ve GES (785 MWe) yarışmalarının hepsi taban fiyatta kapandı; rekabet MW başına katkı payına kaydı (RES 0–154, GES 16–91 bin €/MW). Kazananlar şebeke kapasitesi ve 20 yıllık avro geliri için ödedi. Gerçek fiyat ${trn(real)} $/MWh, 2026 piyasa ortalamasının %${Math.round(real/YEKA.ref*100)}'i; oyunda kur olmadığı ve şebeke kıtlığı yalnızca oyuncunun bağlantı kontenjanıyla sınırlı olduğu için sabit fiyat aynı oranla oyunun fiyat düzeyine taşındı.`,
    `In YEKA the state prepares the site and the grid connection capacity, and investors compete. In 2026 all the wind (1,500 MWe) and solar (785 MWe) tenders closed at the floor price; competition shifted to the contribution fee per MW (wind 0–154, solar 16–91 thousand €/MW). The winners paid for grid capacity and 20 years of euro revenue. The real price is ${trn(real)} $/MWh, ${Math.round(real/YEKA.ref*100)}% of the 2026 market average; since the game has no exchange rate and grid scarcity is limited only by the player's connection quota, the fixed price was carried over to the game's price level at the same ratio.`);
  const opts=YEKA.bids.map((b,i)=>{const fee=feeGame(b,cap);return {l:TL(`${["Düşük","Orta","Yüksek"][i]} teklif: ${b} bin €/MW (${fmt$(fee)})`,`${["Low","Medium","High"][i]} bid: ${b} thousand €/MW (${fmt$(fee)})`),c:fee,
    e:TL(`2026'nın kazanan tekliflerine göre kazanma ihtimali ~%${Math.round(winOdds(k,b)*100)}. Katkı payı yalnızca kazanırsan ödenir.`,`Chance of winning based on the 2026 winning bids: ~${Math.round(winOdds(k,b)*100)}%. The contribution fee is paid only if you win.`),
    run:()=>{const r=T.fees[Math.floor(rnd()*T.fees.length)];
      if(b>r){const a=award(k,s,b,y);news("🏆",TL(`${title}: yarışmayı kazandın (${b} bin €/MW). ${a.cap} MW'lık sahanın izni hazır.`,`${title}: you won the tender (${b} thousand €/MW). The permit for the ${a.cap} MW site is ready.`),"event");
        return TL(`Kazandın: rakibin en iyi teklifi ${r} bin €/MW'tı. ${fmt$(a.fee)} katkı payı ödendi; ${nm} sahası haritada, izni hazır (${a.cap} MW). ${T.merch} yıl serbest piyasa, sonra ${trn(P)} $/MWh.`,
          `You won: the best rival bid was ${r} thousand €/MW. ${fmt$(a.fee)} contribution fee paid; the ${nm} site is on the map with its permit ready (${a.cap} MW). ${T.merch} years on the open market, then ${trn(P)} $/MWh.`);}
      news("📰",TL(`${title}: yarışmayı ${r} bin €/MW katkı payıyla bir rakip kazandı.`,`${title}: a rival won the tender with a contribution fee of ${r} thousand €/MW.`),"event");
      return TL(`Kaybettin: rakip ${r} bin €/MW teklif etti. Katkı payı ödenmedi.`,`You lost: the rival bid ${r} thousand €/MW. No contribution fee was paid.`);}};});
  opts.push({l:TL("Katılma","Don't take part"),e:TL("Değişiklik yok.","No change."),run:()=>TL("Bu yılki YEKA yarışmasına girmedin.","You did not enter this year's YEKA tender.")});
  showEvent({tag:TL("Yarışma","Tender"),title,text,learn,opts},i=>{delete S.pendingTender;const r=opts[i].run();addLog(`${title}: ${opts[i].l}. ${r}`);save();
    window.dispatchEvent(new CustomEvent("sebeke:yeka"));return r;});
  return true;
}

// Gün başı (sim.js newDay): her yıl 2 Kasım'dan (2026 RES yarışmasının tarihi) yıl sonuna kadar, koşullar uygunsa bir kez.
// Türkiye'de sahası olmayana çıkmaz; yıl içinde Türkiye'de saha açarsa o günden sonra çıkar
export function yekaDay(){
  const y=CAL.date.getUTCFullYear(),now=CAL.date.getTime();
  if(S.yekaY===y||now<Date.UTC(y,10,2)||!fullOn()||!S.plants.length||!hasMkt("T"))return;
  if(yekaCard())S.yekaY=y;
}
