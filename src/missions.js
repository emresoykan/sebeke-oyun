import { checkPath } from "./strategy.js";
// --- Görev zinciri ---
// Oyunun ilk yarım saatini yönlendiren sıralı görevler. Her görev bir sonraki adımı ve kısa bir piyasa dersini
// anlatır; tamamlanınca nakit ödül verir. S.mi: sıradaki görevin numarası.
import { SITE_LIMIT, REWARD_DAYS, REWARD_MIN } from "./config.js";
import { S, save, addLog, moveCash } from "./state.js";
import { netWorth } from "./sim.js";
import { fmt$ } from "./utils.js";
import { renderMission } from "./ui/mission.js";
import { celebrate } from "./ui/fx.js";
import { ob, TUT_N } from "./tutorial.js";
import { deskName } from "./country.js";
import { T } from "./i18n.js";

const mw=k=>S.plants.filter(p=>!k||p.k===k).reduce((a,p)=>a+p.mw,0);
const markets=()=>new Set(S.plants.map(p=>S.sites[p.t].mreg)).size;

// İlk 8 görev eğitimdir (tutorial.js): her biri tek bir eylem ister, ilgili kontrol vurgulanır (id: mission.js'teki
// vurgu ve kart düğmesi), açıklama eylemin nedenini söyler. d bir işlevse duruma göre (izin bekleniyor, gece) değişir.
const sites=()=>Object.values(S.sites);
const pending=()=>sites().find(o=>o.permit==="pending");
const night=()=>{const h=S.hour%24;return h<6||h>=19;};
export const MISSIONS=[
  {id:"pick",n:T("Kaynak potansiyeli iyi bir yer seç","Choose a spot with good resource potential"),r:1000,ok:()=>!!ob().pick||sites().length>0,
    d:T("Haritada güneşli bir ovaya ya da rüzgârlı bir kıyıya, tepeye dokun. Kaynak ne kadar iyiyse aynı santral o kadar çok elektrik üretir. Sol üstteki katman düğmesi potansiyeli gösterir.","Tap a sunny plain, a windy coast or a hilltop on the map. The better the resource, the more electricity the same plant generates. The layer button at the top left shows the potential.")},
  {id:"land",n:T("Araziyi satın al","Buy the land"),r:2000,ok:()=>sites().length>0,
    d:T("Paneldeki \"Araziyi satın al\" düğmesine bas. Santral ancak sana ait bir sahaya kurulur; zaman ilk araziyle işlemeye başlar.","Press the \"Buy the land\" button in the panel. A plant can only be built on a site you own; time starts running with your first land.")},
  {id:"permit",n:T("İzin başvurusu yap","Apply for a permit"),r:1000,ok:()=>sites().some(o=>o.permit!=="none"),
    d:()=>sites().length?T("Sahanın panelinden çevre izni için başvur. İzin olmadan santral kurulamaz; inceleme birkaç gün sürer.","Apply for an environmental permit from the site panel. You can't build a plant without a permit; the review takes a few days."):T("Arazi alımı geri alındı. Haritada yeniden bir yer seçip araziyi satın al, sonra izne başvur.","The land purchase was undone. Choose a spot on the map again, buy the land, then apply for a permit.")},
  {id:"tech",n:T("İlk santral teknolojisini seç","Choose your first plant technology"),r:1000,ok:()=>!!ob().tech||S.plants.length>0,
    d:()=>{const p=pending();if(p)return T(`İzin inceleniyor (yaklaşık ${p.days} gün). Beklerken üstteki 3x düğmesine bas: zaman üç kat hızlı akar.`,`Permit under review (about ${p.days===1?"1 day":`${p.days} days`}). While you wait, press the 3x button at the top: time runs three times faster.`);
      if(!sites().some(o=>o.permit==="ok")&&sites().some(o=>o.permit==="rejected"))return T("İzin reddedildi. Sahanın panelinden bir başvuru yolu seç ya da ova veya çölde yeni bir arazi al.","Permit rejected. Choose an application route in the site panel, or buy new land on a plain or in a desert.");
      return T("İzin çıktı. Panelde GES ya da RES sekmesini seç: güneş gündüz üretir, rüzgâr gece gündüz eser.","Permit granted. Choose the Solar or Wind tab in the panel: solar generates by day, wind blows day and night.");}},
  {id:"build",n:T("Santrali kur","Build the plant"),r:3000,ok:()=>S.plants.length>0,
    d:T("Standart ekipmanlı +5 MW bloğu kur. Kurulduğu saatten itibaren üretip satmaya başlar.","Build a +5 MW block with standard equipment. It starts generating and selling from the hour it is built.")},
  {id:"run",n:T("İlk üretimi gerçekleştir","Generate your first power"),r:1000,quiet:true,ok:()=>!!ob().prod,
    d:()=>night()&&S.plants.some(p=>p.k==="ges")&&!S.plants.some(p=>p.k==="res"||p.k==="off")?T("Gece: GES güneş doğunca (06:00 civarı) üretmeye başlar. 3x ya da 8x düğmesiyle sabahı öne çekebilirsin.","Night: solar starts generating when the sun rises (around 06:00). Use the 3x or 8x button to bring the morning forward."):
      S.plants.every(p=>["batt","phs","h2"].includes(p.k))?T("Batarya ve pompaj HES elektrik üretmez, yalnızca depolar; elektrolizör elektrik tüketir. İlk üretim için bir GES ya da RES bloğu kur.","Batteries and pumped hydro don't generate electricity, they only store it; an electrolyser consumes electricity. Build a solar or wind block for your first generation."):T("Zamanın akmasını izle: santralin hava uygun olduğu ilk saatte üretir.","Watch time pass: your plant generates in the first hour the weather allows.")},
  {id:"sale",n:T("Elektriği piyasaya sat","Sell electricity on the market"),r:1000,quiet:true,ok:()=>!!ob().sale,
    d:T("Üretimin o saatin piyasa fiyatından satılır. Fiyat sıfırsa güneş üretimi satılamaz; bir sonraki saati bekle.","Your generation sells at that hour's market price. If the price is zero, solar generation can't be sold; wait for the next hour.")},
  {id:"report",n:T("İlk günlük raporu incele","Review your first daily report"),r:1000,ok:()=>!!ob().rep,
    d:()=>ob().repReady?T("Gün kapandı. Rapor sekmesini aç: üretimini, gelirini ve giderlerini gör.","The day has closed. Open the Report tab to see your generation, revenue and costs."):T("Gün bitince (24:00) ilk raporun hazır olur. İstersen hızlandır.","Your first report is ready when the day ends (24:00). Speed up if you like.")},
  {n:T("Bir günü kârla kapat","Close a day in profit"),d:T("Gün sonu raporunda net gelire bak: satış geliri eksi dengesizlik ve işletme giderleri.","Check net income in the end-of-day report: sales revenue minus imbalance and operating costs."),ok:()=>S.last&&S.last.net>0&&S.plants.length>0},
  {n:T("İkinci yatırımını finanse et","Finance your second investment"),d:T("İkinci 5 MW bloğu özsermayenle kur veya kredi kullan. Karar vermeden önce taksit sonrası nakdini kontrol et.","Build a second 5 MW block with equity or take a loan. Check cash after debt service first."),ok:()=>mw()>=10||S.loans?.length>0},
  {n:T("Bir olay kartında karar ver","Decide on an event card"),d:T("Piyasa her gün aynı değil. Bir olay kartı çıktığında seçeneklerin etkisini tartıp karar ver.","The market isn't the same every day. When an event card appears, weigh the effect of each option and decide."),ok:()=>(S.evDone||0)>0},
  {n:T("Rüzgâr veya ikinci saha","Wind or a second site"),d:T("Bir RES kur ya da iki ayrı sahada üretim yap.","Build wind or generate at two different sites."),ok:()=>mw("res")+mw("off")+mw("flo")>0||new Set(S.plants.map(p=>p.t)).size>=2},
  {n:T("Depola veya üretimi büyüt","Store or expand"),d:T("Batarya veya pompaj HES kur. Üretimde uzmanlaşmak için 20 MW’a da ulaşabilirsin.","Install batteries or pumped hydro, or specialise in generation by reaching 20 MW."),ok:()=>mw("batt")+mw("phs")>0||mw()>=20},
  {n:T("İkinci piyasa veya yerel büyüme","Second market or local growth"),d:T("İki piyasada üretim yap veya tek piyasada iki sahaya toplam 20 MW kur.","Generate in two markets or build 20 MW across two sites in one."),ok:()=>markets()>=2||(mw()>=20&&new Set(S.plants.map(p=>p.t)).size>=2)},
  {n:T("25 MW kurulu güce ulaş","Reach 25 MW of installed capacity"),d:T("Kapasiteni büyüt. Nakit kısıtlıysa ekonomi ekipmanla daha çok MW kurabilirsin.","Grow your capacity. If cash is tight, you can build more MW with economy equipment."),ok:()=>mw()>=25},
  {n:T("Tek sahada 40 MW veya toplam 50 MW","40 MW on one site or 50 MW in total"),d:T(`Bir sahaya en fazla ${SITE_LIMIT} MW kurulabilir. Birden fazla sahada toplam 50 MW da yeterli.`,`A site can hold at most ${SITE_LIMIT} MW. You can also reach 50 MW across multiple sites.`),ok:()=>mw()>=50||Object.keys(S.sites).some(id=>S.plants.filter(p=>p.t===id).reduce((a,p)=>a+p.mw,0)>=SITE_LIMIT)},
  {n:T("Üç piyasaya açıl veya 75 MW kur","Enter three markets or build 75 MW"),d:T("Coğrafi çeşitlilik veya yerel ölçek arasında seçim yap.","Choose geographical diversification or local scale."),ok:()=>markets()>=3||mw()>=75}
];

// Görev ödülü: eğitim adımlarında sabit küçük tutar (m.r); sonraki görevlerde son 7 günün ortalama net kazancının REWARD_DAYS
// günlüğü (en az REWARD_MIN), iki anlamlı basamağa yuvarlı. Önceden sabit ödüller bir haftalık kazançtan büyüktü ve büyümenin
// önemli bölümünü görevler sağlıyordu; şimdi ödül oyuncunun büyüklüğüyle ölçeklenir
const nice=v=>{if(v<=0)return 0;const k=10**Math.max(0,Math.floor(Math.log10(v))-1);return Math.round(v/k)*k;};
export const avgNet=()=>{const a=S.nh||[];return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;};
export function rewardOf(m){return m.r!=null?m.r:Math.max(REWARD_MIN,nice(REWARD_DAYS*avgNet()));}
// Geri alma, satış veya eski bir kayıt eğitimde gereken saha ya da tesisi kaldırmış olabilir.
// Tamamlanan adımların ödülünü ikinci kez ödemeden ilk uygulanabilir adıma dön.
export function restoreTutorialStep(){
  if(S.mi<2||S.mi>=TUT_N||S.plants.length||ob().repReady)return;
  const owned=sites();
  const step=!owned.length?1:owned.every(o=>o.permit==="none")?2:
    owned.some(o=>o.permit==="ok")?4:3;
  if(step>=S.mi)return;
  for(let i=step;i<S.mi;i++)(S.paidMissions??={})[i]=true;
  if(step<4)delete ob().tech;
  S.mi=step;
}

// Tamamlanan görevleri sırayla ödüllendir (aynı anda birden çok görev bitebilir)
export function checkMissions(){
  checkPath();
  let done=false;
  while(S.mi<MISSIONS.length&&MISSIONS[S.mi].ok()){
    if(S.paidMissions?.[S.mi]){S.mi++;done=true;continue;}
    const m=MISSIONS[S.mi],r=rewardOf(m);
    (S.paidMissions??={})[S.mi]=true;
    moveCash("rewards",r);S.mi++;done=true;
    // ilk üretim ve satışın ödülü ayrı balon yerine ilk satış kartında gösterilir (ui/firstsale.js)
    addLog(T(`Görev tamamlandı: ${m.n}. Ödül: ${fmt$(r)}.`,`Mission complete: ${m.n}. Reward: ${fmt$(r)}.`));if(S.mi===TUT_N){addLog(T(`İlk adımlar tamam. Bundan sonra ${deskName()} gün başında açılır ve olay kartları çıkabilir.`,`First steps done. From now on the ${deskName()} opens at the start of each day, and event cards can appear.`));
      celebrate(T("İlk adımlar tamam","First steps done"),T(`+${fmt$(r)} • ${deskName()} ve olay kartları açıldı`,`+${fmt$(r)} • ${deskName()} and event cards unlocked`));}
    else if(!m.quiet)celebrate(T(`Görev tamamlandı: ${m.n}`,`Mission complete: ${m.n}`),`+${fmt$(r)}`);
    window.dispatchEvent(new CustomEvent("sebeke:mission",{detail:{i:S.mi-1}}));
  }
  if(done)save();
  renderMission();
}
// Eski kayıtlar: geçmişte tamamlanmış görevler ödülsüz geçilir
export function skipDone(){while(S.mi<MISSIONS.length&&MISSIONS[S.mi].ok())S.mi++;}
