// --- Bölüm görevleri: ilk adımlar elden tutar, sonrası ölçülebilir hedeftir ---
import { T } from "../i18n.js";
import { TR_R, chapter } from "./data.js";
// tool: arayüzün vurgulayacağı araç; at(S,X): haritada gösterilecek hücre
const built=(S,X,f)=>X.list(S,e=>X.mine(e)&&f(e)&&X.isBuilt(S,e));
const vil=(S,X)=>{const[r,c]=X.chapter(S.ch).vil;return r*X.N+c;};
const live=(S,X)=>{const r=X.topology(S);return e=>r.cOf("e"+e.id)===r.main;};
export const BASE=[
  {id:"plant",t:T("İlk santralini kur","Build your first plant"),d:S=>S.ch==="balikesir"?T("Yol kenarında düz bir yere Küçük GES yerleştir.","Place a Small solar plant on flat ground next to the road."):T("Köyün yanında, yol kenarına Küçük GES yerleştir.","Place a Small solar plant next to the road by the village."),tool:"pvs",at:vil,ok:(S,X)=>X.list(S,e=>X.mine(e)&&X.K[e.k].mw&&e.k!=="bess").length>0},
  {id:"link",t:T("Hattı ana trafoya bağla","Connect it to the main substation"),d:()=>T("Havai hattı seç, santralden ana trafo merkezine sürükle.","Pick the overhead line and drag it from the plant to the main substation."),tool:"pigeon",at:(S,X)=>X.list(S,"tm")[0].i,ok:(S,X)=>built(S,X,e=>X.K[e.k].mw&&e.k!=="bess").some(live(S,X))||X.list(S,e=>X.mine(e)&&X.K[e.k].mw&&e.k!=="bess").some(e=>X.cellsOf(e).some(c=>reaches(S,X,c)))},
  {id:"light",t:T("Köyü aydınlat","Light the village"),d:()=>T(`Hattın üstüne ya da köyün ortasına trafo koy. ${Math.round(TR_R*100)} m çevresini besler.`,`Put a transformer on the line or in the village. It feeds everything within ${Math.round(TR_R*100)} m.`),tool:"tr",at:vil,reward:60000,ok:(S,X)=>X.list(S,e=>e.k==="b"&&e.on).length>=5},
  {id:"zone",t:T("Yeni parseller aç","Open new plots"),d:()=>T("Yol kenarında en az 12 hücreyi Konut imarına aç. İnsanlar kendileri gelir.","Zone at least 12 cells next to a road as Homes. People move in on their own."),tool:"r",at:vil,ok:(S)=>S.zone.filter(z=>z===1).length>=19},
  {id:"jobs",t:T("İş yeri aç","Create jobs"),d:()=>T("8 hücre Ticaret ve Sanayi aç. İş olmazsa kent büyümez.","Zone 8 cells of Shops and Industry. Without jobs the town stalls."),tool:"i",at:vil,ok:(S)=>S.zone.filter(z=>z===2).length+S.zone.filter(z=>z===3).length>=9},
  {id:"p600",t:T("600 kişiye ulaş","Reach 600 people"),d:()=>T("Boş parsel, yol, trafo kapasitesi ve iş gerekir. Eksik olanı Danışman söyler.","You need plots, roads, transformer capacity and jobs. The Advisor names what is missing."),reward:120000,ok:(S,X)=>X.people(S).pop>=600}
];
function reaches(S,X,c){const r=X.topology(S),tm=X.list(S,"tm")[0],goal=new Set(X.cellsOf(tm)),q=[c],seen=new Set(q);const adj={};for(const k in S.ln){const[a,b]=X.ends(+k);(adj[a]??=[]).push(b);(adj[b]??=[]).push(a);}void r;for(const x of q)for(const y of adj[x]||[]){if(goal.has(y))return true;if(!seen.has(y)){seen.add(y);q.push(y);}}return false;}
const own=(id,t,d,ok,o={})=>({id,t,d:()=>d,ok,...o});
const EXTRA={
  konya:[
    own("mw3",T("3 MW güneş kur","Build 3 MW of solar"),T("GES (3,2 MWp) yerleştir ve hatta bağla. Kredi Şirket sekmesinde.","Place a Solar plant (3.2 MWp) and connect it. Loans are in the Company tab."),(S,X)=>X.ownMw(S)>=3,{tool:"pv"}),
    own("bat",T("Akşam zirvesini depola","Store for the evening peak"),T("Batarya kur: öğlen fazlasını akşama taşır. Enerji sekmesinde şarj eğrisini izle.","Build a battery to move the noon surplus into the evening. Watch its curve in the Energy tab."),(S,X)=>X.batteries(S).length>0,{tool:"bess",reward:150000}),
    own("school",T("Okul aç","Open a school"),T("Apartmanlar okul ister. Okulu konutların 600 m yakınına kur.","Apartments need a school. Place it within 600 m of homes."),(S,X)=>X.list(S,"sch").length>0,{tool:"sch"}),
    own("loop",T("İkinci besleme yolu kur","Build a second feed"),T("Tek hat koparsa kent söner. Trafoları halka yapacak ikinci bir hat çek.","If the only line fails the town goes dark. Draw a second line that closes a loop."),(S,X)=>X.loopOk(S),{tool:"pigeon",reward:200000}),
    own("tender",T("Bir ihale kazan","Win a tender"),T("Piyasa sekmesinde teklif ver. Kendi maliyetinin altına inme.","Bid in the Market tab. Do not go below your own cost."),S=>(S.won||0)>0),
    own("p1500",T("1.500 kişilik kent","A town of 1,500"),T("Asfalt yol, okul ve yeterli trafo ile apartmanlar yükselir.","Asphalt, a school and enough transformer capacity bring apartments."),(S,X)=>X.people(S).pop>=1500,{reward:300000})],
  balikesir:[
    own("wind",T("Sırta türbin dik","Put a turbine on the ridge"),T("Kuzeydeki sırtlar en rüzgârlı yer. Önce oraya yol çıkar, evlerden 400 m uzak kal.","The northern ridges are windiest. Build a road first and stay 400 m from homes."),(S,X)=>built(S,X,e=>e.k==="wt").length>0,{tool:"wt",reward:200000}),
    own("hawk",T("Türbini kalın hatla bağla","Connect it with a heavy line"),T("Uzun ve ince hatta kayıp büyür. Hawk iletkeni seç.","Losses grow on a long thin line. Choose the Hawk conductor."),(S,X)=>X.list(S,e=>e.k==="wt"&&X.mine(e)).some(live(S,X)),{tool:"hawk"}),
    own("storm",T("Fırtınaya hazırlan","Prepare for the storm"),T("Türbine giden hattı halka yap ya da köy hattını yeraltına al.","Close a loop, or put the village line underground."),(S,X)=>X.loopOk(S)||Object.values(S.ln).filter(l=>l.t[0]==="x").length>=8,{tool:"xlpe95",reward:150000}),
    own("w10",T("10 MW rüzgâr","10 MW of wind"),T("Türbinler birbirinin rüzgârını keser: arayı açık bırak.","Turbines shade each other: leave space between them."),(S,X)=>X.metric(S,"windmw")>=10),
    own("p2000",T("2.000 kişilik kent","A town of 2,000"),T("Okul ve asfalt yol konut düzeyini artırır.","A school and asphalt raise the housing level."),(S,X)=>X.people(S).pop>=2000,{reward:300000})],
  helsinki:[
    own("wind",T("Kışın çalışan kaynak kur","Build a source that works in winter"),T("Aralıkta güneş neredeyse yok. Türbin ya da biyogaz santrali kur.","There is almost no sun in December. Build a turbine or a biogas plant."),(S,X)=>built(S,X,e=>e.k==="wt"||e.k==="bio").length>0,{tool:"wt",reward:200000}),
    own("bat",T("16 MWh depola","Store 16 MWh"),T("Fiyat gün içinde çok oynar. İki batarya hem ticaret hem yedek olur.","Prices swing a lot within the day. Two batteries both trade and back up."),(S,X)=>X.metric(S,"batt")>=16,{tool:"bess"}),
    own("hos",T("Hastaneyi güvenceye al","Secure the hospital"),T("Hastane kur ve şebekeyi halka yap.","Build a hospital and close the grid into a loop."),(S,X)=>X.list(S,"hos").length>0&&X.loopOk(S),{tool:"hos",reward:250000}),
    own("winter",T("Kışı atlat","Get through winter"),T("Aralık–şubat tüketiminin %60'ını kendin üret.","Produce 60% of December–February consumption yourself."),(S,X)=>X.metric(S,"winter")>=60,{reward:300000})],
  izmir:[
    own("ug",T("Kıyıyı yeraltından besle","Feed the coast underground"),T("Kıyıya 300 m'den yakında yalnızca kablo çekilir. 10 hücre kablo döşe.","Within 300 m of the coast only cable is allowed. Lay 10 cells of cable."),S=>Object.values(S.ln).filter(l=>l.t[0]==="x").length>=10,{tool:"xlpe95"}),
    own("summer",T("Yazı karşıla","Meet the summer"),T("Temmuzda yük katlanır: trafoları büyüt, batarya ve GES ekle. 2 MW zirveyi besle.","Load doubles in July: upgrade transformers, add batteries and solar. Serve a 2 MW peak."),(S,X)=>S.stat.peak>=2,{tool:"tr",reward:250000}),
    own("ev",T("Şarj istasyonu aç","Open an EV hub"),T("Yazlıkçıların araçları öğlen şarj olur, güneş fazlanı kullanır.","Visitors charge at noon and use your solar surplus."),(S,X)=>X.list(S,"ev").length>0,{tool:"ev"}),
    own("p2500",T("2.500 kişilik kent","A town of 2,500"),T("Kıyıda yer dar: düzeyi yükselt.","Land is scarce on the coast: build up."),(S,X)=>X.people(S).pop>=2500,{reward:300000})],
  istanbul:[
    own("tm",T("Ana trafoyu genişlet","Expand the main substation"),T("Şirket sekmesinden kapasite başvurusu yap: hem yük hem satış için gerekli.","Apply for capacity in the Company tab: you need it for load and for exports."),S=>S.tm.mva>25,{reward:200000}),
    own("p2500",T("2.500 kişi","2,500 people"),T("Büyüme hızlı: önce trafo kapasitesi, sonra imar.","Growth is fast: transformer capacity first, zoning second."),(S,X)=>X.people(S).pop>=2500),
    own("loop",T("Kesintisiz şebeke","A grid that holds"),T("Her trafoya iki yönden besleme ver.","Feed every transformer from two sides."),(S,X)=>X.loopOk(S),{tool:"xlpe240",reward:250000}),
    own("p5000",T("5.000 kişi","5,000 people"),T("Bulvar, hastane, park ve okul yüksek konut getirir.","A boulevard, hospital, park and school bring towers."),(S,X)=>X.people(S).pop>=5000,{reward:500000})]
};
// Güneşin borç faizini karşılamadığı bölümlerde (chapter.first) ilk santral önerisi türbindir
const WIND1={...BASE[0],tool:"wt",d:()=>T("Burada güneş yatırımı kredi faizini karşılamıyor, rüzgâr karşılıyor. Yol kenarına bir Rüzgâr türbini kur.","Here solar does not earn its loan interest, wind does. Build a Wind turbine next to a road.")};
// Türbin iki günde kurulur: o sırada köy ana şebekeden aydınlanır, hat türbin bitince çekilir
const LIGHT1={...BASE[2],d:()=>T("Türbin kurulurken köy karanlık kalmasın: köyün ortasına trafo koy, ana trafo merkezine bağla.","Do not leave the village dark while the turbine is built: put a transformer in the village and connect it to the main substation.")};
export const missionsOf=S=>[...(chapter(S.ch).first==="wt"?[WIND1,LIGHT1,BASE[1]]:BASE.slice(0,3)),...BASE.slice(3),...(EXTRA[S.ch]||[])];
