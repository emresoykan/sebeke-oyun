import { initExplore } from "./explore.js";
import { atlasTile } from "../atlas/protocol.js";
import { addLights, updateLights, initPlantMarker } from "./atlas.js";
import { initCityMarkers } from "./cityMap.js";
// --- Harita: düz (Web Mercator) dünya haritası, MapLibre GL ---
// Oyun bu haritada oynanır: sahalar, rakipler, korunan alanlar, gece-gündüz gölgesi ve hava katmanı. "3D yakından bak"
// ve "Sinematik tur" istenince Cesium tabanlı 3D görünüm (globe3d.js) harita alanının üstündeki pencerede açılır;
// Cesium yalnızca o zaman yüklenir.
import * as maplibregl from "maplibre-gl";
import { fxOf } from "./wxfx.js";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { TECH, SITE_MIN_KM, TER_N } from "../config.js";
import { km, describe, cityOf, countryOf } from "../world.js";
import { S, save } from "../state.js";
import { cssv } from "../utils.js";
import { CAL } from "../calendar.js";
import { siteMW } from "../sim.js";
import { render } from "./hud.js";
import { renderPanel } from "./panel.js";
import { rivalSites, RIVALS } from "../rivals.js";
import { initRealButton, onRealChange, realOn, realGeoJSON, realAt, infoText, setRealView } from "./realplants.js";
import { gfx, onGfx, LEVELS } from "./quality.js";
import { plantStatus, isLive } from "../plantstatus.js";
import { openSheet, collapseSheet, renderMySites, sheetState, confirmBox } from "./sheet.js";
import { buildStyle, ONLINE, HD, FALLBACK, VECTOR, FONT, MAXLAT } from "./mapstyle.js";
import { initWeatherLayer } from "./wxflat.js";
import { initPotButton, onPotChange, potMode, tilePNG } from "./potential.js";
import { initSearch } from "./search.js";
import { T, EN } from "../i18n.js";
import { bndOf, occText, liveText, battText, powerText, unitsOf, shortName, techMix } from "./sitelive.js";
import { GLYPHS, glyphOf, secondOf, glyphCanvas, glyphSVG, inkOn, INK, DARK, IDLE } from "./siteicons.js";
import { siteCap, capMW } from "../rules.js";
import { addRotors, spinRotors } from "./rotors.js";

maplibregl.setWorkerUrl(workerUrl);
maplibregl.addProtocol("atlas",atlasTile);

// Güneş/rüzgâr potansiyel karoları (potential.js): pot://s/z/x/y veya pot://w/z/x/y
const EMPTY_PNG=()=>Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),c=>c.charCodeAt(0)).buffer;
maplibregl.addProtocol("pot",async p=>{const [k,z,x,y]=p.url.slice(6).split("/");return {data:(await tilePNG(k,+z,+x,+y))||EMPTY_PNG()};});

// Gömülü ayrıntılı kabartma karoları paketlerden okunur (z5–7 tek pakette, z8–9 z6 hücresine göre)
if(HD){
  const packs={},base=new URL(import.meta.env.BASE_URL,location.href).href;
  const EMPTY=Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),c=>c.charCodeAt(0)).buffer;
  maplibregl.addProtocol("rhd",async p=>{
    const [z,x,y]=p.url.slice(6).split("/").map(Number),key=z<=7?"lo":`${z}-${x>>(z-6)}-${y>>(z-6)}`;
    packs[key]??=fetch(`${base}relief-hd/${key}.json`).then(r=>r.ok?r.json():{}).catch(()=>{delete packs[key];return {};});
    const b64=(await packs[key])[`${z}/${x}/${y}`];
    return {data:b64?Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer:EMPTY};
  });
}
const STATUS={none:"#FFFFFF",pending:"#F2C94C",ok:"#FFFFFF",rejected:"#F06A7D"};
const HALO="#0B1626";
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
let map=null,ready=false,globe=null,globeOpen=false,lastHour=null;
const fc=features=>({type:"FeatureCollection",features});
const pt=(lon,lat,properties)=>({type:"Feature",properties,geometry:{type:"Point",coordinates:[lon,lat]}});
// harita yakınlığı → yaklaşık kamera yüksekliği (m); ses ve hava katmanı bunu kullanır
export const zoomToH=z=>2.6e7/2**z;
// Apple haritası açılamazsa nedeni haritanın üstünde birkaç saniye gösterilir (ör. belirteç reddi)
function mapNote(msg){
  const w=document.getElementById("mapwrap");if(!w)return;const d=document.createElement("div");d.className="mapnote";d.textContent=msg;
  w.appendChild(d);setTimeout(()=>d.remove(),9000);
}
// Yazılımla çizim (GPU yok: SwiftShader, llvmpipe, uzak masaüstü, sanal makine): Apple haritasında uydu karoları, etiketler
// ve dokunulan nokta birbirinden kayabiliyor (test raporu: Çanakkale'ye dokununca Sırbistan seçildi). Bu durumda düz harita
// kullanılır; düz harita aynı ortamda doğru nokta seçiyor (Playwright, SwiftShader).
function softwareGL(){
  try{const g=document.createElement("canvas").getContext("webgl");if(!g)return false;const x=g.getExtension("WEBGL_debug_renderer_info");
    return /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):"");}catch(e){return false;}
}
// Harita motoru: varsayılan düz harita (MapLibre). Zemini oyunla gelen kabartma görüntüsüdür ve her zaman çizilidir;
// ayrıntı karoları yüklenirken harita boş kalmaz. Apple Haritalar (mapkit.js; belirteç tanımlıysa) Ayarlar ▸ Harita
// düğmesiyle seçilir, seçim hatırlanır. Apple'da yer değiştirince karolar inene kadar harita boş ızgara kalabiliyordu
// (Apple'ın sunucusuna bağlı; oyundan ölçülemiyor). ?map=apple / ?map=maplibre seçimi adresle zorlar.
const ENGINE_KEY="sebeke-map-engine",HAS_MK=!!import.meta.env.VITE_MAPKIT_TOKEN;
const enginePref=()=>{try{return localStorage.getItem(ENGINE_KEY)==="apple"?"apple":"flat";}catch(e){return "flat";}};
const NO_GPU=softwareGL(),MAP_Q=new URLSearchParams(location.search).get("map");
const WANT_MK=HAS_MK&&(MAP_Q?MAP_Q==="apple":enginePref()==="apple"),SOFT_GL=WANT_MK&&!MAP_Q&&NO_GPU;
const MAPKIT=WANT_MK&&!SOFT_GL;
let mk=null;

// Kameranın bulunduğu nokta (ortam sesi için); 3D pencere açıksa onun kamerası
export function camInfo(){
  if(globeOpen&&globe)return globe.camInfo();
  if(mk)return mk.camInfo();
  if(!map)return null;const c=map.getCenter();return {lat:c.lat,lon:c.lng,h:zoomToH(map.getZoom())};
}

// Rakip işareti: şirket renginde eşkenar dörtgen (ikon olarak haritaya eklenir)
function diamondImg(c){const n=28,cv=document.createElement("canvas");cv.width=cv.height=n;const x=cv.getContext("2d");
  x.translate(n/2,n/2);x.rotate(Math.PI/4);x.fillStyle=c;x.strokeStyle="rgba(10,15,25,.9)";x.lineWidth=2.5;x.fillRect(-7,-7,14,14);x.strokeRect(-7,-7,14,14);
  return x.getImageData(0,0,n,n);}

// Saha işareti (SCADA ekranlarındaki gibi): teknoloji renginde daire içinde teknolojinin glifi (RES türbin, GES güneş …),
// üstünde beyaz kutuda sahanın o saatteki gücü, altında çalışan/toplam ünite ve sahanın adı. Uzakta yalnızca glifli daire;
// kutu ve ad yakınlaştıkça açılır, üst üste binen kutulardan büyük saha öne çıkar.
const GLYPH_PX=40; // görüntü 20 CSS pikseli (pixelRatio 2); icon-size daireye göre küçültür
const DISC_R=["interpolate",["linear"],["zoom"],1,7,4,9,7,11,10,12];
// hibrit rozeti: ana dairenin sağ altında (45°, kenarın üstünde) küçük daire; ülke ölçeğinden sonra (uzakta nokta gibi kalır)
const BADGE_Z=5,BADGE_T=["interpolate",["linear"],["zoom"],5,["literal",[7,7]],7,["literal",[8,8]],10,["literal",[8.6,8.6]]];
// ad etiketi dairenin altında; rozetli sahada rozetin altına iner
const lblOff=(z,a,b)=>[z,["case",["==",["get","g2"],""],["literal",[0,a]],["literal",[0,b]]]];
function pillImg(){const w=80,h=48,r=20,cv=document.createElement("canvas");cv.width=w;cv.height=h;const x=cv.getContext("2d");
  x.beginPath();x.roundRect(1.5,1.5,w-3,h-3,r);x.fillStyle="rgba(255,255,255,.97)";x.fill();x.lineWidth=2;x.strokeStyle="rgba(11,22,38,.32)";x.stroke();
  return x.getImageData(0,0,w,h);}
function addSiteImages(){
  for(const g of Object.keys(GLYPHS))for(const k of ["d","w"])map.addImage(`g-${g}-${k}`,glyphCanvas(g,GLYPH_PX,INK[k]),{pixelRatio:2});
  map.addImage("pill",pillImg(),{pixelRatio:2,stretchX:[[20,60]],stretchY:[[20,28]],content:[16,6,64,42]});
}

function addGameLayers(){
  map.addSource("sites",{type:"geojson",data:fc([])});
  map.addSource("rivals",{type:"geojson",data:fc([])});
  map.addSource("sel",{type:"geojson",data:fc([])});
  // gerçek santraller (OSM, realplants.js): oyun işaretlerinin altında, teknoloji renginde, gücüyle büyüyen noktalar
  map.addSource("realpl",{type:"geojson",data:realOn()?realGeoJSON():fc([])});
  const vis=realOn()?"visible":"none";
  map.addLayer({id:"realpl",type:"circle",source:"realpl",layout:{visibility:vis},paint:{"circle-radius":["interpolate",["linear"],["zoom"],3,["*",["get","r"],0.7],6,["*",["get","r"],0.85],9,["*",["get","r"],1.25]],
    "circle-color":["get","c"],"circle-opacity":0.85,"circle-stroke-color":"rgba(10,15,25,.85)","circle-stroke-width":1}});
  map.addLayer({id:"realpl-labels",type:"symbol",source:"realpl",minzoom:8,layout:{visibility:vis,"text-field":["case",[">",["get","mw"],0],["concat",["get","n"]," ",["to-string",["round",["get","mw"]]]," MW"],["get","n"]],
    "text-font":FONT.m,"text-size":11,"text-offset":[0,1],"text-anchor":"top","text-optional":true},paint:{"text-color":["get","c"],"text-halo-color":HALO,"text-halo-width":1.5}});
  onRealChange(on=>{if(!map)return;map.getSource("realpl").setData(on?realGeoJSON():fc([]));["realpl","realpl-labels"].forEach(l=>map.setLayoutProperty(l,"visibility",on?"visible":"none"));});
  RIVALS.forEach(r=>map.addImage("dia-"+r.id,diamondImg(r.c),{pixelRatio:2}));
  const lbl={"text-halo-color":HALO,"text-halo-width":1.5};
  map.addLayer({id:"rivals",type:"symbol",source:"rivals",layout:{"icon-image":["concat","dia-",["get","r"]],"icon-allow-overlap":true,"icon-size":["interpolate",["linear"],["zoom"],2,0.8,8,1.2]},
    paint:{"icon-opacity":["case",["get","build"],0.5,1]}});
  map.addLayer({id:"rival-labels",type:"symbol",source:"rivals",minzoom:4,layout:{"text-field":["get","t"],"text-font":FONT.m,"text-size":11,"text-offset":[0,1.2],"text-anchor":"top","text-optional":true},
    paint:{"text-color":["get","c"],...lbl}});
  // üretim yapan sahanın çevresinde teknoloji renginde genişleyip sönen halka
  map.addLayer({id:"site-pulse",type:"circle",source:"sites",filter:["==",["get","on"],1],paint:{"circle-radius":9,"circle-color":"rgba(0,0,0,0)",
    "circle-stroke-color":["get","col"],"circle-stroke-width":3,"circle-stroke-opacity":0,"circle-blur":0.15}});
  addSiteImages();
  map.addLayer({id:"sites",type:"circle",source:"sites",paint:{"circle-radius":DISC_R,"circle-color":["get","col"],"circle-opacity":["get","op"],
    "circle-stroke-color":["get","st"],"circle-stroke-width":["interpolate",["linear"],["zoom"],1,2,6,2.5]}});
  map.addLayer({id:"site-glyph",type:"symbol",source:"sites",layout:{"icon-image":["get","gi"],"icon-allow-overlap":true,"icon-ignore-placement":true,
    "icon-size":["interpolate",["linear"],["zoom"],1,0.5,4,0.65,7,0.8,10,0.87]},paint:{"icon-opacity":["case",["==",["get","op"],1],1,0.9]}});
  const hyb=["!=",["get","g2"],""];
  map.addLayer({id:"site-badge",type:"circle",source:"sites",minzoom:BADGE_Z,filter:hyb,paint:{"circle-radius":["interpolate",["linear"],["zoom"],5,5.5,7,6.5,10,7],
    "circle-color":["get","c2"],"circle-stroke-color":"#FFFFFF","circle-stroke-width":1.5,"circle-translate":BADGE_T}});
  map.addLayer({id:"site-badge-glyph",type:"symbol",source:"sites",minzoom:BADGE_Z,filter:hyb,layout:{"icon-image":["get","g2"],"icon-allow-overlap":true,"icon-ignore-placement":true,
    "icon-size":["interpolate",["linear"],["zoom"],5,0.4,7,0.47,10,0.5]},paint:{"icon-translate":BADGE_T}});
  // güç kutusu ve ad: üst üste binerse büyük saha kalır; tesis görüntüsü açılınca (FAC_Z) kutunun yerini canlı üretim yazısı alır
  map.addLayer({id:"site-pill",type:"symbol",source:"sites",minzoom:3.5,maxzoom:FAC_Z,filter:["!=",["get","pw"],""],
    layout:{"text-field":["get","pw"],"text-font":FONT.m,"text-size":11.5,"text-anchor":"bottom","symbol-sort-key":["-",0,["get","cap"]],
      "text-offset":["interpolate",["linear"],["zoom"],3.5,["literal",[0,-1.25]],7,["literal",[0,-1.45]],10,["literal",[0,-1.55]]],
      "icon-image":"pill","icon-text-fit":"both","icon-text-fit-padding":[1,2,0,2]},
    paint:{"text-color":["case",["==",["get","pw"],"0 MW"],IDLE,DARK]}}); // üretmeyen saha: soluk yazı
  map.addLayer({id:"site-labels",type:"symbol",source:"sites",minzoom:5,
    layout:{"text-field":["case",["==",["get","ut"],""],["format",["get","nm"],{}],["format",["get","ut"],{"font-scale":0.86},"\n",{},["get","nm"],{}]],
      "text-font":FONT.m,"text-size":12,"text-line-height":1.15,"text-anchor":"top","symbol-sort-key":["-",0,["get","cap"]],
      "text-offset":["interpolate",["linear"],["zoom"],...lblOff(5,0.95,1.3),...lblOff(7,1.15,1.5),...lblOff(10,1.25,1.6)]},
    paint:{"text-color":"#FFFFFF",...lbl}});
  // yakında saha sınırı (40 MW'lık alan, kesik çizgi) ve doluluk; kendi sahanda canlı üretim (sitelive.js)
  map.addSource("bnd",{type:"geojson",data:fc([])});
  map.addLayer({id:"bnd-line",type:"line",source:"bnd",minzoom:FAC_Z,filter:["==",["geometry-type"],"Polygon"],paint:{"line-color":["get","c"],"line-width":1.5,"line-dasharray":[3,2]}},"site-pulse");
  map.addLayer({id:"bnd-label",type:"symbol",source:"bnd",minzoom:FAC_Z+1,filter:["==",["geometry-type"],"Point"],layout:{"text-field":["get","t"],"text-font":FONT.m,"text-size":11.5,"text-anchor":"bottom-left","text-offset":[0,-0.3],"text-max-width":40,"text-allow-overlap":true},
    paint:{"text-color":["get","c"],...lbl}});
  map.addLayer({id:"site-live",type:"symbol",source:"sites",minzoom:FAC_Z,filter:["!=",["get","lv"],""],layout:{"text-field":["get","lv"],"text-font":FONT.m,"text-size":12,"text-anchor":"bottom","text-offset":[0,-1.4],"text-max-width":40,"text-allow-overlap":true},
    paint:{"text-color":"#FFFFFF","text-halo-color":"rgba(10,18,30,.92)","text-halo-width":3}});
  map.addLayer({id:"sel-outer",type:"circle",source:"sel",paint:{"circle-radius":13,"circle-color":"rgba(0,0,0,0)","circle-stroke-color":"#000000","circle-stroke-width":3.5}});
  map.addLayer({id:"sel-inner",type:"circle",source:"sel",paint:{"circle-radius":12.5,"circle-color":"rgba(0,0,0,0)","circle-stroke-color":"#FFFFFF","circle-stroke-width":1.6}});
}

// Yakınlaşınca tesisin kendisi: 3D modelin gerçek ölçekli kuşbakışı görüntüsü sahanın üstüne yerleşir (siteimage.js;
// three.js yalnızca ilk yakınlaşmada yüklenir). Santral listesi değişince görüntü yenilenir. Görüntü pervanesiz çizilir;
// pervaneler üstünde dönen bir HTML katmanıdır (rotors.js, Apple haritası ve yakın görünümle aynı).
const FAC_Z=11;const facs=new Map();let facBusy=false,facAgain=false,facMod=null,facRaf=0;
function dropFac(id){const f=facs.get(id),src="fac-"+id;if(f&&f.rot)f.rot.remove();facs.delete(id);
  if(map.getLayer(src))map.removeLayer(src);if(map.getSource(src))map.removeSource(src);}
async function syncFacilities(){
  if(!map||mk||map.getZoom()<FAC_Z-0.5)return;
  if(facBusy){facAgain=true;return;}facBusy=true;
  try{const F=facMod=await import("./siteimage.js");
    for(const id of [...facs.keys()])if(!S.sites[id])dropFac(id); // satılan saha
    for(const id of Object.keys(S.sites)){
      const sig=F.siteSig(id),cur=facs.get(id),src="fac-"+id;
      if(cur&&cur.sig===sig)continue;if(cur&&cur.rot)cur.rot.remove();facs.set(id,{sig});
      if(!sig){dropFac(id);facs.set(id,{sig});continue;}
      const img=await F.siteImage(id,true);if(!img||facs.get(id).sig!==sig||!map)continue;
      const f=facs.get(id),coordinates=F.cornersOf(S.sites[id],img);f.img=img;f.url=F.lodFor(img,facPx(S.sites[id],img));
      if(map.getSource(src))map.getSource(src).updateImage({url:f.url,coordinates});
      else{map.addSource(src,{type:"image",url:f.url,coordinates});
        map.addLayer({id:src,type:"raster",source:src,minzoom:FAC_Z-0.5,paint:{"raster-fade-duration":0,"raster-opacity":["interpolate",["linear"],["zoom"],FAC_Z-0.5,0,FAC_Z+1,1]}},"site-pulse");}
      buildRotors(id,f);
    }
  }catch(e){console.warn("Tesis görüntüleri yüklenemedi:",e);}
  facBusy=false;if(facAgain){facAgain=false;syncFacilities();}
}

// Dönen pervaneler: görüntüyle aynı kutuda, harita her karede kutuyu görüntünün köşelerine yerleştirir (harita dönmez,
// eğilmez). Görüntüyle aynı yakınlıkta belirir; ekran dışındaki kutular gizlenir.
let rotLayer=null;
function buildRotors(id,f){
  const hs=f.img.hubs;if(!hs||!hs.length)return;
  if(!rotLayer){rotLayer=document.createElement("div");rotLayer.className="fac-rots";map.getCanvasContainer().appendChild(rotLayer);
    map.on("move",placeRotors);map.on("resize",placeRotors);}
  f.rot=document.createElement("div");f.rot.className="mk-rot";rotLayer.appendChild(f.rot);f.spin=addRotors(f.rot,hs);
  spinRotors(f.spin,plantStatus(id));placeRotors();
}
function placeRotors(){
  if(!rotLayer||!facMod)return;const op=Math.max(0,Math.min(1,(map.getZoom()-(FAC_Z-0.5))/1.5));
  rotLayer.style.display=op>0?"":"none";if(!op)return;rotLayer.style.opacity=op;
  const c=map.getCanvas(),W=c.clientWidth,H=c.clientHeight;
  for(const [id,f] of facs){const o=S.sites[id];if(!f.rot||!o)continue;
    const q=facMod.cornersOf(o,f.img),a=map.project(q[0]),b=map.project(q[2]),vis=b.x>0&&a.x<W&&b.y>0&&a.y<H;
    if(vis!==f.rotOn){f.rotOn=vis;f.rot.style.display=vis?"":"none";}
    if(vis)Object.assign(f.rot.style,{left:a.x+"px",top:a.y+"px",width:b.x-a.x+"px",height:b.y-a.y+"px"});}
}

// tesis gerçek ölçekte çizilir; yakınlaştırırken yalnızca ekrandaki boyuta uygun küçültülmüş kopya değişir
const facMpp=o=>40075016*Math.cos(o.lat*Math.PI/180)/(512*2**map.getZoom());
// görüntünün ekrandaki genişliği (cihaz pikseli): uygun küçültülmüş kopyayı seçmek için
const facPx=(o,img)=>(img.east[1]-img.east[0])/facMpp(o)*map.getPixelRatio();
function rescaleFacilities(){
  if(!facMod||facRaf)return;facRaf=requestAnimationFrame(()=>{facRaf=0;
    for(const [id,f] of facs){const src=map.getSource("fac-"+id),o=S.sites[id];if(!src||!f.img||!o)continue;
      const url=facMod.lodFor(f.img,facPx(o,f.img));if(url!==f.url){f.url=url;src.updateImage({url,coordinates:facMod.cornersOf(o,f.img)});}}});
}

// Nabız: ~25 kare/sn; sekme gizliyken, hareket azaltma açıkken veya üreten saha yokken durur (pil)
let anyLive=false;
// Ekran kartı yoksa (NO_GPU) nabız canlandırılmaz, sabit halka çizilir: her adım haritayı yeniden çizdiriyor (~25 kare/sn) ve
// yazılımla çizimde ana iş parçacığını tek başına dolduruyordu
function pulseLoop(){
  if(NO_GPU){map.setPaintProperty("site-pulse","circle-radius",15);map.setPaintProperty("site-pulse","circle-stroke-opacity",0.55);return;}
  let last=0;const step=t=>{requestAnimationFrame(step);if(document.hidden||reducedMotion.matches||!map||mk||!anyLive||t-last<40)return;last=t;
    const ph=(t%2200)/2200;map.setPaintProperty("site-pulse","circle-radius",10+22*ph);map.setPaintProperty("site-pulse","circle-stroke-opacity",0.95*(1-ph)**1.5);};
  requestAnimationFrame(step);
}

// Vektör katmanları yüklenemezse (ağ, engelleme) yerel ülke adları, şehirler ve sınırlar gösterilir
let vectorOk=false;
function useFallback(fb){
  FALLBACK.forEach(id=>map.getLayer(id)&&map.setLayoutProperty(id,"visibility",fb?"visible":"none"));
  VECTOR.forEach(id=>map.getLayer(id)&&map.setLayoutProperty(id,"visibility",fb?"none":"visible"));
}

// Gece tarafı: Mercator satırlarıyla çizilen küçük bir görüntü; her pikselde güneşin yüksekliğinden karanlık hesaplanır
// (+4° üstü aydınlık, −10° altı tam gece, arası yumuşak alacakaranlık). Yalnızca oyun saati değişince yeniden çizilir.
let updatePlantMarker;
const NW=256,NH=256,RAD=Math.PI/180;let nightCv=null;
function drawNight(hour){
  updateLights(map,hour);
  const g=nightCv.getContext("2d"),im=g.createImageData(NW,NH),px=im.data,d=CAL.decl*RAD,sd=Math.sin(d),cd=Math.cos(d),sub=(12-(hour-3))*15;
  const ch=new Float32Array(NW);for(let x=0;x<NW;x++)ch[x]=Math.cos(((x+0.5)/NW*360-180-sub)*RAD);
  for(let y=0;y<NH;y++){const la=Math.atan(Math.sinh(Math.PI*(1-2*(y+0.5)/NH))),a=Math.sin(la)*sd,b=Math.cos(la)*cd;
    for(let x=0;x<NW;x++){const el=Math.asin(Math.max(-1,Math.min(1,a+b*ch[x])))/RAD,t=Math.max(0,Math.min(1,(4-el)/14)),p=(y*NW+x)*4;
      px[p]=9;px[p+1]=30;px[p+2]=83;px[p+3]=t*t*(3-2*t)*161;}}
  g.putImageData(im,0,0);const src=map.getSource("night");src.play();requestAnimationFrame(()=>requestAnimationFrame(()=>src.pause()));
}
// Potansiyel katmanları gece gölgesinin üstünde, yer adlarının ve oyun işaretlerinin altında
function addPotential(){
  ["s","w"].forEach(k=>{map.addSource("pot-"+k,{type:"raster",tiles:[`pot://${k}/{z}/{x}/{y}`],tileSize:256,minzoom:1,maxzoom:13});
    map.addLayer({id:"pot-"+k,type:"raster",source:"pot-"+k,layout:{visibility:potMode()===k?"visible":"none"},paint:{"raster-fade-duration":150,"raster-resampling":"linear"}},"labels-start");});
  function showPotential(m){
    map.setPaintProperty("illustrated-atlas","raster-brightness-max",m==="off"?1:.55);
    ["s","w"].forEach(k=>map&&map.getLayer("pot-"+k)&&map.setLayoutProperty("pot-"+k,"visibility",m===k?"visible":"none"));
  }
  if(potMode()!=="off")showPotential(potMode());
  onPotChange(showPotential);
}
function addNight(){
  nightCv=document.createElement("canvas");nightCv.width=NW;nightCv.height=NH;
  map.addSource("night",{type:"canvas",canvas:nightCv,animate:false,coordinates:[[-180,MAXLAT],[180,MAXLAT],[180,-MAXLAT],[-180,-MAXLAT]]});
  map.addLayer({id:"night",type:"raster",source:"night",paint:{"raster-fade-duration":0,"raster-resampling":"linear"}},"labels-start");
}
// Saat başı harita güncellemesi (gece gölgesi, saha verisi, canlı nabız) en çok CLOCK_MS'de bir. 8x'te oyun saati 62 ms'de bir
// ilerliyor ve her güncelleme haritayı yeniden çizdiriyordu; ekran kartı olmayan tarayıcıda (SwiftShader) bir kare ~60 ms
// sürdüğü için ana iş parçacığı sürekli doluydu, tıklamalar sıraya giriyordu (oyuncu raporu: 8x'te 1-2 sn gecikme). 1x'te saat
// 500 ms'de bir ilerlediği için değişiklik yok. Oyuncu eylemleri (seçim, kurulum) drawMap'i doğrudan çağırır, beklemez.
const CLOCK_MS=NO_GPU?400:200;let clockT=0,clockAt=0,clockH=0;
export function setGameClock(hour){
  if(globeOpen&&globe)globe.setGlobeClock(hour);
  if(!ready)return;const h=Math.min(hour,23);
  if(h===lastHour)return;lastHour=h;clockH=h;
  const wait=CLOCK_MS-(performance.now()-clockAt);
  if(wait>0){if(!clockT)clockT=setTimeout(clockFlush,wait);return;}
  clockFlush();
}
function clockFlush(){clockT=0;clockAt=performance.now();if(mk)mk.setClock(clockH);else drawNight(clockH);drawMap();} // saatlik üretim durumu (canlı nabız)

// Seçim (iki harita da kullanır): rakip işareti, kendi sahan veya haritada bir nokta (yakında sahan varsa o seçilir)
// Kendi sahan seçiliyken boş bir yere ilk dokunuş seçimi değiştirmez (yanlışlıkla seçim kaybını önler):
// mobilde açık kartı küçültür, masaüstünde "tekrar tıkla" ipucu gösterir; ikinci dokunuş yeni noktayı seçer.
// Seçim yapılınca panel açılır (masaüstünde yan sütun başa kayar).
let armed=false,armT=0;
const mobile=matchMedia("(max-width:899.98px)");
const afterSelect=()=>{armed=false;renderPanel();drawMap();render();openSheet("saha");ensureVisible();window.dispatchEvent(new CustomEvent("sebeke:select"));};
// Mobilde kart açılınca seçili nokta kartın altında kalırsa harita kaydırılır (kart animasyonu bitince)
function pagePoint(lat,lon){
  if(mk)return mk.pagePoint(lat,lon);if(!map)return null;
  const r=map.getContainer().getBoundingClientRect(),q=map.project([lon,lat]);return {x:r.left+q.x,y:r.top+q.y};
}
function ensureVisible(delay=320){
  if(!mobile.matches)return;
  setTimeout(()=>{const p=pagePoint(S.sel.lat,S.sel.lon),mw=document.getElementById("mapwrap").getBoundingClientRect();if(!p)return;
    const bot=Math.min(mw.bottom,document.getElementById("side").getBoundingClientRect().top);
    if(p.y<mw.top+40||p.y>bot-40){const dy=p.y-(mw.top+bot)/2;if(mk)mk.panBy(dy);else if(map)map.panBy([0,dy],{duration:reducedMotion.matches?0:400});}},delay);
}
function selectRival(lat,lon){S.sel={id:null,lat,lon};afterSelect();}
function selectSite(id){const o=S.sites[id];if(!o)return;S.sel={id,lat:o.lat,lon:o.lon};afterSelect();}
function tapPoint(lat,lon,kbd=false){
  if(S.sel.id&&!armed&&siteAt(lat,lon)!==S.sel.id){
    if(!kbd&&mobile.matches&&sheetState()!=="peek"){armed=true;collapseSheet();return;}
    if(kbd||!mobile.matches){armed=true;clearTimeout(armT);armT=setTimeout(()=>{armed=false;},4000);
      hint(lat,lon,kbd?T("Sahan seçili. Bu noktayı seçmek için tekrar Enter'a bas.","Your site is selected. Press Enter again to select this point."):T("Sahan seçili. Bu noktayı seçmek için tekrar tıkla.","Your site is selected. Click again to select this point."));return;}
  }
  selectPoint(lat,lon);
}
function siteAt(lat,lon){
  let id=null,bd=SITE_MIN_KM;
  Object.entries(S.sites).forEach(([k,o])=>{const d=km(lat,lon,o.lat,o.lon);if(d<bd){bd=d;id=k;}});
  return id;
}
// gerçek santrale dokunulduysa bilgisi ipucu olarak gösterilir, nokta seçilmez (x, y: haritaya göre ya da sayfa koordinatı)
function realTap(x,y,proj,lat,lon){const p=realAt(x,y,proj,10,lat,lon);if(!p)return false;hint(p[0],p[1],infoText(p));return true;}
// Tıklanan yerin yanında kısa süreli ipucu
function hint(lat,lon,text){
  const mw=document.getElementById("mapwrap"),p=pagePoint(lat,lon);if(!mw||!p)return;
  let el=mw.querySelector(".maphint");if(!el){el=document.createElement("div");el.className="maphint";el.setAttribute("role","status");mw.appendChild(el);}
  const r=mw.getBoundingClientRect();el.textContent=text;
  Object.assign(el.style,{left:Math.min(Math.max(8,p.x-r.left+12),r.width-268)+"px",top:Math.min(Math.max(8,p.y-r.top+12),r.height-80)+"px"});
  el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>{el.hidden=true;},3200);
}
function selectPoint(lat,lon){
  const id=siteAt(lat,lon);
  const mh=document.querySelector(".maphint");if(mh)mh.hidden=true;
  S.sel=id?{id,lat:S.sites[id].lat,lon:S.sites[id].lon}:{id:null,lat:+lat.toFixed(4),lon:+lon.toFixed(4)};afterSelect();
}
// dokunma alanı işaretin çevresinde ~44 px: en yakın işaret seçilir
const TAPDBG=new URLSearchParams(location.search).has("tapdebug");
function tapDot(x,y,c){const d=document.createElement("div");Object.assign(d.style,{position:"fixed",left:x-6+"px",top:y-6+"px",width:"12px",height:"12px",borderRadius:"50%",background:c,zIndex:9999,pointerEvents:"none",border:"2px solid #fff"});document.body.appendChild(d);setTimeout(()=>d.remove(),4000);}
function onClick(e){
  // ?tapdebug=1: tıklanan nokta kırmızı, seçilen koordinatın haritadaki yeri yeşil (mapkit.js ile aynı)
  if(TAPDBG){const r=map.getContainer().getBoundingClientRect(),q=map.project(e.lngLat);tapDot(e.originalEvent.clientX,e.originalEvent.clientY,"#E5484D");tapDot(r.left+q.x,r.top+q.y,"#30A46C");
    console.log("tapdebug",{client:[e.originalEvent.clientX,e.originalEvent.clientY],lat:e.lngLat.lat,lon:e.lngLat.lng});}
  const {x,y}=e.point,fs=map.queryRenderedFeatures([[x-16,y-16],[x+16,y+16]],{layers:["rivals","sites"]});
  const d=f=>{const p=map.project(f.geometry.coordinates);return (p.x-x)**2+(p.y-y)**2;},f=fs.sort((a,b)=>d(a)-d(b))[0];
  if(f&&f.layer.id==="rivals"){const [lon,lat]=f.geometry.coordinates;selectRival(lat,lon);}
  else if(f&&f.layer.id==="sites"&&S.sites[f.properties.id])selectSite(f.properties.id);
  else if(realTap(x,y,(la,lo)=>{const q=map.project([lo,la]);return {x:q.x,y:q.y};},e.lngLat.lat,e.lngLat.lng))return;
  else{const {lat,lng}=e.lngLat.wrap();tapPoint(lat,lng);}
}

// Bir sahaya git: seç ve haritayı oraya götür ("Sahalarım" ve ◎ düğmesi)
// Arama sonucuna git: şehir ve koordinatta nokta da seçilir (panelde kaynak puanları görünür)
export function goTo(r){
  if(mk)mk.flyTo(r.lat,r.lon,zoomToH(r.zoom));
  else if(map)map.flyTo({center:[r.lon,r.lat],zoom:Math.min(r.zoom,map.getMaxZoom()),duration:reducedMotion.matches?0:1400,essential:true});
  if(r.sel){armed=false;selectPoint(r.lat,r.lon);ensureVisible(reducedMotion.matches?320:1500);}
}
export function focusSite(id){
  const o=S.sites[id];if(!o)return;selectSite(id);
  if(mk)mk.focus(o.lon,o.lat);else if(map)map.flyTo({center:[o.lon,o.lat],zoom:Math.max(map.getZoom(),8),duration:reducedMotion.matches?0:1200,essential:true});
  ensureVisible(reducedMotion.matches?320:1300);
}
function zoomBy(d){if(mk)mk.zoomBy(d);else if(map)map.easeTo({zoom:map.getZoom()+d,duration:reducedMotion.matches?0:300});}
// Harita düğmeleri: yakınlaştır/uzaklaştır, sıradaki saham, lejant, tam ekran (masaüstü)
function initMapButtons(){
  const $=id=>document.getElementById(id);
  $("zoomIn").onclick=()=>zoomBy(1);$("zoomOut").onclick=()=>zoomBy(-1);
  $("nextSite").onclick=()=>{const ids=Object.keys(S.sites);if(!ids.length){openSheet("saha");return;}
    const i=ids.indexOf(S.sel.id);focusSite(ids[(i+1)%ids.length]);};
  const lg=$("mapLegend"),lb=$("legendBtn");lb.onclick=()=>{lg.hidden=!lg.hidden;lb.setAttribute("aria-expanded",String(!lg.hidden));if(!lg.hidden)paintLegend(lg);};
  const fs=$("fsBtn");if(document.fullscreenEnabled&&!mobile.matches){fs.hidden=false;
    fs.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{});}
}

// lejanttaki saha simgeleri haritadakiyle aynı glif ve renk (açılınca; tema değişmiş olabilir)
function paintLegend(lg){
  lg.querySelectorAll("[data-g]").forEach(i=>{const c=i.dataset.c&&cssv(i.dataset.c);if(!i.querySelector(":scope>svg"))i.insertAdjacentHTML("afterbegin",glyphSVG(i.dataset.g,""));
    if(c){i.style.background=c;i.style.color=INK[inkOn(c)];}else i.style.color="#FFFFFF";});
}

// Düşük kalitede (yazılımla çizim varsayılanı) piksel oranı 1: çizim süresi piksel sayısıyla büyüyor, 2x ekranda 1,5 oranı
// 1'in 2,25 katı piksel demekti. Daha keskin görüntü isteyen Ayarlar ▸ Grafik'ten Dengeli/Yüksek seçebilir
const flatRatio=L=>Math.min(devicePixelRatio||1,L===LEVELS.low?1:L===LEVELS.med?2:3);
function applyGfx(L){if(!map)return;map.setPixelRatio(flatRatio(L));if(map.getLayer("hillshade"))map.setLayoutProperty("hillshade","visibility",L.shadows?"visible":"none");}

// --- Klavyeyle gezinme: harita odaktayken ortada nişangâh; oklar kaydırır, +/− yakınlaştırır, Enter/boşluk ortadaki
// noktayı seçer. İmlecin yeri (ülke, arazi, en yakın şehir) ekran okuyucuya kısa bir cümleyle bildirilir.
function mapCenter(){
  if(mk){const c=mk.camInfo();return c&&{lat:c.lat,lon:((c.lon+540)%360)-180};}
  if(!map)return null;const c=map.getCenter();return {lat:c.lat,lon:((c.lng+540)%360)-180};
}
function panPx(dx,dy){if(mk)mk.panBy(dy,dx);else if(map)map.panBy([dx,dy],{duration:reducedMotion.matches?0:200});}
let annT=0;
function announce(){clearTimeout(annT);annT=setTimeout(()=>{const c=mapCenter(),el=document.getElementById("mapStatus");if(!c||!el)return;
  const t=describe(c.lat,c.lon);let where;
  if(EN){const ci=cityOf(t),co=countryOf(t);
    where=t.urban?`${co||ci}, built-up area, ${ci}`:t.shore?`Coastal strip, near ${ci} (sites not allowed)`:t.sea?`${t.shallow?"Shallow sea":"Open sea"}, off ${ci}`:`${co}, ${TER_N[t.ter]||""}, near ${ci}`;}
  else where=t.urban?`${t.country||t.city}, yerleşim alanı, ${t.city}`:t.shore?`Kıyı şeridi, ${t.city} yakını (saha açılamaz)`:t.sea?`${t.shallow?"Sığ deniz":"Açık deniz"}, ${t.city} açıkları`:`${t.country}, ${TER_N[t.ter]||""}, ${t.city} yakını`;
  el.textContent=T(`İmleç: ${where}. Seçmek için Enter.`,`Cursor: ${where}. Press Enter to select.`);},500);}
// Klavye modu yalnızca haritaya klavyeyle (Tab) gelinince açılır; fareyle tıklayınca kapanır. Böylece fareyle oynayan
// birinin boşluk tuşu oyunu duraklatmaya devam eder. Seçim yalnızca Enter ile yapılır (boşluk her zaman duraklatır).
let kbdTipT=0;
function kbdTip(wrap){wrap.classList.add("kbdtip");clearTimeout(kbdTipT);kbdTipT=setTimeout(()=>wrap.classList.remove("kbdtip"),5000);}
function initMapKeys(){
  const el=document.getElementById("map"),wrap=document.getElementById("mapwrap");if(!el)return;
  el.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input,textarea,select,button"))return;
    if(!wrap.classList.contains("kbd"))return;
    const r=el.getBoundingClientRect(),k=e.shiftKey?0.5:0.2;let pan=true;
    switch(e.key){
      case "ArrowLeft":panPx(-r.width*k,0);break;case "ArrowRight":panPx(r.width*k,0);break;
      case "ArrowUp":panPx(0,-r.height*k);break;case "ArrowDown":panPx(0,r.height*k);break;
      case "+":case "=":zoomBy(1);break;case "-":case "_":zoomBy(-1);break;
      case "Enter":{pan=false;const c=mapCenter();if(c)tapPoint(c.lat,c.lon,true);break;}
      default:return;
    }
    // yakalama aşamasında durdurulur: harita kütüphanesinin kendi tuş işleyicisi ve genel kısayollar (boşluk = duraklat) çalışmaz
    e.preventDefault();e.stopPropagation();if(pan)announce();
  },true);
  wrap.addEventListener("pointerdown",()=>{wrap.classList.remove("kbd","kbdtip");});
  el.addEventListener("focus",()=>{if(el.matches(":focus-visible")){wrap.classList.add("kbd");kbdTip(wrap);announce();}});
  el.addEventListener("blur",()=>wrap.classList.remove("kbd","kbdtip"));
}
// Ayarlar ▸ Harita: düz harita ile Apple Haritalar arasında geçiş (sayfa yenilenir, oyun önce kaydedilir)
export function initMapEngine(btn){
  if(!btn)return;btn.hidden=!HAS_MK;if(!HAS_MK)return;
  const cur=MAPKIT?"apple":"flat";btn.textContent=cur==="apple"?T("Harita: Apple","Map: Apple"):T("Harita: Düz (akıcı)","Map: Flat (smooth)");
  btn.onclick=async()=>{const next=cur==="apple"?"flat":"apple";
    const ok=await confirmBox(T("Haritayı değiştir","Change map"),next==="apple"
      ?T("Apple Haritalar'a geçilsin mi? Sayfa yenilenir, oyunun kaydedilir. Apple haritasında yer değiştirince görüntü birkaç saniye gelmeyebilir.","Switch to Apple Maps? The page reloads; your game is saved. After moving on the Apple map, the view may take a few seconds to appear.")
      :T("Düz haritaya geçilsin mi? Sayfa yenilenir, oyunun kaydedilir.","Switch to the flat map? The page reloads; your game is saved."),T("Geç","Switch"));
    if(!ok)return;try{localStorage.setItem(ENGINE_KEY,next);}catch(e){}save();location.reload();};
}
export async function initMap(){
  initMapButtons();initMapKeys();initPotButton();initRealButton();initSearch(goTo);renderMySites(focusSite);window.addEventListener("wattlas:city",()=>renderMySites(focusSite));
  const el=document.getElementById("map");
  if(MAPKIT){
    try{
      const m=await import("./mapkit.js");
      await m.initMapKit(el,{selectPoint:tapPoint,selectSite,selectRival,realTap:(x,y,la,lo)=>realTap(x,y,(a,b)=>m.pagePoint(a,b),la,lo),fail:e=>{console.warn("Apple Haritalar kapandı, düz haritaya geçiliyor:",e);mapNote(T("Apple Haritalar kapandı ("+e.message+"); düz harita kullanılıyor.","Apple Maps closed ("+e.message+"); using the flat map."));mk=null;ready=false;el.replaceChildren();initFlat();}});
      mk=m;ready=true;drawMap();setGameClock(S.hour);return;
    }catch(e){console.warn("Apple Haritalar açılamadı, düz harita kullanılıyor:",e);el.replaceChildren();mapNote(T("Apple Haritalar açılamadı ("+e.message+"); düz harita kullanılıyor.","Apple Maps could not be opened ("+e.message+"); using the flat map."));}
  }
  if(SOFT_GL)mapNote(T("Bu tarayıcıda grafik işlemci kullanılmıyor; Apple haritası yerine düz harita açıldı (Apple için adrese ?map=apple ekleyin).","This browser is not using a graphics processor, so the flat map opened instead of Apple Maps (add ?map=apple to the address for Apple)."));
  await initFlat();
}
async function initFlat(){
  const mobile=innerWidth<600,owned=!!S.sites[S.sel.id];
  const end={center:[S.sel.lon,S.sel.lat-(owned?0:1)],zoom:owned?5.45:mobile?3.6:4.6};
  const direct=owned||reducedMotion.matches;
  map=new maplibregl.Map({container:"map",style:buildStyle(),fadeDuration:NO_GPU?0:300,center:direct?end.center:[S.sel.lon-70,S.sel.lat-10],zoom:direct?end.zoom:0.9,
    minZoom:0.6,maxZoom:16,renderWorldCopies:true,attributionControl:{compact:true},pixelRatio:flatRatio(gfx()),dragRotate:false,pitchWithRotate:false,touchPitch:false,maxPitch:0,clickTolerance:8,
    canvasContextAttributes:{antialias:gfx().msaa>1}});
  map.touchZoomRotate.disableRotation();
  // klavye: MapLibre'nin kendi ok tuşu kullanımı kapalı, ortak klavye denetimi (initMapKeys) kullanılır
  map.keyboard.disable();map.getCanvas().setAttribute("tabindex","-1");
  // Yerel çizim her yakınlaştırmada çalışır, DEM kesintisi zoom'u sınırlamaz.
  map.on("error",e=>{if(e.sourceId==="omt"&&!vectorOk)useFallback(true);});
  // başarılı yükleme TileJSON'dan katman listesi gelmesiyle anlaşılır (başarısız yüklemede de "loaded" olur)
  map.on("sourcedata",e=>{if(e.sourceId==="omt"&&!vectorOk&&e.sourceDataType==="metadata"&&map.getSource("omt").vectorLayerIds){vectorOk=true;useFallback(false);}});
  // Dış sunuculardan gelen tüm karoları beklemek, bağlantı yavaşken
  // oyuncunun kendi sahasını da geciktirir. Yerel katmanlar için stil yeterli.
  await new Promise(r=>map.once("style.load",r));
  // atıf kutusu kapalı başlasın (dar ekranda haritanın altını kapatmasın); ⓘ ile açılır
  // (kaynaklar değiştikçe kendiliğinden yeniden açılır; kullanıcı ⓘ'ye basmadıkça kapalı tutulur)
  const att=document.querySelector("#map .maplibregl-ctrl-attrib");
  if(att){let userAt=0;att.addEventListener("click",()=>userAt=Date.now(),true);
    const close=()=>{if(Date.now()-userAt>600&&(att.hasAttribute("open")||att.classList.contains("maplibregl-compact-show"))){att.removeAttribute("open");att.classList.remove("maplibregl-compact-show");}};
    new MutationObserver(close).observe(att,{attributes:true,attributeFilter:["class","open"]});close();}
  // vektör kaynağı birkaç saniyede gelmezse yerel adlarla devam et
  if(ONLINE)setTimeout(()=>{if(!vectorOk)useFallback(true);},8000);
  addNight();addLights(map);addPotential();addGameLayers();
  initExplore(map,goTo);
  updatePlantMarker=initPlantMarker(map,FAC_Z,selectSite);
  initCityMarkers(map);
  let illustrated=false;
  map.on("zoomend",()=>{
    const visible=map.getZoom()>=4&&map.getZoom()<FAC_Z;
    if(visible!==illustrated){illustrated=visible;drawMap();}
  });
  illustrated=map.getZoom()>=4&&map.getZoom()<FAC_Z;
  initWeatherLayer(map);pulseLoop();map.on("zoomend",syncFacilities);map.on("zoom",rescaleFacilities);
  map.on("click",onClick);
  // gerçek santraller: görünen ülkelerin dosyaları görünüme göre yüklenir
  const realView=()=>{const b=map.getBounds(),c=map.getCenter();setRealView({w:b.getWest(),s:b.getSouth(),e:b.getEast(),n:b.getNorth(),z:map.getZoom(),lat:c.lat,lon:c.lng});};
  map.on("moveend",realView);realView();
  ["rivals","sites","realpl"].forEach(l=>{map.on("mouseenter",l,()=>map.getCanvas().style.cursor="pointer");map.on("mouseleave",l,()=>map.getCanvas().style.cursor="");});
  ready=true;onGfx(applyGfx);applyGfx(gfx());drawMap();setGameClock(S.hour);
  if(!direct)map.flyTo({...end,duration:4500,curve:1.6,essential:false});
  if(new URLSearchParams(location.search).has("fps"))fpsMeter();
  if(new URLSearchParams(location.search).has("perf"))import("./perfprobe.js").then(m=>m.probeFlatMap(map)); // ?perf=1: karo süreleri
  if(import.meta.env.DEV){window.__map=map;}
}

// ?fps: köşede saniyedeki kare sayısı (harita yalnızca değişince çizildiği için hareket ederken anlamlıdır)
function fpsMeter(){
  const el=document.createElement("div");el.className="fpsmeter";document.getElementById("mapwrap").appendChild(el);
  let n=0,t0=performance.now();map.on("render",()=>n++);
  setInterval(()=>{const now=performance.now();el.textContent=T(`${Math.round(n*1000/(now-t0))} kare/sn`,`${Math.round(n*1000/(now-t0))} fps`);n=0;t0=now;},1000);
}

// Kaynağı yalnızca içeriği değiştiyse yaz: her yazma etiket yerleşimini ve soluklaşma animasyonunu yeniden başlatıp haritayı
// çizdiriyor (rakipler, seçim ve saha sınırı çoğu saat aynı)
const srcJSON={};
function setSrc(id,data){const j=JSON.stringify(data);if(srcJSON[id]===j)return;srcJSON[id]=j;map.getSource(id).setData(data);}
// Sahaları, rakipleri ve seçimi haritaya yansıt
export function drawMap(){
  if(globeOpen&&globe)globe.drawGlobe();
  if(cvOpen&&cv)cv.update();
  renderMySites(focusSite);
  if(!ready)return;
  if(mk){mk.draw();return;}
  const covered=updatePlantMarker?.();
  let live=false;
  setSrc("sites",fc(Object.entries(S.sites).filter(([id])=>id!==covered).map(([id,o])=>{
    const mix=techMix(id),top=mix[0],sec=secondOf(mix),mw=siteMW(id),st=plantStatus(id);
    const on=mw&&isLive(st)?1:0;if(on)live=true;
    const col=top?cssv(TECH[top.k].c):"#FFFFFF",c2=sec?cssv(TECH[sec.k].c):"",u=unitsOf(id);
    return pt(o.lon,o.lat,{id,col,op:top?1:0.3,st:STATUS[o.permit]||"#FFFFFF",gi:`g-${glyphOf(top&&top.k)}-${top?inkOn(col):"w"}`,cap:mw,
      c2,g2:sec?`g-${glyphOf(sec.k)}-${inkOn(c2)}`:"",
      pw:powerText(id),ut:u.tot?`${u.run}/${u.tot}`:"",nm:shortName(o),on,lv:liveText(id)+battText(st.batt)});})));
  anyLive=live;
  setSrc("rivals",fc(rivalSites().map(({r,s})=>pt(s.lon,s.lat,{r:r.id,c:r.c,build:s.build>0,t:`${r.sh} ${s.mw} MW${s.build>0?T(" (inşaat)"," (under construction)"):""}`}))));
  setSrc("sel",fc(covered?[]:[pt(S.sel.lon,S.sel.lat,{})]));
  const bf=[];
  Object.entries(S.sites).forEach(([id,o])=>{const f=facs.get(id);bndFeatures(bf,o,bndOf(f&&f.img),"rgba(255,255,255,.85)",occText(capMW(id),siteCap(o)));});
  rivalSites().forEach(({r,s})=>bndFeatures(bf,s,bndOf(null),r.c,`${r.sh} • ${occText(s.mw)}${s.build>0?T(" • inşaat"," • under construction"):""}`));
  setSrc("bnd",fc(bf));
  syncFacilities();
  for(const [id,f] of facs)if(f.spin)spinRotors(f.spin,plantStatus(id)); // pervane hızı saatlik üretime göre
  // karla kaplı saha: tesis görüntüsü soluk ve açık (yalnızca değişince boyama özelliği yazılır; wxfx.js)
  for(const [id,f] of facs){const o=S.sites[id],L="fac-"+id;if(!o||!map.getLayer(L))continue;const sn=fxOf(o).snowy;if(f.snow===sn)continue;f.snow=sn;
    map.setPaintProperty(L,"raster-saturation",sn?-0.6:0);map.setPaintProperty(L,"raster-brightness-min",sn?0.35:0);}
}

// saha sınırı dikdörtgeni (metre kapsamı → derece) ve sol üst köşesinde doluluk yazısı
function bndFeatures(out,o,[e0,e1,n0,n1],c,t){
  const ky=111320,kx=ky*Math.cos(o.lat*Math.PI/180),P=(e,n)=>[o.lon+e/kx,o.lat+n/ky];
  out.push({type:"Feature",properties:{c},geometry:{type:"Polygon",coordinates:[[P(e0,n0),P(e1,n0),P(e1,n1),P(e0,n1),P(e0,n0)]]}},
    {type:"Feature",properties:{c,t},geometry:{type:"Point",coordinates:P(e0,n1)}});
}

// --- 3D pencere ---
const box3d=()=>document.getElementById("map3d");
// Yazılımla çizen tarayıcıda (NO_GPU) önce hafif yakın görünüm açılır (closeview.js); Cesium yalnızca oradaki
// "Tam 3D" düğmesiyle (full) açılır. ?gl3d=1 bu ayrımı atlar.
let cv=null,cvOpen=false;
const FULL_Q=new URLSearchParams(location.search).has("gl3d");
async function open3D(id,mode,full=false){
  const o=S.sites[id];if(!o)return;
  const b=box3d();b.hidden=false;document.body.classList.add("view3d");
  if(NO_GPU&&!full&&!FULL_Q){cvOpen=true;b.classList.add("light");cv=cv||await import("./closeview.js");
    cv.openClose(b,id,i=>{cvOpen=false;b.classList.remove("light");open3D(i,mode,true);});b.querySelector(".close3d").focus({preventScroll:true});return;}
  globeOpen=true;
  if(!globe){b.classList.add("loading");globe=await import("./globe3d.js");await globe.initGlobe(b.querySelector(".map3d-view"));b.classList.remove("loading");}
  globe.pauseGlobe(false);globe.drawGlobe();globe.setGlobeClock(S.hour);
  if(mode==="orbit")globe.orbitSite(id);else globe.flyToSite(id);
  b.querySelector(".close3d").focus({preventScroll:true});
}
export function close3D(){const b=box3d();if(!b||b.hidden)return;b.hidden=true;globeOpen=false;document.body.classList.remove("view3d");if(globe)globe.pauseGlobe(true);
  if(cvOpen){cvOpen=false;b.classList.remove("light");cv.close();}
  const o=S.sites[S.sel.id];if(o&&mk)mk.focus(o.lon,o.lat);
  if(map&&!mk){if(o)map.easeTo({center:[o.lon,o.lat],zoom:Math.max(map.getZoom(),9),duration:reducedMotion.matches?0:800});}}
export function flyToSite(id){open3D(id,"fly");}
export function orbitSite(id){open3D(id,"orbit");}
export function initMap3DUI(){
  const b=box3d();b.querySelector(".close3d").onclick=close3D;
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(globeOpen||cvOpen)&&!document.querySelector("dialog[open]"))close3D();});
}
