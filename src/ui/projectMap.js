// Çizim, oyunun Natural Earth sınırlarını ve şehir koordinatlarını kullanır.
import countries from "../data/countries.json";
import cities from "../data/cities.json";
import { T } from "../i18n.js";

export const windPlant=`<svg class="flag" aria-hidden="true" viewBox="0 0 80 72"><defs><g id="turbine">
<path d="M-3 45L0 0l3 45Z" fill="#f3fcf6" stroke="#204f56" stroke-width="1.8"/>
<g class="spinner" fill="#f7fff8" stroke="#1b5161" stroke-linejoin="round" stroke-width="1.5">
<path id="blade" d="M0 0l-3-7 3-21 3 20Z"/><use href="#blade" transform="rotate(120)"/><use href="#blade" transform="rotate(240)"/></g><circle r="4" fill="#ffc861" stroke="#124456" stroke-width="2"/></g></defs>
<ellipse cx="39" cy="65" rx="33" ry="5" fill="#164b49" opacity=".35"/>
<use href="#turbine" transform="translate(58 39) scale(.55)"/><use href="#turbine" transform="translate(28 27) scale(.9)"/></svg>`;
export const solarPlant=`<svg class="flag" aria-hidden="true" viewBox="0 0 90 68">
<path class="plant-moon" d="M64 2A16 16 0 1 0 79 22 18 18 0 0 1 64 2Z" fill="#fff9e3"/>
<circle class="plant-sun" cx="58" cy="19" r="15" fill="#ffcc50" stroke="#fff0a9" stroke-width="3"/>
<ellipse cx="44" cy="61" rx="39" ry="6" fill="#164b49" opacity=".3"/>
<path d="M26 55v7m39-7v7" stroke="#103c4a" stroke-width="6"/>
<path d="M4 56l13-32h56l13 32Z" fill="#23588b" stroke="#173e4a" stroke-width="4" stroke-linejoin="round"/>
<path d="M4 55l13-32h56l13 32ZM30 24l-7 31m22-31v31m15-31 7 31M12 39h66" fill="none" stroke="#cce8ff" stroke-width="1.8"/></svg>`;

const project=([x,y])=>[Math.round((x-24)*43.4),Math.round((43.85-y)*55.1)];
const hills=[[275,335],[290,341],[318,348],[482,311],[498,303],[523,300],[765,140],[797,140],[734,123],[674,218],[697,227],[584,142],[569,128],[413,116],[433,108],[454,120],[367,137],[351,131],[620,320],[833,202],[846,190],[390,339],[409,332],[301,170]];
const trees=[[183,194],[179,208],[153,286],[236,200],[252,190],[268,199],[330,164],[297,359],[310,351],[324,361],[543,169],[559,161],[589,315],[600,321],[716,287],[808,214],[825,222],[882,185],[433,159],[451,151],[645,139]];

function scatter(id,points,scale){
  return points.map((p,i)=>`<use href="#${id}" transform="translate(${p}) scale(${scale+i%4*.1})"/>`).join("");
}
export function projectMap(){
  const polygons=countries.features.find(f=>f.properties.a3==="TUR").geometry.coordinates;
  const outline=polygons.map(poly=>poly.map(ring=>"M"+ring.map(project).join("L")+"Z").join("")).join("");
  const contours=Array.from({length:23},(_,i)=>
    `<path transform="translate(0 ${17*i})" d="M90 -81Q266 88 338 9T545 -4T670 -14T796 -2T930 -4"/>`).join("");
  const scenery=scatter("hill",hills,1)+scatter("trees",trees,.8);
  const lights=cities.filter(c=>c[1]==="TUR").map(([,,lat,lon,pop])=>{
    const [x,y]=project([lon,lat]),r=pop>500000?4:2;
    return `<circle cx="${x}" cy="${y}" r="${r*2.8}" opacity=".2"/><circle cx="${x}" cy="${y}" r="${r}"/>`;
  }).join("");
  return `<section class="landscape" aria-label="${T("Türkiye haritası","Map of Türkiye")}">
<div class="place"><i></i><span id="date"></span></div>
<div class="north">${T("K","N")}<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M12 1L2 25l10-7 10 7Z" fill="#d0e5df"/><path d="M12 1V18L22 25Z" fill="#7baaaa"/></svg></div>
<div class="geo">
<svg class="map" viewBox="0 0 1000 488" aria-label="${T("Türkiye, şematik harita","Illustrated map of Türkiye")}" role="img">
<defs>
<linearGradient id="land" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#74b78f"/><stop offset=".65" stop-color="#b4cf8b"/><stop offset="1" stop-color="#d3d594"/></linearGradient>
<path id="turkiye" d="${outline}" stroke-linejoin="round"/>
<clipPath id="inside"><use href="#turkiye"/></clipPath>
<g id="hill"><path d="M0 16L16 0l16 16Z" fill="#317963" opacity=".57"/><path d="M16 0l16 16H17Z" fill="#649673"/><path d="M8 8l8-8 7 7-6-1-4 3Z" fill="#f9f9d7" opacity=".8"/></g>
<g id="trees"><path fill="#308769" d="M0 20L6 6l6 14H0m10 0L18 1l8 19Z"/><path d="M18 1l8 19h-8Z" fill="#23654d"/></g>
<g id="waves" fill="none" stroke="#a2e4cd" opacity=".24" stroke-width="2"><path d="M0 1q7 6 14 0 7 6 14 0 7 6 14 0M8 9q7 6 14 0 7 6 14 0"/></g>
</defs>
<g font-family="system-ui,sans-serif" font-weight="600" letter-spacing="7" fill="#98d8d3" font-size="16" text-anchor="middle"><text x="475" y="37">${T("KARADENİZ","BLACK SEA")}</text><text x="335" y="463">${T("AKDENİZ","MEDITERRANEAN")}</text></g>
<use href="#waves" x="287" y="37"/><use href="#waves" x="688" y="29"/><use href="#waves" x="139" y="408"/><use href="#waves" x="507" y="426"/><use href="#waves" x="19" y="220"/>
<g class="terrain"><use href="#turkiye" stroke="#95f5da" stroke-width="41" fill="none" opacity=".08"/>
<use href="#turkiye" stroke="#84dfcc" stroke-width="22" fill="none" opacity=".19"/>
<use href="#turkiye" fill="#407466" stroke="#144f45" stroke-width="3" y="11"/>
<use href="#turkiye" fill="#5f9972" y="7"/>
<use href="#turkiye" fill="url(#land)" stroke="#def0bd" stroke-width="3"/>
<g clip-path="url(#inside)">
<path fill="#5aab82" opacity=".7" d="M165 180Q246 192 339 156T511 129T642 170T849 137T912 61V27H100Z"/>
<path fill="#f2db8a" opacity=".65" d="M162 350L312 262L434 235L553 257L603 323L798 292L916 360L992 427H382Z"/>
<path fill="#89ad6a" opacity=".56" d="M192 352L302 303L434 332L527 287L616 328L807 242L917 302L950 434H192Z"/>
<path fill="#d8df9c" opacity=".7" d="M446 210L561 195L686 239L743 185L927 148L900 263L730 266L629 315Z"/>
<g fill="none" stroke="#f4f9c0" opacity=".34" stroke-width="1.6">${contours}</g>
<g fill="none" stroke="#308a81" opacity=".76" stroke-linecap="round"><path stroke-width="4" d="M482 99q-26 4-8 49t64 34q70-21 57 30t-63 37"/><path stroke-width="3" d="M732 367q-44-31-44-71t54-48q35-18 13-38t34-32"/><path d="M395 235l13-6 16 31-8 7Z M805 251l26-14 24 3-11 17-34 5Z" fill="#4eaaa1"/></g>
${scenery}
</g>
<g font-family="system-ui,sans-serif" fill="#275649" font-size="16" font-weight="650" text-anchor="middle">

<circle cx="657" cy="277" r="4"/><text x="657" y="265">Malatya</text>
<circle cx="745" cy="188" r="4"/><text x="745" y="176">Erzurum</text>
</g></g>
<g class="lights">${lights}</g>
<g class="clouds" fill="#f3fff9" opacity=".59">
  <path id="puff" d="M0 24a13 13 0 0 1 17-12 18 18 0 0 1 34 2 13 13 0 0 1 18 10Z" transform="translate(562 64)"/>
  <use href="#puff" transform="translate(280 211) scale(.78)"/>
  <use href="#puff" transform="translate(-117 323) scale(.68)"/>
</g>
</svg>
<button class="pin" id="wind" aria-pressed="false" data-choice="res" aria-label="${T("Balıkesir, rüzgâr","Balıkesir, wind")}">
<b>Balıkesir</b>${windPlant}<i></i></button>
<button class="pin" id="sun" data-choice="ges" aria-pressed="true" aria-label="${T("Konya, güneş","Konya, solar")}">
<b>Konya</b>${solarPlant}<i></i></button>
</div>
<div class="caption">${T("Harita verisi","Map data")} · Natural Earth</div>
</section>`;
}
