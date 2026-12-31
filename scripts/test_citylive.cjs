// Yaşayan şehir: gerçek tarayıcıda dokunma, klavye, paneller, kriz, kayıt ve ekran boyutları.
// node scripts/test_citylive.cjs [adres] [bölüm: ilk|cizim|panel|kriz|boyut|hepsi]   (geliştirme sunucusu gerekir: window.__city yalnızca orada açık)
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const url=process.argv[2]||"http://localhost:5241/",part=process.argv[3]||"hepsi",SH=process.env.WATTLAS_SCREENSHOTS;
const SIZES=[[320,568],[360,640],[375,812],[390,844],[393,852],[412,915],[430,932],[768,1024],[1024,768],[1366,768],[1920,1080]];
(async()=>{
  const browser=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const open=async(w,h,o={})=>{const mob=w<900,c=await browser.newContext({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob,reducedMotion:"reduce",...o}),p=await c.newPage();p.errors=[];p.setDefaultTimeout(15000);p.on("pageerror",e=>p.errors.push(e.message));await p.route(/^https:/,r=>r.abort());
    p.S=f=>p.evaluate(`(()=>{const{S,E,view,ctx,q,ghost}=window.__city;return (${f});})()`);p.shot=n=>SH?p.screenshot({path:`${SH}/${n}-${w}x${h}.png`}):null;p.tapCell=async i=>{const q=await p.evaluate(i=>__city.view.project(i,1,0),i);mob?await p.touchscreen.tap(q.x,q.y):await p.mouse.click(q.x,q.y);};
    p.start=async(ch,lang="tr")=>{await p.goto(`${url}?lang=${lang}&city=${ch}`,{waitUntil:"domcontentloaded"});await p.click('#wattlasCity [data-do="begin"]');await p.evaluate(()=>{__city.speed=0;});};return p;};
  const until=(p,f,t=30000)=>p.waitForFunction(`(()=>{const{S,E,q,ghost}=window.__city;return ${f};})()`,null,{timeout:t,polling:100});
  const P={
    // Bir çocuk da yalnızca ekrandaki düğmelerle ilk ışığı yakabilmeli
    async ilk(){
      const p=await open(390,844,{reducedMotion:"no-preference"}),t0=Date.now();await p.goto(url+"?lang=tr&city=1",{waitUntil:"domcontentloaded"});await p.waitForSelector('#wattlasCity [data-do="begin"]');assert.ok(await p.evaluate(()=>{const i=document.querySelector(".cg-hero img");return i.complete&&i.naturalWidth>0&&/wattlas-1024/.test(i.src);}),"özgün logo açılışta");
      await p.shot("sehir-acilis");await p.click('[data-do="begin"]');const t1=Date.now();
      for(let n=0;n<8&&!(await p.S('E.list(S,e=>e.lit).length'));n++){await until(p,'q&&q.ok&&!document.querySelector("#cgCard").hidden||E.list(S,e=>e.lit).length>0',25000);if(await p.S('E.list(S,e=>e.lit).length'))break;await p.waitForTimeout(150);if(n===0)await p.shot("sehir-ilk-santral");await p.click('[data-do="commit"]');}
      await until(p,'E.list(S,e=>e.lit).length>=5');const dt=(Date.now()-t1)/1000;assert.ok(dt<60,`ilk ışık ${dt} sn`);assert.ok(await p.S('S.misDone.includes("light")'));assert.ok(await p.S('Object.values(S.led.tx||S.led).length>0'));
      await p.click('.cg-toast button');await until(p,'E.hour(S)===21');await p.waitForTimeout(1200);await p.shot("sehir-aksam");
      assert.deepEqual(p.errors,[]);await p.context().close();return `ilk ışık ${dt.toFixed(1)} sn (başla düğmesinden), açılış ${((t1-t0)/1000).toFixed(1)} sn`;},
    // Gerçek dokunma: hat ve imar çizimi, geri alma, çimdik, uzun basma
    async cizim(){
      const p=await open(390,844);await p.start("konya");const cdp=await p.context().newCDPSession(p),touch=(type,pts)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});await p.evaluate(()=>document.querySelector('[data-do="toolOff"]')?.click());await p.waitForTimeout(1000);await p.evaluate(()=>{document.querySelector('[data-do="toolOff"]')?.click();__city.speed=0;});
      const at=i=>p.evaluate(i=>{const q=__city.view.project(i,1,0);return [q.x,q.y];},i),stroke=async cells=>{for(const[n,i]of cells.entries())await touch(n?"touchMove":"touchStart",[await at(i)]);await touch("touchEnd",[]);await p.waitForTimeout(80);};
      const look=(i,d)=>p.evaluate(({i,d})=>{const r=i/28|0,c=i%28;__city.view.look({x:c+.5-14,z:r+.5-14,d,pit:1.1,yaw:0});},{i,d}).then(()=>p.waitForTimeout(700));
      // yol: ham parmak izi (akıllı güzergâh kapalı)
      const base=await p.S('(()=>{const g=E.terr(S),oc=E.occ(S);for(let r=17;r<24;r++)for(let c=8;c<20;c++){let ok=1;for(let k=0;k<5;k++){const i=r*28+c+k;if(S.road[i]||S.zone[i]||oc[i]||g.water[i]||g.slope[i]>8)ok=0;}if(ok)return r*28+c;}return -1;})()');assert.ok(base>0);await look(base+2,17);
      const cash0=await p.S("E.money(S)");await p.evaluate(()=>__city.setTool("r1"));await stroke([0,1,2,3,4].map(k=>base+k));let g=await p.S("ghost&&ghost.cells");assert.deepEqual(g,[0,1,2,3,4].map(k=>base+k),"parmak izi birebir");await p.click('[data-do="commit"]');assert.equal(await p.S(`[0,1,2,3,4].every(k=>S.road[${base}+k]===1)`),true);const paid=cash0-await p.S("E.money(S)");assert.ok(paid>0);
      await p.click("#cgUndo");assert.equal(await p.S("E.money(S)"),cash0,"geri al parayı iade eder");assert.equal(await p.S(`S.road[${base}]`),0);
      // aynı çizim hemen ardından yeni dokunuşla (ilk dokunuş yutulmamalı)
      await stroke([0,1,2,3,4].map(k=>base+k));await p.click('[data-do="commit"]');assert.equal(await p.S(`S.road[${base}+4]`),1);
      await p.evaluate(()=>__city.setTool("r"));await stroke([base+28,base+30]);await p.click('[data-do="commit"]');assert.equal(await p.S(`[0,1,2].every(k=>S.zone[${base}+28+k]===1)`),true,"imar alanı");
      // hat: akıllı güzergâh dolu parseli dolaşır, santralsiz de kurulur
      await p.evaluate(()=>__city.setTool("oh"));await stroke([base+56,base+58,base+60]);assert.ok(await p.S("q&&q.ok&&q.km>=.4"));await p.click('[data-do="commit"]');assert.ok(await p.S("Object.keys(S.ln).length>=4"));await p.evaluate(()=>document.querySelector('[data-do="toolOff"]').click());await p.evaluate(()=>{__city.speed=0;});
      // çimdik ve kaydırma
      const C0=await p.S("({...view.C})");await touch("touchStart",[[150,300],[240,300]]);for(let k=1;k<=6;k++)await touch("touchMove",[[150-k*8,300],[240+k*8,300]]);await touch("touchEnd",[]);const C1=await p.S("({...view.C})");assert.ok(C1.d<C0.d*.8,"çimdikle yakınlaşır");await touch("touchStart",[[200,300]]);for(let k=1;k<=6;k++)await touch("touchMove",[[200,300+k*12]]);await touch("touchEnd",[]);const C2=await p.S("({...view.C})");assert.ok(Math.hypot(C2.x-C1.x,C2.z-C1.z)>.3,`parmakla kayar ${JSON.stringify([C1,C2])}`);
      // uzun basma: hücre bilgisi
      await look(base-28,16);const q=await at(base-28);await touch("touchStart",[q]);await p.waitForTimeout(650);await touch("touchEnd",[]);await p.waitForSelector("#cgSheet:not([hidden])");assert.ok((await p.textContent("#cgBody")).length>20);
      assert.deepEqual(p.errors,[]);await p.context().close();return "yol, imar, hat, geri alma, çimdik, kaydırma, uzun basma";},
    // Masaüstü: klavye, paneller, kriz penceresi, düzey, kayıt yuvası, dışa/içe aktarma, İngilizce
    async panel(){
      const p=await open(1366,768);await p.start("istanbul","en");await p.waitForTimeout(900);await p.evaluate(()=>{document.querySelector('[data-do="toolOff"]')?.click();__city.speed=0;});
      await p.focus("#cgCanvas");await p.keyboard.press("Space");assert.ok(await p.S("__city.speed>0"));await p.keyboard.press("Space");assert.equal(await p.S("__city.speed"),0);await p.keyboard.press("Enter");await p.waitForSelector('#cgSheet[data-k="info"]');await p.keyboard.press("Escape");assert.ok(await p.isHidden("#cgSheet"));
      // klavye ile santral kur
      await p.evaluate(()=>__city.setTool("pvs"));await p.focus("#cgCanvas");await p.evaluate(()=>__city.cmd("suggest"));await p.keyboard.press("ArrowUp");await p.keyboard.press("ArrowDown");await p.keyboard.press("Enter");assert.equal(await p.S('E.list(S,e=>E.mine(e)&&e.k==="pvs").length'),1,"klavye ile kurulum");await p.evaluate(()=>{__city.speed=0;document.querySelector('[data-do="toolOff"]')?.click();__city.speed=0;});
      for(const t of ["build","energy","market","firm"]){await p.click(`[data-tab="${t}"]`);const x=await p.textContent("#cgBody");assert.ok(x.length>150,t);assert.ok(!/undefined|NaN|\[object|null/.test(x),`${t}: ${x.match(/.{30}(undefined|NaN|\[object|null).{20}/)?.[0]}`);assert.ok(!/[ğşıİçöü]{1}[a-zğşıçöü]*\s(ve|için|bir)\s/.test(x),t+" İngilizce");}
      await p.click('[data-do="level"][data-v="2"]');assert.equal(await p.S("S.lvl"),2);await p.click('[data-tab="energy"]');assert.match(await p.textContent("#cgBody"),/Newton|sweep|per unit|pu|AC/i);
      // kriz: tek doğru yok, en az bir seçenek karşılanabilir
      await p.evaluate(async()=>{const V=await import("/src/city/events.js"),{S,E,ctx}=__city;V.startCrisis(S,"rate",E.API);__city.E.emitForTest?.();const ev=E.takeEvents(S);window.__ev=ev.length;});await p.evaluate(()=>__city.crisis());await p.waitForSelector("#cgModal[open] .crs button");assert.ok(await p.locator("#cgModal .crs button").count()>=3);await p.keyboard.press("Escape");assert.ok(await p.isVisible("#cgModal"),"kriz kararsız kapanmaz");await p.click("#cgModal .crs button >> nth=0");assert.equal(await p.S("S.crisis"),null);
      // kayıt yuvası ve geri yükleme
      await p.click('[data-tab="firm"]');const m0=await p.S("E.money(S)");await p.click('[data-do="save"][data-v="1"]');await p.evaluate(()=>{const{S,E,ctx}=__city;E.act(S,ctx,{a:"tm"});});assert.notEqual(await p.S("E.money(S)"),m0);await p.click('[data-tab="firm"]');await p.click('[data-tab="firm"]');await p.click('[data-do="load"][data-v="1"]');await until(p,`E.money(S)===${m0}`);
      await p.evaluate(()=>{__city.speed=0;});await p.click('[data-tab="firm"]');const [d]=await Promise.all([p.waitForEvent("download"),p.click('[data-do="export"]')]);const f=require("node:fs").readFileSync(await d.path(),"utf8");await p.setInputFiles("#cgFile",{name:"x.json",mimeType:"application/json",buffer:Buffer.from(f.slice(0,-60)+"bozuk")});await p.waitForSelector(".cg-toast.bad");
      // çıkışta ana oyun geri gelir, şirket kaydına dokunulmaz
      await p.evaluate(()=>__city.cmd("exit"));await p.waitForSelector("#wattlasCity",{state:"detached"});assert.deepEqual(p.errors,[]);await p.context().close();return "klavye, dört sekme, düzey, kriz, yuva, dışa ve içe aktarma, çıkış (İngilizce)";},
    // Otomatik oyuncunun büyüttüğü kentte her kriz türü açılır, en az üç seçeneği vardır ve karar sonrası oyun sürer; gerileyen kent için öneri hâlâ üretilir
    async kriz(){
      const {play}=await import("./city_bot.mjs"),o=play("balikesir",{days:26,seed:5}),p=await open(390,844);await p.goto(url+"?lang=tr&city=balikesir",{waitUntil:"domcontentloaded"});await p.waitForSelector('[data-do="begin"]');
      await p.evaluate(async s=>{const V=await import("/src/city/save.js");V.save(JSON.parse(s),"auto",{pop:1});},JSON.stringify(o.S));await p.reload({waitUntil:"domcontentloaded"});await p.click('[data-do="begin"]');await p.evaluate(()=>{__city.speed=0;const{S}=__city;S.crisis=null;});assert.ok(await p.S("E.people(S).pop>600"));
      const kinds=await p.evaluate(async()=>{const V=await import("/src/city/events.js"),{S,E}=__city,o=[];for(const k of Object.keys(V.CRISES)){if(!V.CRISES[k].ok(S,E.API))continue;V.startCrisis(S,k,E.API);E.takeEvents(S);__city.crisis();const x=document.querySelector("#cgModal"),t=x.textContent,n=x.querySelectorAll(".crs button").length;const free=[...x.querySelectorAll(".crs button")].find(b=>!b.querySelector("small.bad"));o.push([k,n,/undefined|NaN/.test(t),!!free]);free?.click();if(S.crisis)o.at(-1).push("çözülmedi");S.crisis=null;x.open&&x.close();}return o;});
      assert.ok(kinds.length>=5,JSON.stringify(kinds));assert.ok(kinds.every(k=>k[1]>=3&&!k[2]&&k[3]&&k.length===4),JSON.stringify(kinds));await p.evaluate(()=>{for(let i=0;i<48;i++)__city.E.step(__city.S,__city.ctx);__city.E.takeEvents(__city.S);});
      for(const t of ["energy","market","firm"]){await p.click(`[data-tab="${t}"]`);const x=await p.textContent("#cgBody");assert.ok(!/undefined|NaN|\[object/.test(x),t+": "+x.match(/.{30}(undefined|NaN|\[object).{20}/)?.[0]);}
      if(await p.locator('[data-do="n1"]').count()===0)await p.click('[data-tab="energy"]');await p.click('[data-do="n1"]');assert.ok((await p.textContent("#cgN1")).length>30);assert.deepEqual(p.errors,[]);await p.context().close();return kinds.map(k=>k[0]).join(", ");},
    async boyut(){
      const bad=[];for(let n=0;n<SIZES.length;n+=4)await Promise.all(SIZES.slice(n,n+4).map(async([w,h])=>{const p=await open(w,h);await p.start("konya");await p.waitForTimeout(700);
        const chk=async k=>{const r=await p.evaluate(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden";},o=[];for(const e of document.querySelectorAll("#wattlasCity button,#wattlasCity h2,#wattlasCity .kv,#wattlasCity .cg-stats>div")){if(!vis(e))continue;const r=e.getBoundingClientRect(),sc=e.closest(".tb,.tbs,.sld,.pl");if(!sc&&(r.right>innerWidth+1||r.left<-1))o.push("taşma "+(e.className||e.dataset.do||e.textContent.slice(0,20)));if(e.tagName==="BUTTON"&&!e.classList.contains("lnk")&&(r.height<40||r.width<38))o.push("küçük hedef "+(e.dataset.do||e.dataset.ent)+" "+Math.round(r.width)+"x"+Math.round(r.height));}const c=document.querySelector("#cgCard:not([hidden]) .pri[data-do=commit]");if(c){const r=c.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!c.contains(e))o.push("kur düğmesi örtülü");}return [...new Set(o)].slice(0,4);});if(r.length)bad.push(`${w}x${h} ${k}: ${r.join(", ")}`);};
        await chk("kart");await p.shot("sehir-kart");await p.evaluate(()=>{document.querySelector('[data-do="toolOff"]')?.click();__city.speed=0;});await chk("harita");for(const t of ["build","energy","market","firm"]){await p.click(`[data-tab="${t}"]`);await chk(t);}await p.shot("sehir-panel");if(p.errors.length)bad.push(`${w}: ${p.errors[0]}`);await p.context().close();}));
      assert.deepEqual(bad,[]);return SIZES.length+" ekran boyutu";}
  };
  let fail=0;for(const k of part==="hepsi"?Object.keys(P):[part]){try{console.log("GEÇTİ",k+":",await P[k]());}catch(e){fail=1;console.log("KALDI",k+":",(e.stack||e.message).slice(0,900));}}
  await browser.close();process.exit(fail);
})();
