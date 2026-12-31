// --- Elektrik şebekesi: dengeli üç faz, tek hat eşdeğeri ---
// net={buses:[{id,kv,p,q,slack?,v?}],branches:[{id,a,b,line,km,n?}|{id,a,b,trafo,n?}|{id,a,b,r,x,b}]}
// p,q: MW/MVAr, üretim artı, tüketim eksi. line/trafo: lines.js kaydı. on:false = açık (enerjisiz).
// Çözücüler: solveDC (kayıpsız, gerilimsiz yaklaşım), solveRadial (geri-ileri süpürme), solveNR (Newton-Raphson).
// solve() ada başına uygun olanı seçer. Yakınsamayan ada için sayı uydurulmaz: ok=false ve neden döner.
const SB=100,{abs,sqrt,hypot,cos,sin,atan2,max}=Math;
export function branchPU(br,kvA,kvB){
  const n=br.n||1;
  if(br.line){const l=br.line,zb=kvA*kvA/SB,w=100*Math.PI;return {r:l.r*br.km/zb/n,x:l.x*br.km/zb/n,g:0,b:w*l.c*1e-9*br.km*zb*n,rate:l.ka*n,kind:"line"};}
  if(br.trafo){const t=br.trafo,s=SB/t.s,rk=t.pk/1000/t.s,z=t.uk/100,k=(t.hv/kvA)**2;const g=t.pfe/1000/SB,y=t.i0/100*t.s/SB;
    return {r:rk*s*k/n,x:sqrt(max(0,z*z-rk*rk))*s*k/n,g:g*n,b:-sqrt(max(0,y*y-g*g))*n,rate:t.s*n,kind:"trafo"};}
  return {r:br.r||0,x:br.x||1e-6,g:br.g||0,b:br.b||0,rate:br.rate||Infinity,kind:br.kind||"line"};
}
// Bağlı bileşenler; slack içermeyen ada enerjisizdir
export function islands(net){
  const ix=new Map(net.buses.map((b,i)=>[b.id,i])),adj=net.buses.map(()=>[]);
  net.branches.forEach((br,k)=>{if(br.on===false)return;const a=ix.get(br.a),b=ix.get(br.b);if(a==null||b==null)return;adj[a].push([b,k]);adj[b].push([a,k]);});
  const seen=new Array(net.buses.length).fill(-1),out=[];
  net.buses.forEach((_,s)=>{if(seen[s]>=0)return;const id=out.length,nodes=[s],edges=new Set();seen[s]=id;for(let i=0;i<nodes.length;i++)for(const[j,k]of adj[nodes[i]]){edges.add(k);if(seen[j]<0){seen[j]=id;nodes.push(j);}}
    const sl=nodes.filter(i=>net.buses[i].slack);out.push({nodes,edges:[...edges],slack:sl[0]??-1,live:sl.length>0,radial:edges.size===nodes.length-1&&sl.length===1});});
  return {ix,adj,list:out,of:seen};
}
export function solve(net,{method="auto",tol=1e-8,maxIter=40}={}){
  const g=islands(net),B=net.buses,n=B.length,v=new Array(n).fill(0),th=new Array(n).fill(0),res={ok:true,islands:g.list,method:[],iter:0,bus:{},branch:{},loss:0,dead:[],reason:null,ix:g.ix};
  const pu=net.branches.map(br=>{const a=g.ix.get(br.a),b=g.ix.get(br.b);return a==null||b==null?null:{...branchPU(br,B[a].kv,B[b].kv),f:a,t:b,on:br.on!==false};});
  for(const s of g.list){
    if(!s.live){res.dead.push(...s.nodes.map(i=>B[i].id));continue;}
    const use=method==="auto"?(s.radial?"radial":"nr"):method,r=use==="radial"?(s.radial?radial(B,pu,g,s,tol,200):{ok:false,reason:"halkalı ağda süpürme yöntemi kullanılmaz"}):use==="dc"?dc(B,pu,s):newton(B,pu,s,tol,maxIter);
    res.method.push(use);res.iter=max(res.iter,r.iter||0);
    if(!r.ok){res.ok=false;res.reason=r.reason||"yakınsamadı";s.failed=true;continue;}
    s.nodes.forEach((i,k)=>{v[i]=r.v[k];th[i]=r.th[k];});
  }
  B.forEach((b,i)=>{res.bus[b.id]={v:v[i],th:th[i]*180/Math.PI,live:v[i]>0};});
  const inj=new Map();
  net.branches.forEach((br,k)=>{const p=pu[k];if(!p||!p.on||!(v[p.f]>0)||!(v[p.t]>0)){res.branch[br.id]={p:0,q:0,loss:0,load:0,i:0,live:false};return;}
    const dcOnly=method==="dc",f=dcOnly?{pa:(th[p.f]-th[p.t])/p.x,qa:0,pb:(th[p.t]-th[p.f])/p.x,qb:0}:flow(p,v[p.f],th[p.f],v[p.t],th[p.t]),
      ia=hypot(f.pa,f.qa)/v[p.f],ib=hypot(f.pb,f.qb)/v[p.t],kA=max(ia*SB/(sqrt(3)*B[p.f].kv),p.kind==="line"?ib*SB/(sqrt(3)*B[p.t].kv):0),
      load=p.kind==="trafo"?max(ia,ib)*SB/p.rate:kA/p.rate,loss=(f.pa+f.pb)*SB;
    res.branch[br.id]={p:f.pa*SB,q:f.qa*SB,pb:f.pb*SB,qb:f.qb*SB,loss,load,i:kA,live:true};res.loss+=loss;
    inj.set(p.f,[(inj.get(p.f)?.[0]||0)+f.pa,(inj.get(p.f)?.[1]||0)+f.qa]);inj.set(p.t,[(inj.get(p.t)?.[0]||0)+f.pb,(inj.get(p.t)?.[1]||0)+f.qb]);});
  res.slack={};for(const s of g.list)if(s.live&&!s.failed){const i=s.slack,q=inj.get(i)||[0,0];res.slack[B[i].id]={p:q[0]*SB-(B[i].p||0),q:q[1]*SB-(B[i].q||0)};}
  return res;
}
const flow=(p,va,ta,vb,tb)=>{const d=p.r*p.r+p.x*p.x,g=p.r/d,b=-p.x/d,c=cos(ta-tb),s=sin(ta-tb),gs=p.g/2,bs=p.b/2;
  return {pa:va*va*(g+gs)-va*vb*(g*c+b*s),qa:-va*va*(b+bs)-va*vb*(g*s-b*c),pb:vb*vb*(g+gs)-va*vb*(g*c-b*s),qb:-vb*vb*(b+bs)+va*vb*(g*s+b*c)};};
// Geri-ileri süpürme (Shirmohammadi 1988): tek kaynaklı, dallanan ağ
function radial(B,pu,g,s,tol,maxIter){
  const order=[s.slack],par=new Map([[s.slack,[-1,-1]]]);for(let i=0;i<order.length;i++)for(const[j,k]of g.adj[order[i]])if(!par.has(j)){par.set(j,[order[i],k]);order.push(j);}
  const v0=B[s.slack].v||1,re=new Map(order.map(i=>[i,v0])),im=new Map(order.map(i=>[i,0])),ys=new Map(order.map(i=>[i,[0,0]]));
  for(const k of s.edges){const p=pu[k];for(const e of[p.f,p.t]){const y=ys.get(e);y[0]+=p.g/2;y[1]+=p.b/2;}}
  let it=0,err=1;
  for(;it<maxIter&&err>tol;it++){
    const ir=new Map(),ii=new Map();
    for(let n=order.length-1;n>0;n--){const i=order[n],a=re.get(i),b=im.get(i),m=a*a+b*b,P=-(B[i].p||0)/SB,Q=-(B[i].q||0)/SB,y=ys.get(i);
      const cr=(P*a+Q*b)/m+y[0]*a-y[1]*b+(ir.get(i)||0),ci=(P*b-Q*a)/m+y[0]*b+y[1]*a+(ii.get(i)||0);ir.set(i,cr);ii.set(i,ci);const pa=par.get(i)[0];ir.set(pa,(ir.get(pa)||0)+cr);ii.set(pa,(ii.get(pa)||0)+ci);}
    err=0;
    for(let n=1;n<order.length;n++){const i=order[n],[pa,k]=par.get(i),p=pu[k],a=ir.get(i),b=ii.get(i),nr=re.get(pa)-(p.r*a-p.x*b),ni=im.get(pa)-(p.r*b+p.x*a);err=max(err,hypot(nr-re.get(i),ni-im.get(i)));re.set(i,nr);im.set(i,ni);}
    if(!(err<10)||[...re.values()].some(x=>!isFinite(x)))return {ok:false,iter:it,reason:"süpürme ıraksadı (gerilim çökmesi olası)"};
  }
  const v=s.nodes.map(i=>hypot(re.get(i),im.get(i)));if(err>tol||v.some(x=>x<.3))return {ok:false,iter:it,reason:"süpürme yakınsamadı"};
  return {ok:true,iter:it,v,th:s.nodes.map(i=>atan2(im.get(i),re.get(i)))};
}
function local(s){const m=new Map(s.nodes.map((i,k)=>[i,k]));return m;}
function dc(B,pu,s){
  const m=local(s),n=s.nodes.length,sl=m.get(s.slack),A=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n);
  for(const k of s.edges){const p=pu[k],i=m.get(p.f),j=m.get(p.t),y=1/p.x;A[i][i]+=y;A[j][j]+=y;A[i][j]-=y;A[j][i]-=y;}
  s.nodes.forEach((i,k)=>b[k]=(B[i].p||0)/SB);A[sl].fill(0);A[sl][sl]=1;b[sl]=0;const x=lu(A,b);
  return x?{ok:true,iter:1,v:new Array(n).fill(1),th:[...x]}:{ok:false,reason:"tekil matris"};
}
function newton(B,pu,s,tol,maxIter){
  const m=local(s),n=s.nodes.length,sl=m.get(s.slack),G=Array.from({length:n},()=>new Float64Array(n)),Bm=Array.from({length:n},()=>new Float64Array(n));
  for(const k of s.edges){const p=pu[k],i=m.get(p.f),j=m.get(p.t),d=p.r*p.r+p.x*p.x,g=p.r/d,b=-p.x/d;G[i][i]+=g+p.g/2;G[j][j]+=g+p.g/2;Bm[i][i]+=b+p.b/2;Bm[j][j]+=b+p.b/2;G[i][j]-=g;G[j][i]-=g;Bm[i][j]-=b;Bm[j][i]-=b;}
  const v=new Float64Array(n).fill(1),th=new Float64Array(n),ps=s.nodes.map(i=>(B[i].p||0)/SB),qs=s.nodes.map(i=>(B[i].q||0)/SB),id=[...Array(n).keys()].filter(i=>i!==sl),N=id.length;v[sl]=B[s.slack].v||1;
  const pos=new Int32Array(n).fill(-1);id.forEach((i,k)=>pos[i]=k);
  const nb=G.map((r,i)=>[...r.keys()].filter(j=>r[j]||Bm[i][j]));
  for(let it=0;it<=maxIter;it++){
    const P=new Float64Array(n),Q=new Float64Array(n);for(let i=0;i<n;i++)for(const j of nb[i]){const d=th[i]-th[j],c=cos(d),q=sin(d);P[i]+=v[i]*v[j]*(G[i][j]*c+Bm[i][j]*q);Q[i]+=v[i]*v[j]*(G[i][j]*q-Bm[i][j]*c);}
    const f=new Float64Array(2*N);let e=0;id.forEach((i,k)=>{f[k]=ps[i]-P[i];f[N+k]=qs[i]-Q[i];e=max(e,abs(f[k]),abs(f[N+k]));});
    if(!isFinite(e))return {ok:false,iter:it,reason:"Newton-Raphson ıraksadı"};
    if(e<tol)return v.some(x=>x<.3)?{ok:false,iter:it,reason:"düşük gerilim çözümü"}:{ok:true,iter:it,v:[...v],th:[...th]};
    // 2×2 bloklu seyrek Jacobian: satır i, komşu j → [∂P/∂θ, ∂P/∂V, ∂Q/∂θ, ∂Q/∂V]
    const J=id.map(i=>{const row=new Map();for(const j of nb[i]){if(pos[j]<0)continue;if(i===j)row.set(pos[j],[-Q[i]-Bm[i][i]*v[i]*v[i],P[i]/v[i]+G[i][i]*v[i],P[i]-G[i][i]*v[i]*v[i],Q[i]/v[i]-Bm[i][i]*v[i]]);
      else{const d=th[i]-th[j],c=cos(d),q=sin(d),h=v[i]*v[j]*(G[i][j]*q-Bm[i][j]*c),k=v[i]*v[j]*(G[i][j]*c+Bm[i][j]*q);row.set(pos[j],[h,k/v[j],-k,h/v[j]]);}}return row;});
    const dx=sparseLU(J,f,N);if(!dx)return {ok:false,iter:it,reason:"tekil Jacobian"};id.forEach((i,k)=>{th[i]+=dx[k];v[i]+=dx[N+k];});
  }
  return {ok:false,iter:maxIter,reason:"Newton-Raphson yakınsamadı"};
}
// Bloklu seyrek Gauss eleme; sıra en az komşulu düğümden (dağıtım ağında dolgu çok az). Zayıf köşegen blokta null döner.
function sparseLU(J,f,N){
  const bp=f.slice(0,N),bq=f.slice(N),act=new Uint8Array(N).fill(1),ord=[],inv=[];
  for(let s=0;s<N;s++){let k=-1;for(let i=0;i<N;i++)if(act[i]&&(k<0||J[i].size<J[k].size))k=i;const D=J[k].get(k);if(!D)return null;const det=D[0]*D[3]-D[1]*D[2];if(abs(det)<1e-14)return null;const I=[D[3]/det,-D[1]/det,-D[2]/det,D[0]/det];act[k]=0;ord.push(k);inv[k]=I;J[k].delete(k);
    for(const i of J[k].keys()){const R=J[i],a=R.get(k);R.delete(k);const l0=a[0]*I[0]+a[1]*I[2],l1=a[0]*I[1]+a[1]*I[3],l2=a[2]*I[0]+a[3]*I[2],l3=a[2]*I[1]+a[3]*I[3];
      for(const[j,u]of J[k]){let t=R.get(j);if(!t)R.set(j,t=[0,0,0,0]);t[0]-=l0*u[0]+l1*u[2];t[1]-=l0*u[1]+l1*u[3];t[2]-=l2*u[0]+l3*u[2];t[3]-=l2*u[1]+l3*u[3];}
      bp[i]-=l0*bp[k]+l1*bq[k];bq[i]-=l2*bp[k]+l3*bq[k];}}
  const x=new Float64Array(2*N);for(let s=N-1;s>=0;s--){const k=ord[s],I=inv[k];let a=bp[k],b=bq[k];for(const[j,u]of J[k]){a-=u[0]*x[j]+u[1]*x[N+j];b-=u[2]*x[j]+u[3]*x[N+j];}x[k]=I[0]*a+I[1]*b;x[N+k]=I[2]*a+I[3]*b;}return x;
}
function lu(A,b){
  const n=b.length;for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(abs(A[r][c])>abs(A[p][c]))p=r;if(abs(A[p][c])<1e-14)return null;if(p!==c){[A[p],A[c]]=[A[c],A[p]];[b[p],b[c]]=[b[c],b[p]];}
    const R=A[c];for(let r=c+1;r<n;r++){const q=A[r];if(!q[c])continue;const f=q[c]/R[c];for(let k=c;k<n;k++)q[k]-=f*R[k];b[r]-=f*b[c];}}
  const x=new Float64Array(n);for(let r=n-1;r>=0;r--){let s=b[r];for(let k=r+1;k<n;k++)s-=A[r][k]*x[k];x[r]=s/A[r][r];}return x;
}
// N-1: her dalı sırayla aç; enerjisiz kalan yük ve aşırı yüklenen dallar
export function nMinus1(net,{limit=1,only=null}={}){
  return net.branches.filter(b=>b.on!==false&&(!only||only(b))).map(br=>{const r=solve({buses:net.buses,branches:net.branches.map(b=>b===br?{...b,on:false}:b)});
    const lost=net.buses.filter(b=>r.dead.includes(b.id)&&(b.p||0)<0),over=Object.entries(r.branch).filter(([,x])=>x.load>limit).map(([id,x])=>({id,load:x.load}));
    return {out:br.id,ok:r.ok&&!lost.length&&!over.length,solved:r.ok,lost:lost.map(b=>b.id),mw:lost.reduce((a,b)=>a-b.p,0),over};});
}
// Güvenilirlik endeksleri (IEEE 1366). events: [{customers,hours,mwh}]
export function reliability(events,customers){const ci=events.reduce((a,e)=>a+e.customers,0),cmi=events.reduce((a,e)=>a+e.customers*e.hours,0);return {saifi:ci/customers,saidi:cmi/customers,caidi:ci?cmi/ci:0,ens:events.reduce((a,e)=>a+(e.mwh||0),0)};}
