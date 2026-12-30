// Run against Vite, with a fresh profile for each path.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const url=process.argv[2]||"http://127.0.0.1:5173/";
(async()=>{
  const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    for(const [k,width,height,lang] of [["ges",360,640,"tr"],["res",1366,768,"en"],["free",320,568,"tr"]]){
      const mobile=width<900;
      const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce"});
      p.setDefaultTimeout(45000);
      const errors=[];
      p.on("pageerror",e=>errors.push(e.message));
      await p.route(/^https:/,r=>r.abort());
      const state=()=>p.evaluate(async()=>{const {S}=await import("/src/state.js");
        return {money:S.money,sites:Object.values(S.sites),plants:S.plants,mi:S.mi,ob:S.ob,day:S.dayNo,history:S.cashHistory};});
      const screen=async name=>{
        const c=p.locator('#profileDlg[data-step="'+name+'"] .cta');
        await c.waitFor({timeout:45000});
        const rect=await c.boundingBox();
        assert.ok(rect.y>=0&&rect.y+rect.height<=height+1,JSON.stringify({width,height,name,rect}));
        assert.equal(await p.evaluate(()=>document.getElementById("profileDlg").scrollWidth<=innerWidth),true);
        if(process.env.WATTLAS_SCREENSHOTS)await p.screenshot({path:process.env.WATTLAS_SCREENSHOTS+"/"+k+"-"+name+".png"});
      };
      const next=()=>p.click(".launch .cta");
      await p.goto(url+"?lang="+lang);
      await screen("pick");
      if(k==="free"){
        await p.click('[data-launch="custom"]');
        await p.click("#profileDlg .pact button[type=button]");
        await p.click('[data-launch="free"]');
        await p.waitForSelector("#profileDlg",{state:"hidden"});
        assert.equal((await state()).sites.length,0);
        await p.click("#searchBtn");
        assert.equal(await p.isVisible("#searchIn"),true);
      }else{
        await p.click('.launch .pin[data-choice="'+k+'"]');
        assert.ok((await p.innerText(".launch .total strong")).replace(/\D/g,"")===(k==="ges"?"80000":"108000"));
        await next();await screen("review");
        await p.click('[data-launch="back"]');
        assert.equal((await state()).money,250000);
        await next();await next();await screen("build");
        const permit=await state();
        assert.equal(permit.sites.length,1);assert.equal(permit.sites[0].permit,"ok");assert.equal(permit.day,3);
        assert.equal(permit.history[0].closing,permit.money);
        if(k==="ges"){
          await p.reload();await screen("build");
          assert.deepEqual(await state(),permit);
        }
        await next();await screen("sale");
        const sale=await state();
        assert.equal(sale.plants.length,1);assert.equal(sale.plants[0].k,k);
        assert.equal(sale.plants[0].mw,5);assert.ok(sale.ob.first.rev>0);assert.equal(sale.ob.card,1);
        assert.equal(await p.locator("#firstDlg[open]").count(),0);
        await next();await screen("report");
        assert.ok((await state()).ob.repReady);
        await next();await p.waitForSelector("#profileDlg",{state:"hidden"});
        const world=await state();
        assert.ok(world.mi>=8&&!world.ob.project);
        assert.equal(Number((await p.innerText("#cash")).replace(/\D/g,"")),Math.round(world.money));
        assert.equal(await p.getAttribute("#pauseBtn","aria-pressed"),"true");
        await p.waitForFunction(()=>window.__map?.getLayer("city-lights")&&document.querySelector(".plant-marker .flag"));
        assert.equal(await p.evaluate(()=>document.getElementById("topGeneration").textContent===document.getElementById("roGen").textContent),true);
        assert.equal(await p.getAttribute(".eqtabs [aria-selected=true]","data-k"),k);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
        if(process.env.WATTLAS_SCREENSHOTS){
          await p.waitForFunction(()=>__map.isSourceLoaded("atlas"));
          await p.waitForTimeout(700);
          await p.screenshot({path:process.env.WATTLAS_SCREENSHOTS+"/"+k+"-world.png"});
        }
        await p.click(".plant-marker");
        await p.waitForSelector("#sitePower");
        await p.click(".site-details summary");
        assert.equal(await p.isVisible("#wxBox"),true);
        await p.click(".site-details summary");
        await p.click('[data-a="expand"]');
        assert.ok(await p.isVisible("#panel .eqtabs"));
        if(mobile)await p.keyboard.press("Escape");
        await p.click("#mission .mact");
        assert.equal(await p.getAttribute("#pauseBtn","aria-pressed"),"false");
        await p.reload();await p.waitForSelector("#map canvas");
        assert.equal((await state()).plants.length,1);
        assert.equal(await p.locator("#profileDlg[open],#firstDlg[open]").count(),0);
      }
      assert.deepEqual(errors,[]);await p.close();
      console.log("✓",k,lang,width,height);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
