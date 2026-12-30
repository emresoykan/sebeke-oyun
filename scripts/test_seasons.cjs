// Hızlandırılmış oyun: saatleri ve mali işlemleri atlamadan iki senaryoyu bitir.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const url=process.argv[2]||"http://localhost:5300/sebeke-oyun/";
(async()=>{
  const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const errors=[];
    for(const [mode,borrow] of [["weekly",false],["turkey",false],["turkey",true]]){
      const p=await browser.newPage({viewport:{width:1280,height:780},reducedMotion:"reduce"});
      p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
      await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
      await p.addInitScript(()=>localStorage.setItem("sebeke-profile-v1",JSON.stringify({name:"Test",company:"Günebakan",color:"#1F9D74",spec:"fin"})));
      await p.goto(url+"?run="+mode,{waitUntil:"domcontentloaded"});
      await p.waitForSelector(".mtitle");
      const result=await p.evaluate(async borrow=>{
        const {S}=await import("/src/state.js"),sim=await import("/src/sim.js"),ac=await import("/src/actions.js");
        const {spotCheck}=await import("/src/tutorial.js"),{describe}=await import("/src/world.js");
        const {setTab}=await import("/src/ui/sheet.js");
        const {modalBusy}=await import("/src/ui/modal.js");
        const {spec}=await import("/src/profile.js");
        if(spec()!=="eng")throw Error("spec");
        document.getElementById("pauseBtn").click();
        for(const [lat,lon] of [[38.1,32.6],[37.25,33.3],[38.4,34.0],[37.1,30.2]]){
          const t=describe(lat,lon);
          if(!spotCheck(t).ok)continue;
          S.sel={id:null,lat,lon};ac.buyLand();if(S.sel.id)break;
        }
        const id=S.sel.id;if(!id)throw Error("land");
        ac.applyPermit(id);
        S.desk.auto=true;
        const wait=()=>new Promise(done=>setTimeout(done,0));
        for(let day=1;day<=S.challenge.days;day++){
          if(day===3){ac.build(id,"ges","std",borrow);ac.build(id,"res");if(S.plants.length!==2)throw Error("capacity");}
          for(let h=0;h<24;h++){
            sim.tick({paint:false});
            const first=document.querySelector('#firstDlg[open] [data-v="mkt"]');
            if(first){first.click();await wait();}
          }
          if(S.last.hourly.length!==24)throw Error("missing hourly receipt");
          const total=S.last.hourly.reduce((n,x)=>n+x.cash,0)+S.last.mp-S.last.fee;
          if(Math.abs(total-S.last.net)>.005||Math.abs(S.last.cash.other)>.005)throw Error("ledger "+day+" "+(total-S.last.net)+" "+S.last.cash.other);
          if(S.over)break;
          if(S.mi===7)setTab("rapor");
          for(let i=0;i<20&&modalBusy();i++){
            await wait();
            const event=document.querySelector("#eventDlg[open]");
            if(event){
              const actions=event.querySelectorAll("[data-i]:not([disabled])");
              actions[actions.length-1]?.click();
              event.querySelector('[data-a="ok"]')?.click();
              await wait();
            }else document.querySelector("#deskDlg[open] #deskGo")?.click();
          }
        }
        return {result:S.challenge.result,day:S.dayNo,events:S.evDone,mi:S.mi,net:S.stats.net,
          main:localStorage.getItem("sebeke-world-v3"),open:document.getElementById("planner").open};
      },borrow);
      console.log(JSON.stringify(result));
      assert.equal(result.result.loanCost>0,borrow);
      assert.equal(result.day,mode==="weekly"?42:120);
      assert.equal(result.main,null);
      assert.ok(result.open&&result.result.success&&result.events>0);
      if(process.env.WATTLAS_SCREENSHOTS)await p.screenshot({path:process.env.WATTLAS_SCREENSHOTS+"/"+mode+(borrow?"-loan":"")+".png"});
      await p.reload();await p.waitForSelector("#planner[open]");
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("wattlas-results-v1")).length),1);
      await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log("✓ İki senaryo, iki finansman seçeneği ve saatlik nakit doğrulandı");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
