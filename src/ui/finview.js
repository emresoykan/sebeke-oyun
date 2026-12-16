// --- Rapor sekmesi: Gelişmiş bölüm (gerçek dünya ölçeği) ve banka kredileri (oyun parası) ---
// Gelişmiş (index.html #advBox, kapalı başlar): her santral kaydı için kapasite faktörü, ortalama satış fiyatı, yatırım, LCOE,
// NPV, IRR ve geri ödeme; iskonto oranı kaydırıcıyla değiştirilebilir (duyarlılık); proje finansmanı (borç, vergi, PPA) ve
// kredilerin gerçekleşen DSCR'ı. Varsayımlar, formüller ve kısaltmalar açılır bölümde. Banka kredileri oyun parasıyla
// olduğundan Gelişmiş'in dışında (#loanBox, yalnızca kredi varken).
import { LOC, T } from "../i18n.js";
import { proOn } from "../tutorial.js";
import { S, save } from "../state.js";
import { loanDSCR, prepay, totalDebt, dailyDS, dueOf, ECON_YEAR } from "../loans.js";
import { fmt$ } from "../utils.js";
import { render } from "./hud.js";
import { TECH, BLOCK, H2 } from "../config.js";
import { placeName } from "../world.js";
import { eqName, tierOf } from "../equipment.js";
import { FIN, NET, DEGR, MIN_H, SHORT_DAYS, wacc, setWacc, plantFinance, projectFinance, EEG_Y, pf, setPf, resetPf, PF_SRC } from "../finance.js";

const nf=(v,d=1)=>v.toLocaleString(LOC,{minimumFractionDigits:d,maximumFractionDigits:d});
const M$=v=>`${v<0?"−":""}${nf(Math.abs(v)/1e6,2)} M$`;
const pct=v=>{if(v==null)return "—";const x=nf(v*100,1);return T("%"+x,x+"%");};
const yrs=v=>v==null?"—":nf(v,1)+T(" yıl"," years");
const SHORT_T=T("Kısa veri dönemi: mevsimsellik yıllık değeri saptırabilir","Short data period: seasonality can distort the annual value");
const NOPL=T("Henüz santral yok.","No plants yet.");
// hiçbir santralin kaydı hesap için yeterli değilse tablo yerine tek satır (boş "—" tablosu gösterilmez)
const NODATA=ps=>{const h=Math.max(0,...ps.map(p=>p.ac?p.ac.h:0));return T(`Henüz yeterli veri yok: hesap için bir santralin en az ${MIN_H/24} günlük üretimi gerekiyor (en uzun kayıt ${Math.floor(h/24)} gün).`,`Not enough data yet: the calculation needs at least ${MIN_H/24} days of generation from one plant (longest record ${Math.floor(h/24)} ${Math.floor(h/24)===1?"day":"days"}).`);};

function rows(){
  const ps=S.plants.slice().sort((a,b)=>a.t.localeCompare(b.t)||a.k.localeCompare(b.k));
  if(!ps.length)return `<tr><td colspan="9" style="text-align:left;color:var(--muted)">${NOPL}</td></tr>`;
  if(ps.every(p=>plantFinance(p).wait))return `<tr><td colspan="9" style="text-align:left;color:var(--muted)">${NODATA(ps)}</td></tr>`;
  return ps.map(p=>{
    const o=S.sites[p.t],f=plantFinance(p),name=`${o?placeName(o):p.t}<br><small class="mut">${TECH[p.k].n} ${p.mw} MW • ${eqName(p.k,tierOf(p))}</small>`;
    if(f.wait)return `<tr><td>${name}</td><td colspan="8" style="text-align:left;color:var(--muted)">${T(`Veri toplanıyor: ${Math.floor(f.h/24)}/${MIN_H/24} gün`,`Collecting data: ${Math.floor(f.h/24)}/${MIN_H/24} days`)}</td></tr>`;
    const batt=NET.includes(p.k),short=f.days<SHORT_DAYS;
    return `<tr><td>${name}</td>
      <td>${batt?"—":pct(f.cf)}${short?` <small class="mut" title="${SHORT_T}">*</small>`:""}</td>
      <td>${batt?`${M$(f.net1)}/${T("yıl","yr")}`:`${nf(f.price,0)} $/MWh`}${f.prem!=null?`<br><small class="mut" title="${T(`Piyasa primi (Almanya EEG; Fransa'da iki yönlü tamamlayıcı ödeme), MWh başına; ${EEG_Y} yıl`,`Market premium (Germany EEG; two-way top-up payment in France), per MWh; ${EEG_Y} years`)}">${f.prem<0?"−"+nf(-f.prem,1)+T(" geri ödeme"," payback"):"+"+nf(f.prem,1)+T(" prim"," premium")}</small>`:""}</td>
      <td>${M$(f.capex)}</td>
      <td>${f.lcoe==null?"—":nf(f.lcoe,0)+" $/MWh"}</td>
      <td class="${f.npv<0?"neg":"pos"}">${M$(f.npv)}</td>
      <td>${pct(f.irr)}</td>
      <td>${f.pb==null?`> ${f.life}${T(" yıl"," years")}`:nf(f.pb,1)+T(" yıl"," years")}</td>
      <td>${nf(f.days,0)}${T(" gün",f.days===1?" day":" days")}</td></tr>`;
  }).join("");
}

// --- Proje finansmanı tablosu: her santral için spot ve PPA satırı; son iki sütun spot fiyatın %20 düştüğü stres senaryosu
const STRESS=0.2;
function pfRows(){
  const ps=S.plants.slice().sort((a,b)=>a.t.localeCompare(b.t)||a.k.localeCompare(b.k));
  if(!ps.length)return `<p class="mut" style="margin:0">${NOPL}</p>`;
  if(ps.every(p=>plantFinance(p).wait))return `<p class="mut" style="margin:0">${NODATA(ps)}</p>`;
  return ps.map(p=>{
    const o=S.sites[p.t],mk=o?.mreg,name=`<b>${o?placeName(o):p.t}</b> <small class="mut">${TECH[p.k].n} ${p.mw} MW</small>`;
    const pf0=plantFinance(p);if(pf0.wait)return `<div class="pfcard"><div>${name}</div><p class="mut" style="margin:4px 0 0">${T("Veri toplanıyor","Collecting data")}</p></div>`;
    const star=pf0.days<SHORT_DAYS?` <small class="mut" title="${SHORT_T}">*</small>`:"";
    const modes=NET.includes(p.k)?["spot"]:["spot","ppa"],F=modes.map(m=>projectFinance(p,m,mk)),X=modes.map(m=>projectFinance(p,m,mk,STRESS));
    const dscr=v=>v==null?"—":nf(Math.floor(v*100)/100,2)+(v<1?" ⚠":""),row=(l,f,cls)=>`<tr><th scope="row">${l}</th>${modes.map((_,i)=>`<td class="${cls?cls(i):""}">${f(i)}</td>`).join("")}</tr>`;
    return `<div class="pfcard"><div>${name}${star}</div><table class="pfmini"><thead><tr><th></th>${modes.map(m=>`<th>${m==="ppa"?"PPA":"Spot"}</th>`).join("")}</tr></thead><tbody>
      ${row(T("Satış fiyatı ($/MWh)","Selling price ($/MWh)"),i=>p.k==="h2"?T(`hidrojen ${H2.price} $/kg`,`hydrogen ${H2.price} $/kg`):NET.includes(p.k)?T("arbitraj","arbitrage"):nf(F[i].ppaPrice??F[i].price,0))}
      ${row(T("Borç oranı","Gearing"),i=>`${pct(F[i].gear)}<br><small class="mut">${M$(F[i].debt)}</small>`)}
      ${row(T("En düşük DSCR","Minimum DSCR"),i=>dscr(F[i].minDscr))}
      ${row(T("Proje IRR (vergi sonrası)","Project IRR (after tax)"),i=>pct(F[i].projIrr))}
      ${row(T("<b>Özsermaye IRR</b>","<b>Equity IRR</b>"),i=>`<b>${pct(F[i].eqIrr)}</b>`)}
      ${row(T("Özsermaye geri ödeme","Equity payback"),i=>yrs(F[i].eqPb))}
      <tr class="pfst"><th scope="row" colspan="${modes.length+1}">${T(`Stres: spot fiyat −%${STRESS*100}`,`Stress: spot price −${STRESS*100}%`)}</th></tr>
      ${row(T("Özsermaye IRR","Equity IRR"),i=>pct(X[i].eqIrr))}
      ${row(T("En düşük DSCR","Minimum DSCR"),i=>dscr(X[i].minDscr),i=>X[i].minDscr!=null&&X[i].minDscr<1?"neg":"")}
    </tbody></table></div>`;
  }).join("");
}
// varsayım girişleri: [anahtar, etiket, birim, adım, en az, en çok]
const YIL=T("yıl","years");
const PF_IN=[["rateT",T("Kredi faizi, Türkiye ve diğer piyasalar","Loan interest rate, Türkiye and other markets"),"%",0.1,0,30],["rateE",T("Kredi faizi, Avrupa ve İberya","Loan interest rate, Europe and Iberia"),"%",0.1,0,30],["tenor",T("Kredi vadesi","Loan term"),YIL,1,1,25],
  ["gear",T("Borç oranı üst sınırı","Maximum gearing"),T("% yatırım","% of investment"),1,0,90],["dscrM",T("Hedef DSCR, spot satış","Target DSCR, spot sales"),"×",0.05,1,3],["dscrP",T("Hedef DSCR, PPA","Target DSCR, PPA"),"×",0.05,1,3],
  ["taxT",T("Kurumlar vergisi, Türkiye ve diğer","Corporate tax, Türkiye and other"),"%",0.5,0,50],["taxE",T("Kurumlar vergisi, Avrupa","Corporate tax, Europe"),"%",0.5,0,50],["taxI",T("Kurumlar vergisi, İberya","Corporate tax, Iberia"),"%",0.5,0,50],["taxR",T("Kurumlar vergisi, Fransa","Corporate tax, France"),"%",0.5,0,50],["taxL",T("Kurumlar vergisi, İtalya","Corporate tax, Italy"),"%",0.5,0,50],["taxK",T("Kurumlar vergisi, İskandinavya","Corporate tax, Scandinavia"),"%",0.5,0,50],["dep",T("Vergi amortismanı (doğrusal)","Tax depreciation (straight-line)"),YIL,1,1,40],
  ["ppaYears",T("PPA süresi","PPA term"),YIL,1,0,25],["ppaDisc",T("PPA fiyatı, beklenen spot satış fiyatının altında","PPA price, below the expected spot selling price"),"%",1,0,50]];
function pfInputs(){
  return `<div class="pfin">${PF_IN.map(([k,l,u,st,mn,mx])=>`<label><span>${l}</span><span class="pfv"><input type="number" data-pf="${k}" value="${pf[k]}" step="${st}" min="${mn}" max="${mx}" inputmode="decimal"> <small>${u}</small></span>${PF_SRC[k]?`<small class="mut">${PF_SRC[k]}</small>`:`<small class="mut">${T("varsayım","assumption")}</small>`}</label>`).join("")}</div>
    <button type="button" class="pfreset">${T("Varsayılanlara dön","Reset to defaults")}</button>`;
}

// oyundaki yatırımın gerçek dünya yatırımına oranı (5 MW blok başına), kurulu teknolojiler için
function scaleNote(){
  const ks=[...new Set(S.plants.map(p=>p.k))].filter(k=>FIN[k]&&k!=="batt");if(!ks.length)ks.push("ges");
  return ks.map(k=>`${TECH[k].n} ~1/${Math.round(FIN[k].capex*1000*BLOCK/TECH[k].capex)}`).join(", ");
}
function assumptions(){
  const tr=Object.entries(FIN).map(([k,f])=>`<tr><td>${TECH[k].n}</td><td>${f.capex.toLocaleString(LOC)}</td><td>${f.opex}</td><td>${f.life}</td><td style="text-align:left;white-space:normal;min-width:140px">${f.src}</td></tr>`).join("");
  return T(`<details class="findet"><summary>Varsayımlar, hesap yöntemi ve kısaltmalar</summary>
  <p><b>Neden gerçek dünya ölçeği?</b> Oyunda yatırımlar gerçeğin yaklaşık 1/60'ı ve günler hızlı geçer; oyun parasıyla hesaplanan getiri gerçekçi olmaz. Burada üretim ve satış fiyatı oyunda gerçekleşen değerlerdir, maliyetler gerçek dünya varsayımlarıdır.</p>
  <div style="overflow-x:auto"><table><tr><th>Teknoloji</th><th>Yatırım $/kW</th><th>İşletme $/kW-yıl</th><th>Ömür (yıl)</th><th style="text-align:left">Yatırım kaynağı</th></tr>${tr}</table></div>
  <p class="mut">Yatırım: IRENA, <i>Renewable Power Generation Costs in 2024</i> (2025), küresel ağırlıklı ortalama kurulu maliyet; birincil rapora erişilemedi, değerler raporu aktaran kaynaklardan alındı. Ekipman kademesi yatırımı ve işletme giderini oyundaki oranla değiştirir. İşletme gideri, ömür, GES'te yıllık %${nf(DEGR*100,1)} verim kaybı ve iskonto oranı doğrulanmamış varsayımlardır.</p>
  <p><b>Hesap</b></p>
  <ul>
    <li>Kapasite faktörü (CF) = oyundaki üretim ÷ (kurulu güç × geçen saat). Arıza ve kısıntı (satılamayan üretim) CF'yi düşürür.</li>
    <li>Yıllık üretim = CF × MW × 8.760 saat.</li>
    <li>Ortalama satış fiyatı = oyunda kazanılan piyasa değeri ÷ üretim (dengesizlik maliyeti hariç; o portföy düzeyinde ayrı izlenir). Deniz enerjisinde yenilik desteği dahil.</li>
    <li>Yıllık nakit akışı = üretim × satış fiyatı − işletme gideri − yakıt (biyokütle). Batarya: oyundaki net arbitraj geliri yıllığa çevrilir.</li>
    <li>NPV = −yatırım + Σ nakit akışı<sub>t</sub> ÷ (1 + WACC)<sup>t</sup>, t = 1 … ömür.</li>
    <li>IRR = NPV'yi sıfır yapan iskonto oranı.</li>
    <li>LCOE = (yatırım + Σ gider<sub>t</sub> ÷ (1+WACC)<sup>t</sup>) ÷ Σ üretim<sub>t</sub> ÷ (1+WACC)<sup>t</sup>. Ortalama satış fiyatı LCOE'nin üstündeyse NPV pozitiftir.</li>
    <li>Geri ödeme = birikimli (iskontosuz) nakit akışının yatırımı karşıladığı yıl.</li>
  </ul>
  <p class="mut">Bu tablo vergi ve finansman öncesidir; borç, vergi ve PPA aşağıdaki Proje finansmanı bölümündedir. Hariç: enflasyon (fiyat ve giderler sabit), arazi ve şebeke bağlantısı, hurda değeri, dengesizlik maliyeti. * işaretli satırlarda veri ${SHORT_DAYS} günden kısa: oyundaki mevsim yıllık ortalamayı temsil etmeyebilir (ör. ilkbaharda ölçülen GES yıllık değeri olduğundan yüksek gösterebilir). Satış fiyatları oyunun piyasa modelinden gelir, gerçek piyasa fiyatı değildir.</p>
  <p><b>Kısaltmalar</b> <button type="button" class="hlink" data-gloss="">Tüm terimler: Sözlük</button></p>
  <ul>
    <li><b>CF</b> (Capacity Factor): kapasite faktörü.</li>
    <li><b>LCOE</b> (Levelized Cost of Energy): seviyelendirilmiş enerji maliyeti; ömür boyu her MWh'nin ortalama maliyeti.</li>
    <li><b>NPV</b> (Net Present Value): net bugünkü değer; pozitifse proje istenen getiriden fazlasını kazandırır.</li>
    <li><b>IRR</b> (Internal Rate of Return): iç verim oranı; projenin yıllık getirisi.</li>
    <li><b>WACC</b> (Weighted Average Cost of Capital): ağırlıklı ortalama sermaye maliyeti; burada iskonto oranı.</li>
    <li><b>FAVÖK</b> (EBITDA): faiz, vergi ve amortisman öncesi kâr; burada gelir − işletme gideri − yakıt.</li>
    <li><b>CFADS</b> (Cash Flow Available for Debt Service): borç servisine hazır nakit; FAVÖK − ödenen vergi.</li>
    <li><b>DSCR</b> (Debt Service Coverage Ratio): borç servisi karşılama oranı; CFADS ÷ yıllık anapara ve faiz. Banka borcu, vade boyunca en düşük DSCR hedefin altına inmeyecek şekilde boyutlandırır; 1'in altı nakdin taksiti karşılamadığı demektir.</li>
    <li><b>PPA</b> (Power Purchase Agreement): uzun vadeli elektrik satış anlaşması; fiyat sabitlenir, piyasa fiyat riski alıcıya geçer.</li>
    <li><b>Borç oranı</b> (gearing): yatırımın borçla finanse edilen payı; geri kalanı özsermayedir.</li>
    <li><b>Özsermaye IRR'ı</b>: ortakların koyduğu paranın getirisi; borç servisi ve vergi düşüldükten sonra. Proje IRR'ından yüksekse kaldıraç getiriyi artırıyordur.</li>
    <li><b>Vergi kalkanı</b>: faiz gideri vergi matrahından düştüğü için borcun vergiyi azaltması.</li>
  </ul></details>`,
  `<details class="findet"><summary>Assumptions, method and abbreviations</summary>
  <p><b>Why real-world scale?</b> Investments in the game are about 1/60 of real ones and days pass quickly; a return calculated with game money would not be realistic. Here generation and selling price are the values achieved in the game, and costs are real-world assumptions.</p>
  <div style="overflow-x:auto"><table><tr><th>Technology</th><th>Investment $/kW</th><th>Operating $/kW-yr</th><th>Life (years)</th><th style="text-align:left">Investment source</th></tr>${tr}</table></div>
  <p class="mut">Investment: IRENA, <i>Renewable Power Generation Costs in 2024</i> (2025), global weighted average total installed cost; the primary report could not be accessed, so the values were taken from sources quoting it. The equipment tier changes investment and operating cost by the in-game ratio. Operating cost, lifetime, solar's annual ${nf(DEGR*100,1)}% efficiency loss and the discount rate are unverified assumptions.</p>
  <p><b>Method</b></p>
  <ul>
    <li>Capacity factor (CF) = generation in the game ÷ (installed capacity × hours elapsed). Failures and curtailment (generation that could not be sold) lower the CF.</li>
    <li>Annual generation = CF × MW × 8,760 hours.</li>
    <li>Average selling price = market value earned in the game ÷ generation (excluding imbalance cost; that is tracked separately at portfolio level). For marine energy the innovation subsidy is included.</li>
    <li>Annual cash flow = generation × selling price − operating cost − fuel (biomass). Battery: the net arbitrage revenue in the game is annualised.</li>
    <li>NPV = −investment + Σ cash flow<sub>t</sub> ÷ (1 + WACC)<sup>t</sup>, t = 1 … life.</li>
    <li>IRR = the discount rate that makes NPV zero.</li>
    <li>LCOE = (investment + Σ cost<sub>t</sub> ÷ (1+WACC)<sup>t</sup>) ÷ Σ generation<sub>t</sub> ÷ (1+WACC)<sup>t</sup>. If the average selling price is above the LCOE, NPV is positive.</li>
    <li>Payback = the year in which cumulative (undiscounted) cash flow covers the investment.</li>
  </ul>
  <p class="mut">This table is before tax and financing; debt, tax and PPA are in the Project finance section below. Excluded: inflation (prices and costs constant), land and grid connection, salvage value, imbalance cost. Rows marked * have less than ${SHORT_DAYS} days of data: the season in the game may not represent the annual average (e.g. solar measured in spring may show a higher annual value than it really is). Selling prices come from the game's market model, not from real market prices.</p>
  <p><b>Abbreviations</b> <button type="button" class="hlink" data-gloss="">All terms: Glossary</button></p>
  <ul>
    <li><b>CF</b>: Capacity Factor.</li>
    <li><b>LCOE</b> (Levelised Cost of Energy): the average cost of each MWh over the lifetime.</li>
    <li><b>NPV</b> (Net Present Value): if positive, the project earns more than the required return.</li>
    <li><b>IRR</b> (Internal Rate of Return): the project's annual return.</li>
    <li><b>WACC</b> (Weighted Average Cost of Capital): used here as the discount rate.</li>
    <li><b>EBITDA</b>: earnings before interest, tax, depreciation and amortisation; here revenue − operating cost − fuel.</li>
    <li><b>CFADS</b> (Cash Flow Available for Debt Service): EBITDA − tax paid.</li>
    <li><b>DSCR</b> (Debt Service Coverage Ratio): CFADS ÷ annual principal and interest. The bank sizes the debt so that the minimum DSCR over the term does not fall below the target; below 1 means cash does not cover the instalment.</li>
    <li><b>PPA</b> (Power Purchase Agreement): a long-term electricity sales agreement; the price is fixed and the market price risk passes to the buyer.</li>
    <li><b>Gearing</b>: the share of the investment financed with debt; the rest is equity.</li>
    <li><b>Equity IRR</b>: the return on the money the shareholders put in, after debt service and tax. If it is higher than the project IRR, leverage is boosting the return.</li>
    <li><b>Tax shield</b>: debt reducing tax because interest expense is deducted from the tax base.</li>
  </ul></details>`);
}

// Banka kredileri (oyun parasıyla): kalan anapara, günlük taksit, kalan gün; erken kapama. ⚠: santralin gerçekleşen nakit
// akışı taksiti karşılamıyor (DSCR < 1; sayı Gelişmiş'te)
function loanRows(){
  const L=S.loans||[];
  return `<div style="overflow-x:auto"><table class="fint"><thead><tr><th>${T("Santral","Plant")}</th><th>${T("Kalan anapara","Remaining principal")}</th><th>${T("Günlük taksit","Daily instalment")}</th><th>${T("Kalan","Remaining")}</th><th></th></tr></thead><tbody>${L.map(x=>{
    const o=S.sites[x.t],d=loanDSCR(x),w=d!=null&&d<1?` <span class="neg" title="${T("Santralin nakit akışı taksiti karşılamıyor; fark nakitten ödeniyor","The plant's cash flow does not cover the instalment; the difference is paid from cash")}">⚠</span>`:"";
    return `<tr><td>${o?placeName(o):"—"} ${TECH[x.k].n}<small class="mut"> • ${T(`%${nf(x.R*100,1)} yıllık`,`${nf(x.R*100,1)}% a year`)}</small></td><td>${fmt$(x.bal)}</td><td>${fmt$(dueOf(x))}${w}${x.g>0?`<small class="mut"> ${T(`faiz, ${x.g} gün ödemesiz`,`interest only, ${x.g===1?"1 day":`${x.g} days`} without repayment`)}</small>`:""}</td><td>${T(`${x.left} gün`,x.left===1?"1 day":`${x.left} days`)}</td><td><button type="button" data-pre="${x.id}" ${S.money<x.bal?"disabled":""}>${T("Kapat","Repay")}</button></td></tr>`;}).join("")}</tbody></table></div>
    <p class="mut">${T(`Toplam borç ${fmt$(totalDebt())}, günlük taksit ${fmt$(dailyDS())}. Portföy değeri borç düşülerek hesaplanır. Vade ve faiz ekonomik zaman ölçeğiyle çevrilir: 1 yıl ≈ ${nf(ECON_YEAR,1)} oyun günü. ⚠: santralin nakit akışı taksiti karşılamıyor, fark nakitten ödeniyor.`,`Total debt ${fmt$(totalDebt())}, daily instalment ${fmt$(dailyDS())}. Portfolio value is calculated net of debt. Term and interest are converted on the economic time scale: 1 year ≈ ${nf(ECON_YEAR,1)} game days. ⚠: the plant's cash flow does not cover the instalment; the difference is paid from cash.`)}</p>`;
}
// Gelişmiş: oyundaki kredilerin gerçekleşen DSCR'ı (günlük nakit akışı ÷ günlük taksit; oran, birimsiz)
function dscrRows(){
  const L=S.loans||[];if(!L.length)return `<p class="mut" style="margin:0">${T(`Kredi yok. Santral kurarken "Kredili" düğmesiyle yatırımın bir kısmını bankadan karşılayabilirsin.`,`No loans. When building a plant, use the "With loan" button to have the bank cover part of the investment.`)}</p>`;
  const r=L.map(x=>{const o=S.sites[x.t],d=loanDSCR(x);return d==null?null:`<tr><td>${o?placeName(o):"—"} ${TECH[x.k].n}</td><td class="${d<1?"neg":""}">${nf(d,2)}${d<1?" ⚠":""}</td></tr>`;}).filter(Boolean);
  if(!r.length)return `<p class="mut" style="margin:0">${T(`Henüz yeterli veri yok: DSCR için kredili santralin en az ${MIN_H/24} günlük üretimi gerekiyor.`,`Not enough data yet: DSCR needs at least ${MIN_H/24} days of generation from the loan-financed plant.`)}</p>`;
  return `<div style="overflow-x:auto"><table class="fint"><thead><tr><th>${T("Santral","Plant")}</th><th title="${T("Gerçekleşen günlük nakit akışı ÷ günlük taksit (sahada o teknolojideki tüm krediler)","Actual daily cash flow ÷ daily instalment (all loans for that technology on the site)")}">DSCR</th></tr></thead><tbody>${r.join("")}</tbody></table></div>`;
}
// Banka kredileri kutusu (Gelişmiş dışında, oyun parasıyla): yalnızca kredi varken görünür
let loansHtml="";
export function renderLoans(){
  const box=document.getElementById("loanBox"),el=document.getElementById("loans");if(!box||!el)return;
  const on=!!(S.loans&&S.loans.length);if(box.hidden===on)box.hidden=!on;if(!on){if(loansHtml){loansHtml="";el.innerHTML="";}return;}
  const h=loanRows();if(h!==loansHtml){loansHtml=h;el.innerHTML=h;}
  if(!el.dataset.on){el.dataset.on="1";el.addEventListener("click",e=>{const b=e.target.closest("button[data-pre]");if(!b)return;if(prepay(+b.dataset.pre)){save();render();renderFin();}});}
}

export function renderFin(){
  const el=document.getElementById("fin");if(!el)return;
  renderLoans();
  // ilk satışa kadar yalnızca kısa bir açıklama (tutorial.js); bölümün kendisi (Gelişmiş) kapalı başlar
  if(!proOn()){if(el.dataset.init!=="0"){el.dataset.init="0";el.innerHTML=`<p class="mut" style="margin:0">${T(`İlk satışından sonra burada santralinin ömür boyu ekonomisi hesaplanır: yatırımın kaç yılda geri döner, MWh başına maliyetin ne olur.`,`After your first sale, your plant's lifetime economics are calculated here: how many years the investment takes to pay back, and what your cost per MWh is.`)}</p>`;}return;}
  if(el.dataset.init!=="1"){el.dataset.init="1";
    el.innerHTML=`<p class="pfnote scale" style="margin-top:0">${T(`<b>Bu bölüm gerçek dünya ölçeğindedir (M$).</b> Aynı santral gerçekte kurulsaydı yatırımı ve ömür boyu getirisi ne olurdu, onu gösterir: üretim ve satış fiyatı oyunda gerçekleşen değerler, maliyetler gerçek dünya varsayımları. Oyundaki bütçen (b$) bu tutarların çok küçük bir kesridir (${scaleNote()}); oyun parası bu bölümde kullanılmaz. Terimlerin açıklaması tablonun altında.`,`<b>This section is at real-world scale (M$).</b> It shows what the investment and lifetime return would be if the same plant were built in reality: generation and selling price are the values achieved in the game, costs are real-world assumptions. Your in-game budget (k$) is a very small fraction of these amounts (${scaleNote()}); game money is not used in this section. The terms are explained below the table.`)}</p>
      <label class="finw">${T("İskonto oranı (WACC):","Discount rate (WACC):")} <b id="finW"></b><input type="range" min="4" max="16" step="0.5" value="${wacc*100}" aria-label="${T("İskonto oranı (WACC), yüzde","Discount rate (WACC), percent")}"></label>
      <div style="overflow-x:auto"><table class="fint"><thead><tr><th>${T("Santral","Plant")}</th><th>CF</th><th>${T("Ort. satış fiyatı","Avg. selling price")}</th><th title="${T("Gerçek dünya karşılığı","Real-world equivalent")}">${T("Yatırım (gerçek)","Investment (real)")}</th><th>LCOE</th><th>NPV</th><th>IRR</th><th>${T("Geri ödeme","Payback")}</th><th>${T("Veri","Data")}</th></tr></thead><tbody id="finRows"></tbody></table></div>
      ${assumptions()}
      <h3 class="pfh">${T("Proje finansmanı","Project finance")} <small class="mut">${T("borç, vergi ve satış sözleşmesi","debt, tax and sales contract")}</small></h3>
      <p class="mut pfnote">${T(`Her santral iki yapıyla: <b>Spot</b>, tüm üretimi piyasaya satar; <b>PPA</b>, ilk yıllarda sabit fiyatla satar, karşılığında banka daha çok borç verir. Alttaki stres satırları spot fiyatın %${STRESS*100} düştüğü kötü senaryodur (borç baz senaryoyla boyutlanır).`,`Each plant is shown in two structures: <b>Spot</b> sells all generation on the market; <b>PPA</b> sells at a fixed price in the first years, and in return the bank lends more. The stress rows below are a bad scenario in which the spot price falls ${STRESS*100}% (debt is sized on the base scenario).`)}</p>
      <div id="pfRows" class="pfbox"></div>
      <h3 class="pfh">${T("Oyundaki kredilerin DSCR'ı","DSCR of your in-game loans")} <small class="mut">${T("gerçekleşen nakit akışı ÷ taksit","actual cash flow ÷ instalment")}</small></h3>
      <div id="dscrRows"></div>
      <details class="findet"><summary>${T(`Finansman varsayımları ve hesap yöntemi`,`Financing assumptions and method`)}</summary>
        ${pfInputs()}
        <p>${T("<b>Hesap</b> (yıllık, gerçek dünya ölçeğinde)","<b>Method</b> (annual, at real-world scale)")}</p>
        <ul>
          <li>${T(`Gelir: yıllık üretim × satış fiyatı. PPA'da ilk yıllarda fiyat, oyunda gerçekleşen ortalama satış fiyatının belirtilen oranda altındadır; sonra piyasa fiyatı.`,`Revenue: annual generation × selling price. With a PPA, the price in the first years is below the average selling price achieved in the game by the given percentage; after that, the market price.`)}</li>
          <li>${T(`Vergi = (FAVÖK − amortisman − faiz − geçmiş yıl zararı) × vergi oranı, sıfırın altına inmez. Zarar en eskisinden mahsup edilir; Türkiye'de en çok 5 yıl devreder (KVK md. 9), Avrupa'da süre sınırı yok (Almanya ve İspanya'daki yıllık mahsup üst sınırları uygulanmadı).`,`Tax = (EBITDA − depreciation − interest − prior-year losses) × tax rate, never below zero. Losses are offset oldest first; in Türkiye they carry forward for at most 5 years (KVK art. 9), in Europe there is no time limit (the annual offset caps in Germany and Spain were not applied).`)}</li>
          <li>${T(`Borç eşit taksitli (anüite) geri ödenir. Tutar şu iki sınırdan küçüğüdür: borç oranı üst sınırı × yatırım ve vade boyunca en düşük CFADS ÷ hedef DSCR'ı sağlayan tutar.`,`Debt is repaid in equal instalments (annuity). The amount is the smaller of two limits: maximum gearing × investment, and the amount supported by the lowest CFADS over the term ÷ target DSCR.`)}</li>
          <li>${T(`Özsermaye nakit akışı = CFADS − borç servisi. Proje IRR'ı (vergi sonrası) borçsuz hesaplanır.`,`Equity cash flow = CFADS − debt service. Project IRR (after tax) is calculated without debt.`)}</li>
          <li>${T(`Stres senaryosu: borç baz senaryoyla boyutlanır, gerçekleşen spot fiyat %${STRESS*100} düşer; PPA yıllarının fiyatı değişmez. ⚠, DSCR'ın 1'in altına indiği (nakdin taksiti karşılamadığı) yıl olduğunu gösterir. Stresin ilk yıllarda yarattığı vergi zararı sonraki yılların vergisini azalttığı için en düşük DSCR bazen baz senaryodan yüksek çıkabilir.`,`Stress scenario: debt is sized on the base scenario, and the achieved spot price falls ${STRESS*100}%; the price in PPA years does not change. ⚠ shows that there is a year in which DSCR falls below 1 (cash does not cover the instalment). Because the tax loss the stress creates in the first years reduces tax in later years, the minimum DSCR can sometimes come out higher than in the base scenario.`)}</li>
        </ul>
        <p class="mut">${T(`Hariç: inşaat dönemi ve inşaat faizi, kredi komisyonları, borç servis rezervi, kur riski (her şey USD), enflasyon, temettü kısıtları. Faiz tabanı ve vergi oranları kaynaklıdır; kredi marjı, borç oranı, vade, DSCR hedefleri, amortisman süresi ve PPA koşulları doğrulanmamış varsayımlardır. Değerler bu tarayıcıda saklanır.`,`Excluded: construction period and construction interest, loan fees, debt service reserve, currency risk (everything in USD), inflation, dividend restrictions. The base interest rate and tax rates are sourced; loan margin, gearing, term, DSCR targets, depreciation period and PPA terms are unverified assumptions. Values are stored in this browser.`)}</p>
      </details>`;
    // kaydırıcı yalnızca tabloyu yeniler (sürükleme kesilmez): iskonto oranına duyarlılık
    el.querySelector('input[type="range"]').oninput=e=>{setWacc(+e.target.value/100);renderFin();};
    // finansman varsayımları: geçerli sayı girilince tablo yenilenir (giriş kutuları yeniden çizilmez)
    el.querySelectorAll("input[data-pf]").forEach(inp=>inp.oninput=()=>{const v=+inp.value;if(inp.value!==""&&isFinite(v)&&v>=+inp.min&&v<=+inp.max){setPf(inp.dataset.pf,v);el.querySelector("#pfRows").innerHTML=pfRows();}});
    el.querySelector(".pfreset").onclick=()=>{resetPf();el.querySelectorAll("input[data-pf]").forEach(i=>i.value=pf[i.dataset.pf]);el.querySelector("#pfRows").innerHTML=pfRows();};
  }
  {const x=nf(wacc*100,1);el.querySelector("#finW").textContent=T("%"+x,x+"%");}
  el.querySelector("#finRows").innerHTML=rows();
  el.querySelector("#pfRows").innerHTML=pfRows();
  el.querySelector("#dscrRows").innerHTML=dscrRows();
}
