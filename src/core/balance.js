// Saatlik enerji dengesi: giren = çıkan. Tüm değerler MWh. fark mutlak değerle eps altındaysa denge tam sayılır.
export function balance({generation=0,imported=0,discharge=0,load=0,losses=0,charge=0,exported=0,curtailed=0}){
  const inn=generation+imported+discharge,out=load+losses+charge+exported+curtailed;return {in:inn,out,diff:inn-out,ok:Math.abs(inn-out)<=1e-6*Math.max(1,inn)};
}
// Bağlantı sınırı olan bir noktada üretimi sırayla böl: tüketim, batarya, dışa satış, kesinti
export function split({generation,load,chargeMax=0,exportMax=Infinity}){
  let r=generation;const l=Math.min(r,load);r-=l;const c=Math.min(r,chargeMax);r-=c;const e=Math.min(r,exportMax);r-=e;return {load:l,charge:c,exported:e,curtailed:r,imported:load-l};
}
export const energy=(mw,minutes)=>mw*minutes/60;
export const revenue=(mwh,price)=>mwh*price;
