let prompt;
export function installFinance(){
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e});
  if(import.meta.env.PROD && "serviceWorker" in navigator){
    navigator.serviceWorker.register(import.meta.env.BASE_URL+"sw.js",{updateViaCache:"none"})
      .catch(()=>{ document.body.dataset.offline="unavailable" });
  }
}
export async function installGuide(L,modal){
  if(prompt){
    const e=prompt;
    prompt=null;
    await e.prompt();
    return;
  }
  modal(L("Ana ekrana ekle","Add to Home Screen"),`<p>iPhone · Safari → ${L("Paylaş → Ana Ekrana Ekle","Share → Add to Home Screen")}</p>
    <p>Android · Chrome → ⋮ → ${L("Ana ekrana ekle","Add to Home Screen")}</p>
    <p class="hint">${L("Önce özel portföyünüzü JSON olarak kaydedin. Kurulum dosyalarınızı taşımaz.","Save your private portfolio as JSON first. Installation does not transfer files.")}</p>`);
}
