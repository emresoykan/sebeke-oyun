// Ayarlar ▸ Dil: Türkçe ile İngilizce arasında geçiş. Oyun kaydedilir, seçim saklanır ve sayfa yenilenir (i18n.js)
import { EN, T, setLang } from "../i18n.js";
import { save } from "../state.js";
import { confirmBox } from "./sheet.js";

export function initLang(btn){
  if(!btn)return;
  btn.textContent=EN?"Language / Dil: English":"Dil / Language: Türkçe";
  btn.onclick=async()=>{
    const ok=await confirmBox(T("Dili değiştir","Change language"),EN
      ?"Switch the game to Turkish? The page reloads; your game is saved."
      :"Oyun İngilizceye geçsin mi? Sayfa yenilenir, oyunun kaydedilir.",
      T("Değiştir","Switch"));
    if(!ok||!save())return;setLang(EN?"tr":"en");
    // adresle zorlanmış dil (?lang=) seçimi ezmesin
    const u=new URL(location.href);u.searchParams.delete("lang");location.replace(u.href);
  };
}
