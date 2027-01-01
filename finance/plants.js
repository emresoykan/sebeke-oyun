import {plantSheets} from "./plant-workbook.js";
import {defaultsFor,fieldsFor,types,plantOutput} from "./plant-model.js";
import {number} from "../investment/portfolio.js";
import {icon} from "./art.js";

const nameList={
  tr:["Karasal RES","Güneş · GES","Barajlı HES","Jeotermal · JES","Denizüstü RES","Biyokütle","Biyogaz","Yüzer GES","Nehir tipi HES","Yoğunlaştırılmış güneş","Gelgit","Dalga","Hibrit RES + GES","Diğer"],
  en:["Onshore wind","Solar PV","Reservoir hydro","Geothermal","Offshore wind","Biomass","Biogas","Floating PV","Run-of-river","Concentrated solar","Tidal stream","Wave","Wind + solar","Other"],
  de:["Wind an Land","Photovoltaik","Speicherwasser","Geothermie","Offshore-Wind","Biomasse","Biogas","Schwimmende PV","Laufwasser","Solarthermie","Gezeiten","Wellen","Wind + Solar","Sonstige"],
  es:["Eólica terrestre","Solar FV","Hidráulica","Geotérmica","Eólica marina","Biomasa","Biogás","Solar flotante","Hidráulica fluvial","Termosolar","Mareomotriz","Undimotriz","Eólica + solar","Otra"],
  fr:["Éolien terrestre","Solaire PV","Barrage","Géothermie","Éolien en mer","Biomasse","Biogaz","PV flottant","Au fil de l’eau","Solaire thermique","Hydrolien","Houlomoteur","Éolien + solaire","Autre"],
  ar:["رياح برية","طاقة شمسية","سد مائي","طاقة حرارية أرضية","رياح بحرية","كتلة حيوية","غاز حيوي","شمسية عائمة","جريان النهر","طاقة شمسية مركزة","المد والجزر","الأمواج","الرياح والشمس","أخرى"]
};
export const plantName=(k,l)=>nameList[l][[...types,"other"].indexOf(k)];
export const picture=(k,small=false)=>import.meta.env.BASE_URL+"plants/"+(types.includes(k)?k:"hybrid")+(small?"-sm":"")+".webp";
const formula={
  wind:"Rayleigh · 3–25 m/s · P ∝ (v³ − 3³) / (vᵣ³ − 3³) · Δv = 0.25 m/s",
  solar:"MW AC × DC/AC × H × PR",
  hydro:"9.80665 × Q × H × η × 8,760 / 1,000",
  geo:"4.186 × ṁ × ΔT × η × 8,760 / 1,000",
  biomass:"t × LHV × η",biogas:"V × LHV × η / 1,000",
  csp:"DNI × A × η / 1,000",marine:"0.5 × 1,025 × A × v³ × η × 8,760 / 10⁶",
  wave:"kW/m × W × η × 8,760 / 1,000",
  hybrid:"MW × [x × CF (Rayleigh) × 8,760 + (1 − x) × DC/AC × H × PR]"
};
export function plants({L,num,ratio,lang,desk,modal,add,excel,choose}){
  const drafts=new Map();
  let kind="wind";
  const title=k=>plantName(k,lang());
  const label=()=>L("Temsili görsel","Illustrative image");
  const money=n=>n==null?"—":new Intl.NumberFormat(lang(),{style:"currency",currency:"USD",currencyDisplay:"narrowSymbol",maximumFractionDigits:0}).format(n);
  const labels=()=>({
    mw:L("Kurulu güç","Capacity")+" · MW AC",
    sun:L("Panel düzlemi ışınımı","Plane irradiance")+" · kWh/m²/y",
    ratio:"DC / AC",pr:"PR · %",speed:L("Ortalama rüzgâr","Mean wind")+" · m/s",
    rated:L("Anma hızı","Rated speed")+" · m/s",head:L("Net düşü","Net head")+" · m",
    flow:L("Ortalama debi","Mean flow")+" · m³/s",eff:L("Verim","Efficiency")+" · %",
    mass:L("Kütle debisi","Mass flow")+" · kg/s",delta:"ΔT · °C",
    fuel:L("Yakıt","Fuel")+" · t/y",lhv:"LHV · MWh/t",gas:L("Gaz hacmi","Gas volume")+" · Nm³/y",heat:"LHV · kWh/Nm³",
    dni:"DNI · kWh/m²/y",area:(kind==="marine"?L("Rotor alanı","Swept area"):L("Ayna alanı","Mirror area"))+" · m²",
    current:L("Kübik ort. hız","Cubic mean speed")+" · m/s",width:L("Dalga cephesi","Wavefront")+" · m",
    flux:L("Dalga gücü","Wave power")+" · kW/m",mix:L("Rüzgâr payı","Wind share")+" · %",
    availability:L("Kullanılabilirlik","Availability")+" · %",curtail:L("Kısıntı","Curtailment")+" · %",
    price:L("Satış fiyatı","Sales price")+" · USD/MWh",capex:"CAPEX · USD/kW",opex:"OPEX · USD/kW/y",
    debt:L("Kredi oranı","Debt share")+" · %",interest:L("Faiz","Interest")+" · %",term:L("Vade (yıl)","Term (years)"),discount:L("İskonto","Discount rate")+" · %"
  });
  function strip(selected){
    return `<div class="plantStrip" aria-label="${L("Santraller","Power plants")}">${types.map(k=>`<button data-plant="${k}" aria-pressed="${k===selected}"><img src="${picture(k,true)}" alt="" width="102" height="62" loading="lazy"><span>${title(k)}</span></button>`).join("")}</div>`;
  }
  function photo(k) {
    return `<img alt="" class="coast panorama" src="${picture(k)}" fetchpriority="high"><button class="expandPhoto" data-photo="${k}">${label()} <span>⤢</span></button>`;
  }
  function render(next=kind) {
    kind=types.includes(next)?next:"wind";
    const v=drafts.get(kind)??defaultsFor(kind);
    const fields=Object.entries(fieldsFor(kind));
    const field=([key,[,min,max]])=>`<label>${labels()[key]}<input required inputmode="decimal" name="${key}" value="${v[key]}" autocomplete="off"><span>${min} – ${max}</span></label>`;
    const cut=fields.findIndex(([k])=>k==="price");
    desk.innerHTML=`<div class="heading"><div><div class="eyebrow">Wattlas Finance · USD</div><h1>${L("Santral simülatörü","Power plant simulator")}</h1></div>
       <select id="plantPicker" aria-label="${L("Teknoloji","Technology")}">${types.map((k,i)=>
         `<option value="${k}" ${k===kind?"selected":""}>${i+1} / ${types.length} · ${title(k)}</option>`).join("")}</select></div>
       ${strip(kind)}
       <section class="plantDesk">
         <div class="plantResults">
         <div class="plantView">${photo(kind)}<div class="plantTitle"><small>${L("Yıllık üretim","Annual generation")}</small><h2>${title(kind)}</h2><strong id="generation"></strong></div></div>
         <div class="card" id="returns" aria-live="polite"></div>
         <p class="hint" id="basis">${L("Vergi öncesi · 25 yıl sabit fiyat ve üretim","Pre-tax · flat price and output for 25 years")}</p>
         <div class="actions"><button type="button" class="primary" id="toProject">${icon("add")}${L("Finansal modele aktar","Open in Finance")}</button><button type="button" id="plantExcel">${icon("download")}Excel</button></div>
         </div>
         <form id="generator" class="card" novalidate>
           <div class="liveYield"></div><div class="section"><h2>${L("Üretim girdileri","Production inputs")}</h2><button type="button" class="tiny" id="resetPlant">${L("Sıfırla","Reset")}</button></div>
           <p class="hint">${L("Başlangıç değerleri örnektir. Ölçülen yıllık üretim için proje kartını kullanın.","Illustrative defaults. Use the project editor for metered annual output.")}</p>
           <div class="plantFields">${fields.slice(0,cut).map(field).join("")}</div>
           <h3>${L("Finansman koşulları","Financing terms")}</h3><div class="plantFields">${fields.slice(cut).map(field).join("")}</div>
           <p id="plantError" role="alert"></p>
         </form>
       </section>
       <div class="card modelNote"><h2>${L("Hesaplama yöntemi","Model guide")}</h2>
         <p dir="ltr">${formula[{offshore:"wind",river:"hydro",floating:"solar"}[kind]||kind]} · MWh</p>
         <p>${L("8.760 saatlik yıllık üst sınır uygulanır. Kullanılabilirlik ve kısıntı çarpanları ayrıca uygulanır. Mevsimsellik, saatlik kesintiler ve saha kayıpları ayrıca modellenmez.","Annual yield is capped at 8,760 full-load hours before availability and curtailment. No additional seasonality, hourly clipping or site losses are modeled.")}</p>
         <p>${L("25 yıl boyunca üretim, satış fiyatı ve giderler sabit. Proje NBD ve İVO hesabı vergi ve finansman öncesidir. Kredi eşit yıllık ödemeli. Son değer ve hurda maliyeti hariç. Finans ekranına ilk yıl tutarları taşınır.","Flat output, price and operating cost for 25 years. Project NPV and IRR are pre-tax and unlevered. Level annual debt service. No terminal value or decommissioning cost. Finance uses year-one amounts.")}</p></div>`;
    desk.querySelector("#plantPicker").onchange=e=>choose(e.target.value);
    const select=desk.querySelector('[aria-pressed=true][data-plant]');
    select.parentElement.scrollLeft=select.offsetLeft-select.parentElement.offsetLeft-10;
    const form=desk.querySelector("#generator");
    form.onsubmit=e=>e.preventDefault();
    form.oninput=update;
    desk.querySelector("#resetPlant").onclick=()=>{drafts.delete(kind);render()};
    desk.querySelector("#toProject").onclick=()=>{
      const {p,r}=update();
      add({project:title(kind),kind,mw_ac:p.mw,net_mwh:+r.net.toFixed(4),ppa_pct:0,ppa_price:0,
        merchant_price:p.price,cash_costs:+r.operating.toFixed(2),debt_service:+r.service.toFixed(2),term:p.term});
    };
    desk.querySelector("#plantExcel").onclick=()=>{
      const {p}=update();
      excel("Wattlas-"+kind,plantSheets(kind,p,labels()));
    };
    update();
  }
  function update(){
    const form=desk.querySelector("#generator");
    const live=form.querySelector(".liveYield");
    const controls=desk.querySelectorAll("#toProject,#plantExcel");
    const gen=desk.querySelector("#generation"), out=desk.querySelector("#returns"), msg=desk.querySelector("#plantError");
    const p={};
    let field="";
    try{
      for (const input of form.elements)input.removeAttribute("aria-invalid");
      for(const [key,value] of new FormData(form)){field=key;p[key]=number(value)}
      const r=plantOutput(kind,p);
      drafts.set(kind,p);
      gen.textContent=num(r.net,0)+" MWh";
      msg.textContent="";
      live.innerHTML=`<b>${gen.textContent}</b><span>DSCR <b>${ratio(r.dscr)}</b></span>`;
      const items=[
        [L("Kapasite faktörü","Capacity factor"),num(r.cf,1)+"%"],["DSCR",ratio(r.dscr)],
        ["CAPEX",money(r.cost)],["LCOE · USD/MWh",r.levelized===null?"—":num(r.levelized,2)],
        ["NPV · 25Y",money(r.projectNPV)],["IRR · 25Y",r.projectIRR==null?"—":num(100*r.projectIRR,2)+"%"]
      ];
      out.innerHTML=items.map(([k,v])=>`<div class="metric"><small>${k}</small><b>${v}</b></div>`).join("");
      controls.forEach(b=>b.disabled=false);
      return {p,r};
    }catch(e){
      const key=e.message==="number"?field:e.message;
      form.elements.namedItem(key)?.setAttribute("aria-invalid","true");
      gen.textContent="—";msg.textContent=(labels()[key]||"")+" · "+L("Girdileri kontrol edin.","Check inputs.");
      live.textContent=out.textContent=msg.textContent;controls.forEach(b=>b.disabled=true);
    }
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("[data-plant],[data-photo]");
    if(!b)return;
    if(b.closest("#sheet") && b.dataset.photo){window.open(picture(b.dataset.photo),"_blank","noopener");return;}
    if(b.dataset.plant)choose(b.dataset.plant);
    else {
      const k=b.dataset.photo;
      modal(title(k)+" · "+label(),`<img class="fullPhoto" src="${picture(k)}" alt="${title(k)}"><a href="${picture(k)}" target="_blank" rel="noopener">${L("Tam çözünürlük","Full resolution")} ↗</a>`,"viewer");
    }
  });
  return {render,strip,photo,selected:()=>kind,set:k=>kind=k};
}
