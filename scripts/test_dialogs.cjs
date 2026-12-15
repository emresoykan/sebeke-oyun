// Pencere sırası (src/ui/modal.js) ve haber dili. 8x'te iki olay kartı ve gün öncesi masası aynı anda istenir: yalnızca biri
// açık kalır, sıra boyunca oyun durur, sonuncusu kapanınca oyun önceki hızla (8x) sürer. Aynı <dialog> art arda kullanılınca
// öncekinin gecikmeli "close" olayı ikinci kartı kapanmış saymaz. Sürüm notları açıkken masa açılmaz, o kapanınca açılır.
// Haber: Türkçe oyunda yazılan haber İngilizceye geçince İngilizce görünür; eski kayıttaki tek dilli haber (n.t) şablonla
// çevrilir, tanınmayan haber yazıldığı dilde kalır.
// Kullanım: npx vite --port 5182 &  sonra  node scripts/test_dialogs.cjs http://localhost:5182/sebeke-oyun/
const { chromium } = require("playwright");
const URL0=process.argv[2]||"http://localhost:5182/sebeke-oyun/";let fails=0;
const ok=(c,m)=>{console.log((c?"  ✓ ":"  ✗ ")+m);if(!c)fails++;};
const PROFILE=JSON.stringify({name:"T",company:"D",color:"#1F9D74",spec:"eng",created:1});
(async()=>{const b=await chromium.launch();
{const p=await b.newPage();const errs=[];p.on("pageerror",e=>errs.push(String(e).slice(0,200)));
  await p.route(/fonts\.g/,r=>r.abort());
  await p.addInitScript(pr=>{if(!sessionStorage.getItem("t")){localStorage.clear();sessionStorage.setItem("t","1");}localStorage.setItem("sebeke-profile-v1",pr);},PROFILE);
  await p.goto(URL0+"?lang=tr");await p.waitForTimeout(3500);
  const r=await p.evaluate(async()=>{
    const w=ms=>new Promise(r=>setTimeout(r,ms));
    const {S}=await import("/src/state.js");const {showEvent}=await import("/src/ui/eventcard.js");const dk=await import("/src/ui/desk.js");
    const {clock}=await import("/src/wxsite.js");const wd=await import("/src/world.js");const ac=await import("/src/actions.js");const md=await import("/src/ui/modal.js");
    document.querySelectorAll("dialog[open]").forEach(d=>d.close());await w(200);
    // çalışan bir GES (masa yalnızca yenilenebilir santral varken açılır); hedef pencereleri araya girmesin
    (await import("/src/tutorial.js")).ob().card=1; // ilk satış kartı araya girmesin
    S.ms=99;S.money=200000;S.sites.TR1={...wd.describe(38.4,27.6),permit:"ok"};ac.build("TR1","ges","std");S.plants.forEach(p=>{p.build=0;});
    const open=()=>[...document.querySelectorAll("dialog[open]")].map(d=>d.id+":"+(d.querySelector("h3")?.textContent||"").slice(0,6));
    document.querySelector('.speedgrp [data-sp="8"]').click();await w(3500); // bir gün geçsin: üretim tahmini (fc) hazır
    const out={fc:!!S.plants[0].fc};
    const picked=[];const mk=n=>({tag:"Test",title:"Kart "+n,text:"x",learn:"",opts:[{l:"Tamam",e:"",run:()=>""}]});
    showEvent(mk(1),()=>{picked.push(1);return "";});showEvent(mk(2),()=>{picked.push(2);return "";});dk.openDesk(true);
    await w(200);out.s1={open:open(),stop:!!clock.paused};
    const d0=S.dayNo,h0=S.hour;await w(1500);out.frozen=S.dayNo===d0&&S.hour===h0;
    const close=async()=>{const d=document.querySelector("dialog[open]");if(!d)return null;const id=d.id;
      if(id==="eventDlg"){d.querySelector("button[data-i]").click();await w(100);d.querySelector('[data-a="ok"]').click();}
      else if(id==="deskDlg")d.querySelector("#deskGo").click();else d.close();
      await w(400);return id;};
    out.seq=[];for(let i=0;i<4;i++){const id=await close();if(!id)break;out.seq.push({closed:id,now:open(),stop:!!clock.paused});}
    const h1=S.hour,d1=S.dayNo;await w(1200);
    out.after={stop:!!clock.paused,ms:clock.ms,picked:picked.join(),busy:md.modalBusy(),moved:S.hour!==h1||S.dayNo!==d1};
    const nd=document.getElementById("notesDlg");nd.showModal();dk.openDesk(true);await w(600);out.notes={open:open(),stop:!!clock.paused};
    nd.close();await w(600);out.notes2=open();document.querySelector("#deskGo")?.click();await w(400);out.end={open:open(),stop:!!clock.paused,ms:clock.ms};
    // haberler: iki dilli yeni haber, eski tek dilli haberler (biri tanınır, biri tanınmaz); kaydet
    const {news}=await import("/src/news.js");const {T}=await import("/src/i18n.js");const {save}=await import("/src/state.js");
    document.getElementById("pauseBtn").click();
    S.news=[{d:S.dayNo,i:"🌨️",t:"Kar uyarısı: Münih yakını, Almanya için kar bekleniyor, paneller örtülebilir.",kind:"wx"},
      {d:S.dayNo,i:"📰",t:"Kuraklık alarmı: Su tasarrufu yap.",kind:"event"}];
    news("📈",()=>T("Türkiye piyasasında rekor: saat 19:00 için 140 $/MWh.","Record in the Türkiye market: 140 $/MWh for 19:00."),"price");save();
    return out;});
  ok(r.fc&&r.s1.open.length===1&&r.s1.open[0].startsWith("eventDlg:Kart 1")&&r.s1.stop,`8x: üç pencere istendi, yalnızca ilk kart açık ve oyun duruyor (${r.s1.open})`);
  ok(r.frozen,"pencere açıkken oyun saati ilerlemiyor");
  ok(r.seq.map(x=>x.closed).join()==="eventDlg,eventDlg,deskDlg"&&r.seq[0].now.join()==="eventDlg:Kart 2"&&r.seq[1].now.join().startsWith("deskDlg")&&r.seq[0].stop&&r.seq[1].stop,
    `sıra: kart 1 → kart 2 → masa, aradaki geçişlerde oyun durur (${JSON.stringify(r.seq)})`);
  ok(!r.after.stop&&r.after.ms===62.5&&r.after.picked==="1,2"&&!r.after.busy&&r.after.moved,`son pencere kapanınca oyun 8x sürüyor (${JSON.stringify(r.after)})`);
  ok(r.notes.open.length===1&&r.notes.open[0].startsWith("notesDlg")&&r.notes.stop&&r.notes2.length===1&&r.notes2[0].startsWith("deskDlg")&&!r.end.stop&&r.end.ms===62.5,
    `Sürüm notları açıkken masa açılmıyor, kapanınca açılıyor, sonra oyun 8x (${JSON.stringify([r.notes,r.notes2,r.end])})`);
  // aynı kayıt İngilizce açılır
  await p.goto(URL0+"?lang=en");await p.waitForTimeout(3500);
  const e=await p.evaluate(async()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());
    document.querySelector("#ticker .tk-btn").click();await new Promise(r=>setTimeout(r,300));
    return [...document.querySelectorAll("#ticker .tk-list li")].map(l=>l.textContent.replace(/^\S+Day \d+ /,"").trim());});
  ok(e[0]==="Record in the Türkiye market: 140 $/MWh for 19:00.","Türkçe oyunda yazılan haber İngilizcede İngilizce: "+e[0]);
  ok(e[1]==="Snow warning: snow expected near Munich, Germany; panels may get covered.","eski kayıttaki Türkçe haber İngilizceye çevrildi: "+e[1]);
  ok(e[2]==="Kuraklık alarmı: Su tasarrufu yap.","tanınmayan eski haber yazıldığı dilde kalıyor");
  ok(errs.length===0,"sayfa hatası yok"+(errs.length?": "+errs.join(" | "):""));await p.close();}
await b.close();console.log(fails?`\n${fails} denetim başarısız`:"\nTüm denetimler geçti");process.exit(fails?1:0);})();
