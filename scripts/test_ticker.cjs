// Haber bandı: uzun başlık tek satırda kesilir; dokununca/tıklayınca (ya da Enter/boşlukla) açılan pencerede banttaki haber
// vurgulu ve tam metinle, son haberler de tam metinle okunur. Esc, ✕ ve dışarı dokunmak kapatır; liste açıkken bant durur.
// Ayrıca gerçek dünya haberlerinde sterlin tutarın dolar karşılığı (asıl tutar parantezde).
// Kullanım: npx vite --port 5182 &  sonra  node scripts/test_ticker.cjs http://localhost:5182/sebeke-oyun/ [ekran görüntüsü klasörü]
const { chromium } = require("playwright");
const URL0=process.argv[2]||"http://localhost:5182/sebeke-oyun/",SHOT=process.argv[3];let fails=0;
const ok=(c,m)=>{console.log((c?"  ✓ ":"  ✗ ")+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch();
for(const vp of [{width:1366,height:768},{width:390,height:844}]){
  const m=vp.width<900;console.log(`\n[${vp.width}×${vp.height}]`);
  const p=await b.newPage({viewport:vp,hasTouch:m,isMobile:m,deviceScaleFactor:1});const errs=[];p.on("pageerror",e=>errs.push(String(e).slice(0,200)));
  await p.route(/fonts\.g/,r=>r.abort());
  await p.addInitScript(()=>{localStorage.clear();localStorage.setItem("sebeke-profile-v1",JSON.stringify({name:"T",company:"D",color:"#1F9D74",spec:"eng",created:1}));});
  await p.goto(URL0);await p.waitForTimeout(3500);
  // oyun durur (gün sonu pencereleri araya girmesin); en uzun gerçek dünya haberi en yeni haber olur ve bantta görünür
  await p.click("#pauseBtn");
  const LONG=await p.evaluate(async()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());
    const n=await import("/src/news.js"),R=(await import("/src/data/realnews.js")).REAL_NEWS,L=R.reduce((a,x)=>x.t.length>a.t.length?x:a);
    n.news("☀️","Kısa haber","info");n.news(L.i,"Uzun haber: "+L.t,"real");return "Uzun haber: "+L.t;});
  await p.waitForTimeout(600);
  const st=()=>p.evaluate(()=>{const t=document.getElementById("ticker"),btn=t.querySelector(".tk-btn"),it=t.querySelector(".tk-item"),pop=document.getElementById(btn.getAttribute("aria-controls"));
    const cur=pop&&pop.querySelector("li.cur"),ul=pop&&pop.querySelector(".tk-list"),r=pop&&pop.getBoundingClientRect();
    const vis=e=>{if(!e)return false;const a=e.getBoundingClientRect(),u=ul.getBoundingClientRect();return a.top>=u.top-0.5&&a.bottom<=u.bottom+0.5&&a.top>=0&&a.bottom<=innerHeight;};
    return {shown:!t.hidden,exp:btn.getAttribute("aria-expanded"),open:!!pop&&!pop.hidden,item:it.textContent,cut:it.scrollWidth>it.clientWidth,
      desc:(document.getElementById(btn.getAttribute("aria-describedby"))||{}).textContent||"",chev:getComputedStyle(btn,"::after").content,bell:(()=>{const g=t.querySelector(".tk-tag"),a=btn.getBoundingClientRect(),c=getComputedStyle(g);return {w:a.width,h:a.height,icon:(c.maskImage||c.webkitMaskImage||"").startsWith("url("),dot:parseFloat(getComputedStyle(btn,"::after").width),name:btn.getAttribute("aria-label")||""};})(),
      cur:cur?cur.textContent:null,curAria:cur?cur.getAttribute("aria-current"):null,curFit:!!cur&&cur.scrollWidth<=cur.clientWidth,curVis:vis(cur),
      n:pop?pop.querySelectorAll(".tk-list li").length:0,inX:!!r&&r.left>=0&&r.right<=innerWidth+0.5,page:document.documentElement.scrollWidth-innerWidth,
      focus:document.activeElement===btn?"btn":document.activeElement.className||document.activeElement.tagName,
      paused:document.getElementById("pauseBtn").getAttribute("aria-pressed"),sheet:document.getElementById("side")?.dataset.state||""};});
  let s=await st();
  ok(s.shown&&s.item.includes("Uzun haber:"),"bantta en yeni (uzun) haber görünüyor");
  ok(s.cut,"uzun başlık tek satırda kesik (üç nokta)");
  ok(s.exp==="false"&&!s.open,"liste kapalı, aria-expanded=false");
  if(m)ok(s.bell.w>=44&&s.bell.h>=44&&s.bell.icon&&s.bell.dot>=6&&/Haberler/.test(s.bell.name),`telefonda çan düğmesi: en az 44 px, simge, yeni haber noktası ve erişilebilir ad (${JSON.stringify(s.bell)})`);
  else ok(s.chev.includes("▾"),`açılabildiğini gösteren ok işareti (${s.chev})`);
  ok(s.desc.includes(LONG),"düğmenin açıklaması (aria-describedby) banttaki haberin tam metni");
  // dokunma/tıklama ile açılır
  if(m)await p.tap(".tk-btn");else await p.click(".tk-btn");await p.waitForTimeout(300);
  s=await st();
  ok(s.open&&s.exp==="true",`${m?"dokununca":"tıklayınca"} açıldı, aria-expanded=true`);
  ok(s.cur&&s.cur.includes(LONG)&&s.curAria==="true","banttaki haber listede vurgulu (aria-current) ve tam metinle");
  ok(s.curFit&&s.curVis,"vurgulu haber kesilmeden ve tümüyle görünüyor");
  ok(s.n>=3,`son haberler de listede (${s.n})`);
  ok(s.inX&&s.page<=0,`pencere ekrana sığıyor, yatay taşma yok (${s.page}px)`);
  if(SHOT)await p.screenshot({path:`${SHOT}/ticker-${vp.width}.png`});
  if(!m){// liste açıkken bant dönmez (okunan haber yerinde kalır), kapanınca yeniden döner
    const it0=s.item;await p.waitForTimeout(7600);s=await st();ok(s.item===it0&&s.cur&&s.cur.includes(LONG),"liste açıkken bant durdu");
    await p.click(".tk-btn");await p.waitForTimeout(7600);s=await st();ok(!s.open&&s.item!==it0,"tekrar tıklayınca kapandı, bant yeniden dönüyor");
    await p.click(".tk-btn");await p.waitForTimeout(300);}
  // açıkken yeni haber: listeye girer, bantta ve listede vurgulu
  await p.evaluate(async()=>{(await import("/src/news.js")).news("📰","Açıkken gelen haber","info");});await p.waitForTimeout(300);
  s=await st();ok(s.open&&(s.cur||"").includes("Açıkken gelen haber")&&s.item.includes("Açıkken gelen haber"),"açıkken gelen yeni haber bantta ve listede vurgulu");
  // Esc kapatır; mobilde yarı açık alt kartı küçültmez (Esc önce üstteki haber penceresini kapatır)
  if(m)await p.evaluate(async()=>(await import("/src/ui/sheet.js")).setSheet("half"));
  const sh0=(await st()).sheet;await p.keyboard.press("Escape");await p.waitForTimeout(200);s=await st();
  ok(!s.open&&s.exp==="false","Esc ile kapandı");ok(s.sheet===sh0,`Esc alt kartı değiştirmedi (${sh0||"masaüstü"})`);
  if(m)await p.evaluate(async()=>(await import("/src/ui/sheet.js")).collapseSheet());
  // dışarı dokununca kapanır
  if(m)await p.tap(".tk-btn");else await p.click(".tk-btn");await p.waitForTimeout(200);
  if(m)await p.tap("h1");else await p.click("h1");await p.waitForTimeout(200);s=await st();ok(!s.open,"dışarı dokununca kapandı");
  // ✕ kapatır, odak bant düğmesine döner
  if(m)await p.tap(".tk-btn");else await p.click(".tk-btn");await p.waitForTimeout(200);
  if(m)await p.tap(".tk-x");else await p.click(".tk-x");await p.waitForTimeout(200);s=await st();ok(!s.open&&s.focus==="btn","✕ ile kapandı, odak bant düğmesinde");
  // klavye: Enter açar, Esc kapatır (odak düğmede kalır), boşluk açar ve oyunu etkilemez, Tab pencereye girer
  await p.focus(".tk-btn");await p.keyboard.press("Enter");await p.waitForTimeout(200);s=await st();ok(s.open&&s.focus==="btn","Enter ile açıldı, odak düğmede");
  await p.keyboard.press("Escape");await p.waitForTimeout(200);s=await st();ok(!s.open&&s.focus==="btn","Esc ile kapandı, odak düğmede");
  const pz=s.paused;await p.keyboard.press(" ");await p.waitForTimeout(200);s=await st();ok(s.open&&s.paused===pz,"boşluk ile açıldı, duraklatma değişmedi");
  await p.keyboard.press("Tab");s=await st();ok(s.focus==="tk-x","Tab: odak ✕ düğmesinde");
  await p.keyboard.press("Tab");s=await st();ok(s.focus==="tk-list","Tab: odak kaydırılabilir listede");
  await p.keyboard.press(" ");await p.waitForTimeout(200);s=await st();ok(s.open&&s.paused===pz,"listede boşluk oyunu duraklatmadı");
  await p.keyboard.press("Escape");await p.waitForTimeout(200);s=await st();ok(!s.open&&s.focus==="btn","Esc: kapandı, odak düğmeye döndü");
  // açık bir pencere (dialog) varken Esc onundur, haber listesi açık kalır
  if(!m){await p.click(".tk-btn");await p.waitForTimeout(200);
    await p.evaluate(()=>document.getElementById("confirmDlg").showModal());await p.keyboard.press("Escape");await p.waitForTimeout(200);
    const d=await p.evaluate(()=>document.getElementById("confirmDlg").open);s=await st();ok(!d&&s.open,"açık pencerede Esc pencereyi kapatır, haber listesi açık kalır");
    await p.keyboard.press("Escape");await p.waitForTimeout(200);}
  ok(errs.length===0,"sayfa hatası yok"+(errs.length?": "+errs.join(" | "):""));await p.close();}
// gerçek dünya haberleri: sterlin tutarların dolar karşılığı var, asıl tutar parantezde
{const p=await b.newPage();await p.route(/fonts\.g/,r=>r.abort());await p.goto(URL0);
  const R=await p.evaluate(async()=>(await import("/src/data/realnews.js")).REAL_NEWS.map(n=>({id:n.id,t:n.t})));
  const gb=R.filter(n=>n.t.includes("£"));
  ok(gb.length>0&&gb.every(n=>/\$\/MWh \(£/.test(n.t)&&(n.t.match(/£/g)||[]).length===(n.t.match(/\(£/g)||[]).length),
    `sterlinli haberlerde dolar karşılığı önde, £ yalnızca parantezde (${gb.map(n=>n.id).join(", ")})`);
  const ar7=R.find(n=>n.id==="2026-01-14-cfd-ar7");ok(!!ar7&&ar7.t.includes("122,6 $/MWh (£91,20")&&ar7.t.includes("291,1 $/MWh (£216,49)"),"AR7: 122,6 $/MWh (£91,20), 291,1 $/MWh (£216,49)");
  await p.close();}
await b.close();console.log(fails?`\n${fails} denetim başarısız`:"\nTüm denetimler geçti");process.exit(fails?1:0);})();
