import { moveCash } from "./state.js";
import { draw } from "./random.js";
const rnd=()=>draw("events");
// --- Olay kartları ---
// Gün başında, oyuncunun santrali varsa belirli olasılıkla bir olay çıkar; oyun durur, oyuncu seçeneklerden birini seçer.
// Olaylar gerçek piyasa olgularından esinlenir (kuraklık, gaz şoku, şebeke kısıtı, tatil günü fiyat çöküşü...);
// her kartta kısa bir "piyasa notu" vardır. Sayılar oyun dengesi için temsilidir.
import { fullOn } from "./tutorial.js";
import { news } from "./news.js";
import { REG, TECH, MARKETS } from "./config.js";
import { placeName } from "./world.js";
import { S, D, save, addLog } from "./state.js";
import { addMod } from "./mods.js";
import { fmt$ } from "./utils.js";
import { showEvent } from "./ui/eventcard.js";
import { render } from "./ui/hud.js";
import { renderPanel } from "./ui/panel.js";
import { checkMissions } from "./missions.js";
import { CAL, seasonOf } from "./calendar.js";
import { applyDesk } from "./market.js";
import { T } from "./i18n.js";

const RENEW=["ges","res","off","flo","hes","jes","bes","mar","fpv","spv","csp"];
const mwOf=(k,m)=>S.plants.filter(p=>(!k||p.k===k)&&(!m||S.sites[p.t].mreg===m)).reduce((a,p)=>a+p.mw,0);
const has=k=>S.plants.some(p=>p.k===k);
// oyuncunun en çok kurulu gücü olan piyasa: piyasaya özgü kartlar (m) yalnızca oyuncunun santrali olan piyasada çıkar.
// Türkiye'ye özgü kart burada yok; YEKA kartı (yeka.js) Türkiye'de sahası olana çıkar
const mainMkt=()=>MARKETS.reduce((b,k)=>mwOf(null,k)>mwOf(null,b)?k:b,MARKETS[0]);
const mName=m=>REG[m].n;
const pay=c=>{moveCash("events",-c);};
// w: etkinin kaç gün sonra başlayacağı (0 = bugün)
const mod=(o)=>addMod({d:1,...o});
// etiket kayda iki dilde yazılır (mods.js modLabel): oyun ortasında dil değişse de etkin olay şeridi doğru dilde görünür
const L2=(tr,en)=>({tr,en});

export const EVENTS=[
  {id:"drought",tag:T("Hava","Weather"),title:T("Kuraklık alarmı","Drought alert"),ok:()=>true,
    text:m=>T(`Yağışlar ortalamanın çok altında kaldı, barajlar boşalıyor. ${mName(m)} piyasasında hidro üretim düşünce açığı daha pahalı gaz santralleri kapatıyor.`,`Rainfall has been far below average and reservoirs are emptying. In the ${mName(m)} market, the shortfall left by falling hydro generation is being covered by more expensive gas plants.`),
    learn:T("Kurak dönemlerde HES üretimi düşer ve fiyatlar yükselir. Hidro üretim ile elektrik fiyatı arasında güçlü ters ilişki vardır.","In dry periods hydro generation falls and prices rise. Hydro generation and the electricity price are strongly inversely related."),
    opts:m=>has("hes")?[
      {l:T("Suyu idareli kullan","Use water sparingly"),e:T("HES 4 gün %60 kapasiteyle çalışır, fiyatlar 4 gün %15 yüksek.","Hydro runs at 60% capacity for 4 days; prices 15% higher for 4 days."),run:()=>{mod({t:"out",m,k:["hes"],v:0.6,d:4,label:L2("Kuraklık: HES kısıtlı","Drought: hydro limited")});mod({t:"price",m,v:1.15,d:4,label:L2("Kuraklık: fiyatlar yüksek","Drought: prices high")});return T("Rezervuar korundu; HES daha az ama yüksek fiyattan üretecek.","Reservoir saved; hydro will generate less, but at high prices.");}},
      {l:T("Tam güç üret","Run at full power"),e:T("Bugün HES tam güç, sonraki 3 gün baraj boş (%30). Fiyatlar 4 gün %15 yüksek.","Hydro at full power today, then the reservoir is empty for the next 3 days (30%). Prices 15% higher for 4 days."),run:()=>{mod({t:"out",m,k:["hes"],v:0.3,d:3,w:1,label:L2("Kuraklık: baraj boşaldı","Drought: reservoir empty")});mod({t:"price",m,v:1.15,d:4,label:L2("Kuraklık: fiyatlar yüksek","Drought: prices high")});return T("Bugün su bol, ama önümüzdeki günlerde baraj kuruyacak.","Plenty of water today, but the reservoir will run dry in the coming days.");}}
    ]:[{l:T("Fiyat artışından yararlan","Benefit from higher prices"),e:T("Fiyatlar 4 gün %15 yüksek.","Prices 15% higher for 4 days."),run:()=>{mod({t:"price",m,v:1.15,d:4,label:L2("Kuraklık: fiyatlar yüksek","Drought: prices high")});return T("HES'in yok; kuraklık senin GES ve RES gelirini artıracak.","You have no hydro; the drought will boost your solar and wind revenue.");}}]},

  {id:"storm",tag:T("Hava","Weather"),title:T("Fırtına uyarısı","Storm warning"),ok:()=>has("res")||has("off")||has("flo"),
    text:()=>T(`Meteoroloji 90 km/s'yi aşan rüzgâr bekliyor. Türbinler kesme hızını aşarsa kendini durdurur; çalışmaya devam etmek daha çok üretim ama kanat ve dişli kutusu hasarı riski demek.`,`Forecasters expect winds above 90 km/h. Turbines shut themselves down above their cut-out speed; keeping them running means more generation but a risk of blade and gearbox damage.`),
    learn:T("Türbinler belirli bir rüzgâr hızının üstünde (kesme hızı) güvenlik için durur. Sigorta, düşük olasılıklı ama pahalı hasarlara karşı korur. Tayfun sınıfı yüzer platformlar (yüzer RES) hasar riski taşımaz.","Turbines stop for safety above a certain wind speed (the cut-out speed). Insurance protects against unlikely but costly damage. Typhoon-class floating platforms (floating wind) carry no damage risk."),
    opts:()=>{const ins=Math.max(1500,Math.round(S.plants.filter(p=>p.k==="res"||p.k==="off").reduce((a,p)=>a+(p.cost||0),0)*0.006/100)*100);return [
      {l:T("Türbinleri güvenli moda al","Put turbines in safe mode"),e:T("Bugün rüzgâr üretimi yok, hasar riski yok.","No wind generation today, no damage risk."),run:()=>{mod({t:"out",k:["res","off","flo"],v:0,label:L2("Fırtına: türbinler durduruldu","Storm: turbines stopped")});return T("Türbinler güvenle durduruldu.","Turbines safely stopped.");}},
      {l:T("Çalışmaya devam et","Keep running"),e:T("Bugün üretim %30 fazla; %35 ihtimalle bir rüzgâr santrali 3 gün arızalı.","Generation 30% higher today; 35% chance that a wind farm breaks down for 3 days."),run:()=>{mod({t:"out",k:["res","off","flo"],v:1.3,label:L2("Fırtına: yüksek rüzgâr","Storm: high wind")});
        const ps=S.plants.filter(p=>p.k==="res"||p.k==="off"); // yüzer RES tayfun sınıfı: hasar listesinde yok
        if(ps.length&&rnd()<0.35){const p=ps[Math.floor(rnd()*ps.length)];p.down=3;S.stats.outages++;return T(`Riskli karar pahalıya patladı: ${placeName(S.sites[p.t])} ${TECH[p.k].n} 3 gün arızalı.`,`The risky call cost you: ${placeName(S.sites[p.t])} ${TECH[p.k].n} is down for 3 days.`);}
        return T("Şans yanındaydı: fırtına bol üretim getirdi, hasar yok.","Luck was on your side: the storm brought plenty of generation and no damage.");}},
      {l:T(`Sigorta yaptır ve devam et (${fmt$(ins)})`,`Buy insurance and keep running (${fmt$(ins)})`),c:ins,e:T("Bugün üretim %30 fazla, hasar sigortalı.","Generation 30% higher today, damage insured."),run:()=>{pay(ins);mod({t:"out",k:["res","off","flo"],v:1.3,label:L2("Fırtına: yüksek rüzgâr","Storm: high wind")});return T("Sigortalı üretim: fırtınadan kazançlı çıktın.","Insured generation: you came out of the storm ahead.");}}];}},

  {id:"holiday",tag:T("Piyasa","Market"),title:m=>T(`${m==="T"?"Bayram tatili":"Uzun tatil"}: öğle fiyatı çöküyor`,`${m==="T"?"Eid holiday":"Long holiday"}: midday price collapses`), // bayram yalnızca Türkiye piyasasında
   ok:()=>has("ges")||has("fpv")||has("spv"),
    text:m=>T(`Uzun tatil nedeniyle sanayi talebi düştü, ${mName(m)} piyasasında öğle saatlerinde güneş üretimi talebi aşıyor. Önümüzdeki 2 gün 10:00–15:00 arası fiyatlar sıfıra yakın olacak.`,`A long holiday has cut industrial demand, and in the ${mName(m)} market solar generation exceeds demand around midday. For the next 2 days, prices between 10:00 and 15:00 will be close to zero.`),
    learn:T("Güneş kurulumu arttıkça öğle fiyatları düşer (kanibalizasyon). GES'in yakaladığı ortalama fiyat (capture price) piyasa ortalamasının altında kalır. İkili anlaşma bu riski sabitler.","As solar capacity grows, midday prices fall (cannibalisation). The average price solar captures (capture price) stays below the market average. A bilateral contract locks in the price and removes this risk."),
    opts:m=>{const fix=Math.round(32*REG[m].mult);return [
      {l:T("Spotta kal","Stay on spot"),e:T("2 gün öğle fiyatları %85 düşük.","Midday prices 85% lower for 2 days."),run:()=>{mod({t:"price",m,v:0.15,d:2,h:[10,15],label:L2("Tatil: öğle fiyatı çöktü","Holiday: midday price collapsed")});return T("Spot fiyatta kaldın; öğle üretimi düşük fiyattan satılacak.","You stayed on spot; midday generation will sell at low prices.");}},
      {l:T(`2 günlük ikili anlaşma: GES ${fix} $/MWh`,`2-day bilateral contract: solar ${fix} $/MWh`),e:T(`GES üretimin 2 gün boyunca saat fark etmeksizin ${fix} $/MWh'ten satılır.`,`Your solar generation sells at ${fix} $/MWh at any hour for 2 days.`),run:()=>{mod({t:"price",m,v:0.15,d:2,h:[10,15],label:L2("Tatil: öğle fiyatı çöktü","Holiday: midday price collapsed")});mod({t:"fix",m,k:["ges","fpv"],v:fix,d:2,label:L2(`İkili anlaşma: GES ${fix} $/MWh`,`Bilateral contract: solar ${fix} $/MWh`)});return T("Anlaşma imzalandı; fiyat çöküşü GES gelirini etkilemeyecek.","Contract signed; the price collapse won't affect your solar revenue.");}}];}},

  {id:"gas",tag:T("Piyasa","Market"),title:T("Doğal gaz fiyat şoku","Natural gas price shock"),ok:()=>true,
    text:()=>T(`Bir boru hattındaki arıza gaz arzını daralttı, gaz fiyatları sıçradı. Gaz santralleri çoğu saatte fiyatı belirlediği için elektrik fiyatları da yükseliyor.`,`A pipeline failure has tightened gas supply and gas prices have jumped. Because gas plants set the price in most hours, electricity prices are rising too.`),
    learn:T("Marjinal fiyatlama: piyasa fiyatını o saatte çalışan en pahalı santral belirler. Yakıt maliyeti olmayan yenilenebilir üretici, gaz pahalanınca daha çok kazanır.","Marginal pricing: the market price is set by the most expensive plant running in that hour. Renewable producers have no fuel cost, so they earn more when gas gets expensive."),
    opts:()=>{const m=mainMkt(),fix=Math.round(D[m].avg*1.2);return [
      {l:T("Spot satışa devam","Keep selling on spot"),e:T("Tüm piyasalarda fiyatlar 4 gün %30 yüksek.","Prices 30% higher in all markets for 4 days."),run:()=>{mod({t:"price",v:1.3,d:4,label:L2("Gaz şoku: fiyatlar yüksek","Gas shock: prices high")});return T("Yüksek spot fiyatlardan yararlanacaksın.","You'll benefit from high spot prices.");}},
      {l:T(`Sanayi müşterisiyle 7 günlük anlaşma (${fix} $/MWh)`,`7-day deal with an industrial customer (${fix} $/MWh)`),e:T(`${mName(m)} üretimin 7 gün ${fix} $/MWh sabit fiyattan satılır; fiyatlar 4 gün %30 yüksek.`,`Your ${mName(m)} generation sells at a fixed ${fix} $/MWh for 7 days; prices 30% higher for 4 days.`),run:()=>{mod({t:"price",v:1.3,d:4,label:L2("Gaz şoku: fiyatlar yüksek","Gas shock: prices high")});mod({t:"fix",m,k:RENEW,v:fix,d:7,label:L2(`Sanayi anlaşması: ${fix} $/MWh`,`Industrial deal: ${fix} $/MWh`)});return T("Fiyatı kilitledin: şok bitince de bu fiyattan satacaksın.","You locked in the price: you'll keep selling at it after the shock ends.");}}];}},

  {id:"forward",tag:T("Piyasa","Market"),title:T("Vadeli satış teklifi","Forward sale offer"),ok:()=>S.plants.length>0,
    text:m=>T(`Bir enerji tedarikçisi, ${mName(m)} piyasasındaki önümüzdeki 5 günlük üretiminin tamamını bugünkü ortalama fiyatın %5 üstünden almayı teklif ediyor.`,`An energy supplier offers to buy all your generation in the ${mName(m)} market for the next 5 days at 5% above today's average price.`),
    learn:T("Vadeli satış (hedge) fiyat riskini karşı tarafa devreder. Fiyatlar düşerse kazanırsın, yükselirse fırsatı kaçırırsın; amaç tahmin değil, gelirin öngörülebilir olmasıdır.","A forward sale (hedge) transfers price risk to the other party. If prices fall you gain; if they rise you miss out. The aim is not to predict, but to make revenue predictable."),
    opts:(m,roll=rnd)=>{const fix=Math.round(D[m].avg*1.05),drift=0.8+roll()*0.45; // piyasanın gizli yönü
      const go=()=>{mod({t:"price",m,v:drift,d:5,w:1});};return [
      {l:T(`Kabul et (${fix} $/MWh)`,`Accept (${fix} $/MWh)`),e:T("5 gün tüm üretimin sabit fiyattan satılır.","All your generation sells at a fixed price for 5 days."),run:()=>{go();mod({t:"fix",m,k:RENEW,v:fix,d:5,label:L2(`Vadeli satış: ${fix} $/MWh`,`Forward sale: ${fix} $/MWh`)});return drift<1?T("İyi zamanlama: fiyatlar düşüş eğiliminde, sabit fiyat seni koruyacak.","Good timing: prices are trending down and the fixed price will protect you."):T("Fiyatlar yükseliş eğiliminde; sabit fiyat bu kez fırsat kaçırtabilir. Öngörülebilirliğin bedeli.","Prices are trending up; the fixed price may make you miss out this time. That is the price of predictability.");}},
      {l:T("Reddet, spotta kal","Decline, stay on spot"),e:T("Fiyat riski sende kalır.","You keep the price risk."),run:()=>{go();return drift<1?T("Fiyatlar düşüş eğiliminde; spotta kalmak bu kez pahalıya mal olabilir.","Prices are trending down; staying on spot may cost you this time."):T("Fiyatlar yükseliş eğiliminde; spotta kalmak kazandırabilir.","Prices are trending up; staying on spot may pay off.");}}];}},

  {id:"capex",tag:T("Tedarik","Supply"),title:T("Ekipman fiyat artışı","Equipment price rise"),ok:()=>true,
    text:()=>T(`Tedarik zincirindeki aksama ve kur artışı nedeniyle türbin, panel ve batarya fiyatlarının yarından itibaren %15 artması bekleniyor. Bugün hâlâ eski fiyattan kurulum yapabilirsin.`,`Because of supply chain disruption and a rising exchange rate, turbine, panel and battery prices are expected to rise 15% from tomorrow. You can still build at the old price today.`),
    learn:T("Yatırım maliyeti (CAPEX) döngüseldir: kur, hammadde ve navlun fiyatları proje getirisini doğrudan etkiler. Uzun dönem tedarik anlaşmaları fiyat riskini sınırlar.","Investment cost (CAPEX) is cyclical: exchange rates, raw material and freight prices directly affect project returns. Long-term supply agreements limit price risk."),
    opts:()=>[
      {l:T("Zammı kabul et","Accept the increase"),e:T("Yarından itibaren 6 gün kurulum %15 pahalı.","Building costs 15% more for 6 days from tomorrow."),run:()=>{mod({t:"capex",v:1.15,d:6,w:1,label:L2("Ekipman zammı: kurulum %15 pahalı","Equipment price rise: building 15% dearer")});return T("Bugün kurduğun her şey eski fiyattan; yarından itibaren zamlı.","Everything you build today is at the old price; from tomorrow it costs more.");}},
      {l:T("Tedarik anlaşması yap (6 b$)","Sign a supply agreement (6 k$)"),c:6000,e:T("6 b$ öde, zamdan muaf ol.","Pay 6 k$ and avoid the increase."),run:()=>{pay(6000);return T("Uzun dönem tedarik anlaşması imzalandı; fiyatların sabit.","Long-term supply agreement signed; your prices are fixed.");}}
    ]},

  {id:"curtail",tag:T("Şebeke","Grid"),title:T("Şebeke kısıt talimatı","Grid curtailment order"),ok:()=>has("res")||has("ges")||has("fpv")||has("spv"),
    text:m=>T(`${mName(m)} piyasasında bölgedeki iletim hattı kapasitesi yetmiyor. Sistem operatörü rüzgâr ve güneş santrallerine 2 gün üretimi düşürme talimatı verdi.`,`In the ${mName(m)} market, regional transmission line capacity is not enough. The system operator has ordered wind and solar plants to cut output for 2 days.`),
    learn:T("Şebeke kısıtı: ürettiğin her MWh'i satamayabilirsin. İletim kapasitesi, yenilenebilir yatırımlarında konum seçiminin en önemli kriterlerinden biridir.","Grid constraint: you may not be able to sell every MWh you generate. Transmission capacity is one of the most important criteria when choosing a location for renewable investments."),
    opts:m=>{const o=[{l:T("Talimata uy","Comply with the order"),e:T("RES ve GES 2 gün %60 kapasiteyle çalışır.","Wind and solar run at 60% capacity for 2 days."),run:()=>{mod({t:"out",m,k:["res","ges","fpv","spv"],v:0.6,d:2,label:L2("Şebeke kısıtı: üretim %60","Grid constraint: output 60%")});return T("Talimata uydun; üretim geçici olarak kısıldı.","You complied; output is temporarily curtailed.");}}];
      if(mwOf("batt",m))o.push({l:T("Fazlayı bataryada depola","Store the surplus in your battery"),e:T("Bataryan kısıntının bir kısmını emer: RES ve GES 2 gün %80.","Your battery absorbs part of the curtailment: wind and solar at 80% for 2 days."),run:()=>{mod({t:"out",m,k:["res","ges","fpv","spv"],v:0.8,d:2,label:L2("Şebeke kısıtı: üretim %80","Grid constraint: output 80%")});return T("Batarya kısıntının etkisini yarıya indirdi.","The battery halved the impact of the curtailment.");}});
      return o;}},

  {id:"dust",tag:T("Hava","Weather"),title:T("Toz fırtınası","Dust storm"),ok:()=>has("ges")||has("csp"),
    text:()=>T(`Güneyden gelen toz bulutu panelleri kapladı, ışık geçirgenliği belirgin şekilde düştü.`,`A dust cloud from the south has covered the panels and light transmission has dropped noticeably.`),
    learn:T("Kirlenme kaybı (soiling): panel temizliğinin maliyeti ile üretim kaybı karşılaştırılarak karar verilir. Kurak bölgelerde bu kayıp yıllık üretimin birkaç yüzdesine ulaşabilir.","Soiling loss: you decide by comparing the cost of cleaning the panels with the lost generation. In arid regions this loss can reach a few percent of annual generation."),
    opts:()=>{const c=Math.max(800,Math.round((mwOf("ges")+mwOf("csp"))*400/100)*100);return [
      {l:T(`Temizlik ekibi gönder (${fmt$(c)})`,`Send a cleaning crew (${fmt$(c)})`),c,e:T("Üretim kaybı yok.","No generation loss."),run:()=>{pay(c);return T("Paneller temizlendi.","Panels cleaned.");}},
      {l:T("Yağmuru bekle","Wait for rain"),e:T("GES ve CSP aynaları 3 gün %75 kapasiteyle çalışır.","Solar and CSP mirrors run at 75% capacity for 3 days."),run:()=>{mod({t:"out",k:["ges","csp"],v:0.75,d:3,label:L2("Toz: GES ve CSP %75","Dust: solar and CSP 75%")});return T("Yağmur gelene kadar paneller tozlu kalacak.","The panels will stay dusty until it rains.");}}];}},

  {id:"locals",tag:T("Mevzuat","Regulation"),title:T("Yerel halk tepkisi","Local opposition"),ok:()=>Object.values(S.sites).some(o=>o.permit==="pending"),
    text:()=>{const o=Object.values(S.sites).find(o=>o.permit==="pending");return T(`${placeName(o)}: bir köy derneği, projenin gürültü ve görüntü kirliliği yaratacağını söyleyerek itiraz dilekçesi verdi.`,`${placeName(o)}: a village association has filed an objection, saying the project will cause noise and visual pollution.`);},
    learn:T("Sosyal lisans: yerel paydaşların desteği izin sürecini hızlandırır; tepki ise projeyi geciktirebilir, hatta durdurabilir.","Social licence: support from local stakeholders speeds up permitting; opposition can delay a project or even stop it."),
    opts:()=>{const ps=Object.values(S.sites).filter(o=>o.permit==="pending");return [
      {l:T("Köye yatırım yap (6 b$)","Invest in the village (6 k$)"),c:6000,e:T("Bekleyen izinler 2 gün kısalır, onay ihtimali artar.","Pending permits are 2 days shorter and more likely to be approved."),run:()=>{pay(6000);ps.forEach(o=>{o.days=Math.max(1,o.days-2);o.boost=(o.boost||0)+0.1;});return T("Köy derneğiyle anlaşıldı; itiraz geri çekildi.","Agreement reached with the village association; the objection was withdrawn.");}},
      {l:T("İtirazı görmezden gel","Ignore the objection"),e:T("Bekleyen izinler 3 gün uzar, onay ihtimali düşer.","Pending permits take 3 days longer and are less likely to be approved."),run:()=>{ps.forEach(o=>{o.days+=3;o.boost=(o.boost||0)-0.1;});return T("İtiraz dosyaya girdi; inceleme uzayacak.","The objection is on file; the review will take longer.");}}];}},

  {id:"heat",tag:T("Piyasa","Market"),title:T("Sıcak hava dalgası","Heatwave"),ok:()=>true,
    text:m=>T(`${mName(m)} piyasasında klima kullanımı akşam saatlerinde talep rekoru kırdırıyor. 3 gün boyunca 17:00–22:00 arası fiyatlar çok yüksek olacak.`,`In the ${mName(m)} market, air conditioning is pushing evening demand to a record. Prices between 17:00 and 22:00 will be very high for 3 days.`),
    learn:T("Talep pikleri akşam, güneş batarken yaşanır. Bu saatlerde üretebilen batarya, HES, pompaj HES ve CSP en yüksek fiyatı yakalar.","Demand peaks in the evening, as the sun sets. Batteries, hydro, pumped hydro and CSP can generate in these hours and capture the highest prices."),
    opts:m=>[
      {l:T("Planlı bakımı ertele, tam güç","Postpone planned maintenance, full power"),e:T("3 gün arıza riski yok; sonraki 4 gün iki kat.","No breakdown risk for 3 days; double for the following 4 days."),run:()=>{mod({t:"price",m,v:1.5,d:3,h:[17,22],label:L2("Sıcak hava: akşam fiyatı yüksek","Heatwave: evening price high")});mod({t:"risk",v:0,d:3,label:L2("Bakım ertelendi","Maintenance postponed")});mod({t:"risk",v:2,d:4,w:3,label:L2("Ertelenen bakım: arıza riski 2 kat","Postponed maintenance: breakdown risk 2x")});return T("Bakım ertelendi; pik günlerde santrallerin tam güçte.","Maintenance postponed; your plants run at full power on the peak days.");}},
      {l:T("Bakımı planlandığı gibi yap","Do maintenance as planned"),e:T("Arıza riski değişmez.","Breakdown risk unchanged."),run:()=>{mod({t:"price",m,v:1.5,d:3,h:[17,22],label:L2("Sıcak hava: akşam fiyatı yüksek","Heatwave: evening price high")});return T("Bakım takvimi korundu.","Maintenance schedule kept.");}}
    ]},

  {id:"incentive",tag:T("Mevzuat","Regulation"),title:T("Yeni destek programı","New support scheme"),ok:()=>true,
    text:m=>T(`${mName(m)} piyasasında yenilenebilir üretimi desteklemek için kısa süreli bir prim programı açıldı: başvuranlar 7 gün boyunca ürettikleri her MWh için ek prim alacak.`,`A short-term premium scheme to support renewable generation has opened in the ${mName(m)} market: applicants will receive an extra premium for every MWh they generate for 7 days.`),
    learn:T("Destek mekanizmaları (alım garantisi, prim, fark sözleşmesi) gelir belirsizliğini azaltır. Başvuru maliyeti ve destek süresi getiriye karşı tartılmalıdır.","Support mechanisms (feed-in tariff, premium, contract for difference) reduce revenue uncertainty. Weigh the application cost and support period against the return."),
    opts:m=>{const b=Math.round(8*REG[m].mult);return [
      {l:T("Başvur (5 b$)","Apply (5 k$)"),c:5000,e:T(`7 gün tüm yenilenebilir üretimine +${b} $/MWh.`,`+${b} $/MWh on all your renewable generation for 7 days.`),run:()=>{pay(5000);mod({t:"bonus",m,k:RENEW,v:b,d:7,label:L2(`Destek primi: +${b} $/MWh`,`Support premium: +${b} $/MWh`)});return T("Başvurun kabul edildi.","Your application was accepted.");}},
      {l:T("Başvurma","Don't apply"),e:T("Değişiklik yok.","No change."),run:()=>T("Programa katılmadın.","You didn't join the scheme.")}];}},

  {id:"trafo",tag:T("Operasyon","Operations"),title:T("Trafo arızası","Transformer fault"),ok:()=>S.plants.length>0,
    text:()=>T(`Sahalarından birinin trafo merkezinde aşırı ısınma tespit edildi. Acil müdahale pahalı; beklemek sahanın birkaç gün durması demek.`,`Overheating has been detected at the substation of one of your sites. An emergency repair is expensive; waiting means the site stops for a few days.`),
    learn:T("Tek bağlantı noktası (trafo, iletim hattı) bütün sahayı durdurabilir. Yedekli tasarım ve kritik yedek parça stoğu bu riski azaltır.","A single connection point (transformer, transmission line) can stop an entire site. Redundant design and a stock of critical spare parts reduce this risk."),
    opts:(_,roll=rnd)=>{const id=S.plants[Math.floor(roll()*S.plants.length)].t,nm=placeName(S.sites[id]);return [
      {l:T("Acil onarım (8 b$)","Emergency repair (8 k$)"),c:8000,e:T(`${nm} durmadan çalışmaya devam eder.`,`${nm} keeps running without a stop.`),run:()=>{pay(8000);return T(`${nm} trafosu aynı gün onarıldı.`,`The ${nm} transformer was repaired the same day.`);}},
      {l:T("Normal onarım","Standard repair"),e:T(`${nm} sahasındaki tüm santraller 2 gün durur.`,`All plants at the ${nm} site stop for 2 days.`),run:()=>{S.plants.filter(p=>p.t===id).forEach(p=>p.down=Math.max(p.down||0,2));S.stats.outages++;return T(`${nm} 2 gün devre dışı.`,`${nm} is offline for 2 days.`);}}];}}
];

// Gün başında olay çıkar mı? İlk santralden sonraki ilk gün başında ilk olay garantilidir.
export function maybeEvent(){
  if(!S.plants.length||S.dayNo<3||!fullOn())return; // eğitim bitmeden olay kartı çıkmaz
  if(S.evCool>0){S.evCool--;return;}
  if(S.evDone>0&&rnd()>0.45)return;
  // ilk olay kartı en az iki seçenekli olsun (görev seçenekleri tartmayı istiyor); seçenekler bir kez hesaplanır
  const m=mainMkt(),cache=new Map();
  // Sadece kart hazırlanırken çekilen sayıları sakla. Karar anındaki çekilişler henüz yapılmadı.
  const optsOf=e=>{
    if(!cache.has(e.id)){
      const rolls=[];
      const opts=e.opts(m,()=>{const value=rnd();rolls.push(value);return value;});
      cache.set(e.id,{opts,rolls});
    }
    return cache.get(e.id);
  };
  const recent=S.evHist||[],pool=EVENTS.filter(e=>e.ok()&&!recent.includes(e.id)&&(S.evDone>0||optsOf(e).opts.length>1));if(!pool.length)return;
  // mevsime göre olasılık: yazın kuraklık, sıcak hava ve toz; kışın fırtına
  const sk=seasonOf(CAL.date).k,W={sum:{drought:2.5,heat:2.5,dust:2,storm:0.6},win:{storm:2,drought:0.2,heat:0.1,dust:0.4},spr:{drought:0.5,heat:0.5},aut:{storm:1.4,heat:0.5}}[sk];
  const wt=e=>W[e.id]??1,tot=pool.reduce((a,e)=>a+wt(e),0);let r=rnd()*tot,ev=pool[pool.length-1];for(const e of pool){r-=wt(e);if(r<=0){ev=e;break;}}
  const {opts,rolls}=optsOf(ev);
  S.evHist=[ev.id,...recent].slice(0,4);
  S.pendingEvent={day:S.dayNo,id:ev.id,rolls};
  present(ev,m,opts);
}

// Yenileme, günün kararını atlamasın veya yeni bir sonuç üretmesin.
export function resumeEvent(){
  const p=S.pendingEvent;
  if(!p)return;
  const ev=EVENTS.find(e=>e.id===p.id);
  if(p.day!==S.dayNo||!ev?.ok()||!Array.isArray(p.rolls)||
     !p.rolls.every(x=>Number.isFinite(x)&&x>=0&&x<1)){
    delete S.pendingEvent;
    return;
  }
  const m=mainMkt();
  let i=0;
  present(ev,m,ev.opts(m,()=>p.rolls[i++]??0));
}

function present(ev,m,opts){
  const title=typeof ev.title==="function"?ev.title(m):ev.title;
  showEvent({tag:ev.tag,title,text:ev.text(m),learn:ev.learn,opts},i=>{
    delete S.pendingEvent;
    const r=opts[i].run();S.evDone=(S.evDone||0)+1;S.evCool=2;applyDesk(S.hour); // olayın etkisi tahmine ve teklife yansısın
    addLog(`${title}: ${opts[i].l}. ${r}`);news("📰",`${title}: ${opts[i].l}.`,"event");checkMissions();save();renderPanel();render();
    return r;
  });
}
