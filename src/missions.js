// --- Görev zinciri ---
// Oyunun ilk yarım saatini yönlendiren sıralı görevler. Her görev bir sonraki adımı ve kısa bir piyasa dersini
// anlatır; tamamlanınca nakit ödül verir. S.mi: sıradaki görevin numarası.
import { SITE_LIMIT, REWARD_DAYS, REWARD_MIN } from "./config.js";
import { S, save, addLog } from "./state.js";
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
  {n:T("İlk kredili bloğunu kur","Build your first loan-financed block"),d:T("Nakit yetmediğinde banka kredisiyle büyüyebilirsin: yatırımın bir kısmını banka karşılar, sen özsermaye payını ödersin. Santralin nakit akışı taksiti karşıladıkça (DSCR 1'in üstünde) kaldıraç büyümeyi hızlandırır; karşılamazsa fark nakitten çıkar. İzinli bir sahada \"Kredili\" düğmesiyle kur.","When cash runs short you can grow with a bank loan: the bank covers part of the investment and you pay the equity share. As long as the plant's cash flow covers the instalment (DSCR above 1), leverage speeds up growth; if not, the difference comes out of your cash. Build it with the \"With loan\" button on a permitted site."),ok:()=>(S.loanId||0)>0},
  {n:T("Bir olay kartında karar ver","Decide on an event card"),d:T("Piyasa her gün aynı değil. Bir olay kartı çıktığında seçeneklerin etkisini tartıp karar ver.","The market isn't the same every day. When an event card appears, weigh the effect of each option and decide."),ok:()=>(S.evDone||0)>0},
  {n:T("Rüzgârla çeşitlendir","Diversify with wind"),d:T("Güneş yalnızca gündüz üretir ve öğle fiyatını düşürür. Rüzgâr gece de üretir; ikisi birbirini dengeler. Bir RES kur.","Solar only generates by day and pushes the midday price down. Wind also generates at night; the two balance each other. Build a wind farm."),ok:()=>mw("res")+mw("off")>0},
  {n:T("Batarya kur","Build a battery"),d:T("Batarya ucuz saatte şarj olup pahalı saatte satar (arbitraj). Fiyat farkı ne kadar büyükse kazanç o kadar yüksek.","A battery charges in cheap hours and sells in expensive hours (arbitrage). The bigger the price spread, the higher the profit."),ok:()=>mw("batt")>0},
  {n:T("İkinci bir piyasaya açıl","Expand into a second market"),d:T("Tek piyasaya bağlı kalmak fiyat riskini büyütür. Başka bir ülkede saha aç ve orada üretim yap.","Relying on a single market increases price risk. Open a site in another country and generate there."),ok:()=>markets()>=2},
  {n:T("25 MW kurulu güce ulaş","Reach 25 MW of installed capacity"),d:T("Kapasiteni büyüt. Nakit kısıtlıysa ekonomi ekipmanla daha çok MW kurabilirsin.","Grow your capacity. If cash is tight, you can build more MW with economy equipment."),ok:()=>mw()>=25},
  {n:T("Bir sahayı 40 MW'a doldur","Fill a site to 40 MW"),d:T(`Bir sahaya en fazla ${SITE_LIMIT} MW kurulabilir. Saha sınırında premium ekipman MW başına en çok üretimi verir.`,`A site can hold at most ${SITE_LIMIT} MW. At the site limit, premium equipment gives the most generation per MW.`),ok:()=>Object.keys(S.sites).some(id=>S.plants.filter(p=>p.t===id).reduce((a,p)=>a+p.mw,0)>=SITE_LIMIT)},
  {n:T("Üç piyasada üretim yap","Generate in three markets"),d:T("Farklı piyasaların fiyatları farklı günlerde düşer; portföyü yaymak geliri dengeler.","Prices in different markets fall on different days; spreading your portfolio evens out revenue."),ok:()=>markets()>=3}
];

// Görev ödülü: eğitim adımlarında sabit küçük tutar (m.r); sonraki görevlerde son 7 günün ortalama net kazancının REWARD_DAYS
// günlüğü (en az REWARD_MIN), iki anlamlı basamağa yuvarlı. Önceden sabit ödüller bir haftalık kazançtan büyüktü ve büyümenin
// önemli bölümünü görevler sağlıyordu; şimdi ödül oyuncunun büyüklüğüyle ölçeklenir
const nice=v=>{if(v<=0)return 0;const k=10**Math.max(0,Math.floor(Math.log10(v))-1);return Math.round(v/k)*k;};
export const avgNet=()=>{const a=S.nh||[];return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;};
export function rewardOf(m){return m.r!=null?m.r:Math.max(REWARD_MIN,nice(REWARD_DAYS*avgNet()));}
// Tamamlanan görevleri sırayla ödüllendir (aynı anda birden çok görev bitebilir)
export function checkMissions(){
  let done=false;
  while(S.mi<MISSIONS.length&&MISSIONS[S.mi].ok()){
    const m=MISSIONS[S.mi],r=rewardOf(m);S.money+=r;S.mi++;done=true;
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
