// Ülkeye özgü metinler (src/country.js) ve Türkiye'ye özgü kart/haberlerin koşulu. Sınanan: Almanya'daki sahanın panelinde
// gerçek teklif bölgesi (Almanya–Lüksemburg, EPEX SPOT) ve Almanya'nın izin makamı (eyalet, BImSchG), "Avrupa piyasasına satar"
// ve eski genel izin metninin olmaması; Türkiye sahasında Türkiye piyasası ve ÇED; diğer ülkelerin bölge, borsa ve izin
// metinleri, tanımsız ülkede genel metin; gün öncesi masasının adı (yalnızca Türkiye: GÖP masası; Almanya: genel ad ve EPEX
// SPOT; karışık: genel ad, iki borsa) düğmede ve pencerede; yer adında "yakını … yakınındaki" ve "X yakını, X" yinelemesinin
// olmaması (şehirler, deniz, yerel halk kartı); Türkiye'de sahası olmayan oyuncuya olay kartlarının (zorla 80 kez,
// sabit tohumlu rastgelelikle) Türkiye'ye özgü bir şey göstermemesi ve yalnızca kendi piyasasını anması, bayram kartının
// adı, YEKA kartının, hidroloji, bağlantı kontenjanı, bayram haberinin, tarih etiketindeki tatilin ve Türkiye fiyat
// haberlerinin çıkmaması; Türkiye'de saha açınca bekleyen hidroloji haberinin ve YEKA kartının çıkması.
// Kullanım: npx vite --port 5184 &  sonra  node scripts/test_country.cjs http://localhost:5184/sebeke-oyun/
const { chromium } = require("playwright");
const URL0=process.argv[2]||"http://localhost:5184/sebeke-oyun/";let fails=0;
const ok=(c,m)=>{console.log((c?"  ✓ ":"  ✗ ")+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const p=await b.newPage({viewport:{width:1366,height:900}});const errs=[];p.on("pageerror",e=>errs.push(String(e).slice(0,200)));
await p.addInitScript(()=>{localStorage.clear();localStorage.setItem("sebeke-profile-v1",JSON.stringify({name:"T",company:"D",color:"#1F9D74",spec:"eng",created:1}));});
await p.route(/fonts\.g|tile|arcgis|maptiler|openstreetmap|openfreemap|cartocdn|amazonaws/,r=>r.abort());
await p.goto(URL0);await p.waitForTimeout(4000);
const u=await p.evaluate(()=>performance.getEntriesByType("resource").map(e=>e.name).filter(n=>/\/src\/[\w/]+\.js/.test(n)));
const r=await p.evaluate(async(u)=>{const imp=n=>import(u.find(x=>new URL(x).pathname.endsWith("/src/"+n))||("/src/"+n));
  document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  const st=await imp("state.js"),w=await imp("world.js"),ac=await imp("actions.js"),sim=await imp("sim.js"),pn=await imp("ui/panel.js"),hud=await imp("ui/hud.js"),
    dk=await imp("ui/desk.js"),co=await imp("country.js"),ru=await imp("rules.js"),ev=await imp("events.js"),dty=await imp("daytype.js"),cal=await imp("calendar.js"),S=st.S,out={};
  const pb=document.getElementById("pauseBtn");if(pb&&pb.getAttribute("aria-pressed")!=="true")pb.click(); // oyun saati işlemesin
  S.money=1e10;S.won=true;S.win1=1;S.evCool=1e9;S.mi=99;S.fitDone=1;Object.assign(S.ob,{g:1,pick:1,tech:1,prod:1,sale:1,card:1,rep:1,desk:1,repReady:1});
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),close=()=>document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  const dayFor=(y,m,d)=>Math.ceil((Date.UTC(y,m,d)-Date.UTC(2026,2,20))/864e5/3)+1;
  const put=(id,la,lo,permit="none")=>{S.sites[id]={...w.describe(la,lo),permit};return S.sites[id];};
  const panel=id=>{const o=S.sites[id];S.sel={id,lat:o.lat,lon:o.lon};pn.renderPanel();
    // piyasa bilgisi "Kaynaklar ve hava durumu" bölümünde: oyuncu gibi açılır, sonra görünen metin okunur
    const d=document.querySelector("#panel .site-details");if(!d.open)d.querySelector("summary").click();return document.getElementById("panel").innerText;};
  // 1) panel: Almanya (Hamburg yakını ve iç kesim) ve Türkiye
  put("DE1",53.55,10.0);put("DE2",51.0,10.0);put("TR1",37.9,32.5);
  const pD1=panel("DE1"),pD2=panel("DE2"),pT=panel("TR1");
  const line=(t,re)=>(t.split("\n").find(l=>re.test(l))||"").trim();
  out.de={a3:[S.sites.DE1.a3,S.sites.DE1.mreg,S.sites.DE2.a3,S.sites.DE2.mreg],loc1:line(pD1,/En yakın şehir/),loc2:line(pD2,/En yakın şehir/),perm:line(pD2,/İzin olmadan/)};
  out.deOk=[pD1,pD2].every(t=>t.includes("Almanya–Lüksemburg teklif bölgesi, EPEX SPOT (oyunda Avrupa piyasası)")&&!t.includes("Avrupa piyasasına satar")
    &&t.includes("eyaletin (Land) yetkili makamından BImSchG izni")&&t.includes("Bebauungsplan")&&!/Çevre ve orman otoritesi|ÇED kararı|GÖP/.test(t));
  out.tr={loc:line(pT,/En yakın şehir/),perm:line(pT,/İzin olmadan/)};
  out.trOk=pT.includes("Türkiye piyasasına satar")&&pT.includes("Çevre, Şehircilik ve İklim Değişikliği Bakanlığı (ÇED kararı)")&&!pT.includes("BImSchG");
  // ormanda Türkiye'de orman izni de; satın alınmamış noktada aynı metin
  out.trForest=ru.ministry({...w.describe(37.9,32.5),ter:"f"});out.unowned=ru.ministry(w.describe(51.0,10.0));
  // 2) diğer ülkeler: bölge, borsa, izin; tanımsız ülkede (Polonya) genel metin; deniz (Almanya: BSH)
  const C={FRA:[46.5,2.5],ESP:[39.5,-3.5],PRT:[39.6,-8.0],ITA:[41.3,15.9],SWE:[59.3,13.5],NOR:[60.8,11.0],FIN:[62.5,25.5],DNK:[56.0,9.0],USA:[35.0,-100.0],POL:[52.0,19.0]};
  out.cty={};for(const k in C){const t=w.describe(...C[k]);out.cty[k]={a3:t.a3,m:t.mreg,sale:co.saleTxt(t),ex:co.exchangeOf(t),perm:co.permitOf(t)};}
  const E=out.cty,has=(k,s)=>E[k].a3===k&&E[k].sale.includes(s[0])&&(s[1]==null?E[k].ex===null:E[k].ex===s[1])&&E[k].perm.includes(s[2]);
  out.ctyOk={FRA:has("FRA",["Fransa teklif bölgesi","EPEX SPOT","préfet"]),ESP:has("ESP",["İspanya teklif bölgesi (MIBEL)","OMIE","comunidad autónoma"]),
    PRT:has("PRT",["Portekiz teklif bölgesi (MIBEL)","OMIE","DGEG"]),ITA:has("ITA",["İtalya (yedi teklif bölgesi)","GME","autorizzazione unica"]),
    SWE:has("SWE",["SE1–SE4","Nord Pool","miljöbalken"]),NOR:has("NOR",["NO1–NO5","Nord Pool","NVE"]),FIN:has("FIN",["Finlandiya teklif bölgesi","Nord Pool","rakennuslupa"]),
    DNK:has("DNK",["DK1–DK2","Nord Pool","kommune"]),USA:has("USA",["Kuzey Amerika piyasasına satar",null,"BLM"]),POL:has("POL",["Avrupa piyasasına satar",null,"çevresel etki değerlendirmesi"])};
  const sea=w.describe(54.3,7.5);out.sea={a3:sea.a3,sea:sea.sea,perm:co.permitOf(sea),name:w.placeName(sea)};
  // 3) yer adı: yineleme yok
  const cities=[[53.6,10.15],[52.6,13.5],[48.95,2.5],[37.95,32.6],[39.95,32.95],[49.6,6.13],[29.37,47.98],[1.36,103.85],[41.3,15.9],[54.3,7.5]];
  out.places=cities.map(([a,o])=>w.placeName(w.describe(a,o)));
  const dup=s=>/yakını.*yakınındaki/.test(s)||(()=>{const m=s.match(/^(.+) (yakını|açıkları),? \(?([^)]+)\)?$/);return !!m&&m[1]===m[3];})();
  out.placeOk=out.places.every(s=>!dup(s))&&out.places.includes("Lüksemburg yakını")&&w.placeName({city:"Hamburg",country:"Almanya"})==="Hamburg yakını, Almanya";
  S.sites.DE1.permit="pending";S.sites.DE1.days=4;const loc=ev.EVENTS.find(e=>e.id==="locals");out.locals=loc.text();S.sites.DE1.permit="none";
  out.localsOk=/^Hamburg yakını, Almanya: bir köy derneği/.test(out.locals)&&!/yakınındaki/.test(out.locals);
  // 4) gün öncesi masası: yalnızca Almanya'da santral (Türkiye sahası henüz yok)
  delete S.sites.TR1;put("DEP",52.3,13.9,"ok");ac.build("DEP","ges","std");
  S.news=[];S.dayNo=dayFor(2026,5,1);S.hour=0;sim.newDay();close();hud.render();
  const btn=()=>document.getElementById("deskBtn").textContent;
  const deskTxt=async()=>{dk.openDesk(true);await wait(200);const d=document.getElementById("deskDlg"),t=d.open?d.textContent.replace(/[ \t]+/g," "):"";const go=d.querySelector("#deskGo");if(go)go.click();await wait(50);return {t,aria:d.getAttribute("aria-label")};};
  const dD=await deskTxt();
  out.deskDE={name:co.deskName(),ex:co.deskExchanges(),btn:btn(),head:(dD.t.match(/Gün öncesi piyasası[^\n]*/)||[""])[0].trim(),aria:dD.aria};
  out.deskDEOk=co.deskName()==="Gün öncesi masası"&&btn()==="Gün öncesi masası"&&dD.t.includes("Gün öncesi piyasası • EPEX SPOT")&&dD.t.includes("Gün öncesi masası")&&!/GÖP|PTF/.test(dD.t)&&dD.aria==="Gün öncesi masası";
  // 5) olay kartları: Türkiye'de sahası yokken 80 zorlanmış gün başı (sabit tohum); Türkiye'ye özgü kelime yok, piyasa adı yalnızca Avrupa
  put("DEW",53.8,9.5,"ok");ac.build("DEW","res","std");ac.build("DEP","batt","std");
  const mR=Math.random;let seed=12345;Math.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const seen=[],ids=new Set();S.evCool=0;S.evDone=1;
  for(let i=0;i<150;i++){S.evCool=0;S.evHist=[];S.dayNo=Math.max(S.dayNo,5);ev.maybeEvent();await wait(5);const d=document.getElementById("eventDlg");
    if(d&&d.open){const t=d.querySelector("h3").textContent+" | "+d.querySelector("p").textContent;seen.push(t);
      const bt=[...d.querySelectorAll("button[data-i]")].find(x=>!x.disabled);if(bt)bt.click();await wait(5);const okb=d.querySelector('[data-a="ok"]');if(okb)okb.click();await wait(15);}
    S.plants.forEach(q=>q.down=0);}
  Math.random=mR;S.evCool=1e9;
  const TRW=/Türkiye|YEKDEM|EPDK|TEİAŞ|EPİAŞ|YEKA|Bayram|\bTL\b|GÖP|PTF|lira/i;
  const mk=[...new Set(seen.flatMap(s=>[...s.matchAll(/(\S+) piyasası/g)].map(m=>m[1])))];
  out.ev={n:seen.length,uniq:new Set(seen.map(s=>s.split(" | ")[0])).size,bad:seen.filter(s=>TRW.test(s)),mk,titles:[...new Set(seen.map(s=>s.split(" | ")[0]))]};
  const hol=ev.EVENTS.find(e=>e.id==="holiday");out.holT=[hol.title("T"),hol.title("E")];
  // 6) YEKA kartı, hidroloji, bağlantı kontenjanı, Türkiye fiyat haberi, bayram haberi ve tarih etiketindeki tatil
  const step=()=>{S.dayNo++;S.hour=0;sim.newDay();close();};
  S.news=[];S.yekaY=null;S.dayNo=dayFor(2026,10,2);S.hour=0;sim.newDay();await wait(200);const y1=document.getElementById("eventDlg");
  out.yekaDE=!!(y1&&y1.open)||S.yekaY===2026;close();
  S.dayNo=dayFor(2027,0,1)-4;for(let d=0;d<6;d++)step(); // yıl 2027'ye geçer (her gün 3 takvim günü)
  const TRN=/^Hidroloji 2027|^Bağlantı kapasitesi 2027|^Türkiye piyasasında|Türkiye'de talep düşük/;
  // sonraki bayram günü (çok günlü olduğu için 3 günlük adımla mutlaka denk gelir)
  const nextBay=()=>{let n=S.dayNo+1;while(dty.dayType(cal.dateOf(n)).k!=="bay")n++;return n;};
  S.dtNews=[];S.dayNo=nextBay()-1;step();hud.render();
  out.y27={date:cal.fmtDate(cal.CAL.date),news:(S.news||[]).map(n=>n.t).filter(t=>TRN.test(t)),lbl:document.getElementById("dayLbl").textContent,type:dty.dayType(cal.CAL.date).n};
  // 7) Türkiye'de saha: karışık portföyde masa genel adla ve iki borsayla; bekleyen 2027 hidroloji haberi çıkar; bayram etiketi görünür
  S.news=[];put("TR2",38.6,34.9,"ok");ac.build("TR2","ges","std");S.dayNo++;S.hour=0;sim.newDay();close();hud.render();
  const dM=await deskTxt();
  out.mix={name:co.deskName(),ex:co.deskExchanges(),btn:btn(),hyd:(S.news||[]).some(n=>/^Hidroloji 2027:/.test(n.t)),tag:(dM.t.match(/Gün öncesi piyasası[^\n]*/)||[""])[0].trim()};
  out.mixOk=out.mix.name==="Gün öncesi masası"&&out.mix.ex.includes("EPİAŞ")&&out.mix.ex.includes("EPEX SPOT")&&out.mix.hyd;
  // 8) yalnızca Türkiye: GÖP masası; bayram haberi ve etiketi; YEKA kartı Kasım'da çıkar
  ["DE1","DE2","DEP","DEW"].forEach(id=>{delete S.sites[id];});S.plants=S.plants.filter(q=>S.sites[q.t]);hud.render();
  const dT=await deskTxt();
  out.deskTR={name:co.deskName(),btn:btn(),tag:(dT.t.match(/Gün öncesi piyasası[^\n]*/)||[""])[0].trim()};
  out.deskTROk=co.deskName()==="GÖP masası"&&btn()==="GÖP masası"&&dT.t.includes("Gün öncesi piyasası • EPİAŞ")&&/GÖP masası/.test(dT.t)&&dT.t.includes("PTF");
  S.news=[];S.dtNews=[];S.dayNo=nextBay()-1;step();hud.render();
  out.bayTR={news:(S.news||[]).filter(n=>/Bayramı: Türkiye'de talep düşük/.test(n.t)).length,lbl:document.getElementById("dayLbl").textContent,date:cal.fmtDate(cal.CAL.date)};
  S.dayNo=dayFor(2027,10,2);S.yekaY=null;S.hour=0;sim.newDay();await wait(200);const y2=document.getElementById("eventDlg");
  out.yekaTR=!!(y2&&y2.open)&&/^YEKA/.test(y2.querySelector("h3").textContent);
  if(y2&&y2.open){[...y2.querySelectorAll("button[data-i]")].pop().click();await wait(10);const okb=y2.querySelector('[data-a="ok"]');if(okb)okb.click();}
  return out;},u);
console.log("  · Almanya:",JSON.stringify(r.de));
console.log("  · Türkiye:",JSON.stringify(r.tr));
ok(r.de.a3.join()==="DEU,E,DEU,E"&&r.deOk,"Almanya sahası (Hamburg yakını ve iç kesim): Almanya–Lüksemburg teklif bölgesi, EPEX SPOT; eyalet makamından BImSchG izni ve imar planı; 'Avrupa piyasasına satar' ve eski genel izin metni yok");
ok(r.trOk,"Türkiye sahası: Türkiye piyasası ve ÇED (Çevre, Şehircilik ve İklim Değişikliği Bakanlığı)");
ok(/Tarım ve Orman Bakanlığı \(orman izni\)/.test(r.trForest)&&r.unowned.includes("BImSchG"),`Türkiye'de ormanda orman izni de; satın alınmamış Almanya noktasında aynı izin metni`);
for(const k in r.ctyOk)ok(r.ctyOk[k],`${k}: ${r.cty[k].sale} • borsa ${r.cty[k].ex} • izin: ${r.cty[k].perm.slice(0,90)}`);
ok(r.sea.sea&&r.sea.a3==="DEU"&&r.sea.perm.includes("BSH"),`Almanya denizi: ${r.sea.name}; ${r.sea.perm}`);
ok(r.placeOk,`yer adlarında yineleme yok: ${r.places.join(" / ")}`);
ok(r.localsOk,`yerel halk kartı: ${r.locals.slice(0,80)}`);
ok(r.deskDEOk,`yalnızca Almanya: masa "${r.deskDE.name}" (düğme "${r.deskDE.btn}"), borsa ${r.deskDE.ex.join(", ")}; pencerede GÖP ve PTF yok`+(r.deskDEOk?"":" "+JSON.stringify(r.deskDE)));
ok(r.ev.n>=40&&r.ev.uniq>=6,`olay kartları zorla: ${r.ev.n} kart, ${r.ev.uniq} farklı (${r.ev.titles.join("; ")})`);
ok(!r.ev.bad.length,"Türkiye'de sahası olmayana Türkiye'ye özgü kart yok"+(r.ev.bad.length?": "+r.ev.bad.slice(0,3).join(" || "):""));
ok(r.ev.mk.length>0&&r.ev.mk.every(m=>m==="Avrupa"),`kartlarda anılan piyasa yalnızca oyuncunun piyasası: ${r.ev.mk.join(", ")}`);
ok(r.holT[0].startsWith("Bayram tatili")&&r.holT[1].startsWith("Uzun tatil"),`tatil kartı: Türkiye "${r.holT[0]}", diğer "${r.holT[1]}"`);
ok(!r.yekaDE,"Türkiye'de sahası yokken YEKA kartı çıkmıyor");
ok(!r.y27.news.length,"yeni yılda hidroloji, bağlantı kontenjanı, Türkiye fiyat ve bayram haberi yok"+(r.y27.news.length?": "+r.y27.news.join(" | "):""));
ok(/Bayram/.test(r.y27.type||"")&&!/Bayram/.test(r.y27.lbl),`${r.y27.type} (${r.y27.date}): tarih etiketinde tatil yok ("${r.y27.lbl}")`);
ok(r.mixOk,`karışık portföy: masa "${r.mix.name}", borsalar ${r.mix.ex.join(", ")}; bekleyen Hidroloji 2027 haberi Türkiye'de saha açınca çıktı (${r.mix.hyd})`);
ok(r.deskTROk,`yalnızca Türkiye: masa "${r.deskTR.name}" (düğme "${r.deskTR.btn}"), etiket "${r.deskTR.tag}"`);
ok(r.bayTR.news===1&&/Bayramı/.test(r.bayTR.lbl),`Türkiye'de sahası olana bayram haberi ve etiketi (${r.bayTR.date}: "${r.bayTR.lbl}")`);
ok(r.yekaTR,"Türkiye'de sahası olana YEKA kartı çıkıyor");
ok(!errs.length,"sayfa hatası yok"+(errs.length?": "+errs.join(" | "):""));
await b.close();console.log(fails?`\n${fails} başarısız`:"\nhepsi geçti");process.exit(fails?1:0);})();
