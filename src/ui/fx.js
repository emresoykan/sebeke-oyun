// --- Geri bildirim: bildirim balonları, kutlama, gün sonu kazancı ve isteğe bağlı ses ---
import { fmt$ } from "../utils.js";
import { T } from "../i18n.js";

const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const SOUND_KEY="sebeke-sound";
let soundOn=(()=>{try{return localStorage.getItem(SOUND_KEY)==="1";}catch(e){return false;}})();
let ctx=null;

// Balonlar "popover" olarak üst katmanda gösterilir; böylece açık bir pencerenin (olay kartı) üstünde de görünür
// Balonlar haritanın üst kenarına yerleşir: başlığı, nakdi, görev kartını ve paneli kapatmaz.
// Mobilde ortada, masaüstünde haritanın sağ üstünde (sol üstte harita düğmeleri var).
const mobile=matchMedia("(max-width:899.98px)");
// Mobilde alttaki kartın hedef üst kenarı (geçiş animasyonu sürerken ölçmek yerine durumdan hesaplanır; style.css ile aynı ölçüler)
function sheetTop(){const sd=document.getElementById("side");if(!sd)return innerHeight;const st=sd.dataset.state;
  return st==="full"?70:st==="half"?innerHeight-Math.min(innerHeight*0.46,480):innerHeight-84;}
function place(el){
  const mw=document.getElementById("mapwrap");if(!mw)return;const r=mw.getBoundingClientRect();if(!r.width)return;
  // mobilde kart tam açıkken harita görünmez: balonlar en üstte, başlığın üzerinde kısa süre görünür (paneli kapatmaz)
  if(mobile.matches&&document.getElementById("side")?.dataset.state==="full"){
    Object.assign(el.style,{top:"8px",left:"8px",width:(innerWidth-16)+"px",bottom:"auto",transform:"none"});return;}
  const w=Math.min(mobile.matches?r.width-72:340,420),left=mobile.matches?r.left+(r.width-w)/2+28:r.right-w-12;
  // haritanın üstündeki kartların (mobilde rehber, açık arama kutusu ve sonuçları) altına inilir; yer kalmazsa
  // haritanın görünen alt kenarına yerleşir
  let top=r.top+10;
  const over=[mobile.matches&&mw.querySelector(".guide:not([hidden])"),mw.querySelector(".mapsearch:not([hidden])")].filter(Boolean);
  over.forEach(o=>{if(!mobile.matches&&o.classList.contains("mapsearch")&&o.getBoundingClientRect().right<left)return;top=Math.max(top,o.getBoundingClientRect().bottom+6);});
  const bot=Math.min(r.bottom,mobile.matches?sheetTop():r.bottom);
  if(top>bot-70)top=Math.max(r.top+10,bot-70-(mobile.matches?0:60));
  Object.assign(el.style,{top:Math.max(8,top)+"px",left:left+"px",width:w+"px",bottom:"auto",transform:"none"});
}
// kart açılıp kapanınca ekrandaki balonlar yeniden yerleşir
window.addEventListener("sebeke:sheet",()=>{const el=document.getElementById("toasts");if(el&&el.children.length)place(el);});
function box(){let el=document.getElementById("toasts");if(!el){el=document.createElement("div");el.id="toasts";el.setAttribute("aria-live","polite");el.popover="manual";document.body.appendChild(el);
    // harita alanı boyut değiştirince (panel genişleyince, pencere boyutu) balonlar yeniden yerleşir
    const mw=document.getElementById("mapwrap");if(mw&&window.ResizeObserver)new ResizeObserver(()=>{if(el.children.length)place(el);}).observe(mw);}
  if(el.showPopover){try{if(el.matches(":popover-open"))el.hidePopover();el.showPopover();}catch(e){}}place(el);return el;}

export function toast(title,sub="",kind=""){
  const el=document.createElement("div");el.className=`toast ${kind}`;
  el.innerHTML=`<b></b>${sub?"<span></span>":""}`;el.querySelector("b").textContent=title;if(sub)el.querySelector("span").textContent=sub;
  // Açılışın kendi sonuç kartları var. Eski bildirimler pencere
  // kapandığında haritanın üstünde tekrar görünmesin.
  if(document.querySelector("#profileDlg.launch[open]")&&!kind.includes("save-error"))return el;
  const b=box();b.appendChild(el);while(b.children.length>(mobile.matches?1:2))b.firstChild.remove();
  setTimeout(()=>{el.classList.add("out");setTimeout(()=>el.remove(),400);},kind==="win"?4200:3200);
  return el;
}

// Görev ve rozet: parlayan balon, küçük konfeti patlaması ve ses
export function celebrate(title,sub){
  const el=toast(title,sub,"win");sfx("win");
  if(reduced.matches)return;
  const cols=["#F2B42C","#5AA2E0","#3CC495","#A58BEA","#F06A7D"];
  for(let i=0;i<18;i++){const p=document.createElement("i");p.className="confetti";const a=Math.random()*Math.PI*2,r=40+Math.random()*60;
    p.style.cssText=`--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r-30}px;background:${cols[i%cols.length]};animation-delay:${Math.random()*80}ms`;el.appendChild(p);}
}

// Gün sonu: kazanç balonu ve nakit göstergesinde renkli vuruş
export function dayFx(L){
  if(!L)return;
  const cash=L.cash?.delta??L.net,pos=cash>=0;
  // henüz gelir/gider yokken her gün "Net +0 $" balonu çıkmasın
  if(Math.abs(cash)>=1 || Math.abs(L.net)>=1)toast(T(`Gün ${L.dayNo} kapandı`,`Day ${L.dayNo} closed`),`${T("Nakit","Cash")} ${pos?"+":""}${fmt$(cash)} · ${T("Faaliyet","Operating")} ${fmt$(L.net)}`,pos?"pos":"neg");
  const c=document.getElementById("cash");if(c){c.classList.remove("flash-pos","flash-neg");void c.offsetWidth;c.classList.add(pos?"flash-pos":"flash-neg");}
  if(pos&&L.net>0)sfx("coin");
}

// Kısa sesler Web Audio ile üretilir (dosya yok); varsayılan kapalı
export function sfx(type){
  if(!soundOn)return;
  try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
    const seq={coin:[[880,.06],[1320,.12]],win:[[660,.08],[880,.08],[1320,.2]],build:[[220,.08],[330,.1]],event:[[440,.12],[392,.18]]}[type]||[[600,.08]];
    let t=ctx.currentTime;seq.forEach(([f,d])=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="triangle";o.frequency.value=f;
      g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.12,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
      o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+d+0.02);t+=d*0.8;});
  }catch(e){}
}
export const isSoundOn=()=>soundOn;
export function initSound(btn){
  const lbl=()=>{btn.textContent=soundOn?T("Ses: açık","Sound: on"):T("Ses: kapalı","Sound: off");btn.setAttribute("aria-pressed",soundOn);};
  lbl();btn.onclick=()=>{soundOn=!soundOn;try{localStorage.setItem(SOUND_KEY,soundOn?"1":"0");}catch(e){}lbl();sfx("coin");window.dispatchEvent(new CustomEvent("sebeke:sound"));};
}
