// Static source geometry, indexed once per drawing worker in normalised Mercator.
import terrain from "../data/terrain.json";

export const TILE=512, PAD=64;
export const east=lon=>(lon+180)/360;
export const south=lat=>.5-Math.asinh(Math.tan(Math.max(-85.051129,Math.min(85.051129,lat))*Math.PI/180))/(2*Math.PI);
export const latitude=y=>Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI;
const BLOCK=48;

function bounds(p,from,end){
  let l=1,r=0,t=1,b=0;
  for(let i=from;i<end;i+=2){
    l=Math.min(l,p[i]);r=Math.max(r,p[i]);
    t=Math.min(t,p[i+1]);b=Math.max(b,p[i+1]);
  }
  return {l,r,t,b};
}
function index(p){
  const blocks=[];
  for(let start=0;start<p.length;start+=BLOCK*2){
    const end=Math.min(start+BLOCK*2,p.length);
    blocks.push({...bounds(p,start,end),start,end});
  }
  return {...bounds(p,0,p.length),p,blocks};
}

export function readAtlas(buf){
  const v=new DataView(buf);
  if(v.getUint32(0)!==0x57415431)throw new Error("Invalid atlas geometry");
  const [w,s,e,n]=[4,8,12,16].map(i=>v.getFloat32(i,true));
  const coast=[east(w),south(n),east(e),south(s)];
  const groups={land:[],lake:[],tr:[],m:[],d:[],f:[],river:[],stream:[],creek:[]};
  let offset=24;
  for(let count=v.getUint32(20,true);count>0;count--){
    const kind=v.getUint8(offset),rank=v.getUint8(offset+1);
    const line=rank<3?"river":rank<5?"stream":"creek";
    const group=groups[["land","lake",line,"tr"][kind]];
    const len=v.getUint32(offset+2,true);offset+=6;
    const p=new Float64Array(len*2);
    for(let i=0;i<len*2;i+=2){
      p[i]=east(v.getInt32(offset,true)/10000);
      p[i+1]=south(v.getInt32(offset+4,true)/10000);offset+=8;
    }
    group.push(index(p));
  }
  for(const {p,t} of terrain)for(const poly of p)for(const ring of poly){
    groups[t].push(index(Float64Array.from(ring.flatMap(([x,y])=>[east(x),south(y)]))));
  }
  return {groups,coast};
}

// Use complete rings for clipping. Even at street zoom, long sections on
// the same side of the tile can be represented by their first and last point.
export function tilePaths(data,z,x,y){
  const size=TILE*2**z,ox=x*TILE,oy=y*TILE;
  const top=(oy-PAD)/size,bottom=(oy+TILE+PAD)/size;
  const repeats=[0];
  if(x===0)repeats.push(-1);
  if(x===2**z-1)repeats.push(1);
  const paths={};
  for(const [name,list] of Object.entries(data.groups)){
    const path=paths[name]=new Path2D();
    if((name==="creek"&&z<5)||(name==="stream"&&z<3)||(name==="river"&&z<2))continue;
    const line=["river","stream","creek"].includes(name);
    const min=(line?3:1.15)/size;
    for(const wrap of repeats){
      const x0=ox-wrap*size,left=(x0-PAD)/size,right=(x0+TILE+PAD)/size;
      const outside=q=>q.r<left||q.l>right||q.b<top||q.t>bottom;
      for(const q of list){
        if(outside(q)||Math.max(q.r-q.l,q.b-q.t)<min)continue;
        const {p}=q;
        let a=p[0]*size-x0,b=p[1]*size-oy;
        path.moveTo(a,b);
        for(const block of q.blocks){
          const step=outside(block)?Math.max(2,block.end-block.start-2):2;
          for(let i=block.start;i<block.end;i+=step){
            const u=p[i]*size-x0,v=p[i+1]*size-oy;
            if(name!=="tr"&&Math.abs(u-a)+Math.abs(v-b)<.65&&i<p.length-2)continue;
            path.lineTo(u,v);a=u;b=v;
          }
        }
        if(!line)path.closePath();
      }
    }
  }
  const [w,n,e,s]=data.coast;
  paths.box=[w*size-ox,n*size-oy,(e-w)*size,(s-n)*size];
  return paths;
}

export function landMask(c,paths){
  c.fillStyle="#000";
  c.fill(paths.land,"evenodd");
  const [x,y,w,h]=paths.box;
  if(x<=TILE+PAD&&x+w>=-PAD&&y<=TILE+PAD&&y+h>=-PAD){
    c.clearRect(x,y,w,h);
    c.fill(paths.tr,"evenodd");
  }
  c.globalCompositeOperation="destination-out";
  c.fill(paths.lake,"evenodd");
  c.globalCompositeOperation="source-over";
}
