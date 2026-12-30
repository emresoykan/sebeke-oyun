import { createPainter } from "./paint.js";

let paint;
self.onmessage=({data})=>{
  try{
    if(data.buffer)paint=createPainter(data.buffer,data.scale);
    const bitmap=paint(data.z,data.x,data.y,data.season).transferToImageBitmap();
    self.postMessage({bitmap},[bitmap]);
  }catch(error){
    self.postMessage({error:String(error)});
  }
};
