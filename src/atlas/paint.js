import { TILE, PAD, tilePaths, landMask, latitude, east, south, readAtlas } from "./geography.js";
import { biome, colours, variation, wash } from "./biomes.js";
import { stamp, pen, landscape, ocean, village } from "./brushes.js";
import { sights, drawSight } from "./landmarks.js";
import cities from "../data/cities.json";

// In logical pixels. The extra rectangle allows long shadows and illustrations
// to cross tile boundaries without clipping. The same buffers serve every tile.
const span=TILE+2*PAD, step=8, small=span/step, tau=2*Math.PI;
const places=cities.map(([,,lat,lon,pop,,cap])=>({x:east(lon),y:south(lat),pop,cap}));
const rgb={m:"#f00",d:"#0f0",f:"#00f"};
function surface(n){
  const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(n,n):document.createElement("canvas");
  canvas.width=canvas.height=n;
  return canvas.getContext("2d",{willReadFrequently:true});
}
function clear(c,scale,margin=PAD){
  c.setTransform(1,0,0,1,0,0);
  c.globalCompositeOperation="source-over";c.globalAlpha=1;
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.setTransform(scale,0,0,scale,margin*scale,margin*scale);
  c.lineJoin="round";c.lineCap="round";
}

// A coarse climate field controls both the paper colours and the vegetation.
// Never read back the full-size artwork, even at high pixel density.
const inverse={win:"sum",spr:"aut",sum:"win",aut:"spr"};
const permanent=new Set(["desert","ice","savanna","jungle","outback","canyon","islands"]);
const tint={aut:[231,156,59],win:[237,249,255],sum:[239,213,104]};
function climate(c,mask,paths,z,ox,oy,size,season){
  clear(c,1/step);
  c.drawImage(mask.canvas,-PAD,-PAD,span,span);
  c.globalCompositeOperation="source-atop";
  for(const k of ["f","d","m"]){
    c.fillStyle=rgb[k];
    c.fill(paths[k]);
  }
  const im=c.getImageData(0,0,small,small),a=im.data;
  const seasons=[],zones=[],types=[],land=[];
  for(let y=0;y<small;y++){
    const v=(oy+y*step-PAD+step/2)/size,lat=latitude(v);
    const local=lat<0?inverse[season]:season;
    const strength=Math.min(1,Math.max(0,(Math.abs(lat)-24)/18));
    for(let x=0;x<small;x++){
      const i=y*small+x,u=(ox+x*step-PAD+step/2)/size;
      const lon=(u-Math.floor(u))*360-180;
      const t=a[i*4]>=128?"m":a[i*4+1]>=128?"d":a[i*4+2]>=128?"f":"";
      const b=biome(lon,lat,t);
      land.push(a[i*4+3]>160);types.push(t);zones.push(b);
      const [low,high]=colours[b];
      const scale=Math.max(8,2**z*2);
      const f=.08+.36*wash(u*32,v*32,32)+.51*wash(u*scale,v*scale,scale)+
        .19*wash(u*scale*4,v*scale*4,scale*4);
      const paint=tint[local];
      const coverage=!paint||permanent.has(b)?0:strength*(local==="win"?
        Math.min(.96,.56+.57*f+(t==="m"?.2:0)):local==="aut"?.38+.28*f:.24);
      seasons.push(coverage>.3?local:"");
      for(let j=0;j<3;j++){
        const base=low[j]+(high[j]-low[j])*f;
        a[4*i+j]=coverage?base+(paint[j]-base)*coverage:base;
      }
      a[i*4+3]=255;
    }
  }
  c.putImageData(im,0,0);
  return (x,y)=>{
    const i=Math.floor((y+PAD)/step)*small+Math.floor((x+PAD)/step);
    return {season:seasons[i],b:zones[i],t:types[i],land:land[i]};
  };
}

// Long, hand-drawn contour bands. Integer periods keep both sides of the
// date line aligned. Only the fine lines change density at parcel zoom.
function contours(c,ox,oy,size,z){
  const spacing=z<=2?11:z<8?15:21;
  const f=tau*Math.max(1,Math.round(size/430))/size;
  const bend=(x,y)=>20*Math.sin(x*f+y*.005)+7*Math.cos(x*f*3-y*.016)+
    6*Math.sin(x*f*2+y*.018+Math.sin(y*.01));
  const stroke=new Path2D();
  for(let j=Math.floor((oy-PAD-48)/spacing);j*spacing<oy+TILE+PAD+48;j++){
    const y=j*spacing,band=new Path2D();
    for(let x=-PAD;x<=TILE+PAD;x+=8){
      const v=y-oy+bend(x+ox,y);
      if(x===-PAD){stroke.moveTo(x,v);band.moveTo(x,v);}
      else{stroke.lineTo(x,v);band.lineTo(x,v);}
    }
    if(j%4===0){
      for(let x=TILE+PAD;x>=-PAD;x-=8){
        const v=y+2.5*spacing;
        band.lineTo(x,v-oy+bend(x+ox,v));
      }
      band.closePath();
      c.fillStyle=j%8===0?"#fff7a52c":"#38784b17";c.fill(band);
    }
  }
  c.strokeStyle="#fff9cf57";c.lineWidth=.94;c.stroke(stroke);
}

function streams(c,paths,z){
  for(const [name,factor] of [["creek",.44],["stream",.66],["river",1]]){
    const w=Math.max(.65,Math.min(4,z*.39)*factor);
    c.strokeStyle="#f8ffcf83";c.lineWidth=w+1.45;c.stroke(paths[name]);
    c.strokeStyle="#318e91";c.lineWidth=w;c.stroke(paths[name]);
    if(w>2){c.strokeStyle="#5abac0";c.lineWidth=w*.52;c.stroke(paths[name]);}
  }
}

function sea(c,ox,oy,size){
  const grad=c.createLinearGradient(0,-oy,0,size);
  for(const [f,col] of [[0,"#497e90"],[.23,"#215f71"],[.5,"#167781"],[.77,"#205c72"],[1,"#497e90"]])
    grad.addColorStop(f,col);
  c.fillStyle=grad;c.fillRect(-PAD,-PAD,span,span);
  c.beginPath();
  for(let n=-PAD;n<=TILE+PAD;n+=64){
    c.moveTo(n,-PAD);c.lineTo(n,TILE+PAD);
    c.moveTo(-PAD,n);c.lineTo(TILE+PAD,n);
  }
  c.strokeStyle="#bcfff216";c.lineWidth=.8;c.stroke();
  for(let j=0;j<10;j++){
    const y=j*64-64;
    c.beginPath();
    for(let x=-PAD;x<=TILE+PAD;x+=8){
      const a=(x+ox)*tau/512;
      c.lineTo(x,y+22*Math.cos(a+(y+oy)*.003)+6*Math.sin(a*2));
    }
    c.strokeStyle=j%2?"#81e9d40b":"#012b4911";c.lineWidth=13;c.stroke();
  }
}

// Each parent cell hands its landmark to one child. Other children get
// new detail. Zooming in keeps a ridge or grove at its original position.
function scatter(i,j,z){
  const levels=Math.max(0,z-4);
  let a,b,rand;
  for(let k=levels;k>=0;k--){
    const col=i>>k,row=j>>k;
    if(k<levels){
      a=a*2-(col&1);b=b*2-(row&1);
      if(a>=0&&a<1&&b>=0&&b<1)continue;
    }
    const seed=z-k;
    rand=n=>variation(col,row,52*n+seed);
    a=.225+rand(1)*.55;b=.215+rand(2)*.57;
  }
  return {a,b,rand};
}

function scenery(c,field,z,ox,oy,size){
  const p=pen(c),cell=z<3?32:z===3?48:64,across=Math.round(size/cell);
  const pitch=size/across;
  const rows=[],special=[];
  if(z>=4&&z<=10)for(const [kind,,,lat,lon] of sights){
    const x=east(lon)*size-ox,y=south(lat)*size-oy;
    if(x<-PAD||x>TILE+PAD||y<-PAD||y>TILE+PAD)continue;
    const scale=z===4?.79:z===5?1:z<9?1.2:.94;
    if(!special.some(a=>Math.hypot(x-a.x,y-a.y)<54*scale))special.push({x,y,scale,kind});
  }
  // An object is sampled from its world cell, never from a per-tile sequence.
  for(let j=Math.floor((oy-PAD)/pitch);j<=(oy+TILE+PAD)/pitch;j++){
    for(let i=Math.floor((ox-PAD)/pitch);i<=(ox+TILE+PAD)/pitch;i++){
      const {a,b:dy,rand}=scatter((i+across)%across,j,z);
      const x=(i+a)*pitch-ox,y=(j+dy)*pitch-oy;
      if(x<-43||x>TILE+43||y<-12||y>TILE+48)continue;
      const {land,t,b,season}=field(x,y);
      const n=rand(3),scale=(z<3?.44:z<5?.72:z<9?.95:z>11?.62:.83)*(.68+rand(4)*.55);
      if(!land){
        if(rand(5)>.28||field(x-10,y).land||field(x+10,y).land)continue;
        rows.push([x,y,scale,()=>ocean(c,p,latitude((y+oy)/size),n,z)]);
      }else{
        const density=t==="m"?.93:t==="f"||b==="jungle"?.8:.6;
        if(rand(5)>density||!field(x-14*scale,y).land||!field(x+14*scale,y).land)continue;
        if(z>11&&rand(6)>.35)continue;
        rows.push([x,y,scale,()=>landscape(c,p,b,t,n,z,season)]);
      }
    }
  }
  if(z>=5&&z<=10)for(const place of places){
    if(z<7&&!place.cap&&place.pop<1e6)continue;
    const x=place.x*size-ox,y=place.y*size-oy;
    if(x<-25||x>TILE+25||y<-10||y>TILE+40)continue;
    const {b,land}=field(x,y);
    if(land)rows.push([x,y,place.cap?.87:.69,()=>village(c,p,b)]);
  }
  rows.sort((a,b)=>a[1]-b[1]);
  for(const row of rows){
    const [x,y]=row;
    if(!special.some(a=>Math.abs(a.x-x)<44*a.scale&&Math.abs(a.y-y-9)<35*a.scale))stamp(c,...row);
  }
  // The offshore rotors are animated in the SVG overlay.
  for(const s of special)if(s.kind!=="wind")drawSight(c,s.x,s.y,s.scale,s.kind);
}

export function createPainter(buffer,scale=1.5){
  const data=readAtlas(buffer);
  const mask=surface(span*scale),ground=surface(span*scale),out=surface(TILE*scale),field=surface(small);
  return (z,x,y,season="spr")=>{
    const ox=x*TILE,oy=y*TILE,size=TILE*2**z;
    const paths=tilePaths(data,z,x,y);
    clear(mask,scale);landMask(mask,paths);
    const sample=climate(field,mask,paths,z,ox,oy,size,season);
    clear(ground,scale);
    ground.drawImage(field.canvas,-PAD,-PAD,span,span);
    contours(ground,ox,oy,size,z);
    streams(ground,paths,z);
    ground.globalCompositeOperation="destination-in";
    ground.drawImage(mask.canvas,-PAD,-PAD,span,span);
    clear(out,scale,0);
    sea(out,ox,oy,size);
    // Turquoise shallows, a dark lower edge, then the paper highlight.
    function coast(colour,opacity,offsets){
      mask.globalCompositeOperation="source-in";
      mask.fillStyle=colour;mask.fillRect(-PAD,-PAD,span,span);
      out.globalAlpha=opacity;
      for(const [dx,dy] of offsets)out.drawImage(mask.canvas,dx-PAD,dy-PAD,span,span);
    }
    const h=z<3?2.5:5;
    const halo=r=>[[r,0],[-r,0],[0,r],[0,-r]];
    out.imageSmoothingEnabled=false;
    coast("#74e8cf",.18,halo(h*2.25));
    coast("#85f3d2",.27,halo(h*1.45));
    coast("#155e5e",1,[[0,h+.9]]);
    coast("#569a78",1,[[0,h*.69]]);
    coast("#ecffbe",.84,halo(z<3?.6:1.28));
    out.globalAlpha=1;
    out.imageSmoothingEnabled=true;
    out.drawImage(ground.canvas,-PAD,-PAD,span,span);
    scenery(out,sample,z,ox,oy,size);
    return out.canvas;
  };
}
