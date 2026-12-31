// Ortak biçimler: para gerçek ölçekte ABD doları; güç MW, enerji MWh
import { T, EN, num } from "../../i18n.js";
export const usd=(v,d)=>{const a=Math.abs(v),s=v<0?"−":"";if(EN)return s+"$"+(a>=1e6?num(a/1e6,d??2)+"M":a>=1e3?num(a/1e3,a>=1e5?0:d??1)+"k":num(a,0));return s+(a>=1e6?num(a/1e6,d??2)+" M$":a>=1e3?num(a/1e3,a>=1e5?0:d??1)+" bin $":num(a,0)+" $");};
export const pct=(x,d=0)=>EN?num(x*100,d)+"%":(x<0&&num(-x*100,d)!=="0"?"-%":"%")+num(Math.abs(x)*100,d);
export const pc=(x,d=0)=>pct(x/100,d);
export const mw=v=>Math.abs(v)<.0005?"0 MW":Math.abs(v)<1?num(v*1000,0)+" kW":num(v,2)+" MW";
export const mwh=v=>Math.abs(v)>=1000?num(v/1000,2)+" GWh":num(v,Math.abs(v)<10?1:0)+" MWh";
export const MON=EN?["January","February","March","April","May","June","July","August","September","October","November","December"]:["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
export const MON3=MON.map(m=>m.slice(0,3));
export const hh=h=>String(((h%24)+24)%24).padStart(2,"0")+":00";
export const hours=n=>n>=48?T(`${num(n/24,1)} gün`,`${num(n/24,1)} days`):T(`${num(n,0)} saat`,`${num(n,0)} h`);
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
