import { study, studies, parentPath, compareYears, wri } from "./studies.js";
import { consolidate, presets, quote } from "./model.js";
import { icon } from "./art.js";

const research = lang=>"https://virtens.com/"+(lang==="tr"?"tr":"en")+"/research#wattlas";
export function insights({L,lang,num,cash,ratio,btn,esc,label,price,ceil}) {
  const external=(url,text)=>`<a href="${url}" target="_blank" rel="noreferrer">${text} ↗</a>`;
  const source=()=>`<p class="attribution">${external(wri,"WRI Global Power Plant Database")} · U.S. EIA · 2018–19 · ${external("https://creativecommons.org/licenses/by/4.0/","CC BY 4.0")} · GWh × 1,000 → MWh</p>`;
  function headline(t, active) {
    const focus=t.rows.reduce((a,r)=>r.support>a.support || (r.support===a.support && (r.dscr??Infinity)<(a.dscr??Infinity))?r:a);
    const idx=t.rows.indexOf(focus);
    const a=focus.a;
    const cover=Math.max(70,a.ppa_pct), q=quote(focus,cover,focus.price,a.test);
    let message=L("Bu senaryoda aylık ödemeler karşılanıyor.","Monthly payments are covered in this scenario.");
    if(focus.support>0) message=esc(label(a,idx))+ " · "+ L("İlk destek ayı","First funding month")+" "+focus.firstNeed+" · "+cash(focus.support)+" "+L("yıllık destek","annual support");
    else if(t.blocked) message=L("Dağıtım kısıtlı","Restricted")+" · "+t.blocked+" / "+t.rows.length;
    return `<div class="decision"><div><b>${message}</b>
      <p>${q.floor!==null && focus.breach && focus.sales>0 ? L("Sabit pay","Fixed share")+" "+num(cover)+"% · "+L("Kredi testi için yeni PPA","New PPA to meet covenant")+" ≥ "+cash(ceil(q.floor),2)+"/MWh" : L("Yıl içi ihtiyaç","Interim shortfall")+" "+cash(t.bridge)+" · "+L("Kapanış nakdi","Closing cash")+" "+cash(t.end)}</p></div>
      <div class="actions">${btn("decision-"+idx,L("Teklifleri test et","Test offers"),"tiny","arrow")}</div></div>`;
  }
  function liquidity(t,state) {
    const path=parentPath(t,state.holding);
    const values=[state.holding.opening-state.holding.costs,...path.map(v=>v.before),t.end];
    const low=Math.min(...values,0), high=Math.max(...values,0), span=high-low||1;
    const x=i=>10+i*34, y=v=>16+(high-v)*115/span;
    const line=values.map((v,i)=>x(i)+","+y(v)).join(" ");
    const base=consolidate(state.assets,presets.base,state.holding);
    const chart=`<svg aria-hidden="true" viewBox="0 0 463 162" dir="ltr">
      <defs><linearGradient id="flowFill" x2="0" y2="1"><stop stop-color="#138270" stop-opacity=".23"/><stop offset="1" stop-color="#138270" stop-opacity=".02"/></linearGradient></defs>
      <polygon points="10,138 ${line} 452,138" fill="url(#flowFill)"/>
      <path d="M10 ${y(0)}H452" stroke="#749c97" stroke-dasharray="4 4"/>
      <polyline points="${line}" fill="none" stroke="#087464" stroke-width="3" stroke-linejoin="round"/>
      ${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${i===13 || i===12?5:3.3}" stroke="white" stroke-width="1.4" fill="${v < -1e-6 ? "#c15536" : "#087464"}"/>`).join("")}
      ${[0,3,6,9,12].map(m=>`<text x="${x(m)}" y="157" text-anchor="middle" font-size="13" fill="#466460">${m}</text>`).join("")}
      <text x="451" y="157" text-anchor="middle" font-size="17" fill="#087464">●</text></svg>`;
    return `<div class="runway">
      <div><h3>${L("Aylık holding nakdi","Monthly parent cash")}</h3>
        ${chart}<p class="hint">${L("Giderler başlangıçta, dağıtımlar 12. aydan sonra. Köprü kredisi hariç.","Costs at inception, distributions after month 12. Excludes bridge loans.")}</p>
      </div>
      <div class="variance">
        <div><span></span><span>${L("Baz","Base")}</span><span>${L("Seçili","Selected")}</span></div>
        ${[["DSCR",ratio,"dscr"],[L("Borç sonrası","After debt"),cash,"cash"],[L("Kısıtlı nakit","Cash retained"),cash,"retained"],[L("Yıl içi ihtiyaç","Interim shortfall"),cash,"bridge"],[L("Kapanış nakdi","Closing cash"),cash,"end"]].map(([l,f,k])=>`<div><span>${l}</span><b>${f(base[k])}</b><b>${f(t[k])}</b></div>`).join("")}
      </div></div>
      <details class="trace"><summary>${L("Aylık hesapları göster","Show monthly calculations")}</summary>
      <div class="variance">${path.map((p,m)=>`<div><span>${L("Ay","Month")} ${m+1}</span><span>${L("Destek","Support")} ${cash(p.support)}</span><b>${cash(p.before)}</b></div>`).join("")}
      <div><span>${L("Dağıtım payı","Dividend share")}</span><span>+ ${cash(t.upstream)}</span><b>${cash(t.end)}</b></div></div></details>`;
  }
  const studyTitle=c=>({
    tucannon:L("Fiyat düşünce dağıtım durur mu?","Could lower prices block distributions?"),
    boulder:L("Faiz 300 baz puan artarsa ne olur?","What if borrowing rates rise 300 basis points?"),
    breckinridge:L("Rezerv, üretim açığını karşılar mı?","Can reserves cover lost output?")
  })[c.id];
  const disclaimer=()=>L("Kapasite ve yıllık üretim tarihsel verilerdir. Tüm finansman koşulları ve stresler örnektir. Üretim aylara eşit bölünür.","Capacity and annual generation are historical. All financing terms and shocks are illustrative. Generation is spread evenly across months.");
  function shelf(){
    return `<section class="researchBlock"><div class="section"><h2>${L("Santral vakaları","Plant studies")}</h2>${external(research(lang()),"VIRTENS Research")}</div><p class="hint">${disclaimer()}</p>
      <div class="studyList">${studies.map(c=>`<article><div class="section">${icon(c.kind,25)}<small>US · ${num(c.mw,1)} MW</small></div>
        <h3>${c.name}</h3><p>${studyTitle(c)}</p><div class="studyBars">${c.volumes.map((v,i)=>`<div><span>${2018+i}</span><i style="width:${v/c.volumes[0]*45}%"></i><b>${num(v)} MWh</b></div>`).join("")}</div>
        ${btn("load-"+c.id,L("Vakayı incele","Explore case"),"tiny","arrow")}</article>`).join("")}</div>
        ${source()}</section>`;
  }
  function evidence(id,year,shock) {
    const c=study(id);
    if(!c)return "";
    const results=compareYears(c,shock);
    return `<aside class="card evidence"><div><small>${c.owner} · ${c.row}</small><h2>${studyTitle(c)}</h2><p class="hint">${disclaimer()}</p>${source()}</div>
      <div class="years">${results.map((t,i)=>`<button data-act="year-${i+2018}" aria-pressed="${year===i+2018}"><strong>${2018+i} · ${num(c.volumes[i])} MWh</strong><span>DSCR ${ratio(t.dscr)}</span></button>`).join("")}</div></aside>`;
  }
  return {headline,liquidity,shelf,evidence};
}
