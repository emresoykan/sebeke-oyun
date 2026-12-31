// --- Şehir kayıtları: sürümlü, sağlamalı, yedekli. Eski klasik kayda (wattlas-city-v1) dokunmaz, yalnızca yıldızlarını okur. ---
import { VERSION } from "./engine.js";
export const PREFIX="wattlas-city-v2:",SLOTS=["auto","1","2","3"];
const mem={},store=()=>{try{const s=globalThis.localStorage;if(s){s.getItem("x");return s;}}catch{/* gizli pencere: kayıt yalnızca bellekte */}return {getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v;},removeItem:k=>{delete mem[k];}};};
export const persistent=()=>{try{const s=globalThis.localStorage;s.setItem(PREFIX+"t","1");s.removeItem(PREFIX+"t");return true;}catch{return false;}};
export function checksum(t){let a=0x811c9dc5,b=5381;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=(Math.imul(b,33)+c)|0;}return (a>>>0).toString(36)+(b>>>0).toString(36);}
export function pack(S,meta={}){const s=JSON.stringify(S);return JSON.stringify({app:"wattlas-city",v:VERSION,at:Date.now(),ch:S.ch,sum:checksum(s),meta,s});}
// Bozuk, eksik ya da ileri sürüm kayıt uydurma değerle açılmaz: neden döner
export function unpack(t){
  let o;try{o=JSON.parse(t);}catch{return {ok:false,why:"json"};}
  if(o?.app!=="wattlas-city"||typeof o.s!=="string")return {ok:false,why:"format"};if(checksum(o.s)!==o.sum)return {ok:false,why:"sum"};if(o.v>VERSION)return {ok:false,why:"newer"};
  let S;try{S=migrate(JSON.parse(o.s),o.v);}catch{return {ok:false,why:"json"};}
  return S&&S.e&&S.led&&Array.isArray(S.road)&&Array.isArray(S.zone)?{ok:true,S,at:o.at,meta:o.meta}:{ok:false,why:"shape"};
}
export function migrate(S,from){if(from<2)return null;return S;} // v2 ilk sürüm; sonraki sürümler buraya adım ekler
const key=(ch,slot)=>PREFIX+ch+":"+slot;
export function save(S,slot="auto",meta){const s=store(),k=key(S.ch,slot),old=s.getItem(k);try{if(old&&unpack(old).ok)s.setItem(k+":bak",old);s.setItem(k,pack(S,meta));return {ok:true};}catch(e){return {ok:false,why:e?.name==="QuotaExceededError"?"full":"store"};}}
export function load(ch,slot="auto"){const s=store(),k=key(ch,slot),t=s.getItem(k);if(t){const r=unpack(t);if(r.ok)return r;const b=s.getItem(k+":bak"),q=b&&unpack(b);if(q?.ok)return {...q,restored:r.why};return r;}return {ok:false,why:"none"};}
export const drop=(ch,slot)=>{store().removeItem(key(ch,slot));store().removeItem(key(ch,slot)+":bak");};
export const info=(ch,slot)=>{const r=load(ch,slot);return r.ok?{at:r.at,t:r.S.t,star:r.S.star,meta:r.meta}:null;};
const PROG=PREFIX+"progress";
// En iyi yıldızlar tüm kayıtların dışında tutulur: bölümü yeniden başlatmak yıldızı silmez
export function progress(){try{return JSON.parse(store().getItem(PROG))||{};}catch{return {};}}
export function setStar(ch,n){const p=progress();if((p[ch]||0)<n){p[ch]=n;try{store().setItem(PROG,JSON.stringify(p));}catch{/* dolu depo */}}return p;}
export function classicStars(){try{const o=JSON.parse(store().getItem("wattlas-city-v1"));return o&&typeof o==="object"?o:null;}catch{return null;}}
// Dünya haritası şehir motorunu ve büyük kayıtları açmadan bu küçük özeti okur (nüfus, güç, yük, yıldız)
export const ATLAS=PREFIX+"atlas";
export function atlas(){try{const o=JSON.parse(store().getItem(ATLAS));return o&&typeof o==="object"?o:{};}catch{return {};}}
export function setAtlas(ch,x){const o=atlas();o[ch]=x;try{store().setItem(ATLAS,JSON.stringify(o));}catch{/* dolu depo */}}
export const lastChapter=()=>store().getItem(PREFIX+"last");
export const setLast=ch=>{try{store().setItem(PREFIX+"last",ch);}catch{/* dolu depo */}};
