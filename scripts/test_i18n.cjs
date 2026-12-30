// Dil: Türkçe varsayılan, İngilizce Ayarlar ▸ Dil'den ya da ?lang=en ile. Sayfa dili (html lang), index.html sabit
// metinleri (data-en*), sayı biçimi (ondalık ayırıcı, b$ / k$), yön harfleri, onay penceresi düğmeleri, ayar düğmesi etiketleri,
// dil değiştirme akışı (kaydedip yenileme, seçimin saklanması, ?lang= adresinin seçimi ezmemesi).
// Kullanım: npx vite --port 5182 &  sonra  node scripts/test_i18n.cjs http://localhost:5182/sebeke-oyun/
const { chromium } = require("playwright");
const URL0=process.argv[2]||"http://localhost:5182/sebeke-oyun/";let fails=0;
const ok=(c,m)=>{console.log((c?"  ✓ ":"  ✗ ")+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch();
for(const vp of [{width:1366,height:768},{width:390,height:844}]){
  const m=vp.width<900;console.log(`\n[${vp.width}×${vp.height}]`);
  const p=await b.newPage({viewport:vp,hasTouch:m,isMobile:m});const errs=[];p.on("pageerror",e=>errs.push(String(e).slice(0,200)));
  await p.route(/fonts\.g/,r=>r.abort());
  await p.addInitScript(()=>{if(sessionStorage.getItem("t"))return;sessionStorage.setItem("t","1");localStorage.clear();
    localStorage.setItem("sebeke-profile-v1",JSON.stringify({name:"T",company:"D",color:"#1F9D74",spec:"eng",created:1}));});
  const closeDlg=()=>p.evaluate(()=>document.querySelectorAll("dialog[open]").forEach(d=>d.close()));
  const probe=()=>p.evaluate(async()=>{const u=await import("/src/utils.js"),w=await import("/src/weather.js"),i=await import("/src/i18n.js");
    const q=s=>document.querySelector(s);
    return {lang:document.documentElement.lang,LANG:i.LANG,money:u.fmt$(301700),big:u.fmt$(1234567),dirs:[0,45,90,180,270].map(w.dirName),
      tabs:[...document.querySelectorAll('[role="tab"]')].map(t=>t.textContent.trim()),ph:q("#searchIn")?.placeholder||"",
      cashTitle:q(".cash").title,langBtn:q("#langBtn").textContent,sound:q("#soundBtn").textContent,wx:q("#wxBtn")?.textContent||"",
      gfx:q("#gfxBtn").textContent,stale:[...document.querySelectorAll("[data-en]")].filter(e=>e.textContent!==e.getAttribute("data-en")).length,
      // Kayıt duraklatılmışsa düğmenin işlevi ve erişilebilir adı değişir.
      resume:q("#pauseBtn").getAttribute("aria-pressed")==="true"&&q("#pauseBtn").getAttribute("aria-label")==="Resume",
      staleAria:[...document.querySelectorAll("[data-en-aria]")].filter(e=>{
        const expected=e.id==="pauseBtn"&&e.getAttribute("aria-pressed")==="true"?"Resume":e.getAttribute("data-en-aria");
        return e.getAttribute("aria-label")!==expected;
      }).length,
      nEn:document.querySelectorAll("[data-en]").length};});

  // 1) Türkçe (varsayılan)
  await p.goto(URL0);await p.waitForTimeout(3000);await closeDlg();
  let r=await probe();
  ok(r.lang==="tr"&&r.LANG==="tr","varsayılan dil Türkçe, html lang=tr");
  ok(r.money==="301,7 b$"&&r.big==="1,23 M$",`Türkçe tutar biçimi (${r.money}, ${r.big})`);
  ok(r.dirs.join()==="K,KD,D,G,B",`Türkçe yön harfleri (${r.dirs.join()})`);
  ok(r.tabs.join()==="Saha,Piyasa,Rapor,Ayarlar","sekmeler Türkçe");
  ok(/b\$ = bin dolar/.test(r.cashTitle),"Nakit kutusu b$ / M$ kısaltmasını açıklıyor");
  ok(r.langBtn==="Dil / Language: Türkçe"&&r.stale===r.nEn,"Ayarlar'da dil düğmesi; Türkçede sabit metinler değişmedi");
  const gl=await p.evaluate(async()=>{const g=await import("/src/glossary.js");return g.TERMS.some(t=>t.k==="usd"&&/1 b\$ = 1\.000 \$/.test(t.d));});
  ok(gl,"Sözlükte b$ / M$ terimi");

  // 2) Dil düğmesi: onay, kayıt, yenileme, İngilizce
  const before=await p.evaluate(async()=>{
    const st=await import("/src/state.js"),ac=await import("/src/actions.js"),sim=await import("/src/sim.js");
    document.getElementById("pauseBtn").click();
    for(const r of Object.values(st.S.rivals))r.sites=[];
    st.S.sel={id:null,lat:38.1,lon:32.6};ac.buyLand();
    for(let h=0;h<6;h++)sim.tick({paint:false});
    st.save();
    return {day:st.S.dayNo,hour:st.S.hour,money:st.S.money};
  });
  await p.evaluate(async()=>{const s=await import("/src/ui/sheet.js");s.openSheet("ayar");});await p.waitForTimeout(400);
  await p.click("#langBtn");await p.waitForTimeout(300);
  const dlg=await p.evaluate(()=>{const d=document.getElementById("confirmDlg");return {open:d.open,btns:[...d.querySelectorAll("button")].map(x=>x.textContent)};});
  ok(dlg.open&&dlg.btns.join()==="Vazgeç,Değiştir","dil düğmesi onay soruyor (Vazgeç / Değiştir)");
  await Promise.all([p.waitForNavigation(),p.click('#confirmDlg [data-v="1"]')]);await p.waitForTimeout(3000);await closeDlg();
  r=await probe();
  const after=await p.evaluate(async()=>{
    const {S}=await import("/src/state.js");
    return {ls:localStorage.getItem("sebeke-lang"),sites:Object.keys(S.sites).length,day:S.dayNo,hour:S.hour,money:S.money};
  });
  ok(r.lang==="en"&&after.ls==="en","seçim saklandı, sayfa İngilizce açıldı (html lang=en)");
  ok(r.resume,"duraklama korundu, ekran okuyucu Devam et düğmesini Resume olarak okuyor");
  ok(after.sites===1&&after.day===before.day&&after.hour===6&&after.hour===before.hour&&after.money===before.money,"dil değişince saha, gün, saat ve nakit korundu");

  // 3) İngilizce görünüm
  ok(r.money==="301.7 k$"&&r.big==="1.23 M$",`İngilizce tutar biçimi (${r.money}, ${r.big})`);
  ok(r.dirs.join()==="N,NE,E,S,W",`İngilizce yön harfleri (${r.dirs.join()})`);
  ok(r.tabs.join()==="Site,Market,Report,Settings","sekmeler İngilizce");
  ok(/^City, country/.test(r.ph),"arama kutusu ipucu İngilizce");
  ok(/k\$ = thousand/.test(r.cashTitle),"Nakit kutusu k$ açıklaması İngilizce");
  ok(r.stale===0&&r.staleAria===0&&r.nEn>50,`index.html sabit metinleri çevrildi (${r.nEn} metin; çevrilmemiş metin ${r.stale}, aria ${r.staleAria})`);
  ok(/: English$/.test(r.langBtn)&&/^Sound:/.test(r.sound)&&/^Graphics:/.test(r.gfx)&&(!r.wx||/^Weather layer:/.test(r.wx)),"ayar düğmeleri İngilizce");
  const cb=await p.evaluate(async()=>{const s=await import("/src/ui/sheet.js");const pr=s.confirmBox("x","y");const d=document.getElementById("confirmDlg");
    const t=[...d.querySelectorAll("button")].map(x=>x.textContent);d.querySelector('[data-v="0"]').click();await pr;return t;});
  ok(cb.join()==="Cancel,Yes","onay penceresinin varsayılan düğmeleri İngilizce");
  const coord=await p.evaluate(async()=>{const st=await import("/src/state.js"),pn=await import("/src/ui/panel.js");st.S.sel={id:null,lat:38.6,lon:-3.25};pn.renderPanel();
    return (document.getElementById("side").textContent.match(/\d+[.,]\d+°[NSEWKGDB]/g)||[]).join(" ");});
  ok(/38\.60°N/.test(coord)&&/3\.25°W/.test(coord),`koordinat İngilizce biçimde (${coord})`);
  const ov=await p.evaluate(async()=>{const s=await import("/src/ui/sheet.js");s.openSheet("ayar");await new Promise(r=>setTimeout(r,300));return document.documentElement.scrollWidth-innerWidth;});
  ok(ov<=0,"İngilizce Ayarlar sekmesi yatay taşmıyor");

  // 4) ?lang=tr adresle zorlar ama saklanan seçimi değiştirmez; düğmeyle geri dönüş adresteki ?lang'i siler
  await p.goto(URL0+"?lang=tr");await p.waitForTimeout(2500);await closeDlg();
  r=await probe();const ls=await p.evaluate(()=>localStorage.getItem("sebeke-lang"));
  ok(r.lang==="tr"&&ls==="en","?lang=tr sayfayı Türkçe açar, saklanan seçim (en) değişmez");
  await p.goto(URL0);await p.waitForTimeout(2500);await closeDlg();
  await p.evaluate(async()=>{const s=await import("/src/ui/sheet.js");s.openSheet("ayar");});await p.waitForTimeout(300);
  await p.click("#langBtn");await p.waitForTimeout(300);
  await Promise.all([p.waitForNavigation(),p.click('#confirmDlg [data-v="1"]')]);await p.waitForTimeout(2500);
  r=await probe();ok(r.lang==="tr"&&!/lang=/.test(p.url()),"İngilizceden Türkçeye dönüş");
  ok(errs.length===0,"sayfa hatası yok"+(errs.length?": "+errs.join(" | "):""));await p.close();}
await b.close();console.log(fails?`\n${fails} denetim başarısız`:"\nTüm denetimler geçti");process.exit(fails?1:0);})();
