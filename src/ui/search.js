// --- Yer arama: şehir, ülke, eyalet, bölge, milli park veya "enlem, boylam" ---
// Çevrimdışı çalışır: oyunun kendi şehir, ülke ve eyalet listesinde (Natural Earth) arar. Türkçe adın yanında İngilizce ve
// yerel adlar da bulunur ("Munich" → Münih, "Texas" → Teksas, "Germany" → Almanya); bu adlar scripts/build_geo.py ile Natural
// Earth'ün NAME_EN ve NAME alanlarından üretilir. Türkçe karakterler eşleştirmede yok sayılır ("elazig" → Elâzığ). Şehir seçilince
// harita oraya gider ve nokta seçilir (panelde kaynak puanları); ülke ve eyalet seçilince yalnızca harita gider.
import { cityList, countryList } from "../world.js";
import { REGIONS } from "../data/regions.js";
import { PROTECTED } from "../data/protected.js";
import ADMIN1 from "../data/admin1.json";

const fold=s=>s.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ı/g,"i");
// kayıt: n ad, al başka adlar ("|" ile), t önem (0: ülke, Türkiye'deki yer, başkent, milyonluk şehir; 1: diğerleri), o eşitlikte sıra
const ent=(n,al,sub,lat,lon,zoom,sel,t,o)=>{const a=al?al.split("|"):[];return {n,sub,lat,lon,zoom,sel,t,o,al:a,f:[n,...a].map(fold)};};
let IDX=null;
function index(){
  if(IDX)return IDX;const cs=countryList(),nm=Object.fromEntries(cs.map(c=>[c.a3,c.n])),cl=cityList();
  IDX=[...cs.map(c=>ent(c.n,c.en,"Ülke",c.lat,c.lon,Math.max(2.5,Math.min(7,Math.log2(360/Math.max(c.span,1))+0.4)),false,0,0)),
    ...REGIONS.map(([n,lat,lon,zoom])=>ent(n,null,"Bölge",lat,lon,zoom,zoom>=9,0,0)),
    ...PROTECTED.map(([n,lat,lon])=>ent(n,null,"Milli park",lat,lon,8.5,false,1,0)),
    ...cl.map((c,i)=>ent(c[0],c[7],nm[c[1]]||c[1],c[2],c[3],8,true,c[1]==="TUR"||c[6]||c[4]>=1e6?0:1,1+i)),
    ...ADMIN1.map(([n,a3,lat,lon,zoom,al],i)=>ent(n,al,`${a3==="RUS"?"Bölge":"Eyalet"} · ${nm[a3]||a3}`,lat,lon,zoom,false,1,1+cl.length+i))];
  return IDX;
}
const COORD=/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
export function searchPlaces(q,max=8){
  const m=q.match(COORD);
  if(m){const lat=+m[1],lon=+m[2];if(Math.abs(lat)<=85&&Math.abs(lon)<=180)return [{n:`${lat}, ${lon}`,sub:"Koordinat",lat,lon,zoom:9,sel:true}];}
  const f=fold(q.trim());if(f.length<2)return [];
  const out=[];
  // her yerin en iyi eşleşen adı: tam, baştan, kelime başı, içinde (başka adlarda "içinde" sayılmaz: "ger" → Algeria değil); eşitse
  // Türkçe ad, o da yoksa kısa olan. Sıra: eşleşme; önem (ülke, Türkiye, başkent, milyonluk şehir önce); kısa ad ("kon" → Konya,
  // Konya Ovası'ndan önce); nüfus ("Sydney" → Avustralya'daki, Kanada'dakinden önce)
  for(const e of index()){let b=null;
    e.f.forEach((s,k)=>{const i=s.indexOf(f);if(i<0)return;const sc=s===f?0:i===0?1:s[i-1]===" "||s[i-1]==="-"?2:3;if(k&&sc>2)return;
      if(!b||sc<b[0]||sc===b[0]&&b[2]&&s.length<b[1])b=[sc,s.length,k];});
    if(b)out.push([b[0],e.t,b[1],e.o,e,b[2]]);}
  // başka adla bulunduysa o ad da gösterilir: "Münih (Munich)"
  return out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3]).slice(0,max).map(x=>x[5]?{...x[4],alt:x[4].al[x[5]-1]}:x[4]);
}

export function initSearch(go){
  const btn=document.getElementById("searchBtn"),box=document.getElementById("mapSearch"),inp=document.getElementById("searchIn"),ul=document.getElementById("searchRes");
  if(!btn||!box)return;let res=[],act=-1;
  const open=v=>{box.hidden=!v;btn.setAttribute("aria-expanded",String(v));if(v){inp.focus();inp.select();}else{ul.innerHTML="";inp.value="";res=[];}};
  const draw=()=>{ul.innerHTML=res.map((r,i)=>`<li role="option" id="sr${i}" aria-selected="${i===act}"><button data-i="${i}"><b></b><small></small></button></li>`).join("");
    ul.querySelectorAll("li").forEach((li,i)=>{li.querySelector("b").textContent=res[i].n+(res[i].alt?` (${res[i].alt})`:"");li.querySelector("small").textContent=res[i].sub;li.querySelector("button").onclick=()=>pick(i);});
    inp.setAttribute("aria-activedescendant",act>=0?`sr${act}`:"");
    if(inp.value.trim().length>=2&&!res.length)ul.innerHTML=`<li class="none">Sonuç yok. Şehir, ülke, bölge ya da "38.5, 32.4" gibi koordinat yaz.</li>`;};
  const pick=i=>{const r=res[i];if(!r)return;open(false);go(r);};
  btn.onclick=()=>open(box.hidden);
  inp.oninput=()=>{res=searchPlaces(inp.value);act=res.length?0:-1;draw();};
  inp.onkeydown=e=>{
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!res.length)return;act=(act+(e.key==="ArrowDown"?1:-1)+res.length)%res.length;draw();}
    else if(e.key==="Enter"){e.preventDefault();pick(act>=0?act:0);}
    else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();open(false);btn.focus();}
  };
  document.addEventListener("keydown",e=>{if(e.key==="/"&&!e.target.closest("input,textarea,select,[contenteditable]")&&!document.querySelector("dialog[open]")){e.preventDefault();open(true);}});
}
