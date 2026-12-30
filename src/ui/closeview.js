// --- Hafif yakın görünüm: ekran kartı kullanmayan (yazılımla çizen) tarayıcıda "3D yakından bak" yerine ---
// Cesium yazılımla çizimde saniyede ~1,5 kare çizer ve her karede arayüzü 1 sn'den fazla dondurur (ölçüm: SwiftShader,
// 1366×768, 20 MW saha: 12 sn'de 18 uzun görev, en uzunu 1,2 sn). Bu görünüm sahanın three.js ile bir kez çizilen
// kuşbakışı görüntüsünü (siteimage.js, haritadakiyle aynı) büyük gösterir; pervaneler rüzgâr üretimine göre döner
// (rotors.js), canlı üretim, batarya ve santral durumu yazar, gece görüntü kararır. Sahanın havası (yağmur, kar, fırtınada
// şimşek), mevsime göre zemin rengi ve karla örtülü saha CSS katmanıyla gösterilir (wxfx.js; yalnızca transform ve
// opacity canlandırılır, ana iş parçacığını yormaz). "Tam 3D" düğmesi Cesium'u yine açar.
import { T } from "../i18n.js";
import { S } from "../state.js";
import { TECH } from "../config.js";
import { placeName } from "../world.js";
import { shape } from "../utils.js";
import { plantStatus, statusText } from "../plantstatus.js";
import { wxLabel } from "../weather.js";
import { liveText, battHtml } from "./sitelive.js";
import { addRotors, spinRotors } from "./rotors.js";
import { fxOf } from "./wxfx.js";
import { gfxKey } from "./quality.js";

let el=null,cur=null,spin=[],nat=null,onFull=null,ro=null;
const LOADING=()=>T("Saha görüntüsü hazırlanıyor…","Preparing the site image…");

function build(box){
  el=document.createElement("div");el.className="cv";el.hidden=true;
  el.innerHTML=`<div class="cvstage"><div class="cvpic"><img alt=""><div class="mk-rot"></div></div><div class="cvzoom" role="group" aria-label="${T("Yakınlaştırma","Zoom")}"><button type="button" data-z="in" aria-label="${T("Yakınlaştır","Zoom in")}" title="${T("Yakınlaştır (tekerlek ya da iki parmak)","Zoom in (wheel or two fingers)")}">+</button><button type="button" data-z="out" aria-label="${T("Uzaklaştır","Zoom out")}">−</button><button type="button" data-z="0" aria-label="${T("Sığdır","Fit")}" title="${T("Sığdır (çift tık)","Fit (double-click)")}">⤢</button></div><div class="cvfx" aria-hidden="true"><i class="cvp"></i><i class="cvflash"></i></div><div class="cvload">${LOADING()}</div></div>
    <div class="cvinfo"><b class="cvt"></b><div class="cvlive" aria-live="polite"></div><div class="cvst"></div>
    <p class="cvnote">${T("Bu tarayıcı ekran kartını kullanmıyor (yazılımla çizim). Tam 3D görünüm bu cihazda arayüzü saniyelerce dondurur; burada sahanın hafif görünümü var.","This browser is not using the graphics card (software rendering). The full 3D view would freeze the interface for seconds on this device; here is a lightweight view of the site.")}</p>
    <button type="button" class="cvfull">${T("Tam 3D görünümü yine de aç","Open the full 3D view anyway")}</button></div>`;
  box.appendChild(el);
  el.querySelector(".cvfull").onclick=()=>{const f=onFull,id=cur;close();if(f)f(id);};
  ro=new ResizeObserver(fit);ro.observe(el.querySelector(".cvstage"));
  initZoom(el.querySelector(".cvstage"));
}
// --- Yakınlaştırma: tekerlek, iki parmak, sürükleme, çift tık ve düğmeler. Görüntü (pervaneleriyle) CSS transform ile
// büyür; tam çözünürlüklü görüntü zaten yüklü olduğu için yakınlaşınca ayrıntı seçilir. Yağış katmanı ölçeklenmez.
const ZMAX=6;let Z={z:1,x:0,y:0};
function applyZ(){const pic=el&&el.querySelector(".cvpic");if(!pic)return;const w=pic.offsetWidth,h=pic.offsetHeight,
    mx=Math.max(0,w*(Z.z-1)/2),my=Math.max(0,h*(Z.z-1)/2);Z.x=Math.max(-mx,Math.min(mx,Z.x));Z.y=Math.max(-my,Math.min(my,Z.y));
  pic.style.transform=Z.z===1?"":`translate(${Z.x}px,${Z.y}px) scale(${Z.z})`;el.classList.toggle("zoomed",Z.z>1.01);}
// p: sahne merkezine göre nokta; nokta ekranda yerinde kalacak şekilde yakınlaştır
function zoomAt(z,px=0,py=0){z=Math.max(1,Math.min(ZMAX,z));const k=z/Z.z;Z.x=px-(px-Z.x)*k;Z.y=py-(py-Z.y)*k;Z.z=z;applyZ();}
export const resetZoom=()=>{Z={z:1,x:0,y:0};applyZ();};
function initZoom(sg){
  const rel=e=>{const r=sg.getBoundingClientRect();return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2];};
  sg.addEventListener("wheel",e=>{if(!nat)return;e.preventDefault();const [x,y]=rel(e);zoomAt(Z.z*Math.exp(-e.deltaY*.0015),x,y);},{passive:false});
  sg.addEventListener("dblclick",e=>{if(e.target.closest("button"))return;const [x,y]=rel(e);if(Z.z>1.01)resetZoom();else zoomAt(2.5,x,y);});
  const P=new Map();let last=null;
  sg.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;P.set(e.pointerId,rel(e));sg.setPointerCapture(e.pointerId);last=null;});
  sg.addEventListener("pointermove",e=>{if(!P.has(e.pointerId))return;const prev=P.get(e.pointerId),cur=rel(e);P.set(e.pointerId,cur);
    if(P.size===1){if(Z.z>1){Z.x+=cur[0]-prev[0];Z.y+=cur[1]-prev[1];applyZ();}return;}
    const [a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    if(last){Z.x+=m[0]-last.m[0];Z.y+=m[1]-last.m[1];zoomAt(Z.z*d/last.d,m[0],m[1]);}last={d,m};});
  const up=e=>{P.delete(e.pointerId);last=null;};sg.addEventListener("pointerup",up);sg.addEventListener("pointercancel",up);
  sg.querySelector(".cvzoom").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.z==="in")zoomAt(Z.z*1.6);else if(b.dataset.z==="out")zoomAt(Z.z/1.6);else resetZoom();});
}
// görüntü sahneye sığdırılır (en-boy oranı korunur; pervaneler yüzdeyle konumlandığı için birlikte ölçeklenir)
function fit(){
  if(!el||!nat)return;const sg=el.querySelector(".cvstage"),cs=getComputedStyle(sg),
    w=sg.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),h=sg.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom),
    k=Math.max(0.05,Math.min(w/nat[0],h/nat[1]));
  Object.assign(el.querySelector(".cvpic").style,{width:Math.floor(nat[0]*k)+"px",height:Math.floor(nat[1]*k)+"px"});applyZ();
}

export const closeOpen=()=>!!cur;
// id: saha; full(id): Cesium görünümünü açar
export async function openClose(box,id,full){
  if(!el)build(box);cur=id;onFull=full;nat=null;el.hidden=false;
  const pic=el.querySelector(".cvpic"),img=pic.querySelector("img"),rot=pic.querySelector(".mk-rot");
  Z={z:1,x:0,y:0};pic.style.transform="";el.classList.remove("zoomed");
  // yükleme yazısı her açılışta sıfırlanır (santralsiz sahadan sonra "santral yok" yazısı kalmasın)
  const ld=el.querySelector(".cvload");ld.textContent=LOADING();ld.hidden=false;
  pic.style.visibility="hidden";rot.innerHTML="";spin=[];update();
  const F=await import("./siteimage.js"),im=await F.siteImage(id,true);
  if(cur!==id)return;ld.hidden=true;
  if(!im){ld.hidden=false;ld.textContent=T("Bu sahada henüz santral yok.","No plants on this site yet.");return;}
  img.src=im.lods[0].url;await img.decode().catch(()=>{});if(cur!==id)return;
  nat=[img.naturalWidth||1,img.naturalHeight||1];fit();spin=addRotors(rot,im.hubs);pic.style.visibility="";update();
}
// her oyun saatinde (map.js drawMap): canlı üretim, batarya, durum, pervane hızı ve gece karartması
export function update(){
  if(!el||!cur)return;const o=S.sites[cur];if(!o){close();return;}
  const ps=S.plants.filter(p=>p.t===cur),st=plantStatus(cur),night=shape(Math.min(S.hour,23))===0;
  const kinds=[...new Set(ps.map(p=>p.k))].map(k=>`${TECH[k].n} ${ps.filter(p=>p.k===k).reduce((a,p)=>a+p.mw,0)} MW`).join(" + ");
  el.querySelector(".cvt").textContent=`${placeName(o)}${kinds?" • "+kinds:""}`;
  const w=st.wx?wxLabel(st.wx,night):null,lv=liveText(cur);
  el.querySelector(".cvlive").innerHTML=`${w?`<span>${w.i} ${w.t} • ${T("rüzgâr","wind")} ${st.wx.hub.toFixed(0)} m/s • ${String(S.hour%24).padStart(2,"0")}:00</span>`:""}${lv?`<span>${lv}</span>`:""}${battHtml(st.batt)}`;
  el.querySelector(".cvst").textContent=statusText(plantStatus(cur));
  el.querySelector(".cvpic").classList.toggle("night",night);
  // hava ve mevsim: yalnızca değişince öznitelik yazılır (stil yeniden hesabı saatte bir)
  el.classList.toggle("low-fx",gfxKey()==="low");
  const fx=fxOf(o,st.wx||undefined);
  if(fx.kind)el.dataset.wx=fx.kind;else delete el.dataset.wx;
  el.dataset.season=fx.season;el.classList.toggle("snowy",fx.snowy);el.style.setProperty("--fxo",fx.amt.toFixed(2));
  spinRotors(spin,st);
}
export function close(){if(!el)return;el.hidden=true;cur=null;spin=[];el.querySelector(".mk-rot").innerHTML="";}
