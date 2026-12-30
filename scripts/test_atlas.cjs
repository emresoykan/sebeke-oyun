// Run with node scripts/test_all.cjs --only atlas
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const url=process.argv[2]||"http://127.0.0.1:5173/";
const dir=process.env.WATTLAS_SCREENSHOTS;
(async()=>{
  const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:"reduce"});
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",m=>{if(/^Atlas /.test(m.text()))errors.push(m.text());});
    p.setDefaultTimeout(60000);
    await p.route(/^https:/,r=>r.abort());
    await p.addInitScript(()=>localStorage.setItem("sebeke-profile-v1",JSON.stringify({
      name:"Ada",company:"Ufuk Enerji",color:"#1F9D74",spec:"eng",created:1
    })));
    await p.goto(url+"?lang=tr");
    await p.waitForFunction(()=>window.__map?.getLayer("illustrated-atlas"));
    const capture=async name=>{
      await p.waitForFunction(()=>__map.isSourceLoaded("atlas")&&!__map.isMoving());
      if(dir){
        await p.waitForTimeout(750);
        await p.screenshot({path:dir+"/"+name+".png"});
      }
    };
    const state=()=>p.evaluate(async()=>{
      const {S}=await import("/src/state.js");
      return {sel:S.sel,money:S.money,sites:Object.keys(S.sites)};
    });
    const hour=h=>p.evaluate(async h=>{
      (await import("/src/state.js")).S.hour=h;
      (await import("/src/ui/hud.js")).render();
    },h);
    const explore=p.locator("#exploreBtn");
    const spots=p.locator(".travel-spots button");
    const visit=async i=>{
      await explore.click();
      await spots.nth(i).click();
      assert.equal(await p.isVisible("#atlasGuide"),false);
      await p.waitForFunction(i=>import("/src/atlas/landmarks.js").then(({sights})=>{
        const [,,,lat,lon,z]=sights[i],m=window.__map,c=m.getCenter();
        return Math.abs(c.lat-lat)<.01&&Math.abs(c.lng-lon)<.01&&Math.abs(m.getZoom()-z)<.01;
      }),i);
    };
    await p.evaluate(()=>{window.__atlasErrors=[];__map.on("error",e=>{
      if(e.sourceId==="atlas")__atlasErrors.push(String(e.error));
    });});
    const before=await state();
    await hour(13);
    await explore.click();
    assert.equal(await spots.count(),16);
    assert.equal(await p.locator(".travel-spots canvas").count(),16);
    await capture("kesfet");
    await p.keyboard.press("Escape");
    assert.equal(await p.isVisible("#atlasGuide"),false);
    await visit(2);await capture("gize");
    await p.getByRole("button",{name:"Sonraki durak"}).click();
    await p.waitForFunction(()=>Math.abs(__map.getCenter().lng-1.78)<.01);
    await capture("deniz");
    assert.equal(await p.locator(".offshore .propeller").count(),6);
    assert.equal(await p.locator(".sea-motion path").count(),0);
    if(dir){
      for(const [i,h,n] of [[0,13,"kapadokya"],[1,14,"norvec"],[4,6,"fuji"],[5,19,"amazon-oyun"],[8,6,"uluru"]]){
        await hour(h);await visit(i);await capture(n);
      }
    }
    await p.setViewportSize({width:360,height:740});
    await p.waitForFunction(()=>document.querySelector("#mapwrap").clientWidth<=360);
    await explore.click();
    await capture("mobil-kesfet");
    assert.ok(await p.evaluate(()=>{
      const el=document.getElementById("atlasGuide");
      return el.clientWidth>=200&&el.scrollWidth<=el.clientWidth+1&&el.clientHeight>=120;
    }));
    await spots.nth(15).click();
    await hour(15);
    await capture("mobil-fas");
    await explore.click();
    await p.locator(".travel-links button").last().click();
    await p.waitForFunction(o=>Math.abs(__map.getCenter().lng-o.lon)<.01,before.sel);
    assert.deepEqual(await state(),before);
    await hour(0);await capture("mobil-gece");
    await p.evaluate(()=>__map.jumpTo({center:[179.9,-8],zoom:4}));
    await capture("dateline");
    assert.ok(await p.evaluate(()=>document.querySelector("header img.logo").naturalWidth===64));
    assert.deepEqual(await p.evaluate(()=>window.__atlasErrors),[]);
    assert.deepEqual(errors,[]);
    console.log("✓ Yerel çizim, 16 durak, klavye, mobil, seçim ve bütçe, tarih çizgisi, Wattlas logosu");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
