// --- Krizler: her birinin fiziksel etkisi, maliyeti, süresi ve en az üç çözümü var ---
// Hiçbiri tek başına kaybettirmez: etki süreyle sınırlıdır ve her krizde nakit yetmese de seçilebilen bir yol vardır (0 $ ya da od: ek hesaptan ödenir).
import { T } from "../i18n.js";
const k$=v=>v>=1e6?(v/1e6).toLocaleString(undefined,{maximumFractionDigits:1})+" M$":Math.round(v/1000)+T(" bin $","k $");
const repair=(S,X,h,un)=>{const c=S.crisis;for(const k of c.keys){const l=S.ln[k];if(l){l.fail=S.t+h;if(un)l.un=1;}}X.touch(S);};
export const CRISES={
  storm:{w:3,n:T("Fırtına direkleri devirdi","Storm brought down poles"),
    ok:(S,X)=>loaded(S,X,1).length>0,
    make(S,X){const b=pick(S,X,loaded(S,X,1)),n=Math.floor(X.next(S.rng.e)*Math.max(1,b.ks.length-1)),keys=b.ks.slice(n,n+2);for(const k of keys)S.ln[k].fail=1e9;S.fx.gust={u:S.t+10};X.touch(S);const m=T(`${b.t==="pigeon"||b.t==="hawk"?"Havai":""} hat koptu`,"Overhead line down");return {keys,cell:X.ends(keys[0])[0],m};},
    d:T("Havai hattın iki açıklığı yerde. Arkasındaki tesis ve mahalleler ayrıldı.","Two spans are on the ground. Everything behind them is cut off."),
    opts:(S,X)=>{const km=S.crisis.keys.reduce((a,k)=>a+X.stepKm(X.terr(S),...X.ends(k)),0),ug=Math.round(km*130000*1.6+15000);return [
      {id:"fast",n:T("Acil ekip","Emergency crew"),cost:46000,h:3,d:T("3 saatte onarım","Repaired in 3 h"),run:()=>repair(S,X,3)},
      {id:"std",n:T("Kendi ekibin","Own crew"),cost:9000,od:1,h:10,d:T("10 saatte onarım, kesinti sürer","Repaired in 10 h, outage continues"),run:()=>repair(S,X,10)},
      {id:"ug",n:T("Yeraltına al","Move underground"),cost:ug,h:6,d:T("6 saat; bu açıklık bir daha fırtınadan etkilenmez","6 h; this span will not fail in storms again"),run:()=>repair(S,X,6,1)},
      {id:"gen",n:T("Mobil jeneratör + kendi ekibin","Mobile generators + own crew"),cost:38000,h:10,d:T("Trafolar dizelle beslenir (310 $/MWh)","Diesel feeds the transformers ($310/MWh)"),run:()=>{repair(S,X,10);S.fx.gen=S.t+10;}}];}},
  trf:{w:2,n:T("Trafo arızası","Transformer failure"),
    ok:(S,X)=>big(S,X)!=null,make(S,X){const e=big(S,X);e.fail=1e9;X.touch(S);return {id:e.id,cell:e.i,m:T(`${X.TR_KINDS[e.tk].n} trafo devre dışı`,`${X.TR_KINDS[e.tk].n} transformer is out`)};},
    d:T("Yağ sıcaklığı sınırı aştı, koruma trafoyu ayırdı. Beslediği yapılar karanlıkta.","Oil temperature passed the limit and protection tripped. The buildings it feeds are dark."),
    opts:(S,X)=>{const e=S.e[S.crisis.id],K=Object.keys(X.TR_KINDS),nx=K[Math.min(K.length-1,K.indexOf(e.tk)+1)];return [
      {id:"mob",n:T("Mobil trafo kirala","Rent a mobile transformer"),cost:28000,h:2,d:T("2 saatte enerji döner","Power back in 2 h"),run:()=>{e.fail=S.t+2;X.touch(S);}},
      {id:"fix",n:T("Yerinde onar","Repair on site"),cost:11000,od:1,h:12,d:T("12 saat sürer","Takes 12 h"),run:()=>{e.fail=S.t+12;X.touch(S);}},
      {id:"big",n:T(`${X.TR_KINDS[nx].n} ile değiştir`,`Replace with ${X.TR_KINDS[nx].n}`),cost:X.TR_KINDS[nx].cost,h:5,asset:1,d:T("5 saat, kapasite kalıcı artar","5 h, permanent capacity increase"),run:()=>{e.tk=nx;e.fail=S.t+5;X.touch(S);}},
      {id:"gen",n:T("Mobil jeneratör + onarım","Mobile generators + repair"),cost:26000,h:12,d:T("Mahalle dizelle beslenir","Diesel feeds the area"),run:()=>{e.fail=S.t+12;S.fx.gen=S.t+12;X.touch(S);}}];}},
  wave:{w:2,ok:()=>true,n:T("Aşırı sıcak ya da soğuk dalga","Heat or cold wave"),
    make(S,X){const m=X.month(S),hot=m>=4&&m<=8;S.fx.tx={d:hot?8:-10,u:S.t+48};S.fx.wd={k:hot?"best":"dull",u:S.t+48};if(hot)delete S.fx.wd;return {hot,m:hot?T("Sıcaklık iki gün 8 °C yüksek","Two days 8 °C hotter"):T("Sıcaklık iki gün 10 °C düşük, gökyüzü kapalı","Two days 10 °C colder and overcast")};},
    d:T("Klima ve ısıtma yükü trafoları zorlar; akşam zirvesi büyür.","Cooling and heating push the transformers; the evening peak grows."),
    opts:(S,X)=>[
      {id:"dr",n:T("Esnek tüketime öde","Pay for flexible demand"),cost:24000,h:48,d:T("Yük iki gün %15 azalır","Load falls 15% for two days"),run:()=>{S.fx.dr={f:.15,u:S.t+48};}},
      ...(X.batteries(S).length?[{id:"bat",n:T("Bataryayı şehre ayır","Reserve batteries for the city"),cost:0,h:48,d:T("Batarya ticaret yapmaz, zirveyi karşılar","Batteries stop trading and cover the peak"),run:()=>{S.fx.self=S.t+48;}}]:[]),
      {id:"ask",n:T("Tasarruf çağrısı","Ask people to save"),cost:3000,h:48,d:T("Yük %6 azalır, memnuniyet biraz düşer","Load falls 6%, satisfaction dips"),run:()=>{S.fx.dr={f:.06,u:S.t+48};S.fx.sat=(S.fx.sat||0)-5;}},
      {id:"none",n:T("Hazırlığına güven","Trust your grid"),cost:0,h:0,d:T("Trafolar %100'ü aşarsa açabilir","Transformers above 100% may trip"),run:()=>{}}]},
  spike:{w:2,ok:(S,X)=>S.hist.slice(-3).some(h=>h.imp>1),n:T("Piyasada fiyat krizi","Market price crisis"),
    make(S){S.fx.pk={m:2.2,u:S.t+48};return {m:T("Spot fiyat iki gün 2,2 katı","Spot price 2.2× for two days")};},
    d:T("Yakıt fiyatı sıçradı. Akşam aldığın elektrik pahalı, sattığın da değerli.","Fuel prices jumped. Evening imports cost more, and so does what you sell."),
    opts:(S,X)=>[
      {id:"hedge",n:T("Sabit fiyatlı alım yap","Lock a fixed price"),cost:18000,h:72,d:T(`Alış ${Math.round(X.market(S).base*1.25)} $/MWh'e sabitlenir`,`Imports fixed at $${Math.round(X.market(S).base*1.25)}/MWh`),run:()=>{S.fx.hedge={p:X.market(S).base*1.25,u:S.t+72};}},
      {id:"tar",n:T("Tarifeye yansıt (+%12)","Pass it on (+12%)"),cost:0,h:0,d:T("Gelir artar, memnuniyet düşer. Tarife sende kalır.","More revenue, less satisfaction. The tariff stays until you change it."),run:()=>{S.tariff=Math.round(S.tariff*1.12);S.fx.sat=(S.fx.sat||0)-4;}},
      {id:"self",n:T("Kendi kaynağını öne al","Use your own sources first"),cost:0,h:72,d:T("Batarya ve biyogaz önce şehri besler","Batteries and biogas feed the city first"),run:()=>{S.fx.self=S.t+72;}},
      {id:"none",n:T("Fiyatı taşı","Absorb it"),cost:0,h:0,d:T("Marj iki gün daralır","Margins shrink for two days"),run:()=>{}}]},
  inv:{w:2,ok:(S,X)=>S.t>7*24&&pvs(S,X).length>0,n:T("Evirici arızası","Inverter fault"),
    make(S,X){const L=pvs(S,X),e=L[Math.floor(X.next(S.rng.e)*L.length)];e.dr={f:.5,u:1e9};return {id:e.id,cell:e.i,m:T("Bir GES yarı güçte çalışıyor","One solar plant is at half power")};},
    d:T("Evirici grubunun yarısı durdu. Güneşli saatlerde kaybın büyür.","Half of the inverters stopped. You lose most in the sunny hours."),
    opts:(S)=>{const e=S.e[S.crisis.id],f=h=>()=>{e.dr.u=S.t+h;};return [
      {id:"x",n:T("Ekspres yedek parça","Express spare parts"),cost:21000,h:4,d:T("4 saatte tam güç","Full power in 4 h"),run:f(4)},
      {id:"s",n:T("Garanti servisi","Warranty service"),cost:4000,h:24,d:T("Bir gün yarım üretim","Half output for a day"),run:f(24)},
      {id:"w",n:T("Planlı bakımı bekle","Wait for scheduled service"),cost:0,h:72,d:T("Üç gün yarım üretim","Half output for three days"),run:f(72)}];}},
  soil:{w:2,ok:(S,X)=>S.t>6*24&&pvs(S,X).length>0,n:T("Panellerin üstü kapandı","Panels are covered"),
    make(S,X){const m=X.month(S),snow=S.ch==="helsinki"?(m>=10||m<=3):(m===11||m<=1);S.fx.soil={f:snow?.35:.75,u:S.t+72};return {snow,m:snow?T("Kar üretimi %65 düşürdü","Snow cut output by 65%"):T("Toz üretimi %25 düşürdü","Dust cut output by 25%")};},
    d:T("Kendiliğinden temizlenmesi üç gün sürer.","It clears on its own in three days."),
    opts:(S,X)=>{const mw=pvs(S,X).reduce((a,e)=>a+X.K[e.k].mwdc,0);return [
      {id:"crew",n:T("Temizlik ekibi","Cleaning crew"),cost:Math.round(4000+mw*2600),h:4,d:T("4 saatte temiz","Clean in 4 h"),run:()=>{S.fx.soil.u=S.t+4;}},
      {id:"half",n:T("Yalnızca gündüz vardiyası","Day shift only"),cost:Math.round(2000+mw*900),h:20,d:T("20 saatte temiz","Clean in 20 h"),run:()=>{S.fx.soil.u=S.t+20;}},
      ...(X.batteries(S).length?[{id:"bat",n:T("Batarya rezervini kullan","Use the battery reserve"),cost:0,h:72,d:T("Açığı batarya ve piyasa kapatır","Batteries and the market fill the gap"),run:()=>{S.fx.self=S.t+72;}}]:[]),
      {id:"none",n:T("Kaybı kabul et","Accept the loss"),cost:0,h:72,d:T("Eksik enerji piyasadan alınır","The shortfall is bought from the market"),run:()=>{}}];}},
  rate:{w:1,ok:(S,X)=>X.debt(S)>3e5&&!(S.fx.rate>.02),n:T("Faiz artışı","Interest rate rise"),
    make(S){S.fx.rate=(S.fx.rate||0)+.02;return {m:T("Banka değişken faizli kredilere 2 puan ekliyor","The bank adds 2 points to floating loans")};},
    d:T("Artış yaklaşık 8 ayda geri iner, rakipler de öder. Borcun büyükse taksitler nakdini sıkıştırır.","The rise fades over about 8 months and rivals pay it too. With a large debt, payments squeeze your cash."),
    opts:(S,X)=>{const D=X.debt(S);return [
      {id:"fix",n:T("Faizi sabitle","Fix the rate"),cost:Math.round(D*.012),h:0,d:T("Mevcut kredilerin faizi değişmez","Existing loans keep their rate"),run:()=>{}},
      {id:"pay",n:T("Borcun dörtte birini kapat","Repay a quarter"),cost:0,h:0,need:D*.25,d:k$(D*.25)+T(" ödenir, kalanın faizi artar"," repaid, the rest gets the higher rate"),run:()=>{let v=Math.min(D*.25,X.money(S)*.9),x=v;for(const l of S.loans){const y=Math.min(l.bal,x);l.bal-=y;x-=y;l.r+=.02;l.x=(l.x||0)+.02;}X.book(S,X.uid(S,"rep"),[["loan",v],["cash",-v]],T("Erken ödeme","Early repayment"));}},
      {id:"none",n:T("Yeni faizi kabul et","Accept the new rate"),cost:0,h:0,d:T("Taksitler artar, sonra yavaş yavaş iner","Payments rise, then ease back"),run:()=>{for(const l of S.loans){l.r+=.02;l.x=(l.x||0)+.02;}}}];}},
  land:{w:1,ok:(S,X)=>S.t>8*24&&X.people(S).pop>250,n:T("Mahalle toplantısı","Neighbourhood meeting"),
    make(){return {m:T("Halk kesinti ve tarifeden şikâyetçi","People complain about outages and tariffs")};},
    d:T("Mahalle temsilcisi söz istiyor. Kararın memnuniyeti ve bütçeni etkiler.","The neighbourhood wants a commitment. Your choice affects satisfaction and budget."),
    opts:(S,X)=>[
      {id:"cut",n:T("Tarifeyi %6 düşür","Cut the tariff by 6%"),cost:0,h:0,d:T("Memnuniyet kalıcı artar, gelir azalır","Lasting satisfaction, less revenue"),run:()=>{S.tariff=Math.round(S.tariff*.94);S.fx.sat=(S.fx.sat||0)+8;}},
      {id:"fund",n:T("Mahalle fonu kur","Set up a community fund"),cost:30000,h:0,d:T("Memnuniyet hızlı artar","Satisfaction rises quickly"),run:()=>{S.fx.sat=(S.fx.sat||0)+14;}},
      {id:"no",n:T("Verileri paylaş, değişiklik yapma","Share the data, change nothing"),cost:0,h:0,d:T("Kesintisizliğin %99 üstündeyse inandırıcı","Convincing if availability is above 99%"),run:()=>{S.fx.sat=(S.fx.sat||0)+(X.metric(S,"avail")>99?4:-8);}}]}
};
const pvs=(S,X)=>X.list(S,e=>X.mine(e)&&X.K[e.k]?.mwdc&&X.isBuilt(S,e)&&!e.dr);
const loaded=(S,X,oh)=>X.topology(S).net.branches.filter(b=>b.ks&&b.ks.length>2&&(!oh||X.LINES[b.t].oh));
const pick=(S,X,L)=>L[Math.floor(X.next(S.rng.e)*L.length)];
const big=(S,X)=>X.list(S,e=>e.k==="tr"&&X.isBuilt(S,e)&&!e.fail&&(e.ld||0)>.45).sort((a,b)=>b.ld-a.ld)[0]||null;
export function rollCrisis(S,ctx,d,X){
  if(S.crisis||d<5||d-S.lastCrisis<(S.lvl===0?5:4)||S.free&&!S.fx.cr)return;if(X.next(S.rng.e)>.42)return;
  const L=Object.entries(CRISES).filter(([k,c])=>k!==S.lastKind&&c.ok(S,X));if(!L.length)return;let w=X.next(S.rng.e)*L.reduce((a,[,c])=>a+c.w,0);for(const[k,c]of L){w-=c.w;if(w<=0){startCrisis(S,k,X);return;}}
}
export function startCrisis(S,k,X){const c=CRISES[k];S.crisis={k,t:S.t,...c.make(S,X)};S.lastCrisis=Math.floor(S.t/24);S.lastKind=k;X.say(S,c.n,"bad");X.emit(S,"crisis",{c:k});}
export const crisisOptions=(S,X)=>S.crisis?CRISES[S.crisis.k].opts(S,X):[];
export function resolveCrisis(S,ctx,id,X){
  if(!S.crisis)return {ok:false,m:"?"};const o=crisisOptions(S,X).find(x=>x.id===id);if(!o)return {ok:false,m:"?"};
  if(!o.od&&(o.cost>X.money(S)&&o.cost>0||o.need>X.money(S)))return {ok:false,m:T("Nakit yetmiyor, başka seçenek seç","Not enough cash, choose another option"),need:"cash"};
  if(o.cost)X.spend(S,"cr",o.asset?"assets":"opex",o.cost,o.n);o.run();X.say(S,T(`Karar: ${o.n}`,`Decision: ${o.n}`),"info");S.crisisLog=[...(S.crisisLog||[]),{k:S.crisis.k,o:id,t:S.t,cost:o.cost}].slice(-20);S.crisis=null;X.emit(S,"solved",{k:id});return {ok:true,cost:o.cost};
}
