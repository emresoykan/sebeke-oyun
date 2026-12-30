import { S, selSite } from "../state.js";
import { T, num } from "../i18n.js";
import { TECH } from "../config.js";
import { fmt$, fmtP } from "../utils.js";
import { describe, placeName } from "../world.js";
import { RIVALS, rivalMW, rivalValue } from "../rivals.js";
import { candidate, offerFor, quotePPA } from "../strategy.js";
import { fullOn } from "../tutorial.js";

export const escapeText=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export const button=(action,text,disabled=false,cls="")=>`<button type="button" class="${cls}" data-do="${escapeText(action)}" ${disabled?"disabled":""}>${text}</button>`;
const name=t=>escapeText(placeName(t));
const cash=n=>n==null?"—":fmt$(n);
const tech=k=>TECH[k].n;
const project=(pin,i)=>{
  const t=describe(pin.lat,pin.lon);
  const option=k=>`<option value="${k}" ${pin.k===k?"selected":""} ${candidate(t,k)?"":"disabled"}>${tech(k)}</option>`;
  const info=candidate(t,pin.k);
  const header=`<div class="pin-header"><b>${i?"B":"A"} · ${name(t)}</b><small>${num(t.lat,2)}° · ${num(t.lon,2)}°</small>
      ${info?`<div class="plan-yield"><small>${T("Taksit sonrası","After payments")}</small><b>${cash(info.net.net-info.loan.ds)}${T("/gün","/day")}</b></div>`:""}
      <select data-pin="${i}" aria-label="${T("Teknoloji","Technology")} ${i+1}">${option("ges")}${option("res")}</select>
      ${button("goto:"+i,T("Harita","Map"))} ${button("unpin:"+i,T("Kaldır","Remove"))}</div>`;
  return {header,info};
};
export function sitesView(){
  const cols=(S.pins||[]).map(project);
  const pinNow=!S.sel.id&&["ges","res"].some(k=>candidate(selSite(),k));
  const row=(label,fn,accent="")=>`<tr class="${accent}"><th>${label}</th>${cols.map(x=>`<td>${x.info?fn(x.info):"—"}</td>`).join("")}</tr>`;
  const grid=v=>v.grid==null?T("Muaf","Exempt"):v.grid<5?T("Kapalı","Closed"):v.grid+" MW";
  return `<p>${T("Haritadan iki aday seç. İki sütun da standart ekipmanlı 5 MW yatırım içindir.","Pick two sites on the map. Both columns model 5 MW with standard equipment.")}</p>
    <div class="plan-grid">${cols.map(x=>x.header).join("")}
      ${cols.length<2?`<div class="pin-empty">${button("pick",T("Haritadan seç","Choose on map"),false,"pri")}
        ${pinNow?button("pin",T("Seçili noktayı ekle","Add selected point")):""}</div>`:""}</div>
    ${cols.some(c=>!c.info)?`<p>${T("Bir aday artık uygun değil. Yeni bir saha seç.","One site is no longer eligible. Select another.")}</p>`:""}
    ${cols.length?`<table class="comparison"><tbody>
      ${row(T("Arazi ve izin","Land and permit"),v=>cash(v.cost))}
      ${row(T("İzin ihtimali","Permit odds"),v=>num(v.odds*100,0)+"%")}
      ${row(T("İzin süresi","Permit time"),v=>[...new Set(v.days)].join("–")+T(" gün"," days"))}
      ${row(T("Bağlantı","Grid"),grid)}
      ${row(T("Peşin toplam","All cash"),v=>cash(v.cost+v.loan.capex))}
      ${row(T("Kredili peşinat¹","Upfront with loan¹"),v=>v.loan.debt?cash(v.cost+v.loan.equity):"—")}
      ${row(T("Üretim","Output"),v=>num(v.net.mwh,1)+" MWh")}
      ${row(T("Yakalanan fiyat","Captured price"),v=>v.net.price==null?"—":fmtP(v.net.price))}
      ${row(T("Faaliyet / gün","Operating / day"),v=>cash(v.net.net))}
      ${row(T("İlk ödeme","Initial payment"),v=>cash(v.loan.g?v.loan.dsG:v.loan.ds))}
      ${row(T("Tam taksit / gün","Full payment / day"),v=>cash(v.loan.ds))}
      ${row(T("Taksit sonrası","After payments"),v=>cash(v.net.net-v.loan.ds),"highlight")}
      ${row(T("Fiyat −%25","Price −25%"),v=>cash(v.net.low-v.loan.ds))}
      ${row(T("Desteksiz","Without support"),v=>cash(v.net.spot-v.loan.ds))}
      ${row(T("Garanti","Guarantee"),v=>v.floor?fmtP(v.floor)+" · "+v.supportDays+T(" gün"," days"):"—")}
      ${row(T("Tam taksit","Full payment"),v=>v.loan.ds?T("Gün ","Day ")+(v.loan.g+1):"—")}
    </tbody></table>
    <p>${T("¹ Arazi ve izin dahil. Bugünün 24 saatlik hava ve fiyat modeli kullanılır. İlk uygun izin eğitimde kolaylaşır. Garanti ve tam taksit günleri kurulumdan itibaren sayılır. Dengesizlik, arıza ve olaylar tahmine dahil değildir. Kapalı kontenjan için depolama gerekebilir.","¹ Includes land and permits. Model uses today’s 24 hours of weather and prices. The tutorial simplifies the first eligible permit. Guarantee and payment dates count from construction. Excludes imbalance, outages and events. A closed quota may require storage.")}</p>`:""}`;
}

export function contractView(){
  const rows=Object.entries(S.sites).map(([id,o])=>{
    const active=o.ppa?.until>=S.dayNo?o.ppa:null;
    const offers=["ges","res"].flatMap(k=>[30,90].map(d=>{
      const q=quotePPA(id,k,d);
      return q?button(`ppa:${id}:${k}:${d}`,`${tech(k)} · ${d}${T(" gün"," days")} · ${fmtP(q.price)} · ${T("Gün","Days")} ${q.from}–${q.until}`):"";
    })).join("");
    if(!offers&&!active)return "";
    return `<section><h3>${name(o)}</h3>${active?
      `<p>${tech(active.k)} · ${fmtP(active.price)} · ${T("Gün","Days")} ${active.from}–${active.until}</p>`:offers}</section>`;
  }).join("");
  return `<p>${T("Saha başına tek sabit fiyat. Teslim edilen GES veya kara RES üretimi için geçmiş satış ortalamasının 30 gün boyunca %95’i ya da 90 gün boyunca %90’ı ödenir. Piyasa yükselirse farkı geri verirsin. Sapmalar piyasa fiyatıyla uzlaştırılır.","One fixed price per site. Earn 95% of historical sales prices for 30 days or 90% for 90 days on delivered onshore wind or solar output. You give up upside if prices rise. Deviations settle at market rates.")}</p>
    ${rows||`<div class="pin-empty">${T("Uygun saha yok. Eğitimi bitir ve en az 1 MWh sat.","No eligible sites. Complete training and sell at least 1 MWh.")}</div>`}
    <p>${T("Sözleşme erken iptal edilemez. İlk alım garantisinden sonra başlar. YEKDEM, YEKA ve primli projeler kapsam dışıdır. Saha satılırsa sözleşme alıcıya geçer.","No early cancellation. Starts after the initial guarantee. Excludes YEKDEM, YEKA and premium schemes. A sale transfers the contract with the site.")}</p>`;
}

export function rivalsView(){
  const rows=RIVALS.map(r=>{
    const o=S.rivals?.[r.id];
    if(!o)return "";
    if(o.merged)return `<section><h3>${r.n}</h3>${T("Birleşme günü","Merged on day")} ${o.merged}</section>`;
    const total=rivalMW(r.id),solar=o.sites.filter(x=>x.k==="ges").reduce((v,s)=>v+s.mw,0);
    const change=total-(o.history?.[0]?.mw??total);
    const offer=offerFor(r.id);
    return `<section><h3><i style="background:${r.c}"></i>${r.n} · ${fmt$(rivalValue(r.id))}</h3>
      <p>${T("Yatırım eğilimi","Investment mix")} · ${tech("ges")} ${Math.round(100*r.mix.ges)}% · ${tech("res")} ${Math.round(100*r.mix.res)}% · ${T("Türkiye","Türkiye")} ${Math.round(100*r.tr)}%</p>
      <div class="mix"><div style="width:${total?100*solar/total:0}%"></div></div>
      <small>${tech("ges")} ${solar} MW · ${tech("res")} ${total-solar} MW · ${T("Son 7 gün","Last 7 days")} ${change>=0?"+":""}${change} MW</small>
      <details><summary>${o.sites.length} ${T("saha ve teklifler","sites and offers")}</summary>
      ${o.sites.map((s,i)=>{
        const item=offerFor(r.id,i);
        return `<div class="deal"><span>${name(s)} · ${s.mw} MW ${tech(s.k)}</span>
          ${item?button(`buy:${r.id}:${i}`,T("Al · ","Buy · ")+cash(item.price),!item.canBuy):s.build?T("İnşaat","Under construction"):T("Uygun değil","Ineligible")}</div>`;
      }).join("")}</details>
      ${offer?button(`buy:${r.id}:-1`,T("Şirketi devral ve birleştir · ","Acquire and merge · ")+cash(offer.price),!offer.canBuy):""}
    </section>`;
  }).join("");
  return `<p>${fullOn()?T("Yalnızca işletmedeki projeler devralınır. Tek saha primi %12, şirket birleşmesi primi %5. Birleşmede şirket kasası da sana geçer. Yetersiz nakitte işlem kapalıdır.","Only operating sites can transfer. Pay a 12% premium for a site or 5% for an entire company. Its cash transfers to you. Insufficient funds disable purchases."):T("Satın almalar ilk rapordan sonra açılır.","Acquisitions unlock after your first report.")}</p>${rows}`;
}
