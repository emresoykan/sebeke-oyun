import { T, LOC } from "../i18n.js";
import { fmt$ } from "../utils.js";
import { projectCash } from "../economy.js";
import { S } from "../state.js";

const exact=x=>x.toLocaleString(LOC,{minimumFractionDigits:2,maximumFractionDigits:2})+" $";
const amount=(x,compact=false)=>`<b class="${x<0?"neg":"pos"}">${compact?fmt$(x):exact(x)}</b>`;
const row=(name,x,strong=false)=>`<div class="cash-row${strong?" total":""}"><span>${name}</span>${amount(x)}</div>`;

export function cashSummary(last){
  const c=last.cash;
  if(!c)return row(T("Faaliyet sonucu","Operating result"),last.net);
  const names={
    rewards:T("Görev ödülleri","Rewards"),investment:T("Yatırım ve izinler","Investment and permits"),
    prepay:T("Erken ödeme","Prepayments"),sales:T("Saha satışları","Site sales"),
    events:T("Olaylar","Events"),merger:T("Şirket ve saha alımları","Acquisitions")
  };
  const hours=last.hourly||[];
  return `<div class="cash-summary">
    ${row(T("Faaliyet sonucu","Operating result"),last.net)}
    ${last.loan.paid?row(T("Faiz","Interest"),-last.loan.int)+row(T("Anapara","Principal"),-c.principal)+
      row(T("Borç sonrası nakit","After debt service"),c.operating,true):""}
    ${Object.entries(names).filter(([key])=>c.moves[key]).map(([key,n])=>row(n,c.moves[key])).join("")}
    ${Math.abs(c.other)>.005?row(T("Diğer hareketler","Other movements"),c.other):""}
    ${row(T("Nakit değişimi","Cash change"),c.delta,true)}
    <small>${T("Açılış","Opening")} ${exact(c.opening)} → ${T("Kapanış","Closing")} ${exact(c.closing)}</small>
    ${hours.length?`<details><summary>${T("Saatlik hareketler","Hourly movements")}</summary>
      <small>${T("Gün başındaki prim ve tahmin bedeli, kredi ve diğer işlemler hariç.","Excludes opening premiums, forecast fees, loans and other transactions.")}</small>
      <table><thead><tr><th>${T("Saat","Hour")}</th><th>MWh</th><th>${T("Gider","Opex")}</th><th>${T("Nakit","Cash")}</th></tr></thead><tbody>
      ${hours.map(r=>`<tr><td>${String(+r.h).padStart(2,"0")}</td><td>${r.mwh.toFixed(1)}</td><td>${fmt$(r.opex)}</td><td>${amount(r.cash,true)}</td></tr>`).join("")}
      </tbody></table></details>`:""}
  </div>`;
}

export function cashOutlook(){
  const hist=S.cashHistory||[];
  const rows=projectCash(S.money,S.loans||[],hist,S.dayNo,S.hour);
  const min=Math.min(...rows.map(r=>r.low));
  const first=rows.find(r=>r.low<0);
  const dates=[...new Set((S.loans||[]).filter(x=>x.g).map(x=>S.dayNo+x.g))];
  const ends=Object.values(S.sites).filter(t=>t.fit?.until>=S.dayNo).map(t=>t.fit.until);
  const cells=rows.map(r=>`<tr><td>${r.day}</td><td>${fmt$(r.due)}</td><td>${amount(r.balance,true)}</td><td>${amount(r.low,true)}</td></tr>`).join("");
  return `<div class="plan-stat"><small>${T("Düşük fiyat senaryosunda en düşük nakit","Minimum cash at lower prices")}</small>
      ${amount(min)}<span>${first?T("İlk açık, gün ","First shortfall, day ")+first.day:T("7 gün boyunca nakit pozitif","Cash stays non-negative for 7 days")}</span></div>
    <table><thead><tr><th>${T("Gün","Day")}</th><th>${T("Taksit","Due")}</th><th>${T("Nakit","Cash")}</th><th>${T("Fiyat −%25","Price −25%")}</th></tr></thead><tbody>${cells}</tbody></table>
    ${dates.length?`<p>${T("Tam taksite geçiş günleri","Full payments start on days")} · ${dates.sort((a,b)=>a-b).join(", ")}</p>`:""}
    ${ends.length?`<p>${T("İlk proje garantisinin son günü","First project guarantee ends on day")} · ${Math.min(...ends)}</p>`:""}
    <p>${hist.length?T(`Son ${hist.length} kapanışın ortalaması ve bugünün kalan saatleri kullanılır. Düşük fiyat, serbest yenilenebilir satış gelirini %25 azaltır. Taksitler ve garanti bitişi dahildir. Yeni projeler ve olaylar hariç.`,`Based on ${hist.length} previous closes and today’s remaining hours. Lower prices reduce exposed renewable revenue by 25%. Includes loan schedules and guarantee expiry. Excludes new projects and events.`):T("Henüz kapanış yok. Yalnızca mevcut nakit ve kredi ödeme planı gösteriliyor.","No completed days yet. Showing current cash and scheduled payments only.")}</p>
    ${hist.length?`<h3>${T("Gerçekleşen nakit","Cash history")}</h3><table><tr><th>${T("Gün","Day")}</th><th>${T("Faaliyet","Operating")}</th><th>${T("Değişim","Change")}</th><th>${T("Kapanış","Close")}</th></tr>
    ${hist.map(r=>`<tr><td>${r.day}</td><td>${fmt$(r.net)}</td><td>${amount(r.delta,true)}</td><td>${fmt$(r.closing)}</td></tr>`).join("")}</table>`:""}`;
}
