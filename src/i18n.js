// --- Dil: Türkçe (varsayılan) ve İngilizce ---
// Oyun metinleri kodun içinde iki dilde yazılır: T("Türkçe","English"). İngilizcesi verilmemiş metin Türkçe görünür; böylece
// çeviri dosya dosya ilerleyebilir. Dil Ayarlar ▸ Dil'den seçilir (ui/lang.js): seçim tarayıcıda saklanır, oyun kaydedilip
// sayfa yenilenir (harita motoru seçimi gibi), bu yüzden açık ekranlar dil değişince yeniden çizilmez. ?lang=en / ?lang=tr
// adresle zorlar (test, paylaşım). Bu modül hiçbir oyun modülünü içe aktarmaz: her yerden döngüsüz kullanılır.
// index.html'deki sabit metinler özelliklerle çevrilir (applyStatic): data-en (düz metin), data-en-html (işaretli metin),
// data-en-aria (aria-label), data-en-title (title), data-en-ph (placeholder).
// Sayılar dilin biçimiyle: Türkçe 1.234,5; İngilizce 1,234.5 (LOC, dec, num). Elle .replace(".",",") yerine bunlar kullanılır.
const KEY="sebeke-lang";
function pick(){
  try{const q=new URLSearchParams(location.search).get("lang");if(q==="en"||q==="tr")return q;}catch(e){}
  try{const v=localStorage.getItem(KEY);if(v==="en"||v==="tr")return v;}catch(e){}
  return "tr";
}
export const LANG=pick(),EN=LANG==="en",LOC=EN?"en-US":"tr-TR";
// iki dilli metin: İngilizce seçiliyse ve verildiyse ikincisi
export const T=(tr,en)=>EN&&en!=null?en:tr;
// sabit d ondalık basamak (ör. koordinat 38,60 / 38.60)
export const dec=(x,d=1)=>Number(x).toLocaleString(LOC,{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false});
// en fazla d ondalık basamak, gereksiz sıfırsız (ör. 59,2 $/MWh)
export const num=(x,d=1)=>Number(x).toLocaleString(LOC,{maximumFractionDigits:d});
export function setLang(l){try{localStorage.setItem(KEY,l);}catch(e){}}
// sayfa dili ve index.html'deki sabit metinler (açılışta bir kez)
export function applyStatic(root=document){
  document.documentElement.lang=LANG;if(!EN)return;
  const each=(a,f)=>root.querySelectorAll(`[${a}]`).forEach(el=>f(el,el.getAttribute(a)));
  each("data-en",(el,v)=>{el.textContent=v;});each("data-en-html",(el,v)=>{el.innerHTML=v;});
  each("data-en-aria",(el,v)=>el.setAttribute("aria-label",v));each("data-en-title",(el,v)=>{el.title=v;});each("data-en-ph",(el,v)=>{el.placeholder=v;});
  const m=document.querySelector('meta[name="description"]');if(m)m.content="Wattlas: build and grow a renewable energy company on a world map.";
}
