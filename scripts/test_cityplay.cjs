// Real touch strokes and the full first campaign chapter in a fresh browser.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const url=process.argv[2]||"http://localhost:5241/sebeke-oyun/";
(async()=>{
  const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    p.setDefaultTimeout(45000);
    await p.route(/^https:/,r=>r.abort());
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    const click=cmd=>p.click('#cityCampaign [data-cmd="'+cmd+'"]:visible');
    const choose=tool=>p.tap('[data-tool="'+tool+'"]');
    const cdp=await p.context().newCDPSession(p);
    const get=()=>p.evaluate(()=>{const a=JSON.parse(localStorage.getItem("wattlas-city-v1"));return a.games[a.level]});
    const shot=name=>process.env.WATTLAS_SCREENSHOTS?p.screenshot({path:process.env.WATTLAS_SCREENSHOTS+"/play-"+name+".png"}):null;
    const stroke=async(...path)=>{
      const b=await p.locator("#cityBoard").boundingBox();
      for(const [i,n] of path.entries()){
        const x=b.x+(n%8+.5)*b.width/8,y=b.y+(Math.floor(n/8)+.5)*b.height/7;
        await cdp.send("Input.dispatchTouchEvent",{type:i?"touchMove":"touchStart",touchPoints:[{x,y}]});
      }
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await p.waitForFunction(()=>document.querySelector("#cityPreview").childElementCount===0);
    };
    async function enter(){
      await p.click(".launch [data-city]");await p.waitForSelector("#cityBoard");
    }
    await p.goto(url+"?lang=tr");
    await enter();
    assert.equal((await get()).cash,128);
    await stroke(24,28);
    assert.equal((await get()).cash,128);
    await stroke(24,27);
    assert.equal((await get()).cash,122);
    await click("undo");assert.equal((await get()).cash,128);
    await stroke(24,27);await choose("wire");await stroke(24,27);
    assert.deepEqual((await get()).cells.slice(24,28),[32,3,3,3]);
    await choose("home");
    for(const i of [17,18,33])await stroke(i);
    assert.equal((await get()).cash,89);await shot("build");
    await click("end");assert.equal((await get()).event,"auction");await shot("auction");
    await p.reload();await enter();
    assert.equal((await get()).cash,106);
    await p.locator("#ct-bid").press("End");
    await click("bid");
    assert.equal((await get()).owners[1],0);
    await click("back");
    await choose("road");await stroke(27,19,20);
    await choose("wire");await stroke(27,19,20);
    await choose("home");await stroke(12);
    assert.equal((await get()).cash,57);
    await shot("expand");
    await click("end");await shot("crisis");
    assert.equal((await get()).event,"crisis");await click("repair");
    await click("end");await shot("win");
    assert.equal((await get()).result.stars,3);
    await click("inspect");await shot("lights");
    await click("result");
    await click("level-1");assert.equal((await get()).level,1);
    await shot("coast");
    await click("levels");
    assert.equal(await p.locator('[data-cmd="level-2"]').isDisabled(),true);
    await click("back");
    await click("close");
    await p.waitForSelector("#cityCampaign",{state:"detached"});
    assert.equal(await p.isVisible(".launch .cta"),true);
    assert.deepEqual(errors,[]);
    console.log("City campaign passed");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
