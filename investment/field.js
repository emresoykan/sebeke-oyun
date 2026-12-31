import { excel } from "./files.js";

export function unpack(encoded) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float64Array.from({ length: bytes.length / 4 }, (_, i) => view.getUint32(i * 4, true) / 1e7);
}

// Constant tariff, independent of the order of aggregation. Only cap timing differs.
export function compareWind(mw, { year, grid, price, debt, cost, target }) {
  const months = Array.from({ length: 12 }, () => ({ h: 0, t: 0, gross: 0 }));
  let fine = 0,
    hourly = 0,
    mixed = 0,
    extra = 0,
    raw = 0,
    worst = 0,
    largest = -1;
  for (let h = 0; h < mw.length / 6; h++) {
    let avg = 0,
      t = 0;
    for (let j = 0; j < 6; j++) {
      const p = mw[6 * h + j];
      avg += p / 6;
      t += Math.min(grid, p) / 6;
      extra += Math.min(grid + 1, p) / 6;
    }
    const e = Math.min(avg, grid),
      gap = e - t;
    raw += avg;
    hourly += e;
    fine += t;
    if (gap > 1e-8) mixed++;
    if (gap > largest + 1e-8) {
      worst = h;
      largest = gap;
    }
    const m = months[new Date(Date.UTC(year, 0, 1, h)).getUTCMonth()];
    m.h += e;
    m.t += t;
    m.gross += avg;
  }
  function metrics(mwh) {
    const cfads = mwh * price - cost;
    return {
      mwh,
      cfads,
      cash: cfads - debt,
      dscr: debt ? cfads / debt : null,
      threshold: (cost + debt) / mwh,
      service: Math.max(0, cfads / target),
    };
  }
  return {
    fine: metrics(fine),
    hourly: metrics(hourly),
    mixed,
    worst,
    months,
    upside: (extra - fine) * price,
    full: metrics(raw),
    diff: (hourly - fine) * price,
    largest,
  };
}
const defaults = { year: 2015, grid: 4, price: 65, cost: 250000, debt: 520000, target: 1.2 };
let state = { ...defaults };
const scene = `<svg class="windsite" viewBox="0 0 600 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#518f98"/><stop offset=".8" stop-color="#ffe6ac"/></linearGradient>
<g id="rotor"><path d="M-3 128 L-1 0H2L4 128Z" fill="#ebeedc"/><path d="M1 0L5 128H2Z" fill="#8dacac"/>
<g fill="#f9f7df"><path id="blade" d="M-1 1L-4 -20L0 -78Q3 -71 3 -17L1 1Z"/><use href="#blade" transform="rotate(120)"/><use href="#blade" transform="rotate(240)"/></g><circle r="4" fill="#93b7b1"/></g></defs>
<path fill="url(#sky)" d="M0 0h600v220H0z"/><circle cx="430" cy="108" r="47" fill="#ffe79f"/>
<path fill="#ffefcc" opacity=".6" d="M0 87L150 83L60 79L283 77L0 71ZM600 93L432 90L545 85L381 82L600 79Z"/>
<path fill="#7da59a" d="M0 136Q77 91 199 139T471 129L600 108V220H0Z"/>
<path fill="#528b80" d="M0 122Q73 160 250 142T600 167V220H0Z"/>
<use href="#rotor" transform="translate(490 111) scale(.43)"/><use href="#rotor" transform="translate(365 94) scale(.56)"/>
<path fill="#cee091" d="M0 179Q191 121 344 156T600 146V220H0Z"/>
<use href="#rotor" transform="translate(253 105) scale(.55)"/><use href="#rotor" transform="translate(115 92) scale(.78)"/>
<path fill="#78a766" d="M0 156Q98 192 308 165T600 158V220H0Z"/>
<path fill="#dfc86b" d="M0 194Q244 126 600 193V220H0Z"/><path fill="#528044" d="M0 165Q229 165 374 220H0Z"/>
<path fill="#e4e2b1" d="M234 220Q172 186 114 192Q202 187 270 220Z"/>
<path fill="#226657" d="M0 182Q75 183 190 220H0ZM600 180Q531 179 331 220H600Z"/>
</svg>`;
export function fieldNotes(L) {
  return (
    L(
      "ENGIE La Haute Borne, Fransa. Dört türbin, 2014–15. UTC zaman damgasını aralığın başlangıcı kabul ettik. Aynı zamandaki mükerrer ölçümlerin ortalamasını aldık. Türbin başına gücü 0–2.050 kW ile sınırladık. 2014’te 519, 2015’te 2.098 boş türbin kaydını sıfır saydık. Bu, brüt pozitif üretim yaklaşımıdır. Bağlantı sözleşmesindeki ölçüm süresini doğrula. 520.000 € borç ödemesini özellikle başabaş noktasına yakın seçtik. Finans ve limitler varsayımsal.",
      "ENGIE La Haute Borne, France. Four turbines, 2014–15. UTC timestamps treated as interval starts. Duplicate readings averaged, turbine power clipped to 0–2,050 kW. 519 missing turbine readings in 2014 and 2,098 in 2015 filled with zero. Positive gross output proxy. Check the interval in the actual connection agreement. The €520,000 debt service was deliberately chosen near break-even. All terms and limits are illustrative.",
    ) +
    ' <a target="_blank" rel="noreferrer" href="https://github.com/NatLabRockies/OpenOA/tree/develop/examples/data">ENGIE · OpenOA ↗</a> · 2019-10-09 · <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" target="_blank" rel="noreferrer">Licence Ouverte 2.0 ↗</a>'
  );
}
export function renderField(app, ctx, wind) {
  const { L, num, arrow } = ctx,
    q = (s) => app.querySelector(s);
  let power = unpack(wind[state.year]),
    result;
  const euro = (v, p = 0) => (v < 0 ? "−" : "") + "€" + num(Math.abs(v), p);
  const ratio = (v) => (v == null ? "—" : num(v, 4) + "×");
  const slider = (k, label, min, max, step) =>
    `<label>${label}<output id="f-${k}"></output><input data-field="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${state[k]}"></label>`;
  app.innerHTML = `<section class="fieldview">
    <div class="fieldhero"><div><div class="eyebrow">LA HAUTE BORNE · FRANCE / 8.2 MW</div>
     <h1 tabindex="-1">${L("Saatlik ortalama neyi gizliyor?", "What can an hourly average hide?")}</h1>
     <p>${L("Dört türbinin gerçek ölçümleri. Varsayımsal bağlantı sınırı ve finansman. Aynı yılı iki farklı aralıkta hesapla.", "Measured output from four turbines. Hypothetical grid limit and financing. Run the same year at two resolutions.")}</p>
    </div><div class="windpic">${scene}<div><button data-wind="2014" aria-pressed="${state.year === 2014}">2014</button><button data-wind="2015" aria-pressed="${state.year === 2015}">2015</button></div></div></div>
    <section class="paper"><div id="comparison" aria-live="polite"></div>
    <div class="sliders">
      ${slider("grid", L("Bağlantı sınırı", "Export cap"), 1, 8.2, 0.1)}${slider("price", L("Satış fiyatı", "Power price"), 20, 150, 0.5)}
      ${slider("debt", L("Yıllık borç ödemesi", "Annual debt service"), 0, 1000000, 5000)}${slider("cost", L("Nakit giderler", "Cash costs"), 0, 600000, 5000)}
      ${slider("target", L("Hedef DSCR", "Target DSCR"), 1, 2, 0.05)}
      <button class="minor" data-wind="reset">↺ ${L("Başlangıç değerleri", "Reset assumptions")}</button>
    </div><div id="drivers"></div>
    <div class="actions"><button class="primary" data-go="fleet">${L("Kendi projemi test et", "Run my project")} ${arrow}</button>
    <button class="minor" data-wind="excel">Excel</button><button class="minor" data-wind="pdf">PDF</button></div>
    <p class="micro">${fieldNotes(L)}</p></section></section>`;
  function draw() {
    const { grid, price, debt, cost, year, target } = state;
    result = compareWind(power, state);
    const { fine: f, hourly: h, mixed, worst, largest, full, upside, diff } = result;
    const values = {
      grid: num(grid, 1) + " MW",
      price: euro(price, 1) + "/MWh",
      debt: euro(debt),
      cost: euro(cost),
      target: num(target, 2) + "×",
    };
    for (const k in values) q("#f-" + k).textContent = values[k];
    q("#comparison").innerHTML =
      `<div class="sectionhead"><h2>${L("Borç sonrası nakit", "Cash after debt")} · ${year}</h2>
    <span class="flag">${num(mixed)} ${L("saatte fark", "hours differ")}</span></div>
    <div class="duo">${[h, f].map((b, i) => `<div class="${b.cash < 0 ? "warn" : ""}"><span>${i ? L("10 dakikada sınırla", "Cap each 10 min") : L("Saatlik ortalamayı sınırla", "Cap hourly average")}</span><b>${euro(b.cash)}</b><small>DSCR ${ratio(b.dscr)} · ${num(b.mwh, 1)} MWh</small></div>`).join("")}</div>
    <p class="headline">${mixed ? L("Saatlik ortalama yıllık nakdi " + euro(diff) + " daha yüksek gösteriyor.", "Hourly averaging overstates annual cash by " + euro(diff) + ".") : L("İki yöntem aynı sonucu verdi.", "Both methods agree.")} ${h.cash >= 0 && f.cash < 0 ? L("10 dakikalık hesapta borç karşılanamıyor.", "On a 10-minute basis, debt service falls short.") : ""}</p>`;
    const readings = power.slice(worst * 6, worst * 6 + 6),
      y = (v) => 155 - v * 16;
    const stamp = new Date(Date.UTC(year, 0, 1, worst)).toISOString().slice(0, 16).replace("T", " ");
    q("#drivers").innerHTML = `<div class="explain"><div>
    <h3>${L("Fark nasıl oluştu?", "Where does the gap come from?")}</h3>
    ${
      mixed
        ? `<p>${stamp} UTC · ${num(largest, 3)} MWh</p>
    <svg viewBox="0 0 360 187" role="img" aria-label="${L("Altı güç ölçümü ve şebeke sınırı", "Six power readings and export cap")}">
    ${Array.from(readings, (v, i) => `<rect x="${12 + i * 58}" y="${y(v)}" width="43" height="${v * 16}" rx="4" fill="#e6935e"/><rect x="${12 + i * 58}" y="${y(Math.min(grid, v))}" width="43" height="${16 * Math.min(grid, v)}" rx="3" fill="#12816c"/><text x="${33 + i * 58}" y="${y(v) - 6}">${num(v, 2)}</text><text x="${33 + i * 58}" y="176">:${i}0</text>`).join("")}
    <path d="M4 ${y(grid)}h349" stroke="#823c14" stroke-width="2" stroke-dasharray="4 3"/></svg>
    <p class="micro">${L("Güç · MW. Turuncu bölüm, on dakikalık sınırı aşan üretim. Saatlik ortalama bu taşmayı gizliyor.", "Power in MW. Orange shows output above the 10-minute limit. Hourly averaging masks those peaks.")}</p>`
        : `<p>${L("Bu sınırda iki yöntem aynı sonucu veriyor.", "The two methods agree at this cap.")}</p>`
    }</div>
    <div><h3>${L("Karar eşikleri", "Decision thresholds")}</h3>
    ${[
      [L("Başabaş satış fiyatı", "Break-even price"), euro(f.threshold, 2) + "/MWh"],
      [L("Azami yıllık borç ödemesi", "Maximum annual service"), euro(f.service)],
      [L("Ek bağlantı geliri / yıl", "Added grid revenue / year"), euro(upside)],
      [L("Sınır olmadan DSCR", "Uncapped DSCR"), ratio(full.dscr)],
    ]
      .map(([l, v]) => `<div class="lineitem"><span>${l}</span><b>${v}</b></div>`)
      .join("")}
    <p class="micro">${L("10 dakikalık sonuç. Mevcut sınıra 1 MW eklenir, üst sınır 8,2 MW. Ek yatırım ve giderler hariç.", "Based on 10-minute intervals. Add 1 MW up to 8.2 MW. Excludes incremental capital and costs.")} ${full.dscr != null && full.dscr < target ? L("Bağlantı tek başına hedefi sağlamıyor.", "Grid expansion alone cannot meet the target.") : ""}</p></div></div>`;
  }
  app.oninput = (e) => {
    if (e.target.dataset.field) {
      state[e.target.dataset.field] = +e.target.value;
      draw();
    }
  };
  app.onclick = (e) => {
    const action = e.target.closest("[data-wind]")?.dataset.wind;
    if (!action) return;
    if (action === "excel")
      return excel("Wattlas-La-Haute-Borne-" + state.year, {
        Inputs: [
          ["Illustrative", "EUR"],
          ...Object.entries(state),
          ["Data", "ENGIE · OpenOA · 2019-10-09 · Licence Ouverte 2.0"],
        ],
        Annual: [
          ["Interval", "MWh", "CFADS", "Cash", "DSCR", "Break-even", "Max service"],
          ...["hourly", "fine", "full"].map((k) => [k, ...Object.values(result[k])]),
        ],
        Monthly: [
          ["Month", "Gross MWh", "Hourly MWh", "10 min MWh", "Difference EUR"],
          ...result.months.map((m, i) => [i + 1, m.gross, m.h, m.t, (m.h - m.t) * state.price]),
        ],
        Profile: [
          ["Hour UTC", ":00 MW", ":10", ":20", ":30", ":40", ":50"],
          ...Array.from({ length: 8760 }, (_, i) => [
            new Date(Date.UTC(state.year, 0, 1, i)).toISOString(),
            ...power.slice(6 * i, 6 * i + 6),
          ]),
        ],
      });
    if (action === "pdf") return window.print();
    state = action === "reset" ? { ...defaults } : { ...state, year: Number(action) };
    renderField(app, ctx, wind);
  };
  draw();
}
