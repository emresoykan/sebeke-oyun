// --- Rüzgâr enerjisi modeli ---
// Kaynaklar: güç yasası ve logaritmik profil (IEC 61400-1 / Manwell); yoğunluk ICAO standart atmosfer basıncı ve ideal gaz;
// yoğunluk düzeltmesi IEC 61400-12-1'in Svenningsen 2010 biçimi (üs 7,5 m/s altında 1/3, 12,5 m/s üstünde 2/3); iz etkisi Jensen 1983 / Katic 1986.
const {min,max,pow,sqrt,PI,cos,sin,exp,acos}=Math;
export const RHO0=1.225;
export const shearPower=(v,h0,h,a=.14)=>v*pow(h/h0,a);
export const shearLog=(v,h0,h,z0=.05)=>v*Math.log(h/z0)/Math.log(h0/z0);
export const pressure=alt=>101325*pow(1-2.25577e-5*alt,5.25588);
export const airDensity=(alt,t)=>pressure(alt)/(287.05*(t+273.15));
// Jenerik türbinler: gerçek bir ürünün eğrisi değildir. Güç eğrisi P=½ρACp·v³ (Cp elektrik çıkışında), anma gücünde sınırlı,
// türbülansla (%10) yumuşatılmış. Kesme hızında durur.
export const TURBINES={
  t2:{n:"2 MW · 100 m rotor",en:"2 MW · 100 m rotor",mw:2,d:100,hub:85,cp:.44,cutIn:3,cutOut:25},
  t3:{n:"3,4 MW · 130 m rotor",en:"3.4 MW · 130 m rotor",mw:3.4,d:130,hub:110,cp:.45,cutIn:3,cutOut:25},
  t5:{n:"5,5 MW · 160 m rotor",en:"5.5 MW · 160 m rotor",mw:5.5,d:160,hub:115,cp:.45,cutIn:3,cutOut:25}
};
const STEP=.25,N=141,curves=new Map();
export function powerCurve(t){
  const key=[t.mw,t.d,t.cp,t.cutIn,t.cutOut].join();if(curves.has(key))return curves.get(key);
  const A=PI*(t.d/2)**2,raw=v=>v<t.cutIn?0:min(t.mw,.5*RHO0*A*t.cp*v**3/1e6),c=new Float64Array(N);
  for(let i=0;i<N;i++){const v=i*STEP;if(v<t.cutIn||v>t.cutOut)continue;const s=max(.3,.1*v);let a=0,w=0;for(let k=-12;k<=12;k++){const g=exp(-k*k/32),u=v+k*s/4;a+=g*raw(max(0,u));w+=g;}c[i]=a/w;}
  curves.set(key,c);return c;
}
const expo=u=>u<=7.5?1/3:u>=12.5?2/3:1/3+(u-7.5)/15;
// Yoğunluk düzeltmeli çıkış (MW). v göbek yüksekliğinde
export function turbinePower(t,v,rho=RHO0){
  if(v>t.cutOut||v<t.cutIn)return 0;const k=RHO0/rho;
  if(t.curve)return interp(t.curve.v.map(u=>u*pow(k,expo(u))),t.curve.p,v);
  const c=powerCurve(t);let u=v;for(let i=0;i<4;i++)u=v/pow(k,expo(u));
  const x=u/STEP,i=min(N-2,x|0),f=min(1,x-i);const hi=c[i+1]||(u>=t.cutOut?c[i]:0);return c[i]+(hi-c[i])*f;
}
export function interp(xs,ys,x){if(x<=xs[0])return x<xs[0]?0:ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);return 0;}
// İtme katsayısı: anma altında .8, üstünde Cp denklemine göre düşer (yaklaşık)
export const thrust=(t,v)=>v<t.cutIn||v>t.cutOut?0:v<=11?.8:max(.08,.8*pow(11/v,2.6));
// Jensen: türbinlerin etkin rüzgâr hızı oranları. xy: [{x,y}] m (x doğu, y kuzey), dir: rüzgârın geldiği yön (°)
export function jensen(xy,t,v,dir,k=.075){
  const a=dir*PI/180,ux=-sin(a),uy=-cos(a),r=t.d/2,ct=thrust(t,v),d0=1-sqrt(max(0,1-ct));
  return xy.map((p,i)=>{let s=0;xy.forEach((q,j)=>{if(i===j)return;const dx=p.x-q.x,dy=p.y-q.y,down=dx*ux+dy*uy;if(down<=0)return;
    const cross=Math.abs(dx*uy-dy*ux),R=r+k*down,o=overlap(R,r,cross);if(o>0)s+=(d0*(r/R)**2*o)**2;});return 1-sqrt(s);});
}
function overlap(R,r,c){if(c>=R+r)return 0;if(c<=R-r)return 1;const a=acos((c*c+r*r-R*R)/(2*c*r)),b=acos((c*c+R*R-r*r)/(2*c*R));return (r*r*(a-sin(2*a)/2)+R*R*(b-sin(2*b)/2))/(PI*r*r);}
// Yön verisi yoksa: tüm yönler eşit ağırlıklı ortalama iz kaybı (varsayım), hız başına tablo
export function wakeTable(xy,t,k=.075,dirs=36){
  const out=[];for(let v=0;v<=26;v++){if(xy.length<2||v<3){out.push(1);continue;}let p=0,p0=0;for(let d=0;d<dirs;d++){const f=jensen(xy,t,v,d*360/dirs,k);for(const q of f){p+=turbinePower(t,v*q);p0+=turbinePower(t,v);}}out.push(p0?p/p0:1);}
  return v=>{const i=min(25,v|0);return out[i]+(out[i+1]-out[i])*(v-i);};
}
export const gridLayout=(n,t,dx=5,dy=7)=>{const c=Math.ceil(sqrt(n));return Array.from({length:n},(_,i)=>({x:(i%c)*dx*t.d,y:(i/c|0)*dy*t.d}));};
export const WIND_LOSS={electrical:.02,availability:.03,other:.02};
export const WIND_DEFAULT={n:3,turbine:"t3",alpha:.14,alt:0,gain:1,loss:WIND_LOSS};
// Yıllık benzetim. gain: mikro yerleşim (sırt) hız çarpanı
export function simulateWind(cfg,wx){
  const c={...WIND_DEFAULT,...cfg},t=typeof c.turbine==="string"?TURBINES[c.turbine]:c.turbine,out=new Float64Array(wx.n),wake=wakeTable(c.layout||gridLayout(c.n,t),t),L=c.loss;
  const k=(1-L.electrical)*(1-L.availability)*(1-L.other);let e=0,gross=0,vs=0;
  for(let i=0;i<wx.n;i++){const v=shearPower(wx.ws50[i],50,t.hub,c.alpha)*c.gain,rho=airDensity(c.alt,wx.t[i]),g=turbinePower(t,v,rho)*c.n,w=g*wake(v);vs+=v;gross+=g;e+=out[i]=min(w*k,c.limit??Infinity);}
  return {mw:out,mwh:e,gross,cf:e/(c.n*t.mw*wx.n),wsHub:vs/wx.n,mwInst:c.n*t.mw};
}
// Weibull k (güç yoğunluğu yöntemi, Akdağ ve Dinler 2009) ve c
export function weibull(ws){let a=0,b=0;for(const v of ws){a+=v;b+=v**3;}a/=ws.length;b/=ws.length;const pd=b/a**3,k=1+3.69/pd**2;return {k,c:a/gamma(1+1/k),mean:a};}
export function gamma(z){const g=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if(z<.5)return PI/(sin(PI*z)*gamma(1-z));z--;let x=.99999999999980993;g.forEach((q,i)=>{x+=q/(z+i+1);});const t=z+7.5;return sqrt(2*PI)*pow(t,z+.5)*exp(-t)*x;}
