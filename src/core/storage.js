// --- Batarya modeli ---
// Güç AC tarafında (MW), enerji hücre tarafında (MWh). Aynı adımda ya şarj ya deşarj olur. Enerji dengesi adım başına tamdır:
// ΔE = şarj·ηş − deşarj/ηd − özdeşarj. Yaşlanma: eşdeğer tam çevrim + takvim (karekök); katsayılar üretici verisi değil, varsayım.
const {min,max,sqrt}=Math;
export const BATT_DEFAULT={mw:5,mwh:20,etaC:.95,etaD:.95,socMin:.05,socMax:.95,self:0,aux:.002,cycleLife:6000,calYears:15,eol:.7};
export function makeBattery(cfg={},soc=.5){const c={...BATT_DEFAULT,...cfg};return {c,e:c.mwh*soc,soh:1,thr:0,days:0};}
export const capacity=b=>b.c.mwh*b.soh;
export const soc=b=>b.e/capacity(b);
export const canCharge=(b,dt=1)=>max(0,min(b.c.mw,(b.c.socMax*capacity(b)-b.e)/b.c.etaC/dt));
export const canDischarge=(b,dt=1)=>max(0,min(b.c.mw,(b.e-b.c.socMin*capacity(b))*b.c.etaD/dt));
// p>0 deşarj, p<0 şarj (AC MW). age: adımın temsil ettiği süre katı (temsil günü gibi). Dönüş: gerçekleşen güç ve kayıp (MWh)
export function battStep(b,p,dt=1,age=1){
  const c=b.c,e0=b.e;let ch=0,dis=0;
  if(p<0){ch=min(-p,canCharge(b,dt));b.e+=ch*c.etaC*dt;}else if(p>0){dis=min(p,canDischarge(b,dt));b.e-=dis/c.etaD*dt;}
  const sd=b.e*c.self*dt;b.e-=sd;b.thr+=(ch*c.etaC+dis/c.etaD)*dt*age;b.days+=dt/24*age;
  b.soh=health(b);const over=max(0,b.e-capacity(b));b.e-=over;
  return {ch,dis,loss:(ch-dis)*dt-(b.e-e0),soc:soc(b)};
}
export const cycles=b=>b.thr/2/b.c.mwh;
export function health(b){const c=b.c,f=1-c.eol;return max(.4,1-f*.6*cycles(b)/c.cycleLife-f*.4*sqrt(b.days/365/c.calYears));}
// Bir günün (24 saat) fiyatları biliniyorken en kârlı plan: dinamik programlama. need[i]: batarya için ayrılan bağlantı payı (MW)
// surplus[h]: şarjda önce kullanılacak kendi üretimi (fırsat maliyeti price[h]); free[h]: bunun zaten kısılacak, bedava kısmı.
// Dönüş: saatlik güç (p>0 deşarj)
export function planDay(b,price,{steps=24,buy=price,surplus=null,cap=null,wear=0,free=null}={}){
  const c=b.c,E=capacity(b),lo=c.socMin*E,hi=c.socMax*E,n=price.length,dE=(hi-lo)/steps;let v=new Float64Array(steps+1);const act=[];
  if(dE<=0)return new Float64Array(n);
  for(let h=n-1;h>=0;h--){const w=new Float64Array(steps+1).fill(-Infinity),a=new Int8Array(steps+1);const up=Math.floor(c.mw*c.etaC/dE+1e-9),dn=Math.floor(min(c.mw,cap?cap[h]:Infinity)/c.etaD/dE+1e-9);
    for(let s=0;s<=steps;s++)for(let k=-min(dn,s);k<=min(up,steps-s);k++){let r;if(k>0){const g=k*dE/c.etaC,f=surplus?min(g,surplus[h]):0;r=-max(0,f-(free?free[h]:0))*price[h]-(g-f)*buy[h]-wear*g;}else r=-k*dE*c.etaD*price[h];const q=r+v[s+k];if(q>w[s]+1e-9){w[s]=q;a[s]=k;}}
    v=w;act[h]=a;}
  const out=new Float64Array(n);let s=Math.round(min(steps,max(0,(b.e-lo)/dE)));
  for(let h=0;h<n;h++){const k=act[h][s];out[h]=k>0?-k*dE/c.etaC:-k*dE*c.etaD;s+=k;}
  return out;
}
