// Local fixtures use the same hourly simulation and build actions as a player's save.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const url=process.argv[2]||"http://localhost:5173/sebeke-oyun/";
const dir=process.env.WATTLAS_SCREENSHOTS;
(async()=>{
  const b=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    p.on("pageerror",e=>{errors.push(e.stack);console.error(e.stack);});
    p.on("console",m=>{if(/^Atlas /.test(m.text()))errors.push(m.text());});
    p.setDefaultTimeout(50000);
    await p.route(/^https:/,r=>r.abort());
    await p.addInitScript(()=>localStorage.setItem("sebeke-profile-v1",JSON.stringify({
      name:"Ada",company:"Ufuk Enerji",color:"#1F9D74",spec:"eng",created:1
    })));
    const shot=async name=>{
      if(!dir)return;
      await p.screenshot({path:dir+"/"+name+".png"});
    };
    const settle=async()=>{
      await p.waitForFunction(()=>!__map.isMoving()&&__map.isSourceLoaded("atlas"));
      await p.waitForTimeout(500);
    };
    await p.goto(url+"?lang=tr");
    await p.waitForFunction(()=>window.__map?.getLayer("illustrated-atlas"));
    await p.evaluate(async()=>{
      const state=await import("/src/state.js"),{S}=state,a=await import("/src/actions.js"),sim=await import("/src/sim.js");
      const {drawMap,setGameClock}=await import("/src/ui/map.js"),hud=await import("/src/ui/hud.js");
      const {renderPanel}=await import("/src/ui/panel.js");
      const {CAL}=await import("/src/calendar.js");
      const refresh=()=>{renderPanel();hud.render();drawMap();setGameClock(S.hour);};
      if(!S.paused)document.querySelector("#pauseBtn").click();
      __map.stop();
      for(const r of Object.values(S.rivals))r.sites=[];
      S.sel={id:null,lat:38.1,lon:32.6};
      a.buyLand();
      const id=S.sel.id;
      a.applyPermit(id);
      for(let i=0;i<48;i++)sim.tick();
      S.mi=9;Object.assign(S.ob,{sale:1,card:1,prod:1,rep:1,desk:1});S.evCool=999;
      __map.jumpTo({center:[32.6,38.1],zoom:5.45});
      window.g={S,state,sim,a,id,refresh,CAL};
      state.D.T.price[9]=70; // make the test hour dispatchable in every market seed
      a.build(id,"ges");
      for(let i=0;i<10;i++)sim.tick();
      refresh();
    });
    console.log("seeded");
    await p.waitForSelector(".plant-marker .flag");
    await shot("crane");
    await settle();
    await p.waitForSelector(".plant-marker.building",{state:"detached"});
    await shot("konya");
    console.log("5MW",await p.innerText("#fieldCard"),await p.locator(".transport g").count());
    assert.match(await p.innerText("#fieldCard"),/5 MW/);
    assert.equal(await p.isVisible(".atlas-link.powered"),true);
    await p.click("#layersBtn");
    assert.equal(await p.isVisible("#potBtn"),true);
    await p.click("#legendBtn");
    await p.click("#mapLegend .close-key");
    assert.equal(await p.isVisible("#mapLegend"),false);
    await p.click("#exploreBtn");await p.click(".travel-links button:first-child");
    await p.waitForSelector("#worldAtlas[open] img");
    await p.waitForFunction(()=>document.querySelector("#worldAtlas img").naturalWidth>0);
    await shot("world");await p.keyboard.press("Escape");
    await p.click("#quickTime");await shot("time");
    await p.click('.speedgrp [data-sp="3"]');
    assert.equal(await p.getAttribute('.speedgrp [data-sp="3"]',"aria-pressed"),"true");
    await p.click(".field-action");
    assert.equal(await p.getAttribute("#side","data-state"),"full");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(420);
    for(const [width,height] of [[320,568],[360,640],[390,844]]){
      await p.setViewportSize({width,height});await p.waitForTimeout(400);
      await shot("card-"+width);
      const fits=await p.evaluate(()=>{
        const b=document.querySelector("#side").getBoundingClientRect();
        const tools=[...document.querySelectorAll(".mapbtns button:not([hidden]),#quickTime,#pauseBtn,#exploreBtn,#mission")].filter(el=>el.offsetHeight);
        return tools.filter(el=>{
          const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return r.bottom>b.top+1||!el.contains(hit);
        }).map(el=>el.id);
      });
      assert.deepEqual(fits,[]);
    }
    await p.evaluate(()=>{for(let i=0;i<12;i++)g.sim.tick();g.refresh();});
    await p.waitForTimeout(1200);await shot("gece");
    assert.equal(await p.isVisible(".plant-marker.night"),true);
    assert.equal(await p.isVisible(".atlas-link.powered"),false);
    await p.evaluate(()=>{
      const {S,state,a,id,sim,refresh}=g;
      for(let i=0;i<13;i++)sim.tick();
      S.money=3200000;
      S.ms=4; // fixture already earned its portfolio milestones
      a.build(id,"ges");
      if(document.querySelectorAll(".plant-marker .module").length!==12)throw Error("10 MW array");
      a.build(id,"ges");
      a.build(id,"ges");
      state.D.T.price[S.hour]=70;
      sim.tick();
      S.plants[0].ac.e=2100;
      refresh();
    });
    await p.waitForSelector(".plant-marker.building");
    await p.waitForTimeout(1050);await shot("insaat");
    await p.waitForSelector(".plant-marker.building",{state:"detached"});
    await shot("genis");
    assert.equal(await p.getAttribute(".town","data-tier"),"4");
    assert.equal(await p.getAttribute(".town","data-hq"),"3");
    assert.equal(await p.locator(".plant-marker .module").count(),20);
    await p.click("#profileBtn");await shot("hq");
    assert.match(await p.innerText(".office"),/4 \/ 5/);
    await p.keyboard.press("Escape");
    await p.evaluate(()=>document.activeElement.blur());
    for(const [month,season] of [[9,"aut"],[0,"win"]]){
      await p.evaluate(m=>{g.CAL.date=new Date(Date.UTC(2026,m,12));g.S.hour++;g.refresh();},month);
      await p.waitForFunction(s=>__map.getSource("atlas").tiles[0].includes(s+"/"),season);
      await settle();await shot(season);
    }
    // Exercise the real weather sampler with a pressure system at its peak.
    const weather=await p.evaluate(async()=>{
      const {D}=await import("/src/state.js");
      const {setSeason}=await import("/src/weather.js");
      const out=[];
      for(const [type,lat,decl] of [["low",38,10],["storm",38,10],["low",60,-22]]){
        setSeason(decl);
        D.wxf[g.S.hour]={t:0,sys:[{type,lat,lon:25,life:24,age:12,r:240,vx:0,vy:0}]};
        __map.jumpTo({center:[25,lat],zoom:6});
        out.push(document.querySelector(".atmosphere").dataset.weather);
      }
      return out;
    });
    assert.deepEqual(weather,["rain","storm","snow"]);
    await settle();
    await shot("snow");
    // The map-level effects follow the same switch as the cloud layer.
    await p.evaluate(()=>document.querySelector("#wxBtn").click());
    assert.equal(await p.isVisible(".atmosphere"),false);
    await p.evaluate(()=>document.querySelector("#wxBtn").click());
    assert.equal(await p.isVisible(".atmosphere"),true);
    await p.emulateMedia({reducedMotion:"reduce"});
    await p.evaluate(()=>{g.a.build(g.id,"ges");__map.jumpTo({zoom:3});});
    assert.equal(await p.isVisible(".plant-marker"),false);
    await p.evaluate(()=>__map.jumpTo({zoom:6}));
    assert.equal(await p.isVisible(".plant-marker"),true);
    assert.equal(await p.isVisible(".plant-marker.building"),false);
    assert.equal(await p.locator(".transport animateMotion").count(),0);
    assert.deepEqual(errors,[]);
    console.log("✓ field controls, expansion, night, city, HQ, seasons, reduced motion");
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
