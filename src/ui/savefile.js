// --- Kayıt dosyası: oyunu JSON olarak indir, başka cihazda ya da sonra geri yükle ---
// Dosyada oyun durumu ve oyuncu profili bulunur. Yükleme mevcut ilerlemenin yerine geçer (onay istenir).
import { S, save, gameSnapshot, replaceGame, canLoad } from "../state.js";
import { PROFILE_KEY, getProfile } from "../profile.js";
import { confirmBox } from "./sheet.js";
import { toast } from "./fx.js";
import { T } from "../i18n.js";

const APP="wattlas", VER=1;

export function exportSave(){
  save();
  const data={app:APP,v:VER,savedAt:new Date().toISOString(),state:gameSnapshot(),profile:S.challenge?null:getProfile()||null};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
  const suffix=S.challenge?`-${S.challenge.kind}${S.challenge.week?"-"+S.challenge.week:""}`:"";
  const a=document.createElement("a");a.href=url;
  a.download=T(`wattlas${suffix}-kayit-gun${S.dayNo}.json`,`wattlas${suffix}-save-day${S.dayNo}.json`);
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast(T("Kayıt indirildi","Save downloaded"),`${T("Gün","Day")} ${S.dayNo} • ${a.download}`);
}

// Dosyanın gerçekten bir Wattlas kaydı olduğunu denetle; değilse neden olmadığını döndür
function check(d){
  if(!d||d.app!==APP)return T("Bu dosya bir Wattlas kaydı değil.","This file is not a Wattlas save.");
  if(typeof d.v!=="number"||d.v>VER)return T("Bu kayıt oyunun daha yeni bir sürümüyle oluşturulmuş.","This save was made with a newer version of the game.");
  const s=d.state;
  if(s&&(s.challenge?.kind??null)!==(S.challenge?.kind??null)){
    const where=s.challenge?.kind==="weekly"?T("Haftalık yarış","Weekly challenge"):
      s.challenge?.kind==="turkey"?T("Türkiye senaryosu","Türkiye scenario"):T("Ana oyun","Main game");
    return T(`Önce “${where}” modunu açıp dosyayı orada yükle.`,`Open “${where}” first and load the file there.`);
  }
  if(!canLoad(s))return T("Kayıt dosyası eksik ya da bozuk.","The save file is incomplete or corrupted.");
  return null;
}

async function importFile(file){
  let d;try{d=JSON.parse(await file.text());}catch(e){d=null;}
  const err=check(d);if(err){toast(T("Kayıt yüklenemedi","Could not load save"),err,"neg");return;}
  const ok=await confirmBox(T("Kaydı yükle","Load save"),T(`Gün ${d.state.dayNo} kaydı yüklensin mi? Şu anki ilerlemenin yerine geçer.`,`Load the day ${d.state.dayNo} save? It replaces your current progress.`),T("Yükle","Load"),true);
  if(!ok)return;
  if(!replaceGame(d.state,!S.challenge&&d.profile?.company?[[PROFILE_KEY,d.profile]]:[])){toast(T("Kayıt yüklenemedi","Could not load save"),T("Tarayıcı depolamasına yazılamadı.","Could not write to browser storage."),"neg");return;}
  location.reload();
}

export function initSaveFile(exportBtn,importBtn){
  const inp=document.createElement("input");inp.type="file";inp.accept="application/json,.json";inp.hidden=true;document.body.appendChild(inp);
  inp.onchange=()=>{const f=inp.files&&inp.files[0];inp.value="";if(f)importFile(f);};
  const pick=()=>inp.click();
  exportBtn.onclick=exportSave;importBtn.onclick=pick;
  window.addEventListener("sebeke:import",pick);
}
