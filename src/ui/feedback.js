// --- Pilot geri bildirim formu ---
// Anonim: ad, e-posta veya şirket sorulmaz; serbest metinde e-posta ya da telefon numarası görünürse gönderim durdurulur.
// İsteğe bağlı olarak oyunun özeti (oyun günü, santral sayısı ve türleri, piyasalar, cihaz tipi) eklenir; profil adı eklenmez.
// Firebase yapılandırıldıysa yanıt feedback/{anonim uid} belgesine yazılır (yalnızca proje sahibi konsoldan okur);
// yoksa ya da gönderim başarısız olursa yanıt kopyalanır veya dosya olarak indirilir.
import { LOC, T } from "../i18n.js";
import { S } from "../state.js";
import { TECH } from "../config.js";
import { fbSetup } from "../league.js";
import { toast } from "./fx.js";

const KEY="sebeke-feedback-v1", PILOT="sebeke-pilot-v1", V=1, TMAX=600;
const ASK_MS=15*60000, ASK_DAY=8; // pilot daveti: 15 dakika ya da 8 oyun günü sonra form bir kez açılır
// yalnızca etiketler çevrilir; kimlikler (fin, 0, r1, t1…) sunucuya gider ve firestore.rules bunları denetler
const ROLES=[["fin",T("Finans, FP&A, kurumsal finansman","Finance, FP&A, corporate finance")],["mkt",T("Enerji piyasası, ticaret","Energy markets, trading")],["eng",T("Mühendislik, proje, operasyon","Engineering, projects, operations")],["stu",T("Öğrenci, akademi","Student, academia")],["oth",T("Diğer","Other")]];
const EXP=[["0",T("0–2 yıl","0–2 years")],["3",T("3–5 yıl","3–5 years")],["6",T("6–10 yıl","6–10 years")],["10",T("10 yıldan fazla","More than 10 years")]];
// 1–5 ölçekli sorular (boş bırakılabilir)
const SCALE=[
  ["r1",T("Fiyatlar ve gün içi fiyat profili gerçekçi.","Prices and the intraday price profile are realistic.")],
  ["r2",T("Proje ekonomisi (LCOE, NPV, IRR) gerçekçi.","Project economics (LCOE, NPV, IRR) are realistic.")],
  ["r3",T("Saha seçimi kuralları (arazi, eğim, izin) gerçekçi.","Site selection rules (land, slope, permit) are realistic.")],
  ["u1",T("Proje ekonomisi tablosu anlaşılır.","The project economics table is easy to understand.")],
  ["l1",T("Oyun, güneş fiyat oranının (capture rate) neden düştüğünü bana gösterdi.","The game showed me why the solar capture rate falls.")]
];
const TEXT=[["t1",T("En gerçek dışı bulduğun şey neydi?","What did you find most unrealistic?")],["t2",T("En faydalı bulduğun şey neydi?","What did you find most useful?")],["t3",T("Neyin eklenmesini isterdin?","What would you like to see added?")]];
const PII=/[^\s@]+@[^\s@]+\.[a-z]{2,}|(?:\+|\b0)\d(?:[ ()-]?\d){8,}/i; // e-posta; + ya da 0 ile başlayan 10+ haneli numara

const dlg=()=>document.getElementById("fbDlg");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const sentAt=()=>{try{return +localStorage.getItem(KEY)||0;}catch(e){return 0;}};
let api=null,msg="",busy=false;

// oyunun anonim özeti
export function gameSummary(){
  const techs=[...new Set(S.plants.map(p=>p.k))].sort(),mk=[...new Set(S.plants.map(p=>S.sites[p.t]?.mreg).filter(Boolean))].sort();
  return {day:S.dayNo|0,plants:S.plants.length,mw:Math.round(S.plants.reduce((a,p)=>a+p.mw,0)),techs:techs.join(","),mk:mk.join(","),dev:matchMedia("(min-width:900px)").matches?"d":"m"};
}

function read(d){
  const f=new FormData(d.querySelector("form")),o={v:V};
  o.role=f.get("role")||"";o.exp=f.get("exp")||"";
  SCALE.forEach(([k])=>{const v=+f.get(k);if(v>=1&&v<=5)o[k]=v;});
  const n=f.get("nps");if(n!==null&&n!=="")o.nps=+n;
  TEXT.forEach(([k])=>{const t=String(f.get(k)||"").trim().slice(0,TMAX);if(t)o[k]=t;});
  if(f.get("game"))Object.assign(o,gameSummary());
  return o;
}
function check(o){
  if(!o.role||!o.exp)return T("Lütfen alanını ve deneyimini seç.","Please choose your field and experience.");
  if(TEXT.some(([k])=>o[k]&&PII.test(o[k])))return T("Metinde e-posta adresi ya da telefon numarası gibi görünen bir ifade var; lütfen kaldır. Form anonimdir.","Your text contains something that looks like an email address or phone number; please remove it. The form is anonymous.");
  return "";
}
// okunabilir düz metin (kopyalama için)
function asText(o){
  const L=(a,k)=>(a.find(x=>x[0]===o[k])||[,"—"])[1];
  const rows=[T(`Wattlas pilot geri bildirimi (form v${o.v})`,`Wattlas pilot feedback (form v${o.v})`),`${T("Alan","Field")}: ${L(ROLES,"role")}`,`${T("Deneyim","Experience")}: ${L(EXP,"exp")}`,
    ...SCALE.map(([k,q])=>`${q} ${o[k]?o[k]+"/5":"—"}`),`${T("Tavsiye","Recommendation")} (0–10): ${o.nps??"—"}`,...TEXT.map(([k,q])=>`${q}\n${o[k]||"—"}`)];
  if(o.day)rows.push(T(`Oyun özeti: gün ${o.day}, ${o.plants} santral, ${o.mw} MW, türler ${o.techs||"—"}, piyasalar ${o.mk||"—"}, ${o.dev==="d"?"masaüstü":"mobil"}`,
    `Game summary: day ${o.day}, ${o.plants} ${o.plants===1?"plant":"plants"}, ${o.mw} MW, types ${o.techs||"—"}, markets ${o.mk||"—"}, ${o.dev==="d"?"desktop":"mobile"}`));
  return rows.join("\n");
}

function form(){
  const sel=(n,a)=>a.map(([v,t])=>`<label class="fbopt"><input type="radio" name="${n}" value="${v}" required> ${esc(t)}</label>`).join("");
  const sc=SCALE.map(([k,q])=>`<fieldset class="fbsc"><legend>${esc(q)}</legend><div>${[1,2,3,4,5].map(i=>`<label><input type="radio" name="${k}" value="${i}"><span>${i}</span></label>`).join("")}</div></fieldset>`).join("");
  const g=gameSummary();
  return `<form class="fbk" novalidate>
    <p class="pmuted">${T("Yanıtlar anonimdir. Ad, e-posta, şirket adı ya da gizli şirket bilgisi yazma. Yaklaşık 3 dakika sürer.","Responses are anonymous. Do not write names, email addresses, company names or confidential company information. It takes about 3 minutes.")}</p>
    <fieldset><legend>${T("Hangi alanda çalışıyorsun?","What field do you work in?")}</legend>${sel("role",ROLES)}</fieldset>
    <fieldset><legend>${T("Enerji veya finans alanında deneyimin","Your experience in energy or finance")}</legend>${sel("exp",EXP)}</fieldset>
    <p class="fbhint">${T("1 = hiç katılmıyorum, 5 = tamamen katılıyorum. Fikrin yoksa boş bırak.","1 = strongly disagree, 5 = strongly agree. Leave blank if you have no opinion.")}</p>
    ${sc}
    <fieldset class="fbsc fbnps"><legend>${T("Oyunu bu alanda çalışan bir meslektaşına önerir misin? (0 = kesinlikle hayır, 10 = kesinlikle evet)","Would you recommend the game to a colleague working in this field? (0 = definitely not, 10 = definitely yes)")}</legend><div>${[...Array(11).keys()].map(i=>`<label><input type="radio" name="nps" value="${i}"><span>${i}</span></label>`).join("")}</div></fieldset>
    ${TEXT.map(([k,q])=>`<label class="fbtxt">${esc(q)}<textarea name="${k}" maxlength="${TMAX}" rows="2"></textarea></label>`).join("")}
    <label class="fbopt"><input type="checkbox" name="game" checked> ${T(`Oyun özetini ekle: gün ${g.day}, ${g.plants} santral (${g.techs?g.techs.split(",").map(k=>TECH[k]?.n||k).join(", "):"yok"}), ${g.mw} MW`,
      `Add game summary: day ${g.day}, ${g.plants} ${g.plants===1?"plant":"plants"} (${g.techs?g.techs.split(",").map(k=>TECH[k]?.n||k).join(", "):"none"}), ${g.mw} MW`)}</label>
  </form>`;
}

function render(){
  const d=dlg(),cloud=!!fbSetup(),prev=sentAt();
  d.innerHTML=`<h3>${T("Geri bildirim","Feedback")}</h3>${prev?`<p class="pmuted">${T(`Bu tarayıcıdan ${new Date(prev).toLocaleDateString(LOC)} tarihinde yanıt gönderdin; yeniden gönderirsen önceki yanıtın yerine geçer.`,`You sent a response from this browser on ${new Date(prev).toLocaleDateString(LOC)}; sending again will replace your previous response.`)}</p>`:""}
    ${form()}<p class="fbmsg" role="status" aria-live="polite"></p>
    <div class="pact">${cloud?"":`<span class="pmuted fbnote">${T("Sunucu bağlı değil: yanıtı kopyalayıp ya da dosya olarak indirip oyunu sana gönderen kişiye ilet.","No server connected: copy your response or download it as a file and pass it to the person who sent you the game.")}</span>`}
      <button type="button" data-a="close">${T("Kapat","Close")}</button><button type="button" data-a="copy">${T("Kopyala","Copy")}</button><button type="button" data-a="file">${T("Dosya indir","Download file")}</button>${cloud?`<button type="button" class="pri" data-a="send">${T("Gönder","Send")}</button>`:""}</div>`;
  d.querySelectorAll("button[data-a]").forEach(b=>b.onclick=()=>act(b.dataset.a));
}
const say=(t,bad)=>{const m=dlg().querySelector(".fbmsg");m.textContent=t;m.classList.toggle("neg",!!bad);};

async function act(a){
  const d=dlg();if(a==="close")return d.close();
  if(busy)return;
  const o=read(d),err=check(o);if(err)return say(err,true);
  if(a==="copy"){try{await navigator.clipboard.writeText(asText(o));say(T("Yanıt panoya kopyalandı. E-posta ya da mesajla iletebilirsin.","Response copied to the clipboard. You can pass it on by email or message."));}catch(e){say(T("Kopyalanamadı; dosya indir seçeneğini kullan.","Could not copy; use the download file option."),true);}return;}
  if(a==="file"){const u=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:"application/json"})),l=document.createElement("a");
    l.href=u;const ymd=new Date().toISOString().slice(0,10);l.download=T(`wattlas-geribildirim-${ymd}.json`,`wattlas-feedback-${ymd}.json`);l.click();setTimeout(()=>URL.revokeObjectURL(u),2000);say(T("Dosya indirildi.","File downloaded."));return;}
  if(a==="send"){
    busy=true;say(T("Gönderiliyor…","Sending…"));
    try{if(!api){const f=fbSetup(),m=await import("../net/fb.js");api=await m.connect(f.cfg,f.emu);}
      await api.feedback(o);try{localStorage.setItem(KEY,String(Date.now()));}catch(e){}
      say(T("Teşekkürler, yanıtın gönderildi.","Thank you, your response has been sent."));d.querySelector('[data-a="send"]').disabled=true;}
    catch(e){console.warn("Geri bildirim gönderilemedi:",e);say(/permission/i.test(String(e))&&sentAt()?T("Gönderilemedi: yeni yanıt için en az 30 saniye bekle.","Could not send: wait at least 30 seconds before a new response."):T("Gönderilemedi. Yanıtı kopyalayıp ya da dosya olarak indirip iletebilirsin.","Could not send. You can copy your response or download it as a file and pass it on."),true);}
    finally{busy=false;}
  }
}
export function openFeedback(){const d=dlg();if(!d.open){render();d.showModal();}}
export function initFeedback(btn){
  btn.onclick=openFeedback;
  dlg().addEventListener("click",e=>{if(e.target===dlg())dlg().close();});
  // vaka çalışması sayfasındaki bağlantı (?geribildirim): oyuncu önce oynar; form 15 dakika ya da 8 oyun günü sonra bir kez açılır
  const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||"null");localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}};
  if(new URLSearchParams(location.search).has("geribildirim")){
    if(!ls(PILOT))ls(PILOT,{t:Date.now(),asked:false});
    setTimeout(()=>toast(T("Pilot oyununa hoş geldin","Welcome to the pilot game"),T("15–20 dakika oyna; geri bildirim formu kendiliğinden açılır. İstersen Ayarlar → Geri bildirim ver.","Play for 15–20 minutes; the feedback form opens by itself. Or go to Settings → Send feedback.")),2500);
  }
  setInterval(()=>{const p=ls(PILOT);
    if(!p||p.asked||sentAt()||document.querySelector("dialog[open]"))return;
    if(Date.now()-p.t>=ASK_MS||S.dayNo>=ASK_DAY){ls(PILOT,{...p,asked:true});openFeedback();}
  },20000);
}
