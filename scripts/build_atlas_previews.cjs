// Bake first-paint textures from exactly the same engine as the live tiles.
// Start npm run dev and run node scripts/build_atlas_previews.cjs [Vite URL].
const {chromium}=require("playwright");
const {writeFileSync}=require("node:fs");

(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    await page.goto(new URL("/manifest.webmanifest",process.argv[2]||"http://127.0.0.1:5173/").href);
    await page.evaluate(async()=>{
      const {createPainter}=await import("/src/atlas/paint.js");
      window.paint=createPainter(await (await fetch("/data/atlas.bin")).arrayBuffer(),1);
    });
    // XYZ tile rectangle at zoom 2 (whole world) and 5 (Türkiye and its neighbours).
    for(const [name,z,x,y,w,h] of [["world",2,0,0,4,4],["tr",5,17,11,4,2]]){
      const url=await page.evaluate(([z,x,y,w,h])=>{
        const sheet=document.createElement("canvas");
        sheet.width=w*512;sheet.height=h*512;
        const c=sheet.getContext("2d");
        for(let j=0;j<h;j++)for(let i=0;i<w;i++)
          c.drawImage(window.paint(z,x+i,y+j),i*512,j*512);
        return sheet.toDataURL("image/webp",.85);
      },[z,x,y,w,h]);
      if(!url.startsWith("data:image/webp;"))throw Error("WebP encoder unavailable");
      const file="public/textures/atlas-"+name+".webp";
      const bytes=Buffer.from(url.split(",")[1],"base64");
      writeFileSync(file,bytes);
      console.log(file,bytes.length);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
