// --- Uygulama olarak kurma (PWA): ana ekrana ekleme ve çevrimdışı önbellek ---
// Oyun bir web uygulamasıdır; ana ekrana eklenince adres çubuğu olmadan, kendi ikonuyla tam ekran açılır (manifest.webmanifest).
// Android ve masaüstü Chrome/Edge kurulum penceresini kendisi sunar (beforeinstallprompt): Ayarlar'daki düğme onu açar.
// iPhone/iPad'de böyle bir pencere yok: düğme adımları gösterir; Safari'de üçüncü oyun gününden sonra bir kez ipucu çıkar.
// iOS'ta ana ekrandaki uygulamanın depolaması Safari'den ayrıdır: Safari'deki kayıt kendiliğinden geçmez (kayıt dosyası ya da
// bulut kayıt ile taşınır); yönlendirme bunu da söyler.
import { S } from "../state.js";
import { toast } from "./fx.js";
import { T } from "../i18n.js";

const HINT_KEY="wattlas-install-hint";
export const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let deferred=null;

// adım adım kurulum penceresi (onay penceresinin kabuğunu kullanır)
function showHelp(){
  const d=document.getElementById("confirmDlg"),ios=isIOS();
  const steps=ios?T(["Bu sayfayı <b>Safari</b>'de aç (başka tarayıcıdaysan adresi Safari'ye kopyala).","Alttaki <b>Paylaş</b> düğmesine dokun (kutudan çıkan ok).","Listeden <b>Ana Ekrana Ekle</b>'yi seç, sonra <b>Ekle</b>."],
      ["Open this page in <b>Safari</b> (if you are in another browser, copy the address into Safari).","Tap the <b>Share</b> button at the bottom (the arrow coming out of a box).","Choose <b>Add to Home Screen</b> from the list, then <b>Add</b>."])
    :T(["Chrome ya da Edge'de menüyü aç (⋮).","<b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b>'yi seç.","Masaüstünde adres çubuğunun sağındaki kurulum simgesi de aynı işi görür."],
      ["Open the menu in Chrome or Edge (⋮).","Choose <b>Install app</b> or <b>Add to Home screen</b>.","On desktop, the install icon on the right of the address bar does the same."]);
  d.innerHTML=`<h3>${T("Ana ekrana ekle","Add to home screen")}</h3><ol class="inststeps">${steps.map(s=>`<li>${s}</li>`).join("")}</ol>
    <p class="kbd">${T("Wattlas ana ekrandan adres çubuğu olmadan, uygulama gibi tam ekran açılır; oyun dosyaları telefonda saklandığı için hızlı başlar. Harita için internet gerekir.","From the home screen Wattlas opens full screen like an app, without the address bar; it starts quickly because the game files are stored on the phone. The map needs an internet connection.")}</p>
    ${ios?`<p class="kbd">${T("<b>Kaydını taşı:</b> ana ekrandaki uygulama Safari'nin kaydını görmez. Önce burada Ayarlar ▸ <b>Kaydı indir</b>, sonra uygulamada <b>Kayıt yükle</b> (ya da bulut kayıt).","<b>Move your save:</b> the home screen app does not see Safari's save. First, here, go to Settings ▸ <b>Download save</b>, then in the app use <b>Load save</b> (or cloud save).")}</p>`:""}
    <div class="dlgbtns">${ios?`<button data-v="save">${T("Kaydı indir","Download save")}</button>`:""}<button data-v="1" class="pri">${T("Tamam","OK")}</button></div>`;
  d.querySelectorAll("button").forEach(b=>b.onclick=()=>{d.close();if(b.dataset.v==="save")document.getElementById("saveExport").click();});
  d.oncancel=null;d.showModal();d.querySelector('[data-v="1"]').focus();
}

export function initInstall(btn){
  if(!btn)return;
  if(standalone()){btn.hidden=true;return;} // zaten uygulama olarak açık
  addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;});
  addEventListener("appinstalled",()=>{deferred=null;btn.hidden=true;toast(T("Wattlas kuruldu","Wattlas installed"),T("Ana ekrandan uygulama gibi açabilirsin.","You can open it from the home screen like an app."));});
  btn.onclick=async()=>{
    if(deferred){const p=deferred;deferred=null;p.prompt();try{await p.userChoice;}catch(e){}return;}
    showHelp();};
  // iPhone/iPad Safari: oyuna ısındıktan sonra (3. gün) bir kez ipucu
  let seen=false;try{seen=!!localStorage.getItem(HINT_KEY);}catch(e){}
  if(!isIOS()||seen)return;
  const suggest=()=>{
    if(S.dayNo<3)return;
    window.removeEventListener("sebeke:dayend",suggest);
    setTimeout(()=>{
    try{localStorage.setItem(HINT_KEY,"1");}catch(e){}
    toast(T("Uygulama gibi oyna","Play it like an app"),T("Paylaş ▸ Ana Ekrana Ekle: tam ekran, hızlı açılış. Ayrıntı: Ayarlar ▸ Ana ekrana ekle.","Share ▸ Add to Home Screen: full screen, quick start. Details: Settings ▸ Add to home screen."));},8000);
  };
  window.addEventListener("sebeke:dayend",suggest);
  suggest();
}

// çevrimdışı önbellek: yalnızca derlenmiş sürümde (geliştirme sunucusunda dosyalar değişip durur)
export function registerSW(){
  if(!import.meta.env.PROD||!("serviceWorker" in navigator))return;
  addEventListener("load",()=>navigator.serviceWorker.register(import.meta.env.BASE_URL+"sw.js").catch(e=>console.warn("Service worker kaydedilemedi:",e)));
}
