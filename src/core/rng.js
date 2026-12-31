// Tohumlu rastgele sayı (mulberry32); durum dışarıda tutulur, kayda yazılabilir
export function next(s){let x=s.r=(s.r+0x6D2B79F5)>>>0;x=Math.imul(x^(x>>>15),1|x);x^=x+Math.imul(x^(x>>>7),61|x);return ((x^(x>>>14))>>>0)/4294967296;}
export const seed=n=>({r:(n>>>0)||1});
export function normal(s){let u=0;while(u===0)u=next(s);return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*next(s));}
export const hash=t=>{let h=2166136261;for(const c of String(t)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
