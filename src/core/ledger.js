// --- Çift taraflı defter ---
// Her işlemin benzersiz kimliği vardır; aynı kimlik ikinci kez işlenmez (çift tahsilat olmaz). Borç toplamı = alacak toplamı.
// Hesap türleri: a varlık, l borç, e özkaynak, i gelir, x gider. Tutar + ise borç (debit), − ise alacak (credit).
export const ACC={cash:"a",assets:"a",depr:"a",loan:"l",capital:"e",retail:"i",market:"i",tariff:"i",ppa:"i",grant:"i",buy:"x",opex:"x",interest:"x",penalty:"x",tax:"x",deprx:"x",wages:"x",writeoff:"x",fuel:"x"};
export const makeLedger=()=>({n:0,bal:{},last:[],ids:{},day:{}});
export function post(l,id,t,lines,memo=""){
  if(l.ids[id])return {ok:false,dup:true};const s=lines.reduce((a,[,v])=>a+v,0),m=lines.reduce((a,[,v])=>Math.max(a,Math.abs(v)),0);
  if(!lines.every(([a,v])=>ACC[a]&&isFinite(v))||Math.abs(s)>1e-6*Math.max(1,m))return {ok:false,unbalanced:s};
  if(m===0)return {ok:true,zero:true};
  for(const[a,v]of lines)l.bal[a]=(l.bal[a]||0)+v;l.n++;l.ids[id]=t;l.last.push({id,t,lines,memo});if(l.last.length>60)l.last.shift();
  return {ok:true};
}
// Kimlik listesi büyümesin: t'den eski saatlik kimlikler silinir (tek seferlik işlemler korunur)
export function prune(l,before){for(const k in l.ids)if(k[0]==="h"&&l.ids[k]<before)delete l.ids[k];}
export const balance=(l,a)=>l.bal[a]||0;
export const cash=l=>balance(l,"cash");
const sum=(l,t,sg)=>Object.entries(ACC).filter(([,k])=>k===t).reduce((a,[k])=>a+sg*balance(l,k),0);
export function statements(l){const income=sum(l,"i",-1),expense=sum(l,"x",1),assets=sum(l,"a",1),debt=sum(l,"l",-1),capital=sum(l,"e",-1);return {income,expense,net:income-expense,assets,debt,equity:capital+income-expense,ok:Math.abs(assets-debt-capital-income+expense)<1e-3*Math.max(1,Math.abs(assets))/1e3+1e-2};}
