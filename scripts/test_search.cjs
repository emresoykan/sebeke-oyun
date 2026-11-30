// Yer arama (src/ui/search.js). Sınanan: İngilizce adla şehir ("Munich" → Münih, "Casablanca" → Kazablanka), ülke ("Germany" →
// Almanya) ve eyalet ("Texas" → Teksas) bulunması, aynı adlı yerlerde önemlinin önce gelmesi ("Sydney" → Avustralya'daki Sidney,
// Kanada'daki Sydney'den önce; "Georgia" → Gürcistan, ABD eyaletinden önce), Türkçe adların Türkçe karakter ve büyük/küçük harf
// duyarsız bulunması ("izmir", "İZMİR", "elazig"), "kon" → Konya (Konya Ovası'ndan önce), İngilizce adlarda "içinde" eşleşmenin
// sayılmaması ("ger" → Cezayir/Algeria yok), koordinat girişi, arama kutusunda "Münih (Munich)" gösterimi ve Enter ile gidiş, hız.
// Kullanım: npx vite --port 5182 &  sonra  node scripts/test_search.cjs http://localhost:5182/sebeke-oyun/
const { chromium } = require("playwright");
const URL0=process.argv[2]||"http://localhost:5182/sebeke-oyun/";let fails=0;
const ok=(c,m)=>{console.log((c?"  ✓ ":"  ✗ ")+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const p=await b.newPage({viewport:{width:1366,height:900}});const errs=[];p.on("pageerror",e=>errs.push(String(e).slice(0,200)));
await p.addInitScript(()=>{localStorage.clear();localStorage.setItem("sebeke-profile-v1",JSON.stringify({name:"T",company:"D",color:"#1F9D74",spec:"eng",created:1}));});
await p.route(/fonts\.g|tile|arcgis|maptiler|openstreetmap|openfreemap|cartocdn|amazonaws/,r=>r.abort());
await p.goto(URL0);await p.waitForTimeout(4000);
const u=await p.evaluate(()=>performance.getEntriesByType("resource").map(e=>e.name).filter(n=>/\/src\/[\w/]+\.js/.test(n)));
const r=await p.evaluate(async(u)=>{const imp=n=>import(u.find(x=>new URL(x).pathname.endsWith("/src/"+n))||("/src/"+n));
  document.querySelectorAll("dialog[open]").forEach(d=>d.close());
  const s=await imp("ui/search.js"),sp=(q,n)=>s.searchPlaces(q,n).map(e=>({n:e.n,sub:e.sub,alt:e.alt||"",lat:e.lat,lon:e.lon,zoom:e.zoom,sel:e.sel})),out={};
  for(const q of ["Munich","MUNICH","Casablanca","Texas","Germany","Sydney","syd","Georgia","izmir","İzmir","İZMİR","elazig","kon","ger","Moscow","Kyiv","New York"])out[q]=sp(q,8);
  out.c1=sp("38.5, 32.4");out.c2=sp("-33.87 151.21");out.c3=sp("95, 10");out.short=sp("m");
  const t0=performance.now();for(let i=0;i<300;i++)s.searchPlaces(["an","sa","new","mun","ist","kar"][i%6]);out.ms=performance.now()-t0;
  return out;},u);
const first=q=>r[q][0]||{},has=(q,n,sub)=>r[q].some(e=>e.n===n&&(!sub||e.sub.includes(sub))),pos=(q,n,sub)=>r[q].findIndex(e=>e.n===n&&(!sub||e.sub.includes(sub)));
const show=q=>r[q].slice(0,4).map(e=>`${e.n}${e.alt?` (${e.alt})`:""} · ${e.sub}`).join(" | ")||"sonuç yok";
ok(first("Munich").n==="Münih"&&first("Munich").sub==="Almanya"&&first("Munich").alt==="Munich"&&first("MUNICH").n==="Münih",`"Munich" → ${show("Munich")}`);
ok(first("Casablanca").n==="Kazablanka"&&first("Casablanca").sub==="Fas",`"Casablanca" → ${show("Casablanca")}`);
ok(first("Texas").n==="Teksas"&&/Eyalet/.test(first("Texas").sub)&&/Amerika/.test(first("Texas").sub)&&!first("Texas").sel&&first("Texas").zoom<7,`"Texas" → ${show("Texas")} (yakınlık ${first("Texas").zoom})`);
ok(first("Germany").n==="Almanya"&&first("Germany").sub==="Ülke",`"Germany" → ${show("Germany")}`);
ok(first("Sydney").n==="Sidney"&&first("Sydney").sub==="Avustralya"&&pos("Sydney","Sydney","Kanada")>0&&first("syd").sub==="Avustralya",`"Sydney" → ${show("Sydney")}`);
ok(first("Georgia").n==="Gürcistan"&&pos("Georgia","Georgia","Eyalet")>0,`"Georgia" → ${show("Georgia")}`);
ok(["izmir","İzmir","İZMİR"].every(q=>first(q).n==="İzmir"&&first(q).sub==="Türkiye"&&!first(q).alt)&&first("elazig").n==="Elâzığ",`Türkçe ad, karakter ve harf duyarsız: "izmir", "İzmir", "İZMİR" → İzmir; "elazig" → ${first("elazig").n}`);
ok(first("kon").n==="Konya"&&pos("kon","Konya Ovası")>0,`"kon" → ${show("kon")}`);
ok(first("ger").n==="Almanya"&&!has("ger","Cezayir")&&!has("ger","Nijerya"),`"ger" → ${show("ger")} (İngilizce adın içinden eşleşme yok)`);
ok(first("Moscow").n==="Moskova"&&first("Moscow").sub==="Rusya"&&first("Kyiv").n==="Kiev"&&first("New York").n==="New York"&&has("New York","New York","Eyalet"),`"Moscow" → ${show("Moscow")}; "Kyiv" → ${first("Kyiv").n}; "New York" → ${show("New York")}`);
const c1=r.c1[0]||{},c2=r.c2[0]||{};
ok(r.c1.length===1&&c1.sub==="Koordinat"&&c1.lat===38.5&&c1.lon===32.4&&c1.sel&&c2.lat===-33.87&&c2.lon===151.21&&!r.c3.some(e=>e.sub==="Koordinat")&&!r.short.length,
  `koordinat: "38.5, 32.4" → ${c1.n}; "-33.87 151.21" → ${c2.n}; enlem 95 koordinat sayılmaz; tek harf aranmaz`);
ok(r.ms<1500,`300 arama ${Math.round(r.ms)} ms`);
// arayüz: kutuyu aç, yaz, listede "Münih (Munich)", Enter ile git (kutu kapanır, nokta seçilir)
await p.evaluate(()=>document.querySelectorAll("dialog[open]").forEach(d=>d.close()));
await p.click("#searchBtn");await p.fill("#searchIn","Munich");await p.waitForTimeout(150);
const li=await p.evaluate(()=>[...document.querySelectorAll("#searchRes li")].map(l=>l.innerText.replace(/\s+/g," ").trim()));
await p.press("#searchIn","Enter");await p.waitForTimeout(1800);
const ui=await p.evaluate(async(u)=>{const st=await import(u.find(x=>new URL(x).pathname.endsWith("/src/state.js"))||"/src/state.js");
  return {hidden:document.getElementById("mapSearch").hidden,sel:st.S.sel?[st.S.sel.lat,st.S.sel.lon]:null};},u);
ok(/^Münih \(Munich\)/.test(li[0]||"")&&/Almanya/.test(li[0]||"")&&ui.hidden&&ui.sel&&Math.abs(ui.sel[0]-48.13)<0.05&&Math.abs(ui.sel[1]-11.57)<0.05,
  `arama kutusu: "${li[0]||"–"}"; Enter → kutu kapandı, seçili nokta ${ui.sel?ui.sel.map(x=>x.toFixed(2)).join(", "):"yok"}`);
ok(!errs.length,"sayfa hatası yok"+(errs.length?": "+errs.join(" | "):""));
await b.close();console.log(fails?`\n${fails} başarısız`:"\nhepsi geçti");process.exit(fails?1:0);})();
