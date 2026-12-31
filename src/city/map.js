// --- Şehir arazisi: gerçek yükseklik modelinden (Copernicus GLO-30) 100 m'lik hücreler ---
import { N, CELL, TERRAIN } from "../data/cityterrain.js";
export { N, CELL };
const cache={};
export function terrain(id){
  if(cache[id])return cache[id];const t=TERRAIN[id],b=atob(t.h),V=N+1,h=new Float32Array(V*V);
  for(let i=0;i<h.length;i++){let x=b.charCodeAt(2*i)|b.charCodeAt(2*i+1)<<8;if(x>32767)x-=65536;h[i]=Math.max(0,x/10);}
  const el=new Float32Array(N*N),slope=new Float32Array(N*N),water=new Uint8Array(N*N),aspect=new Float32Array(N*N);let lo=1e9,hi=-1e9;
  for(const x of h){lo=Math.min(lo,x);hi=Math.max(hi,x);}
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const a=h[r*V+c],q=h[r*V+c+1],d=h[(r+1)*V+c],e=h[(r+1)*V+c+1],i=r*N+c,gx=(q+e-a-d)/2/CELL,gy=(d+e-a-q)/2/CELL;
    el[i]=(a+q+d+e)/4;slope[i]=Math.hypot(gx,gy)*100;aspect[i]=(Math.atan2(-gx,gy)*180/Math.PI+360)%360;water[i]=[a,q,d,e].filter(x=>x<=.35).length>=3?1:0;}
  // sırt kazancı: hücrenin 500 m çevresine göre yüksekliği; rüzgâr hızı çarpanı (basit yaklaşım, CFD değildir)
  const gain=new Float32Array(N*N);for(let r=0;r<N;r++)for(let c=0;c<N;c++){let s=0,n=0;for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++){const rr=r+y,cc=c+x;if(rr<0||cc<0||rr>=N||cc>=N)continue;s+=el[rr*N+cc];n++;}gain[r*N+c]=Math.min(1.22,Math.max(.84,1+(el[r*N+c]-s/n)*.0045+(water[r*N+c]?.04:0)));}
  return cache[id]={id,lat:t.lat,lon:t.lon,h,V,el,slope,aspect,water,gain,lo,hi};
}
export const rc=i=>[i/N|0,i%N];
export const idx=(r,c)=>r<0||c<0||r>=N||c>=N?-1:r*N+c;
export const neigh=i=>{const[r,c]=rc(i);return [idx(r-1,c),idx(r,c+1),idx(r+1,c),idx(r,c-1)].filter(x=>x>=0);};
export const dist=(a,b)=>{const[r,c]=rc(a),[s,d]=rc(b);return Math.hypot(r-s,c-d);};
export function around(i,rad){const[r,c]=rc(i),o=[],R=Math.ceil(rad);for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++)if(y*y+x*x<=rad*rad+1e-9){const k=idx(r+y,c+x);if(k>=0)o.push(k);}return o;}
// eğimli arazide iki komşu hücre merkezi arasındaki gerçek uzunluk (km)
export const stepKm=(t,a,b)=>Math.hypot(CELL,t.el[a]-t.el[b])/1000;
// İki hücre arasında adım adım yol (önce uzun eksen); parmak hızlı kayınca boşluk kalmaz
export function between(a,b){const o=[];let[r,c]=rc(a);const[s,d]=rc(b);while(r!==s||c!==d){if(Math.abs(s-r)>=Math.abs(d-c))r+=Math.sign(s-r);else c+=Math.sign(d-c);o.push(idx(r,c));}return o;}
// En ucuz yol (Dijkstra): cost(a,b) hücreden hücreye maliyet, Infinity geçilmez
export function route(from,to,cost){
  const D=new Float64Array(N*N).fill(Infinity),P=new Int32Array(N*N).fill(-1),done=new Uint8Array(N*N),goal=new Set(Array.isArray(to)?to:[to]),q=[];for(const f of Array.isArray(from)?from:[from]){D[f]=0;q.push(f);}
  while(q.length){let k=0;for(let i=1;i<q.length;i++)if(D[q[i]]<D[q[k]])k=i;const a=q[k];q[k]=q[q.length-1];q.pop();if(done[a])continue;done[a]=1;if(goal.has(a)){const o=[a];while(P[o[0]]>=0)o.unshift(P[o[0]]);return {cells:o,cost:D[a]};}
    for(const b of neigh(a)){const w=cost(a,b);if(!(w<Infinity)||done[b])continue;if(D[a]+w<D[b]){D[b]=D[a]+w;P[b]=a;q.push(b);}}}
  return null;
}
