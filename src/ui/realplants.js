// --- Gerçek santraller katmanı (dünya, OpenStreetMap) ---
// Veri: public/data/plants/, scripts/build_osm_plants.py ile OSM'den üretilir (© OpenStreetMap katkıcıları, ODbL 1.0).
// index.json ülke başına özet, world.json dünya görünümü için büyük santraller (≥ 100 MW), {ISO3}.json ülkenin tüm
// santralleri. Katman açılınca dizin ve dünya dosyası yüklenir; harita yeterince yaklaşınca (DETAIL_Z) görünen ülkelerin
// dosyaları yüklenir. Düz haritada (map.js) GeoJSON çember katmanı, Apple haritasında (mapkit.js) bu modülün çizdiği karo
// görüntüleri kullanılır. Noktalar teknoloji renginde, gücün kareköküyle büyür; dokununca ad ve güç görünür.
// OSM gönüllü verisidir: santrallerin bir kısmı eksik ya da gücü yazılmamış olabilir. Lejant haritanın ortasındaki ülkenin
// özetini gösterir; Türkiye'de kayıtlı gücü Bakanlığın (ETKB) Eylül 2026 sonu kurulu gücüyle karşılaştırır. GEM ile birleştirilen ülkelerde
// (scripts/merge_gem.py) satırın sonunda kaynak bilgisi bulunur (ülke dosyasında 7., dünya dosyasında 8. öğe). Lejanttaki satırlara
// dokununca o tür gizlenir/gösterilir; seçim tarayıcıda saklanır.
import { LOC, T, EN } from "../i18n.js";
import { wp } from "../perfmark.js";
import { countryAt, countryName } from "../world.js";
import countries from "../data/countries.json";
// santral adı: düz metin ya da [Türkçe, İngilizce] (scripts/build_osm_plants.py; OSM name:tr / name:en)
const plantName=v=>Array.isArray(v)?(EN?v[1]:v[0])||v[0]||"":v||"";

const KEY="sebeke-realpl",HKEY="sebeke-realpl-hide",DIR=`${import.meta.env.BASE_URL}data/plants/`;
export const DETAIL_Z=4.5; // bu yakınlıktan sonra ülke dosyaları yüklenir (altında yalnızca büyük santraller)
const MAX_LOAD=8,CACHE=24,TILE_CACHE=matchMedia("(pointer:coarse)").matches?150:400;
export const KINDS={w:[T("Rüzgâr","Wind"),"#5AA2E0"],s:[T("Güneş","Solar"),"#F2B42C"],h:[T("Hidro","Hydro"),"#A58BEA"],g:[T("Doğalgaz","Natural gas"),"#9FB1BD"],c:[T("Kömür","Coal"),"#B08968"],
  o:[T("Petrol","Oil"),"#D98BB6"],j:[T("Jeotermal","Geothermal"),"#E8755A"],b:[T("Biyokütle, atık","Biomass, waste"),"#A6C44E"],n:[T("Nükleer","Nuclear"),"#F2E94C"],e:[T("Batarya depolama","Battery storage"),"#3CC495"],x:[T("Diğer, bilinmiyor","Other, unknown"),"#D7DEE2"]};
// Türkiye kurulu gücü, Eylül 2026 sonu (MW): kapsama oranı için. Kaynak: T.C. Enerji ve Tabii Kaynaklar Bakanlığı,
// "Elektrik kurulu gücü kaynaklara göre dağılımı, Eylül 2026" (Bakanlığın sosyal medya paylaşımı; toplam 127.355 MW).
// Kömür = yerli 11.565 + ithal 10.466. Bakanlık petrolü ayrı vermiyor (sıvı yakıtlar büyük olasılıkla doğalgaz satırında;
// varsayım), bu yüzden petrolün kapsaması gösterilmez. GEM verisi de Eylül 2026 sürümü: iki taraf aynı dönem.
export const KURULU={w:15540,s:28222,h:32332,g:25009,c:22031,j:1798,b:2423},KURULU_ADI=T("ETKB Eylül 2026 sonu","ETKB, end of September 2026");
const NAME=Object.fromEntries(countries.features.map(f=>[f.properties.a3,countryName(f.properties.n,f.properties.a3)]));

let on=(()=>{try{return localStorage.getItem(KEY)==="1";}catch(e){return false;}})();
// yenilenebilir kaynaklar ("Yalnızca yenilenebilir" kısayolu); gizlenen türler
export const RENEW=["w","s","h","j","b"];
const NONRENEW=Object.keys(KINDS).filter(k=>!RENEW.includes(k));
let hidden=new Set((()=>{try{return JSON.parse(localStorage.getItem(HKEY)||"[]");}catch(e){return [];}})().filter(k=>KINDS[k]));
const shown=p=>!hidden.has(p[2]in KINDS?p[2]:"x");
function setHidden(h){hidden=new Set(h);try{localStorage.setItem(HKEY,JSON.stringify([...hidden]));}catch(e){}changed();}

let index=null,world=null,loading=null;const C=new Map(),pend=new Map(),listeners=new Set();
let view={w:20,s:30,e:50,n:45,z:4,lat:39,lon:35},focusA3=null,active=[],grid=new Map(),ver=0;
export const realOn=()=>on;
export const realData=()=>active;
export function onRealChange(f){listeners.add(f);}
const emit=()=>listeners.forEach(f=>f(on,active));

const get=f=>fetch(DIR+f).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();});
export function loadReal(){
  if(index||loading)return loading||Promise.resolve(true);
  loading=Promise.all([get("index.json"),get("world.json")]).then(([i,w])=>{index=i;world=w.p;return true;})
    .catch(e=>{console.warn("Gerçek santral verisi yüklenemedi:",e);loading=null;return false;});
  return loading;
}
function loadCountry(a3){
  if(C.has(a3)||pend.has(a3))return;
  pend.set(a3,get(a3+".json").then(d=>{C.set(a3,d.p);if(C.size>CACHE){const old=[...C.keys()].find(k=>!wanted.has(k));if(old)C.delete(old);}})
    .catch(e=>console.warn("Ülke santralleri yüklenemedi:",a3,e)).finally(()=>{pend.delete(a3);changed();}));
  legend();
}
// görünür ülkeler: sınır kutusu görünümle kesişen, görünüm merkezine en yakın MAX_LOAD ülke
let wanted=new Set();
function visibleCountries(){
  if(!index||view.z<DETAIL_Z)return [];const {w,s,e,n}=view,out=[];
  // görünümün 5°'lik hücreleri (build_osm_plants.py ile aynı numara); santrali bu hücrelerde olan ülkeler seçilir
  const cells=new Set(),all=e-w>=360;
  for(let la=Math.floor(Math.max(-90,s)/5);la<=Math.floor(Math.min(89.9,n)/5);la++)
    for(let lo=Math.floor((all?-180:w)/5);lo<=Math.floor((all?179.9:e)/5);lo++){const L=((lo+36)%72+72)%72;cells.add((la+18)*72+L);}
  for(const [a3,c] of Object.entries(index.c)){
    const [x0,y0,x1,y1]=c.bb;
    if(c.g){if(!c.g.some(k=>cells.has(k)))continue;}
    else if(y1<s||y0>n||!(all||[0,360,-360].some(d=>x1+d>=w&&x0+d<=e)))continue;
    // sıralama: ülkenin görünümdeki hücre sayısı çok olan ve merkeze yakın olan önce
    const inView=c.g?c.g.filter(k=>cells.has(k)).length:1;
    out.push([a3,-inView*1000+Math.hypot((x0+x1)/2-view.lon,(y0+y1)/2-view.lat)]);}
  return out.sort((a,b)=>a[1]-b[1]).slice(0,MAX_LOAD).map(x=>x[0]);
}
// haritanın görünümü değişti (map.js, mapkit.js): {w,s,e,n,z,lat,lon}
export function setRealView(v){
  view=v;const c=countryAt(((v.lon+540)%360)-180,v.lat),f=c?c.a3:null,moved=f!==focusA3;focusA3=f;
  if(!on||!index)return;
  const vis=visibleCountries(),same=vis.length===wanted.size&&vis.every(a=>wanted.has(a));wanted=new Set(vis);vis.forEach(loadCountry);
  if((v.z>=DETAIL_Z)!==active.detail||!same)changed();else if(moved)legend();
}
// etkin liste: dünya görünümündeki büyük santraller; yaklaşınca yüklü ülkelerin tüm santralleri onların yerini alır
function rebuild(){const t=performance.now();rebuildImpl();wp("santral listesi (rebuild)",t);}
function rebuildImpl(){
  const detail=view.z>=DETAIL_Z,loaded=detail?[...C.keys()].filter(a=>wanted.has(a)):[],L=new Set(loaded),list=[];
  if(world)for(const p of world)if(!L.has(p[6])&&shown(p))list.push(p);
  for(const a3 of loaded)for(const p of C.get(a3))if(shown(p))list.push(p);
  active=list;active.detail=detail;
  grid=new Map();for(const p of list){const k=Math.floor(p[0])*400+Math.floor(p[1]);let g=grid.get(k);if(!g)grid.set(k,g=[]);g.push(p);}
  ver++;queue.clear();
}
function changed(){rebuild();emit();legend();}
export async function setReal(v){on=v;try{localStorage.setItem(KEY,v?"1":"0");}catch(e){}if(v){legend();await loadReal();setRealView(view);}changed();label();}

// 1° ızgarada [s,n]×[w,e] kutusundaki noktalar
function inBox(s,w,n,e){const out=[];
  for(let la=Math.floor(s);la<=Math.floor(n);la++)for(let lo=Math.floor(w);lo<=Math.floor(e);lo++){const g=grid.get(la*400+(((lo+180)%360+360)%360-180));if(g)out.push(...g);}
  return out;}

// nokta yarıçapı (piksel): gücün kareköküyle; gücü bilinmeyen küçük nokta
export const radiusOf=mw=>mw?Math.min(14,2.5+0.55*Math.sqrt(mw)):2.5;
export const kindOf=k=>KINDS[k]||KINDS.x;
export function infoText(p){
  const [,,k,mw,,t]=p,name=plantName(p[4]),[n]=kindOf(k),x=[p[6],p[7]].find(v=>v&&typeof v==="object"); // GEM ile birleştirilmiş satırın kaynak bilgisi
  const src=!x?"OpenStreetMap":x.s==="g"?"Global Energy Monitor":T("OpenStreetMap; güç: Global Energy Monitor","OpenStreetMap; capacity: Global Energy Monitor");
  const mwt=mw?` • ${mw>=10?Math.round(mw).toLocaleString(LOC):mw.toLocaleString(LOC,{maximumFractionDigits:1})} MW`:"";
  return T(`${name||`Adı yazılmamış ${n.toLowerCase()} santrali`} • ${n}${mw?mwt:" • gücü yazılmamış"}${t?` • ${t} türbin`:""}${x&&x.y?` • işletmeye giriş ${x.y}`:""}${x&&x.ow?` • Sahibi: ${x.ow}`:""} (${src})`,
    `${name||`Unnamed ${n.toLowerCase()} plant`} • ${n}${mw?mwt:" • capacity not recorded"}${t?` • ${t===1?"1 turbine":`${t} turbines`}`:""}${x&&x.y?` • commissioned ${x.y}`:""}${x&&x.ow?` • Owner: ${x.ow}`:""} (${src})`);
}
// sayfa koordinatına en yakın santral (pagePoint: (lat,lon) → {x,y}); en çok maxPx uzaklıkta. lat/lon verilirse yalnızca
// çevresindeki ızgara hücrelerine bakılır (Apple haritasında her nokta için dönüşüm pahalı)
export function realAt(x,y,pagePoint,maxPx=12,lat=null,lon=null){
  if(!on||!active.length)return null;let best=null,bd=maxPx*maxPx;
  const deg=Math.max(0.05,maxPx*360/(256*2**view.z)*2),cand=lat==null?active:inBox(lat-deg,lon-deg,lat+deg,lon+deg);
  for(const p of cand){const q=pagePoint(p[0],p[1]);if(!q)continue;const d=(q.x-x)**2+(q.y-y)**2;if(d<bd){bd=d;best=p;}}
  return best;
}
// MapLibre için GeoJSON
export function realGeoJSON(){
  return {type:"FeatureCollection",features:active.map((p,i)=>({type:"Feature",id:i,geometry:{type:"Point",coordinates:[p[1],p[0]]},
    properties:{k:p[2],mw:p[3]||0,r:radiusOf(p[3]),c:kindOf(p[2])[1],n:plantName(p[4]),i}}))};
}

// Apple haritası için karo görüntüsü (256 px, Web Mercator). Çizim ana iş parçacığını kilitlemesin diye kuyrukta, parça
// parça yapılır: realTileURL hazır görüntüyü (yoksa eskisini, o da yoksa null) hemen döndürür, eksik karoyu kuyruğa koyar;
// kuyruk boşalınca ya da 300 ms'de bir onRealTile dinleyicileri (mapkit.js) katmanı yeniler. Önbellek anahtarı karonun
// içindeki noktaların imzasıdır: ülke yüklenince ya da tür gizlenince yalnızca içeriği değişen karolar yeniden çizilir
// (önceden her değişiklikte ekrandaki 20–30 karonun hepsi baştan çiziliyordu: karo başına 8–20 ms).
const tiles=new Map(),queue=new Map(),tileListeners=new Set();
export const onRealTile=f=>tileListeners.add(f);
// karo biçimi: WebP kodlaması PNG'den çok hızlı (yazılımla çizen Chromium'da 256 px karo: PNG ~1 sn, WebP ~25 ms);
// tarayıcı WebP kodlayamıyorsa (Safari) PNG
let fmt=null;const FMT=()=>fmt||(fmt=(()=>{try{const c=document.createElement("canvas");c.width=c.height=1;return c.toDataURL("image/webp").startsWith("data:image/webp")?"image/webp":"image/png";}catch(e){return "image/png";}})());
const lon2x=(lon,z)=>(lon+180)/360*256*2**z,lat2y=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256*2**z;};
const x2lon=(x,z)=>x/2**z*360-180,y2lat=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))*180/Math.PI;
// karoya düşen noktalar (kenara taşan daireler için pay ile)
function tilePts(z,x,y){const m=0.15*360/2**z;return z<3?active:inBox(y2lat(y+1,z)-m,x2lon(x,z)-m,y2lat(y,z)+m,x2lon(x+1,z)+m);}
function sigOf(pts){let h=pts.length;for(const p of pts)h=(Math.imul(h,31)+((p[0]*1e4)|0)+Math.imul((p[1]*1e4)|0,7)+((p[3]||0)*10|0))|0;return h;}
export function realTileURL(z,x,y){
  if(!on||!active.length)return null;
  const key=`${z}/${x}/${y}`,pts=tilePts(z,x,y),sig=sigOf(pts),c=tiles.get(key);
  if(c&&c.sig===sig)return c.url;
  if(!pts.length){tiles.set(key,{sig,url:null});return null;}
  queue.set(key,{z,x,y,pts,sig});pump();
  return c?c.url:null; // yenisi hazırlanırken eskisi görünür (boş karo yanıp sönmesin)
}
// kuyruğu parça parça işle: her adımda bir karo çizilir, araya tarayıcıya nefes payı bırakılır
let pumping=false,lastNote=0;
function pump(){if(pumping)return;pumping=true;setTimeout(step,0);}
async function step(){
  const it=queue.entries().next();
  if(it.done){pumping=false;note(true);return;}
  const [key,t]=it.value;queue.delete(key);
  const old=tiles.get(key);if(!(old&&old.sig===t.sig)){const url=await draw(t);setTile(key,{sig:t.sig,url});}
  note(false);setTimeout(step,0);
}
// dinleyiciler (mapkit.js katmanı yeniler) yalnızca kuyruk bitince çağrılır: her yenileme haritanın kendi karolarıyla yarışıyor
function note(done){if(!done)return;lastNote=performance.now();tileListeners.forEach(f=>f());}
function setTile(key,v){const o=tiles.get(key);tiles.delete(key);tiles.set(key,v);
  if(o&&o.url&&o.url!==v.url)setTimeout(()=>URL.revokeObjectURL(o.url),5000); // harita eski adresi yüklüyor olabilir
  while(tiles.size>TILE_CACHE){const [k,e]=tiles.entries().next().value;tiles.delete(k);if(e.url)setTimeout(()=>URL.revokeObjectURL(e.url),5000);}}
// renge göre tek yolda çizilir (her nokta için ayrı fill/stroke binlerce noktada saniyeler sürüyordu); kenar çizgisi
// yalnızca yakında (z ≥ 5). Önce küçükler, sonra büyükler: büyük santraller üstte kalır. Görüntü toBlob ile kodlanır
// (eşzamansız; toDataURL ana iş parçacığını bekletiyordu) ve blob adresi olarak verilir; tuval hemen bırakılır (iOS)
async function draw({z,x,y,pts}){
  const t0=performance.now();
  const x0=x*256,y0=y*256,sc=z<5?0.7:z<7?0.85:1,cv=document.createElement("canvas");cv.width=cv.height=256;const g=cv.getContext("2d",{willReadFrequently:true});let n=0; // işlemci tuvali: yazılımla çizen tarayıcıda GPU tuvalinden hızlı
  const by=new Map();
  for(let i=pts.length-1;i>=0;i--){const p=pts[i],px=lon2x(p[1],z)-x0,py=lat2y(p[0],z)-y0,r=radiusOf(p[3])*sc;
    if(px<-r||py<-r||px>256+r||py>256+r)continue;const k=(r>6?"b":"s")+kindOf(p[2])[1];let a=by.get(k);if(!a)by.set(k,a=[]);a.push(px,py,r);n++;}
  if(!n){cv.width=cv.height=0;return null;}
  const keys=[...by.keys()].sort((a,b)=>a[0]===b[0]?0:a[0]==="s"?-1:1);
  g.lineWidth=1;g.strokeStyle="rgba(10,15,25,.85)";
  // küçük noktalar (yarıçap < 3 px) kare çizilir: yazılımla çizen tarayıcıda yay çizmek karoyu saniyeye çıkarıyordu
  for(const k of keys){const a=by.get(k);g.fillStyle=k.slice(1);g.globalAlpha=0.85;g.beginPath();
    for(let j=0;j<a.length;j+=3){const r=a[j+2];if(r<3){g.rect(a[j]-r,a[j+1]-r,2*r,2*r);}else{g.moveTo(a[j]+r,a[j+1]);g.arc(a[j],a[j+1],r,0,Math.PI*2);}}
    g.fill();g.globalAlpha=1;if(z>=5)g.stroke();}
  wp("santral karosu",t0);
  const blob=await new Promise(res=>{try{cv.toBlob(res,FMT());}catch(e){res(null);}});cv.width=cv.height=0;
  return blob?URL.createObjectURL(blob):null;
}

// --- Düğme ve lejant ---
function label(){const b=document.getElementById("realBtn");if(!b)return;b.setAttribute("aria-pressed",String(on));b.classList.toggle("on",on);}
const fmtN=v=>Math.round(v||0).toLocaleString(LOC);
function legend(){
  const mw=document.getElementById("mapwrap");if(!mw)return;let el=document.getElementById("realLegend");
  if(!on){if(el)el.hidden=true;return;}
  // açılır kutu: masaüstünde açık, dar ekranda kapalı başlar (haritayı kapatmasın)
  if(!el){el=document.createElement("details");el.id="realLegend";el.className="reallegend";
    // varsayılan kapalı (haritayı kapatmasın); açık/kapalı seçimi saklanır
    try{el.open=localStorage.getItem(KEY+"-legend")==="1";}catch(e){}
    el.addEventListener("toggle",()=>{try{localStorage.setItem(KEY+"-legend",el.open?"1":"0");}catch(e){}});mw.appendChild(el);}
  el.hidden=false;
  if(!index){el.innerHTML=`<summary>${T("Gerçek santraller","Real power plants")}</summary><small>${loading?T("Yükleniyor…","Loading…"):T("Veri yüklenemedi.","Data could not be loaded.")}</small>`;return;}
  // kapsam: haritanın ortasındaki ülke; denizdeyse ya da ülkede santral yoksa dünya toplamı
  const c=focusA3&&index.c[focusA3],tot={n:0,counts:{},mw:{}};
  if(!c)for(const v of Object.values(index.c)){tot.n+=v.n;for(const k in v.counts){tot.counts[k]=(tot.counts[k]||0)+v.counts[k];tot.mw[k]=(tot.mw[k]||0)+(v.mw[k]||0);}}
  const sc=c||tot,tr=focusA3==="TUR",gem=c&&c.gem&&index.meta.gem,rows=Object.keys(KINDS).filter(k=>sc.counts[k]).sort((a,b)=>(sc.mw[b]||0)-(sc.mw[a]||0));
  const where=c?NAME[focusA3]||focusA3:T(`Dünya, ${Object.keys(index.c).length} ülke`,`World, ${Object.keys(index.c).length} countries`),busy=pend.size?T(" • yükleniyor…"," • loading…"):"";
  const note=view.z<DETAIL_Z?T(`Bu uzaklıkta yalnızca ${index.meta.worldMW} MW ve üstü santraller çizilir; yaklaşınca ülkenin tüm santralleri yüklenir.`,`At this distance only plants of ${index.meta.worldMW} MW and above are drawn; zoom in to load all of the country's plants.`):"";
  el.innerHTML=`<summary>${T("Gerçek santraller","Real power plants")}, ${where} <small>${sc.n.toLocaleString(LOC)} ${T("santral",sc.n===1?"plant":"plants")}${busy}</small></summary><table><thead><tr><th></th><th>${T("Santral","Plants")}</th><th title="${gem?T("Gücü yazılı santrallerin toplamı (OSM ve GEM birleşik)","Total of plants with recorded capacity (OSM and GEM combined)"):T("OSM'de gücü yazılı santrallerin toplamı","Total of plants with capacity recorded in OSM")}">${gem?"MW":"OSM MW"}</th>${tr?`<th title="${T(`Gücü yazılı santrallerin ${KURULU_ADI} kurulu gücüne oranı`,`Recorded capacity as a share of installed capacity (${KURULU_ADI})`)}">${T("Kapsama","Coverage")}</th>`:""}</tr></thead><tbody>${rows.map(k=>{
    const [n,col]=KINDS[k],t=KURULU[k],cov=tr&&t&&sc.mw[k]?Math.round(sc.mw[k]/t*100):null;
    return `<tr class="${hidden.has(k)?"off":""}"><td><button type="button" data-k="${k}" aria-pressed="${!hidden.has(k)}" title="${T("Göster / gizle","Show / hide")}"><i style="background:${col}"></i>${n}</button></td><td>${sc.counts[k].toLocaleString(LOC)}</td><td>${fmtN(sc.mw[k])}</td>${tr?`<td>${cov==null?"—":T("%"+cov,cov+"%")}</td>`:""}</tr>`;}).join("")}</tbody></table>
    <div class="rlf"><button type="button" data-f="renew" aria-pressed="${[...hidden].sort().join()===NONRENEW.slice().sort().join()}">${T("Yalnızca yenilenebilir","Renewables only")}</button><button type="button" data-f="all" aria-pressed="${hidden.size===0}">${T("Hepsi","All")}</button></div>
    <small>${note?note+" ":""}${T(`Satıra dokununca o tür gizlenir ya da gösterilir. Gönüllü verisi: bazı santraller eksik ya da gücü yazılmamış; 1 MW altı tesisler ve adı yazılmamış küçük güneş alanları gösterilmez.${gem?" Büyük santrallerin gücü ve OSM'de olmayan santraller Global Energy Monitor'dan.":""}${tr?` Kapsama, gücü yazılı santrallerin ${KURULU_ADI} kurulu gücüne oranıdır${gem?"; GEM verisi de Eylül 2026 sürümü. %100'ün üstü çift kayıt ya da sınıflandırma farkından gelebilir":""}.`:""} Deniz santralleri en yakın ülkeye atanır. © OpenStreetMap katkıcıları (ODbL), ${index.meta.fetched||""}.`,
      `Tap a row to hide or show that type. Volunteer data: some plants are missing or have no recorded capacity; facilities under 1 MW and small unnamed solar fields are not shown.${gem?" Capacity of large plants, and plants missing from OSM, come from Global Energy Monitor.":""}${tr?` Coverage is recorded capacity as a share of installed capacity (${KURULU_ADI})${gem?"; the GEM data is also the September 2026 release. Values above 100% can come from duplicate entries or classification differences":""}.`:""} Offshore plants are assigned to the nearest country. © OpenStreetMap contributors (ODbL), ${index.meta.fetched||""}.`)}${gem?` Global Integrated Power Tracker, Global Energy Monitor, ${gem.release} (CC BY 4.0).`:""}</small>`;
}
// lejant düğmeleri: tür aç/kapa, kısayollar (olay yetkisi bir kez kutuya bağlanır)
function onLegendClick(e){const b=e.target.closest("button");if(!b)return;
  if(b.dataset.k){const h=new Set(hidden);h.has(b.dataset.k)?h.delete(b.dataset.k):h.add(b.dataset.k);setHidden(h);}
  else if(b.dataset.f==="renew")setHidden(NONRENEW);
  else if(b.dataset.f==="all")setHidden([]);}
export function initRealButton(){
  document.getElementById("mapwrap")?.addEventListener("click",e=>{if(e.target.closest("#realLegend"))onLegendClick(e);});
  const b=document.getElementById("realBtn");if(!b)return;label();
  b.onclick=()=>setReal(!on);
  if(on){legend();loadReal().then(()=>{setRealView(view);changed();});}
}
