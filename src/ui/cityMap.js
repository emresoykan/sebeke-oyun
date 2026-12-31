// --- Oyuncunun kurduğu şehirler dünya haritasında: adı, nüfusu, elektrik alıp almadığı ve santral gücü.
// Yalnızca okur: şehir ayrı bir defterle çalışır, buradan şirkete para ya da enerji aktarılmaz (çifte gelir olmaz).
import "./cityMap.css";
import { T, num } from "../i18n.js";
import { atlas } from "../city/save.js";
const R=Math.PI/180,HOUSE='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 21V10l5-4 5 4v11M14 21V4h6v17M7 13h2M7 17h2M17 8h0M17 12h0M17 16h0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const mwText=v=>v<1&&v>0?`${num(v*1000,0)} kW`:`${num(v,1)} MW`;
export const cities=()=>Object.entries(atlas()).filter(([,c])=>c&&isFinite(c.lat)&&isFinite(c.lon)).map(([id,c])=>({id,...c,lit:c.want>0&&c.on>=c.want-.0005}));
export const cityLine=c=>`${T(`${num(c.pop,0)} kişi`,`${num(c.pop,0)} people`)}, ${mwText(c.mw)}`;
export function initCityMarkers(map){
  const box=document.createElement("div");box.className="city-pins";map.getContainer().append(box);let L=[];
  function place(){
    const z=map.getZoom(),c=map.getCenter(),put=[];
    for(const x of L){
      // kürenin arka yüzündeki şehir çizilmez
      const cos=Math.sin(c.lat*R)*Math.sin(x.lat*R)+Math.cos(c.lat*R)*Math.cos(x.lat*R)*Math.cos((x.lon-c.lng)*R);
      x.el.hidden=z<2.2||z<5&&cos<.25;if(x.el.hidden)continue;
      const p=map.project([x.lon+360*Math.round((c.lng-x.lon)/360),x.lat]);const mini=z<4.6,w=mini?x.w0:x.w1;x.el.classList.toggle("mini",mini);
      // yakın şehirler üst üste binerse sonraki yalnızca simgeyle görünür
      const ico=put.some(q=>Math.abs(q.x-p.x)<(q.w+w)/2+4&&Math.abs(q.y-p.y)<50);x.el.classList.toggle("ico",ico);put.push({x:p.x,y:p.y,w:ico?46:w});
      x.el.style.transform=`translate(${Math.round(p.x)}px,${Math.round(p.y)}px) translate(-50%,-100%)`;
    }
  }
  function sync(){
    box.replaceChildren();L=cities();
    for(const c of L){const b=document.createElement("button");b.type="button";b.className="city-pin"+(c.lit?" lit":"");b.dataset.city=c.id;b.setAttribute("aria-haspopup","dialog");
      b.setAttribute("aria-label",T(`${c.n} şehrin: ${cityLine(c)}, ${c.lit?"elektrik var":"elektrik eksik"}. Şehri aç`,`Your city ${c.n}: ${cityLine(c)}, ${c.lit?"power is on":"power is short"}. Open the city`));
      b.innerHTML=`${HOUSE}<span><b>${c.n}</b><small>${cityLine(c)}</small></span>`;c.el=b;box.append(b);b.classList.add("mini");c.w0=b.offsetWidth||110;b.classList.remove("mini");c.w1=b.offsetWidth||160;}
    place();
  }
  map.on("move",place);window.addEventListener("resize",place);window.addEventListener("wattlas:city",sync);sync();
}
