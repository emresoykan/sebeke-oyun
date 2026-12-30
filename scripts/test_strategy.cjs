// Gerçek tarayıcıda kısa ekranlar, kayıt dönüşü, yatırım işlemleri ve ayrı senaryo kaydı.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const url=process.argv[2]||"http://localhost:5300/sebeke-oyun/";
const out=process.env.WATTLAS_SCREENSHOTS;
(async()=>{
  const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const errors=[];
    const p=await browser.newPage({viewport:{width:360,height:640},reducedMotion:"reduce",isMobile:true,hasTouch:true});
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
    p.setDefaultTimeout(45000);
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
    const shot=async n=>{if(out)await p.screenshot({path:out+"/"+n+".png",animations:"disabled"});};
    const load=async u=>{await p.goto(u,{waitUntil:"domcontentloaded"});await p.waitForSelector("#mission .mtitle");};
    await load(url);
    await p.click('[data-launch="custom"]');
    assert.equal(await p.locator(".first-lang").textContent(),"English");
    await p.fill('input[name="name"]',"Deniz");await p.fill('input[name="company"]',"Günebakan");
    await p.click("#profileDlg button.pri");
    await p.waitForSelector("#profileDlg",{state:"hidden"});
    async function sizes(){
      for(const [width,height] of [[360,640],[375,667],[412,720],[390,844],[414,896]]){
        await p.setViewportSize({width,height});await p.waitForTimeout(110);
        const stats=await p.evaluate(()=>{
          const map=document.querySelector("#mapwrap").getBoundingClientRect();
          const buttons=[...document.querySelectorAll(".mapbtns button")].filter(b=>b.offsetHeight);
          return {lang:document.documentElement.lang,width:innerWidth,map:Math.round(map.height),
            overflow:document.documentElement.scrollWidth-innerWidth,
            tools:buttons.filter(b=>{const r=b.getBoundingClientRect();return r.bottom<=map.bottom&&r.right<=map.right&&r.height>=44;}).length};
        });
        if(width===360)await shot("mobile-"+stats.lang);
        assert.ok(stats.map>=345&&stats.overflow<=1&&stats.tools===7,JSON.stringify(stats));
        console.log("✓",JSON.stringify(stats));
      }
      await p.setViewportSize({width:360,height:640});
    }
    await sizes();
    const tab=async key=>p.click(`[data-do="tab:${key}"]`);
    const plan=async key=>p.evaluate(key=>window.dispatchEvent(new CustomEvent("wattlas:planner",{detail:key})),key);
    const fits=async()=>assert.equal(await p.evaluate(()=>{const d=document.querySelector("#planner");return d.open&&d.scrollWidth<=d.clientWidth+1;}),true);
    const close=async()=>p.click('#planner [data-do="close"]');
    await p.evaluate(async()=>{
      const st=await import("/src/state.js"),w=await import("/src/world.js"),a=await import("/src/actions.js"),sim=await import("/src/sim.js"),str=await import("/src/strategy.js");
      window.game={st,w,a,sim,str};
      document.getElementById("pauseBtn").click();
      for(const r of Object.values(st.S.rivals))r.sites=r.sites.filter(s=>w.km(s.lat,s.lon,38.1,32.6)>50&&w.km(s.lat,s.lon,37.25,33.3)>50);
      if(!str.pin(w.describe(38.1,32.6))||!str.pin(w.describe(37.25,33.3)))throw Error("pin");
    });
    await plan("sites");await fits();await p.selectOption('#planner select[data-pin="1"]',"res");await shot("compare");
    assert.equal(await p.locator(".comparison tr.highlight td").count(),2);
    for(const key of ["cash","rivals","career","contracts"]){await tab(key);await fits();}
    await close();
    const before=await p.evaluate(()=>{
      const {st,a,sim}=game,s=st.S;s.sel={id:null,lat:38.1,lon:32.6};a.buyLand();
      const paid=s.money;
      a.undoLast();
      if(s.mi!==1||Object.keys(s.sites).length)throw Error("land undo");
      a.buyLand();if(s.money!==paid||s.mi!==2)throw Error("duplicate land reward");
      const id=s.sel.id;a.applyPermit(id);
      for(let h=0;h<48;h++)sim.tick();
      a.build(id,"ges");const cash=s.money;
      a.undoLast();
      if(s.mi!==4||s.fitDone||s.sites[id].fit||s.plants.length)throw Error("undo");
      a.build(id,"ges");if(Math.abs(s.money-cash)>.01)throw Error("double reward");
      s.mi=9;Object.assign(s.ob,{sale:1,card:1,prod:1,rep:1,desk:1});s.evCool=999;
      a.build(id,"ges");if(s.mi<=9)throw Error("equity mission");
      a.build(id,"batt");
      s.desk={ratio:1,fc:"pre",batt:"arb",auto:true};
      for(let i=0;i<40;i++)sim.tick();
      st.save();return st.gameSnapshot();
    });
    assert.equal(before.hour,16);
    assert.equal(before.checkpoint.data.st.fee,40);
    assert.ok(before.checkpoint.data.st.E.ges>0);
    await p.evaluate(async()=>{
      const {openDesk}=await import("/src/ui/desk.js");
      openDesk(true);
      document.querySelector('#deskDlg input[value="std"]').click();
      const slider=document.querySelector("#ratio");
      slider.value="70";slider.dispatchEvent(new Event("input"));
      const {st}=game,actual=st.S.desk;
      if(actual.fc!=="pre"||actual.ratio!==1||!document.getElementById("ratioV").textContent.includes("70"))
        throw Error("draft applied before submission");
      if(JSON.stringify(st.S.plants[0].cm)!==JSON.stringify(JSON.parse(localStorage.getItem("sebeke-world-v3")).plants[0].cm))
        throw Error("draft overwrote bid");
      document.querySelector('#deskDlg input[value="pre"]').click();
      slider.value="100";slider.dispatchEvent(new Event("input"));
      document.querySelector("#deskGo").click();
    });
    assert.equal(await p.evaluate(()=>game.st.S.money),before.money);
    console.log("✓ Teklif taslağı kayıtlı teklifi değiştirmedi, ikinci kez ücret alınmadı");
    await Promise.all([p.waitForNavigation(),p.evaluate(()=>{document.getElementById("langBtn").click();document.querySelector('#confirmDlg [data-v="1"]').click();})]);
    await p.waitForSelector("#mission .mtitle");
    const after=await p.evaluate(async()=>{
      const st=await import("/src/state.js"),sim=await import("/src/sim.js"),str=await import("/src/strategy.js");
      window.game={st,sim,str};return st.gameSnapshot();
    });
    for(const field of ["hour","dayNo","money","plants","sequences","wx","checkpoint"])assert.deepEqual(after[field],before[field],field);
    console.log("✓ Dil değişiminde saat, teklifler, üretim, ücret, hava, batarya ve bakiye korundu");
    await p.evaluate(()=>{
      window.put=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){if(k==="sebeke-world-v3"){window.quota=true;throw Error("quota");}return put.call(this,k,v);};
    });
    await p.locator('input[type=file][accept*="json"]').first().setInputFiles({
      name:"wattlas.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({app:"wattlas",v:1,state:before,profile:{company:"New Co"}}))});
    await p.click('#confirmDlg [data-v="1"]');
    await p.waitForFunction(()=>window.quota);
    assert.ok(await p.evaluate(()=>{
      Storage.prototype.setItem=put;
      return JSON.parse(localStorage.getItem("sebeke-profile-v1")).company==="Günebakan"&&game.st.save();
    }));
    console.log("✓ Dosya içe aktarma sırasında kota hatası eski kaydı ve profili korudu");
    const result=await p.evaluate(async()=>{
      const {st,sim,str}=game,s=st.S;
      for(let i=0;i<8;i++)sim.tick();
      const id=s.sel.id;
      if(s.plants[0].ac.h!==48)throw Error("repeated hours");
      const done=st.gameSnapshot();
      const load=async()=>{st.setS(structuredClone(done));sim.resumeDay();for(let i=0;i<24;i++)sim.tick();return [st.S.money,st.D.T.price,st.S.plants[0].ac,st.S.last.net];};
      const a=await load();for(let i=0;i<50;i++)Math.random();const b=await load();
      if(JSON.stringify(a)!==JSON.stringify(b))throw Error("replay");
      const raw=localStorage.getItem("sebeke-world-v3");
      const cloud=await import("/src/cloud.js"),put=Storage.prototype.setItem;
      const old=localStorage.getItem("sebeke-profile-v1");
      Storage.prototype.setItem=function(k,v){if(k==="sebeke-world-v3")throw new Error("quota");return put.call(this,k,v);};
      const ok=cloud.applyFetched({code:"ABCD",state:done,profile:{company:"Test"}});
      Storage.prototype.setItem=put;
      if(ok||localStorage.getItem("sebeke-world-v3")!==raw||localStorage.getItem("sebeke-profile-v1")!==old)throw Error("rollback");
      st.S.money+=1234;st.save();
      if(JSON.parse(localStorage.getItem("sebeke-world-v3")).money!==st.S.money)throw Error("frozen");
      st.S.money=9e6;st.S.won=true;st.S.sites[id].fit.until=st.S.dayNo-1;
      const firm=st.S.rivals.r1;
      firm.sites=[{lat:37.25,lon:33.3,k:"res",mw:10,mreg:"T",build:0}];
      return {id,cash:st.S.money};
    });
    console.log("✓ Kayıttan aynı gün aynı sonuçla oynandı, hata sonrasında otomatik kayıt açık");
    await plan("contracts");await fits();
    const ppa=p.locator('[data-do^="ppa:"]').first();await ppa.click();await p.click('#confirmDlg [data-v="1"]');
    assert.equal(await p.evaluate(()=>!!game.st.S.sites[game.st.S.sel.id].ppa),true);
    await tab("rivals");await p.click('[data-do="buy:r1:-1"]');await p.click('#confirmDlg [data-v="1"]');
    const merged=await p.evaluate(()=>[game.st.S.rivals.r1.sites.length,game.st.S.plants.length,game.st.S.money]);
    assert.ok(merged[0]===0&&merged[1]===3&&merged[2]<result.cash);
    await tab("cash");await fits();await shot("cash");await close();
    await p.evaluate(()=>{for(let h=0;h<48;h++)game.sim.tick();});
    assert.ok(await p.evaluate(()=>game.st.S.last.ppa!==0&&game.st.S.rivals.r1.sites.length===0&&Math.abs(game.st.S.last.cash.other)<.01));
    console.log("✓ Sözleşme farkı nakde işlendi ve birleşme kalıcı");
    await plan("career");await p.click('[data-do="start:turkey"]');
    await p.waitForURL(/run=turkey/);await p.waitForSelector("#mission .mtitle");
    await sizes();
    assert.ok(await p.evaluate(()=>!document.getElementById("saveImport").hidden));
    const main=await p.evaluate(()=>localStorage.getItem("sebeke-world-v3"));
    await p.evaluate(async()=>{
      const st=await import("/src/state.js"),a=await import("/src/actions.js"),sim=await import("/src/sim.js");
      st.S.sel={id:null,lat:40.1,lon:-3.5};a.buyLand();if(st.S.sel.id)throw Error("scope");
      st.S.dayNo=120;sim.newDay();sim.endDay();
    });
    await p.waitForSelector("#planner[open]");await fits();await shot("result");
    assert.equal(main,await p.evaluate(()=>localStorage.getItem("sebeke-world-v3")));
    await p.click('[data-do="normal"]');await p.waitForURL(u=>!u.searchParams.has("run"));await p.waitForSelector("#mission .mtitle");
    assert.equal(await p.evaluate(async()=>(await import("/src/state.js")).S.plants.length),3);
    assert.deepEqual(errors,[]);
    console.log("✓ Senaryo sınırı, sonuç ekranı ve ana oyuna dönüş");

    // YEKA ve günün olayı aynı gün sıraya girebilir. Yenileme ikisini de korumalı.
    const cards=await p.evaluate(async()=>{
      const st=await import("/src/state.js"),{yekaCard}=await import("/src/yeka.js"),{maybeEvent}=await import("/src/events.js");
      const s=st.S;
      s.evCool=s.evDone=0;s.evHist=[];
      if(!s.paused)document.getElementById("pauseBtn").click();
      if(!yekaCard("ges"))throw Error("tender");
      maybeEvent();st.save();
      return {sequences:s.sequences,event:s.pendingEvent,tender:s.pendingTender,html:document.querySelector("#eventDlg").textContent};
    });
    assert.ok(cards.event&&cards.tender);
    const loadCard=async()=>{
      await p.reload({waitUntil:"domcontentloaded"});
      await p.waitForSelector("#eventDlg[open]");
      return p.evaluate(async()=>{
        const {S}=await import("/src/state.js");
        return {sequences:S.sequences,event:S.pendingEvent,tender:S.pendingTender,html:document.querySelector("#eventDlg").textContent};
      });
    };
    assert.deepEqual(await loadCard(),cards);
    const decide=async()=>{
      await p.locator("#eventDlg [data-i]:enabled").last().click();
      await p.click('#eventDlg [data-a="ok"]');
    };
    await decide();await p.waitForSelector("#eventDlg[open] [data-i]");
    const text=await p.textContent("#eventDlg");
    const next=await loadCard();
    assert.equal(next.tender,undefined);
    assert.equal(next.html,text);
    assert.deepEqual(next.event,cards.event);
    assert.deepEqual(next.sequences,cards.sequences);
    await decide();
    await p.reload({waitUntil:"domcontentloaded"});await p.waitForSelector("#mission .mtitle");
    assert.equal(await p.locator("#eventDlg[open]").count(),0);
    assert.equal(await p.evaluate(async()=>(await import("/src/state.js")).S.evDone),1);
    assert.deepEqual(errors,[]);
    console.log("✓ Yenilemede ihale ve olay sırası korundu, karar yalnızca bir kez işlendi");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
