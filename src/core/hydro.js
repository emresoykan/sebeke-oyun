// --- Hidroelektrik modeli ---
// P = ρ·g·Q·H·η. Cebri boru kaybı Darcy-Weisbach + Swamee-Jain (1976). Türbin verim eğrileri tipik kısmi yük şekilleri (yaklaşık).
const {PI,log10,pow,min,max,abs}=Math;
export const RHO=1000,G=9.81;
export const hydroPower=(q,h,eta)=>RHO*G*q*h*eta/1e6; // MW; q m³/s, h m
export function headLoss(q,{L,D,eps=4.5e-5,nu=1.14e-6,k=1}){
  if(q<=0)return 0;const v=q/(PI*D*D/4),Re=v*D/nu,f=Re<2300?64/Re:.25/log10(eps/(3.7*D)+5.74/pow(Re,.9))**2;return (f*L/D+k)*v*v/(2*G);
}
const EFF={francis:[[.2,.5],[.4,.76],[.6,.88],[.8,.93],[1,.91]],kaplan:[[.1,.6],[.25,.85],[.5,.92],[.8,.93],[1,.91]],pelton:[[.05,.6],[.15,.84],[.4,.9],[.7,.91],[1,.89]]};
export function turbineEff(type,load){const t=EFF[type];if(load<t[0][0]*.5)return 0;if(load<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(load<=t[i][0]){const[a,b]=[t[i-1],t[i]];return a[1]+(b[1]-a[1])*(load-a[0])/(b[0]-a[0]);}return t[t.length-1][1];}
export const chooseTurbine=h=>h>250?"pelton":h<30?"kaplan":"francis";
// Baraj saati: hacim (hm³), giriş/çevre suyu (m³/s), istenen çıkış (MW). Su korunumu tam.
export function reservoirHour(s,{inflow=0,demand=0,env=0,evap=0}){
  const c=s.cfg,sec=3600/1e6,v0=s.v,h=c.hMin+(c.hMax-c.hMin)*(v0-c.vMin)/(c.vMax-c.vMin||1);
  const avail=max(0,(v0-c.vMin)/sec+inflow-evap),eco=min(env,avail);let q=min(c.qMax,max(0,avail-eco)),p=0,eta=0,net=h;
  const at=x=>{const hl=c.pipe?headLoss(x,c.pipe):0,e=turbineEff(c.type||"francis",x/c.qMax)*(c.gen??.97),n=max(0,h-hl);return [min(c.mw,hydroPower(x,n,e)),e,n];};
  [p,eta,net]=at(q);if(p>demand){let lo=0,hi=q;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(at(m)[0]>demand)hi=m;else lo=m;}q=lo;[p,eta,net]=at(q);}
  let v=v0+(inflow-evap-eco-q)*sec,spill=0;if(v>c.vMax){spill=(v-c.vMax)/sec;v=c.vMax;}
  s.v=max(c.vMin,v);return {mw:p,q,eco,spill,eta,head:net,vol:s.v,err:abs(v0+(inflow-evap-eco-q-spill)*sec-s.v)};
}
