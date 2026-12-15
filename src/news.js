// --- Haber bandı verisi: rakip hamleleri, hava uyarıları, fiyat rekorları, olaylar, mevsim ---
// Haberler S.news'te saklanır (son 14); arayüz "sebeke:news" olayıyla güncellenir. DOM'a bağımlı değildir.
import { S } from "./state.js";
import { CAL, fmtDate } from "./calendar.js";
import { REAL_NEWS } from "./data/realnews.js";
import { T, both, isEN } from "./i18n.js";

// t: metin ya da metni üreten fonksiyon. Fonksiyon iki dilde çalıştırılır (i18n.js both): haber n.tr ve n.en olarak saklanır,
// dil değişince haber bandı seçili dilde gösterir (newsText). n.t: yazıldığı andaki dilde metin (eski kayıtlar yalnızca bunu taşır).
export function news(i,t,kind="info"){
  if(!S.news)S.news=[];
  const b=typeof t==="function"?both(t):null,n={d:S.dayNo,i,t:b?(isEN()?b.en:b.tr):t,kind};
  if(b){n.tr=b.tr;n.en=b.en;}
  S.news.unshift(n);S.news=S.news.slice(0,14);
  if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent("sebeke:news"));
}
// haberin seçili dildeki metni; iki dilli değilse yazıldığı dilde (eski kayıtlar açılışta newsold.js ile çevrilir)
export const newsText=n=>(isEN()?n.en:n.tr)??n.t;

// Gerçek dünyadan haberler (data/realnews.js): oyun takvimi tarihi geçince bir kez (S.rn: gösterilenler); İngilizcede n.en (yoksa n.t)
export function realNews(){
  const seen=S.rn||(S.rn=[]),now=CAL.date.getTime();
  for(const n of REAL_NEWS){const d=Date.parse(n.d);if(seen.includes(n.id)||now<d)continue;seen.push(n.id);
    news(n.i,()=>T(`Gerçek dünyadan (${fmtDate(new Date(d))}): ${n.t}`,`From the real world (${fmtDate(new Date(d))}): ${n.en||n.t}`),"real");}
}
