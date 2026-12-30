// MapLibre custom raster protocol. Only keep the current viewport queued
// while panning. MapLibre owns (and evicts) the resulting tile bitmaps.
let worker,busy=false,started=false,local,request;
const queue=[];
function geometry(){
  return request??=fetch(import.meta.env.BASE_URL+"data/atlas.bin").then(r=>{
    if(!r.ok)throw new Error("Atlas HTTP "+r.status);
    return r.arrayBuffer();
  }).catch(e=>{request=null;throw e;});
}

async function paint(job){
  const scale=navigator.deviceMemory<=2||devicePixelRatio<=1?1:1.5;
  const buffer=await geometry();
  if(typeof OffscreenCanvas!=="undefined"&&worker!==null){
    try{
      worker??=new Worker(new URL("./renderer.worker.js",import.meta.url),{type:"module"});
      return await new Promise((resolve,reject)=>{
        worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data.bitmap);
        worker.onerror=e=>reject(new Error(e.message));
        const {x,y,z,season}=job;
        worker.postMessage({x,y,z,season,scale,buffer:started?undefined:buffer});
        started=true;
      });
    }catch(e){
      worker?.terminate();worker=null;
      console.warn("Atlas worker",e);
    }
  }
  if(!local)local=(await import("./paint.js")).createPainter(buffer,1);
  const canvas=local(job.z,job.x,job.y,job.season);
  if(typeof createImageBitmap==="function")return createImageBitmap(canvas);
  return (await new Promise(r=>canvas.toBlob(r))).arrayBuffer();
}
async function drain(){
  if(busy)return;
  busy=true;
  while(queue.length){
    const j=queue.pop();
    if(j.signal.aborted){j.resolve({data:null});continue;}
    try{
      const data=await paint(j);
      if(j.signal.aborted){data.close?.();j.resolve({data:null});}
      else j.resolve({data});
    }catch(error){
      // The local relief below the atlas remains visible if the file is unavailable.
      console.warn("Atlas",error);j.resolve({data:null});
    }
  }
  busy=false;
}
export function atlasTile({url},{signal}){
  const [season,...tile]=url.slice("atlas://".length).split("/");
  const [z,x,y]=tile.map(Number);
  return new Promise(resolve=>{
    queue.push({season,z,x,y,signal,resolve});
    drain();
  });
}
