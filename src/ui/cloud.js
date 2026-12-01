// --- Ayarlar: bulut kayıt bölümü (aç / kapat, kurtarma kodu, kodla yükle) ---
import { LOC, T } from "../i18n.js";
import { CL, cloudAvailable, enableCloud, disableCloud, pushCloud, fetchByCode, applyFetched, fmtCode } from "../cloud.js";
import { confirmBox } from "./sheet.js";
import { toast } from "./fx.js";

let show=false;
const when=t=>t?new Date(t).toLocaleString(LOC,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):T("henüz yok","none yet");

function render(){
  const el=document.getElementById("cloudBox");if(!el)return;
  // sunucu bu yayında tanımlı değilse bölüm hiç görünmez (oyuncuya teknik ayrıntı gösterilmez)
  el.hidden=!cloudAvailable();if(el.hidden){el.innerHTML="";return;}
  const st=CL.status==="syncing"?T("Kaydediliyor…","Saving…"):CL.status==="error"?`${T("Hata","Error")}: ${CL.err}`:`${T("Son bulut kaydı","Last cloud save")}: ${when(CL.last)}${CL.lastDay?` (${T("Gün","Day")} ${CL.lastDay})`:""}`;
  el.innerHTML=CL.code?`<h4>${T("Bulut kayıt","Cloud save")} <span class="cl-on">${T("açık","on")}</span></h4>
    <p class="kbd" role="status">${st}</p>
    <div class="cl-code"><span>${T("Kurtarma kodu","Recovery code")}</span><code>${show?fmtCode(CL.code):"••••-••••-••••-••••"}</code><button data-c="show" aria-pressed="${show}">${show?T("Gizle","Hide"):T("Göster","Show")}</button><button data-c="copy">${T("Kopyala","Copy")}</button></div>
    <p class="kbd">${T("Kodu bir şifre gibi sakla: başka cihazda ya da tarayıcı verisi silinince oyunu bununla geri yüklersin. Kodu bilen herkes kaydı okuyup değiştirebilir.","Keep the code like a password: you use it to restore your game on another device or after browser data is cleared. Anyone who knows the code can read and change the save.")}</p>
    <div class="controls"><button data-c="push">${T("Şimdi kaydet","Save now")}</button><button data-c="off">${T("Kapat","Turn off")}</button><button data-c="del" class="dangerbtn">${T("Buluttan sil","Delete from cloud")}</button></div>`
  :`<h4>${T("Bulut kayıt","Cloud save")}</h4>
    <p class="kbd">${T("Açarsan oyunun bir kopyası buluta da kaydedilir (anonim giriş, hesap gerekmez). Sana bir kurtarma kodu verilir; başka cihazda oyuna bu kodla devam edersin. Bulutta oyun durumu ve profilin (şirket adı, oyuncu adı, renk) saklanır.","If you turn it on, a copy of your game is also saved to the cloud (anonymous sign-in, no account needed). You get a recovery code; use it to continue the game on another device. The cloud stores the game state and your profile (company name, player name, colour).")}</p>
    ${CL.status==="error"?`<p class="kbd neg" role="status">${T("Hata","Error")}: ${CL.err}</p>`:""}
    <div class="controls"><button data-c="on" class="pri">${T("Bulut kaydı aç","Turn on cloud save")}</button></div>
    <div class="cl-load"><label for="clIn">${T("Kurtarma kodun var mı?","Have a recovery code?")}</label><div><input id="clIn" placeholder="ABCD-EFGH-JKLM-NPQR" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24"><button data-c="load">${T("Kodla yükle","Load with code")}</button></div></div>`;
  el.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>act(b.dataset.c,b));
}
async function act(c,b){
  if(c==="show"){show=!show;render();return;}
  if(c==="copy"){try{await navigator.clipboard.writeText(fmtCode(CL.code));toast(T("Kurtarma kodu kopyalandı","Recovery code copied"),T("Güvenli bir yerde sakla","Keep it somewhere safe"));}catch(e){show=true;render();toast(T("Kopyalanamadı","Could not copy"),T("Kodu elle not al","Write the code down by hand"),"neg");}return;}
  b.disabled=true;
  try{
    if(c==="on"){if(await enableCloud()){show=true;toast(T("Bulut kayıt açık","Cloud save on"),T("Kurtarma kodunu Ayarlar'da sakla","Keep the recovery code from Settings safe"));}}
    else if(c==="push"){const r=await pushCloud(true);if(r==="wait")toast(T("Biraz bekle","Wait a moment"),T("Bulut kayıt en fazla 20 saniyede bir yapılabilir","Cloud save can run at most once every 20 seconds"));}
    else if(c==="off"){if(await confirmBox(T("Bulut kaydı kapat","Turn off cloud save"),T("Bu cihaz artık buluta kaydetmeyecek. Buluttaki kopya kurtarma koduyla erişilebilir kalır.","This device will no longer save to the cloud. The cloud copy stays accessible with the recovery code."),T("Kapat","Turn off")))await disableCloud(false);}
    else if(c==="del"){if(await confirmBox(T("Buluttan sil","Delete from cloud"),T("Buluttaki kayıt silinsin ve bulut kayıt kapansın mı? Bu cihazdaki oyun kalır.","Delete the cloud save and turn off cloud save? The game on this device stays."),T("Sil","Delete"),true)){const ok=await disableCloud(true);toast(ok?T("Buluttaki kayıt silindi","Cloud save deleted"):T("Silinemedi","Could not delete"),ok?"":T("Bağlantıyı kontrol et","Check your connection"),ok?"":"neg");}}
    else if(c==="load"){const r=await fetchByCode(document.getElementById("clIn").value);
      if(r.err){toast(T("Kayıt yüklenemedi","Could not load save"),r.err,"neg");}
      else if(await confirmBox(T("Buluttan yükle","Load from cloud"),T(`Gün ${r.state.dayNo} kaydı (son kayıt ${when(r.at)}) yüklensin mi? Bu cihazdaki ilerlemenin yerine geçer.`,`Load the day ${r.state.dayNo} save (last saved ${when(r.at)})? It replaces your progress on this device.`),T("Yükle","Load"),true))applyFetched(r);}
  }finally{b.disabled=false;render();}
}
export function initCloudUI(){window.addEventListener("sebeke:cloud",render);render();}
