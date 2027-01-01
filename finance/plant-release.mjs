// Exercise the production bundle, including offline mode under its Pages subpath.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { types } from "./plant-model.js";

const root=process.argv[2]||"http://localhost:4280/sebeke-oyun/";
const folder=resolve(process.argv[3]||"../plant-qa");
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch();
const errors=[];
try{
  for(const [width,lang] of [[390,"tr"],[1440,"en"],[320,"ar"],[360,"fr"],[412,"es"],[1024,"de"],[375,"it"]]){
    const p=await browser.newPage({viewport:{width,height:900},isMobile:width<=440,hasTouch:width<=440,reducedMotion:"reduce"});
    p.setDefaultTimeout(30000);
    p.on("pageerror",e=>errors.push(e.message));
    p.on("request",r=>{if(new URL(r.url()).origin!==new URL(root).origin) errors.push(r.url())});
    const shot=async id=>{
      await p.evaluate(()=>document.fonts.ready);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+" overflow "+width);
      await p.screenshot({path:resolve(folder,id+"-"+lang+"-"+width+".jpg"),quality:92});
    };
    const go=async id=>{await p.goto(root+"?lang="+lang+"#"+id)};
    const act=k=>p.locator('[data-act="'+k+'"]').last().click();
    await go("bergama");
    await p.waitForSelector(".brand");
    assert.equal(await p.getAttribute("html","lang"),lang);
    await shot("finance");
    assert.equal(await p.evaluate(()=>window.scrollY),0);
    await p.click("nav [data-act=plants]");
    await p.locator("#generator").waitFor();
    assert.equal(await p.locator("[data-plant]").count(),13);
    for(const k of (lang==="tr"?types:["wind","hybrid"])){
      await p.locator('[data-plant="'+k+'"]').click();
      await p.locator(".panorama").evaluate(img=>img.decode());
      assert.ok(await p.locator(".panorama").evaluate(img=>img.naturalWidth>=1600),k+" source resolution");
      assert.match(await p.innerText("#generation"),/MWh/);
      assert.equal(await p.locator("#returns .metric").count(),8);
      assert.equal(await p.locator("#realityRows .realRow").count(),3);
      assert.equal(new URL(p.url()).hash,"#"+k);
      await shot(k);
    }
    await p.selectOption("#plantPicker","solar");
    assert.equal(new URL(p.url()).hash,"#solar");
    await p.selectOption("#plantPicker","hybrid");
    await p.click("[data-photo]");
    await p.locator(".fullPhoto").evaluate(img=>img.decode());
    await act("close");
    const field=p.locator("#generator [name=speed]");
    const before=await p.innerText("#generation");
    await field.fill("8,5");
    assert.notEqual(await p.innerText("#generation"),before);
    await field.fill("-5");
    assert.ok(await p.isDisabled("#plantExcel"));
    assert.ok(await p.isDisabled("#toProject"));
    await p.click("#resetPlant");
    assert.equal(await p.innerText("#generation"),before);
    if(["tr","en"].includes(lang)){
      const [d]=await Promise.all([p.waitForEvent("download"),p.click("#plantExcel")]);
      await d.saveAs(resolve(folder,"hybrid-"+lang+".xlsx"));
      await p.click("#toProject");
      assert.equal(await p.inputValue("#asset [name=kind]"),"hybrid");
      await p.fill("#asset [name=project]","Private-SPV");
      await p.click("#asset [type=submit]");
      await p.waitForSelector("#portfolio");
      assert.match(await p.innerText("#rows"),/Private-SPV/);
      await act("share");
      assert.equal(await p.inputValue("#publicLink"),root+"?lang="+lang+"#bergama");
      await act("close");
      await go("tucannon");
      await act("year-2018");
      assert.match(await p.innerText("#rows"),/2018/);
      await act("share");
      const publicCase=new URL(await p.inputValue("#publicLink"));
      assert.ok(publicCase.searchParams.has("stress"));
      assert.equal(publicCase.searchParams.get("year"),"2018");
      assert.equal(publicCase.hash,"#tucannon");
      await act("close");
      await shot("tucannon");
      await p.waitForFunction(()=>navigator.serviceWorker.controller);
      await p.context().setOffline(true);
      await go("river");
      await p.reload();
      await p.locator("#generator").waitFor();
      await p.locator(".panorama").evaluate(img=>img.decode());
      await p.fill("#generator [name=flow]","0");
      assert.equal(await p.innerText("#generation"),"0 MWh");
    }
    await p.close();
    console.log("PASS",width,lang);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
