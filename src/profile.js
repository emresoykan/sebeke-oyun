// --- Oyuncu profili: kimlik, uzmanlık, unvan ve rozetler ---
// Kimlik (ad, şirket, renk, uzmanlık) ayrı anahtarda saklanır; "Yeniden başla" (varsayılan) ve iflas ekranındaki "Yeni oyun" profili de siler.
// İstatistik ve rozetler oyunun kendisine aittir (S.stats, S.ach) ve yeni oyunla sıfırlanır.
import { LOC, T, L2, bi } from "./i18n.js";
import { MARKETS } from "./config.js";

export const PROFILE_KEY="sebeke-profile-v1";
export const COLORS=["#2F7FC1","#1F9D74","#E59E00","#C2364A","#7A5CC2","#1D2B36"];

// Uzmanlıklar oyunun bir mekaniğini hafifletir; oyun başında seçilir
export const SPECS={
  eng:{n:T("Mühendis","Engineer"),d:T("Santral arızaları yarı yarıya azalır.","Plant breakdowns are halved.")},
  fin:{n:T("Finansçı","Financier"),d:T("Santral kurulum maliyeti %6 düşer.","Plant build cost drops by 6%.")},
  reg:{n:T("Mevzuat uzmanı","Regulatory expert"),d:T("İzin ihtimali 10 puan artar (korunan alanlar hariç), inceleme 1 gün kısalır.","Permit chance rises by 10 points (except protected areas); review is 1 day shorter.")},
  trd:{n:T("Piyasa analisti","Market analyst"),d:T("Üretim tahminlerin %35 daha isabetli: gün öncesi teklifinde dengesizlik maliyeti azalır.","Your generation forecasts are 35% more accurate: lower imbalance cost on your day-ahead bids.")}
};

let P=null;
export function getProfile(){
  if(P)return P;
  try{const o=JSON.parse(localStorage.getItem(PROFILE_KEY)||"null");if(o&&o.name&&o.company&&SPECS[o.spec])P=o;}catch(e){}
  return P;
}
export function saveProfile(o){P={...o};try{localStorage.setItem(PROFILE_KEY,JSON.stringify(P));}catch(e){}}
export const spec=()=>(getProfile()||{}).spec;
export const initials=s=>s.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toLocaleUpperCase(LOC)||"?";

// Unvan portföy değerine göre yükselir
export const TITLES=[[0,L2("Girişimci","Entrepreneur")],[3e5,L2("Proje geliştirici","Project developer")],[1e6,L2("Bağımsız üretici","Independent producer")],[2.5e6,L2("Enerji yatırımcısı","Energy investor")],[5e6,L2("Enerji devi","Energy giant")]];
// unvan adı görüntülendiği dilde (lig haberi iki dilde yazılır)
TITLES.forEach(t=>bi(t,1));
export function titleOf(nw){
  let i=0;while(i+1<TITLES.length&&nw>=TITLES[i+1][0])i++;
  const next=TITLES[i+1];
  return {n:TITLES[i][1],next:next?next[1]:null,need:next?next[0]:null,pct:next?Math.min(1,(nw-TITLES[i][0])/(next[0]-TITLES[i][0])):1};
}

export const freshStats=()=>({mwh:0,net:0,best:null,outages:0});

// Rozetler: koşul her gün sonunda ve her kurulumda kontrol edilir
const mwOf=S=>S.plants.reduce((a,p)=>a+p.mw,0);
export const ACH=[
  {id:"land",n:T("İlk arazi","First land"),d:T("İlk sahanı aç.","Open your first site."),ok:S=>Object.keys(S.sites).length>0},
  {id:"permit",n:T("Yeşil ışık","Green light"),d:T("İlk iznini al.","Get your first permit."),ok:S=>Object.values(S.sites).some(o=>o.permit==="ok")},
  {id:"plant",n:T("İlk megavat","First megawatt"),d:T("İlk santralini kur.","Build your first plant."),ok:S=>S.plants.length>0},
  {id:"hybrid",n:T("Hibrit saha","Hybrid site"),d:T("Aynı sahada iki farklı teknoloji kur.","Build two different technologies on the same site."),ok:S=>Object.keys(S.sites).some(id=>new Set(S.plants.filter(p=>p.t===id).map(p=>p.k)).size>=2)},
  {id:"off",n:T("Açık denizde","Out at sea"),d:T("Offshore rüzgâr santrali kur.","Build an offshore wind farm."),ok:S=>S.plants.some(p=>p.k==="off")},
  {id:"pre",n:T("Kaliteden ödün yok","No compromise on quality"),d:T("Premium ekipmanla santral kur.","Build a plant with premium equipment."),ok:S=>S.plants.some(p=>p.q==="pre")},
  {id:"mw50",n:"50 MW",d:T("Toplam kurulu gücü 50 MW'a çıkar.","Reach 50 MW of total installed capacity."),ok:S=>mwOf(S)>=50},
  {id:"mkt3",n:T("Küresel oyuncu","Global player"),d:T("Üç farklı piyasada üretim yap.","Generate in three different markets."),ok:S=>new Set(S.plants.map(p=>S.sites[p.t].mreg)).size>=3},
  {id:"gwh",n:T("Gigavatsaat","Gigawatt-hour"),d:T("Toplam 1.000 MWh elektrik üret.","Generate 1,000 MWh of electricity in total."),ok:S=>S.stats.mwh>=1000},
  {id:"mil",n:T("Milyon dolarlık portföy","Million-dollar portfolio"),d:T("Portföy değerini 1 M$'a çıkar.","Raise your portfolio value to 1 M$."),ok:(S,nw)=>nw>=1e6}
];
// Yeni açılan rozetleri döndürür ve S.ach'a ekler
export function checkAch(S,nw){
  const got=new Set(S.ach),fresh=ACH.filter(a=>!got.has(a.id)&&a.ok(S,nw));
  fresh.forEach(a=>S.ach.push(a.id));return fresh;
}
export const marketCount=S=>MARKETS.filter(k=>S.plants.some(p=>S.sites[p.t].mreg===k)).length;
