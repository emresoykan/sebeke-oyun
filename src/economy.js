// Saf hesaplar. Zaman, ekran ve kayıt erişimi olmadan mali tabloları tekrar üret.
export function dayNet(st){
  const market=Object.values(st.R).reduce((sum,v)=>sum+v,0);
  return market-st.imb+st.bNet+(st.pNet||0)-st.opex-st.fee-(st.fuel||0)+
    (st.fit||0)+(st.yek||0)+(st.yeka||0)+(st.cfd||0)+(st.mp||0)+
    (st.h2R||0)-(st.h2C||0)+(st.cap||0)+(st.h2Sub||0)+(st.ppa||0);
}
export function instalment(loan){
  const interest=loan.bal*loan.rd;
  const paid=loan.left<=1?loan.bal+interest:loan.g>0?interest:Math.min(loan.ds,loan.bal+interest);
  return {paid,interest,bal:Math.max(0,loan.bal+interest-paid),left:loan.left-1,g:Math.max(0,loan.g-1)};
}
export function closeLedger(opening,closing,net,loan,moves={}){
  const operating=net-loan.paid;
  const delta=closing-opening;
  const other=delta-operating-Object.values(moves).reduce((a,x)=>a+x,0);
  return {opening,closing,operating,delta,principal:loan.paid-loan.int,moves:{...moves},other};
}
export function projectCash(cash,loans,history,day,hour){
  let debt=loans.map(l=>({...l})),balance=cash,low=cash;
  const period=history.slice(-7),mean=fn=>period.reduce((n,r)=>n+fn(r),0)/Math.max(1,period.length);
  return Array.from({length:7},(_,i)=>{
    // Tamamlanan saatler nakde girdi. Gün başı tahmin bedelini tekrar düşme.
    const remaining=i?1:(24-hour)/24;
    const net=mean(r=>r.net-(r.floors||[]).reduce((n,f)=>n+(f.until<day+i?f.amount:0),0)+(i?0:r.fee||0))*remaining;
    const impact=mean(r=>r.exposure||0)*0.25*remaining;
    let due=0;
    debt=debt.map(l=>{const x=instalment(l);due+=x.paid;return {...l,...x};}).filter(l=>l.left>0&&l.bal>=1);
    balance+=net-due;low+=net-impact-due;
    return {day:day+i,net,due,balance,low};
  });
}

export function variableMWh(mw,resource,perf,out,wind){
  const capacity=resource*perf*out;
  return mw*(wind?Math.max(0,Math.min(1,capacity)):capacity);
}
export function imbalance(dev,price,short,surplus){
  return dev*(price+(dev>0?-surplus:short)*Math.abs(price));
}
// Yalnızca teslim edilen enerjiye fark ödenir. GÖP sapması spotta kalır.
export function contractDifference(contract,day,energy,price){
  return contract && contract.from<=day && day<=contract.until ? energy*(contract.price-price) : 0;
}
export function compareDay(generation,prices,solar,opex,due,floor=0){
  let mwh=0,market=0,gross=0,low=0;
  generation.forEach((energy,h)=>{
    const p=prices[h];
    if(p<0||(solar&&p===0))return;
    mwh+=energy;market+=energy*p;
    gross+=energy*Math.max(floor,p);low+=energy*Math.max(floor,0.75*p);
  });
  return {mwh,price:mwh?market/mwh:null,net:gross-opex-due,low:low-opex-due,spot:market-opex-due};
}
