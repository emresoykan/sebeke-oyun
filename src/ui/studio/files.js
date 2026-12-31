// Dosya çıktıları: CSV, XLSX (bağımlılıksız, sıkıştırmasız zip), SVG. Kullanıcının tarayıcısında üretilir, hiçbir yere gönderilmez.
import { EN } from "../../i18n.js";
export function download(name,data,type){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
// Türkçe Excel ; ayırıcı ve ondalık virgül bekler
export const csv=rows=>"\ufeff"+rows.map(r=>r.map(c=>typeof c==="number"?(EN?String(c):String(c).replace(".",",")):/[;,"\n]/.test(c??"")?`"${String(c).replace(/"/g,'""')}"`:c??"").join(EN?",":";")).join("\r\n");
export { xlsx, zip } from "../../core/workbook.js";
// Ekrandaki grafikleri renk değişkenleri çözülmüş, tek başına açılan SVG yapar
export function svgOf(el){const s=el.cloneNode(true),A=[el,...el.querySelectorAll("*")],B=[s,...s.querySelectorAll("*")];A.forEach((x,i)=>{const c=getComputedStyle(x),t=B[i];if(x.tagName==="text"){t.setAttribute("fill",c.fill);t.setAttribute("font-family","Inter, Arial, sans-serif");t.setAttribute("font-size",c.fontSize);}else for(const k of["fill","stroke","stroke-width","stroke-dasharray","opacity"]){const v=c.getPropertyValue(k);if(v)t.setAttribute(k,v);}t.removeAttribute("class");t.removeAttribute("style");});s.querySelectorAll('[visibility="hidden"]').forEach(x=>x.remove());s.setAttribute("xmlns","http://www.w3.org/2000/svg");return new XMLSerializer().serializeToString(s);}
