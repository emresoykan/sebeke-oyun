// --- Güneş enerjisi modeli (arayüzden ve oyundan bağımsız) ---
// Açılar derece, ışınım W/m², sıcaklık °C, güç MW. Azimut kuzeyden saat yönünde (güney = 180).
// Kaynaklar: NOAA/Meeus güneş konumu; Erbs vd. 1982; Hay-Davies 1980; Perez vd. 1990; De Soto 2006 (fiziksel IAM);
// Faiman 2008; PVWatts V5 (Dobos 2014); Lorenzo vd. 2011 (geri izleme); Passias ve Källbäck 1984 (sıra maskesi).
// pvlib karşılaştırması: scripts/test_core_solar.mjs ve docs/model-dogrulama.md.
const D=Math.PI/180,{sin,cos,tan,asin,acos,atan2,abs,min,max,floor,exp,sign}=Math,clip=(x,a,b)=>x<a?a:x>b?b:x;
export const GSC=1366.1;

// Güneş konumu; ts: UTC milisaniye. zen gerçek, app kırılma düzeltmeli başucu açısı.
export function sunPosition(ts,lat,lon){
  const jd=ts/864e5+2440587.5,t=(jd+69/86400-2451545)/36525;
  const L0=(280.46646+t*(36000.76983+t*3.032e-4))%360,M=357.52911+t*(35999.05029-1.537e-4*t),e=.016708634-t*(4.2037e-5+1.267e-7*t);
  const C=sin(M*D)*(1.914602-t*(.004817+1.4e-5*t))+sin(2*M*D)*(.019993-1.01e-4*t)+sin(3*M*D)*2.89e-4;
  const om=125.04-1934.136*t,lam=L0+C-.00569-.00478*sin(om*D),eps=23+(26+(21.448-t*(46.815+t*(5.9e-4-t*.001813)))/60)/60+.00256*cos(om*D);
  const dec=asin(sin(eps*D)*sin(lam*D)),y=tan(eps*D/2)**2;
  const eot=4/D*(y*sin(2*L0*D)-2*e*sin(M*D)+4*e*y*sin(M*D)*cos(2*L0*D)-.5*y*y*sin(4*L0*D)-1.25*e*e*sin(2*M*D));
  const min0=((ts/6e4)%1440+1440)%1440,ha=((min0+eot+4*lon)/4-180)*D,p=lat*D;
  const cz=clip(sin(p)*sin(dec)+cos(p)*cos(dec)*cos(ha),-1,1),zen=acos(cz)/D,el=90-zen;
  const azi=(atan2(sin(ha),cos(ha)*sin(p)-tan(dec)*cos(p))/D+180+360)%360;
  const te=tan(max(el,-.575)*D);
  const refr=el>85?0:el>5?(58.1/te-.07/te**3+8.6e-5/te**5)/3600:el>-.575?(1735+el*(-518.2+el*(103.4+el*(-12.79+el*.711))))/3600:-20.774/tan(el*D)/3600;
  return {zen,azi,el,app:zen-(el>-1?refr:0),dec:dec/D,eot};
}
// Atmosfer dışı ışınım (Spencer 1971)
export function extraterrestrial(doy){const b=2*Math.PI*(doy-1)/365;return GSC*(1.00011+.034221*cos(b)+.00128*sin(b)+7.19e-4*cos(2*b)+7.7e-5*sin(2*b));}
// Yalnızca GHI varsa: doğrudan ve yayılı bileşenler
export function erbs(ghi,zen,doy){
  const kt=clip(ghi/(extraterrestrial(doy)*max(cos(zen*D),.065)),0,1);
  let df=kt<=.22?1-.09*kt:kt<=.8?.9511-.1604*kt+4.388*kt**2-16.638*kt**3+12.336*kt**4:.165;
  let dhi=df*ghi,dni=(ghi-dhi)/cos(zen*D);
  if(zen>87||ghi<0||dni<0){dni=0;dhi=max(0,ghi);}
  return {dni,dhi,kt};
}
export const aoiCos=(tilt,az,zen,azi)=>clip(cos(tilt*D)*cos(zen*D)+sin(tilt*D)*sin(zen*D)*cos((azi-az)*D),-1,1);
const PEREZ=[[-.008,.588,-.062,-.06,.072,-.022],[.13,.683,-.151,-.019,.066,-.029],[.33,.487,-.221,.055,-.064,-.026],[.568,.187,-.295,.109,-.152,-.014],
  [.873,-.392,-.362,.226,-.462,.001],[1.132,-1.237,-.412,.288,-.823,.056],[1.06,-1.6,-.359,.264,-1.127,.131],[.678,-.327,-.25,.156,-1.377,.251]];
const EPS=[1.065,1.23,1.5,1.95,2.8,4.5,6.2];
// Panel düzlemi ışınımı. model: "perez" (varsayılan), "haydavies", "isotropic"
export function planeOfArray({ghi,dni,dhi,zen,azi,tilt,az,albedo=.2,doy,model="perez"}){
  const ca=aoiCos(tilt,az,zen,azi),beam=max(0,dni*ca),ground=ghi*albedo*(1-cos(tilt*D))/2,iso=(1+cos(tilt*D))/2;let sky=dhi*iso;
  if(dhi>0&&model==="haydavies"){const rb=max(ca,0)/max(cos(zen*D),.01745),ai=dni/extraterrestrial(doy);sky=max(0,dhi*(ai*rb+(1-ai)*iso));}
  if(dhi>0&&model==="perez"){
    const k=1.041*(zen*D)**3,eps=((dhi+dni)/dhi+k)/(1+k),am=zen<90?1/(cos(zen*D)+.50572*(96.07995-zen)**-1.6364):0,delta=dhi*am/extraterrestrial(doy);
    let i=0;while(i<7&&eps>=EPS[i])i++;const f=PEREZ[i],F1=max(0,f[0]+f[1]*delta+f[2]*zen*D),F2=f[3]+f[4]*delta+f[5]*zen*D;
    sky=am?max(0,dhi*((1-F1)*iso+F1*max(ca,0)/max(cos(zen*D),cos(85*D))+F2*sin(tilt*D))):0;
  }
  return {aoi:acos(ca)/D,beam,sky,ground,total:beam+sky+ground};
}
// Cam yüzeyin geliş açısı katsayısı (tek kat cam, n=1,526, K=4 1/m, L=2 mm)
export function iamPhysical(aoi,n=1.526,K=4,L=.002){
  if(aoi>=90)return 0;const tau=a=>{a=max(a,1e-6)*D;const r=asin(sin(a)/n),rs=(sin(r-a)/sin(r+a))**2,rp=(tan(r-a)/tan(r+a))**2;return (1-(rs+rp)/2)*exp(-K*L/cos(r));};
  return clip(tau(aoi)/tau(0),0,1);
}
// Hücre sıcaklığı
export const cellFaiman=(g,ta,ws,u0=25,u1=6.84)=>ta+g/(u0+u1*ws);
export const cellNoct=(g,ta,noct=45)=>ta+g/800*(noct-20);
// Tek eksenli yatay izleyici (geri izlemeli). rot: + batı yönü (eksen 180 iken), null: gece
export function trackerAngle(app,azi,{axis=180,maxAngle=60,gcr=.4,backtrack=true}={}){
  if(app>90)return null;
  const x=sin(app*D)*sin((azi-axis)*D),z=cos(app*D);let r=atan2(x,z)/D;
  if(backtrack){const t=abs(cos(r*D)/gcr);if(t<1)r-=sign(r)*acos(t)/D;}
  r=clip(r,-maxAngle,maxAngle);
  return {rot:r,tilt:abs(r),az:((axis+(r<0?-90:90))%360+360)%360};
}
// Ön sıranın düşürdüğü gölgenin panel yüzeyindeki payı (0–1); satırlar yüzey azimutuna dik
export function rowShade(app,azi,tilt,az,gcr){
  if(app>=90||tilt<=0)return 0;const psz=atan2(sin(app*D)*cos((azi-az)*D),cos(app*D)),d=cos(psz-tilt*D);
  if(d<=0)return 0;return clip(1-cos(psz)/(gcr*d),0,1);
}
// Ön sıranın gökyüzünü kapatmasıyla yayılı ışınım kaybı (Passias)
export function maskingLoss(tilt,gcr){
  if(tilt<=0)return 0;const b=tilt*D,X=1/gcr,c=cos(b),s=sin(b),N=400;
  // ortalama maske açısı: panel boyunca sayısal ortalama 
  let psi=0;for(let i=0;i<N;i++){const h=(i+.5)/N;psi+=atan2((1-h)*s,X-(1-h)*c);}psi/=N;
  return 1-cos(psi/2)**2;
}
export const dcPower=(g,tc,pdc0,gamma=-.0035)=>max(0,g/1000*pdc0*(1+gamma*(tc-25)));
// PVWatts V5 evirici eğrisi; kırpma pac0'da
export function inverterAC(pdc,pac0,eta=.98,ref=.9637){
  if(pdc<=0)return 0;const pdc0=pac0/eta,z=pdc/pdc0;if(z>=1)return pac0;
  return clip(pdc*eta/ref*(-.0162*z-.0059/z+.9858),0,pac0);
}
// Sabit verimli basit hesap (elle denetim için)
export const simpleAC=({pdc0,g,tc=25,gamma=-.0035,eta=.96,pac=Infinity})=>min(pac,dcPower(g,tc,pdc0,gamma)*eta);

// Panel türleri. gamma: güç sıcaklık katsayısı (1/°C); tipik veri sayfası aralığının ortası, üretici değeri değildir.
export const MODULES={
  mono:{n:"Mono PERC",en:"Mono PERC",gamma:-.0035,lid:.015,bifi:0,degr:.005,eff:.21},
  topcon:{n:"TOPCon çift yüzlü",en:"Bifacial TOPCon",gamma:-.0030,lid:.004,bifi:.8,degr:.004,eff:.225},
  poly:{n:"Polikristal",en:"Polycrystalline",gamma:-.0041,lid:.015,bifi:0,degr:.007,eff:.175},
  thin:{n:"İnce film (CdTe)",en:"Thin film (CdTe)",gamma:-.0028,lid:0,bifi:0,degr:.005,eff:.19}
};
// Kayıplar (oran). PVWatts varsayılanlarına yakın; sahaya göre değiştirilir.
export const PV_LOSS={soiling:.02,mismatch:.02,wiring:.015,other:.005,acWiring:.01,trafo:.01,availability:.01};
export const PV_DEFAULT={mwdc:10,mwac:8,track:false,tilt:30,az:180,gcr:.4,module:"mono",etaInv:.98,albedo:.2,model:"perez",maxAngle:60,limit:Infinity};

// Güneş konumu dizisi (saat ortası). wx: {n,ghi,dni,dhi,t,ws50,tz,lat,lon}
export function sunSeries(wx,year=2019){
  if(wx._sun)return wx._sun;const n=wx.n,z=new Float32Array(n),a=new Float32Array(n),t0=Date.UTC(year,0,1)-wx.tz*36e5+18e5;
  for(let i=0;i<n;i++){const s=sunPosition(t0+i*36e5,wx.lat,wx.lon);z[i]=s.app;a[i]=s.azi;}
  return wx._sun={z,a};
}
const WS2=(2/50)**.14; // 50 m rüzgârından panel yüksekliğine (2 m) güç yasası
// Bir saatin santral çıktısı; loss verilirse enerji adımlarını biriktirir (MWh, 1 saatlik adım)
export function pvHour(c,wx,i,sun,loss){
  const zen=sun.z[i],azi=sun.a[i],ghi=wx.ghi[i];if(zen>=89.5||ghi<=0)return 0;
  const m=MODULES[c.module]||MODULES.mono,L=c.loss||PV_LOSS,doy=floor(i/24)+1;let tilt=c.tilt,az=c.az,shade=0,mask=0;
  if(c.track){const r=trackerAngle(zen,azi,c);if(!r)return 0;tilt=r.tilt;az=r.az;}
  else{shade=rowShade(zen,azi,tilt,az,c.gcr);mask=c._mask??=maskingLoss(tilt,c.gcr);}
  const p=planeOfArray({ghi,dni:wx.dni[i],dhi:wx.dhi[i],zen,azi,tilt,az,albedo:c.albedo,doy,model:c.model});
  // çift yüzlü kazanç: yerden yansıyanın sıra aralığından arka yüze ulaşan kısmı (basit görüş katsayısı, tahmin)
  const rear=m.bifi?m.bifi*c.albedo*ghi*(1-c.gcr)*.5*.9:0;
  const beam=p.beam*(1-shade)*iamPhysical(p.aoi),dif=(p.sky*(1-mask)+p.ground)*.95,g=(beam+dif)*(1-L.soiling)+rear;
  const ws=wx.ws50[i]*WS2,tc=cellFaiman(g,wx.t[i],ws),dc0=g/1000*c.mwdc,dc1=max(0,dc0*(1+m.gamma*(tc-25)));
  const dc=dc1*(1-m.lid)*(1-L.mismatch)*(1-L.wiring)*(1-L.other),pac0=c.mwac,z=dc/(pac0/c.etaInv);
  const raw=dc>0?dc*c.etaInv/.9637*(-.0162*min(1,z)-.0059/max(1e-6,z)+.9858):0,ac=clip(raw,0,pac0);
  const net=ac*(1-L.acWiring)*(1-L.trafo)*(1-L.availability),out=min(net,c.limit??Infinity);
  if(loss){const k=c.mwdc/1000;loss.ghi+=ghi*k;loss.poa+=p.total*k;loss.opt+=g*k;loss.temp+=dc1;loss.dc+=dc;loss.inv+=max(0,raw);loss.clip+=ac;loss.net+=net;loss.out+=out;}
  return out;
}
// Yıllık benzetim. Dönüş: saatlik MW dizisi, yıllık MWh, kayıp basamakları
export function simulatePV(cfg,wx){
  const c={...PV_DEFAULT,...cfg},sun=sunSeries(wx),out=new Float64Array(wx.n),l={ghi:0,poa:0,opt:0,temp:0,dc:0,inv:0,clip:0,net:0,out:0};let e=0;
  for(let i=0;i<wx.n;i++)e+=out[i]=pvHour(c,wx,i,sun,l);
    return {mw:out,mwh:e,loss:l,cf:e/(c.mwac*wx.n),yield:e/c.mwdc,poa:l.poa/c.mwdc,ghi:l.ghi/c.mwdc,pr:l.poa?e/l.poa:0};
}
