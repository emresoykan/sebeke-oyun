// Operating-year cash bridge. All cash fields refer to the SAME 12 months in ONE currency.
// CFADS is a screening estimate. Loan covenants, tax modelling and recourse are out of scope.
export const columns = [
  "project",
  "mw_ac",
  "net_mwh",
  "ppa_pct",
  "ppa_price",
  "merchant_price",
  "cash_costs",
  "debt_service",
];
export const hourlyColumns = ["timestamp", "available_mwh", "market_price"];
export const baseShock = { price: 0, output: 0, cost: 0, limit: 0, rate: 0, fx: 0, outage: 0, negative: 0 };
const bad = (code) => {
  throw new Error(code);
};
export function number(value) {
  const raw = String(value ?? "").trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw)) bad("number");
  const x = Number(raw.replace(",", "."));
  if (!Number.isFinite(x) || Math.abs(x) > 1e14) bad("number");
  return x;
}
export function asset(fields, series = null) {
  const project = String(fields.project ?? "").trim();
  if (!project || project.length > 75 || /^[=+@-]|[\x00-\x1f]/.test(project)) bad("name");
  const a = { project, series };
  for (const k of columns.slice(1)) {
    if (series && (k === "net_mwh" || k === "merchant_price")) continue;
    a[k] = number(fields[k]);
  }
  if (
    a.mw_ac <= 0 ||
    a.mw_ac > 1e6 ||
    a.ppa_pct < 0 ||
    a.ppa_pct > 100 ||
    a.debt_service < 0 ||
    a.cash_costs < 0
  )
    bad("range");
  if (series) {
    a.grid = number(fields.grid);
    if (a.grid <= 0 || a.grid > a.mw_ac || series.max > a.mw_ac + 1e-7) bad("capacity");
    if (series.total <= 0) bad("energy");
  } else if (a.net_mwh < 0 || a.net_mwh > a.mw_ac * 8784 + 1e-7) bad("energy");
  a.contract = fields.contract === "fixed" ? "fixed" : "share";
  for (const k of terms) {
    a[k] = fields[k] == null || fields[k] === "" ? (k === "budget" ? null : 0) : number(fields[k]);
    if ((k !== "budget" && a[k] < 0) || (k === "fx" && a[k] > 100)) bad("range");
  }
  if (a.floating && !a.debt_service) bad("schedule");
  if (fields.schedule?.length) {
    const entries = Array.isArray(fields.schedule) ? fields.schedule : String(fields.schedule).split(";");
    if (entries.length !== 12) bad("schedule");
    a.schedule = entries.map(number);
    if (
      a.schedule.some((x) => x < 0) ||
      Math.abs(a.schedule.reduce((a, b) => a + b, 0) - a.debt_service) > 0.005
    )
      bad("schedule");
  }
  return a;
}
export const terms = ["floating", "fx", "reserve", "budget"];
export const bounds = {
  price: [-70, 50],
  output: [-60, 0],
  cost: [-20, 60],
  limit: [-70, 0],
  rate: [0, 800],
  fx: [0, 80],
  outage: [0, 12],
  negative: [0, 500],
};
export function cashBridge(a, shock = baseShock, monthly = false) {
  const fraction = a.ppa_pct / 100,
    volume = 1 + shock.output / 100;
  const fixed = a.contract === "fixed";
  let mwh = 0,
    market = 0,
    contracted = 0,
    spill = null,
    lost = 0,
    negativeCount = 0;
  const months = monthly ? Array.from({ length: 12 }, () => ({ mwh: 0, revenue: 0 })) : null;
  const factor = 1 + shock.price / 100;
  function settle(q, reference, price, month) {
    const covered = (fixed ? reference : q) * fraction;
    mwh += q;
    market += (q - covered) * price;
    contracted += covered;
    if (monthly) {
      months[month].mwh += q;
      months[month].revenue += covered * a.ppa_price + (q - covered) * price * factor;
    }
  }
  if (a.series) {
    const { n, dt, energy, price, starts } = a.series,
      grid = a.grid * (1 + shock.limit / 100) * dt;
    let month = 0;
    spill = 0;
    for (let i = 0; i < n; i++) {
      if (i >= starts[month + 1]) month++;
      const available = energy[i] * volume;
      const delivered = month < (shock.outage || 0) ? 0 : available;
      lost += available - delivered;
      const q = Math.min(delivered, grid);
      spill += delivered - q;
      const negative = q > 0 && negativeCount < (shock.negative || 0) / dt;
      if (negative) negativeCount++;
      settle(q, Math.min(energy[i], a.grid * dt), negative ? -20 : price[i], month);
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const ref = a.net_mwh / 12;
      if (i < (shock.outage || 0)) lost += ref * volume;
      settle(i < (shock.outage || 0) ? 0 : ref * volume, ref, a.merchant_price, i);
    }
  }
  const ppa = contracted * a.ppa_price,
    open = market * factor;
  const revenue = ppa + open,
    costs = a.cash_costs * (1 + shock.cost / 100);
  const interest = (a.floating * (shock.rate || 0)) / 10000;
  const debtFactor = 1 + (a.fx * (shock.fx || 0)) / 10000;
  const debt = (a.debt_service + interest) * debtFactor;
  const cfads = revenue - costs;
  const cash = Math.abs(cfads - debt) < 1e-6 ? 0 : cfads - debt;
  const dscr = debt ? (cash === 0 ? 1 : cfads / debt) : null;
  const exposed = mwh - contracted;
  const breakeven = Math.abs(exposed) > 1e-7 ? (costs + debt - ppa) / exposed : null;
  let balance = a.reserve,
    trough = balance,
    lowMonth = null;
  if (monthly)
    months.forEach((m, i) => {
      m.debt = ((a.schedule?.[i] ?? a.debt_service / 12) + interest / 12) * debtFactor;
      m.costs = costs / 12;
      m.cash = m.revenue - m.debt - m.costs;
      m.balance = balance += m.cash;
      if (balance < trough - 1e-6) {
        trough = balance;
        lowMonth = i + 1;
      }
    });
  return {
    mwh,
    ppa,
    open,
    revenue,
    costs,
    cfads,
    debt,
    cash,
    dscr,
    breakeven,
    spill,
    lost,
    exposed,
    months,
    trough,
    lowMonth,
    negativeHours: negativeCount * (a.series?.dt || 0),
  };
}

export function coverage(row, target) {
  const b = row.stress;
  const required = b.debt * target;
  return {
    headroom: b.cfads - required,
    maxService: Math.max(0, b.cfads / target),
    price: Math.abs(b.exposed) > 1e-7 ? (required + b.costs - b.ppa) / b.exposed : null,
    lock: b.debt > 0 && b.cfads < required - 1e-6,
    gap: Math.max(0, -b.trough),
    budgetVariance: row.asset.budget == null ? null : b.cash - row.asset.budget,
  };
}
export function simulate(assets, shock) {
  const rows = assets.map((a) => ({
    asset: a,
    base: cashBridge(a, baseShock, true),
    stress: cashBridge(a, shock, true),
  }));
  function total(side) {
    const t = { mwh: 0, revenue: 0, cfads: 0, cash: 0, debt: 0, costs: 0, ppa: 0, open: 0 };
    for (const row of rows) for (const k in t) t[k] += row[side][k];
    return {
      ...t,
      dscr: t.debt ? t.cfads / t.debt : null,
      short: rows.filter((x) => x[side].debt > 0 && x[side].cash < 0).length,
    };
  }
  return { rows, base: total("base"), stress: total("stress") };
}

// Accept RFC-style quoted fields on one line, comma, semicolon or tab delimited.
function table(text, expected) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  const delim = [",", ";", "\t"].find((d) => lines[0].includes(d));
  if (!delim || lines.length < 2) bad("header");
  function cells(line) {
    let quoted = false,
      cell = "";
    const row = [];
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cell += ch;
          i++;
        } else quoted = !quoted;
      } else if (!quoted && ch === delim) {
        row.push(cell.trim());
        cell = "";
      } else cell += ch;
    }
    if (quoted) bad("header");
    row.push(cell.trim());
    if (row.length !== expected.length) bad("header");
    return row;
  }
  const keys = cells(lines[0]).map((x) => x.toLowerCase());
  if (!expected.every((k) => keys.includes(k))) bad("header");
  return lines.slice(1).map((l, i) => {
    try {
      const row = cells(l);
      return Object.fromEntries(expected.map((k) => [k, row[keys.indexOf(k)]]));
    } catch (e) {
      e.line = i + 2;
      throw e;
    }
  });
}
export function readFleet(text) {
  const rows = table(text, columns);
  if (rows.length > 100) bad("count");
  const seen = new Set();
  return rows.map((row, i) => {
    try {
      const a = asset(row),
        id = a.project.toLowerCase();
      if (seen.has(id)) bad("duplicate");
      seen.add(id);
      return a;
    } catch (e) {
      e.line = i + 2;
      throw e;
    }
  });
}
export function readSeries(text) {
  const rows = table(text, hourlyColumns);
  const year = Number(rows[0].timestamp.slice(0, 4));
  if (!Number.isInteger(year) || year < 1900 || year > 2200) bad("date");
  const start = Date.UTC(year, 0, 1),
    n = rows.length,
    perHour = n / ((Date.UTC(year + 1, 0, 1) - start) / 36e5);
  if (![1, 2, 4, 6].includes(perHour)) bad("hours");
  const dt = 1 / perHour;
  const starts = Array.from({ length: 13 }, (_, i) => ((Date.UTC(year, i, 1) - start) / 36e5) * perHour);
  const energy = new Float64Array(n),
    price = new Float64Array(n);
  let max = 0,
    total = 0;
  rows.forEach((r, i) => {
    try {
      const hour = new Date(start + i * (36e5 / perHour)).toISOString().slice(0, 16);
      if (r.timestamp.replace(" ", "T").replace(/(:\d\d):00$/, "$1") !== hour) bad("date");
      const q = number(r.available_mwh);
      if (q < 0) bad("energy");
      energy[i] = q;
      price[i] = number(r.market_price);
      max = Math.max(max, q * perHour);
      total += q;
    } catch (e) {
      e.line = i + 2;
      throw e;
    }
  });
  return { year, n, energy, price, max, total, dt, starts };
}
export function csv(rows) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((v) => {
            if (v == null) return "";
            if (typeof v === "number") return String(v);
            const s = String(v);
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
// Evaluate each output profile once per row. Price changes affect merchant revenue
// linearly, so no need to walk an entire hourly year for every column.
export const prices = [0, -10, -20, -30, -40];
export const outputs = [0, -5, -10, -15, -20];
export function riskMap(assets, shock) {
  return outputs.map((output) => {
    const base = assets.map((a) => cashBridge(a, { ...shock, price: 0, output }));
    return prices.map((price) => {
      const deficit = base.map((b) =>
        Math.max(0, -(b.ppa + b.open * (1 + price / 100) - b.costs - b.debt)),
      );
      return {
        price,
        output,
        short: deficit.filter((v) => v > 1e-6).length,
        gap: deficit.reduce((sum, x) => sum + x, 0),
      };
    });
  });
}
// Hold contracted deliveries fixed when testing a larger interconnection.
// Monotonic search only when incremental sales are non-negative in every interval.
export function gridDecision(a, shock, target, current = cashBridge(a, shock)) {
  if (!a.series) return null;
  const { dt, price, energy, n, starts } = a.series,
    fraction = a.ppa_pct / 100;
  const cap = a.grid * (1 + shock.limit / 100),
    outageEnd = starts[shock.outage || 0];
  const rates = new Float64Array(n);
  let negative = 0,
    monotone = true,
    hourly = 0,
    sum = 0;
  const period = Math.round(1 / dt);
  for (let i = outageEnd; i < n; i++) {
    const available = energy[i] * (1 + shock.output / 100);
    const replace = available > 0 && negative < (shock.negative || 0) / dt;
    if (replace) negative++;
    const merchant = (replace ? -20 : price[i]) * (1 + shock.price / 100);
    const rate = a.contract === "fixed" ? merchant : fraction * a.ppa_price + (1 - fraction) * merchant;
    rates[i] = rate;
    if (rate < 0 && available > cap * dt) monotone = false;
    sum += available;
    if (i % period === period - 1) {
      hourly += Math.min(sum, cap);
      sum = 0;
    }
  }
  function value(grid) {
    let v = 0;
    for (let i = outageEnd; i < n; i++) {
      const q = energy[i] * (1 + shock.output / 100);
      v += (Math.min(q, grid * dt) - Math.min(q, cap * dt)) * rates[i];
    }
    return v;
  }
  const need = target * current.debt - current.cfads;
  let grid = null;
  if (need <= 1e-6) grid = cap;
  else if (monotone && value(a.mw_ac) >= need - 1e-6) {
    // Search on whole kW to avoid rounding an exact MW boundary up by one kW.
    let lo = Math.floor(cap * 1000),
      hi = Math.ceil(a.mw_ac * 1000);
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (value(mid / 1000) >= need - 1e-6) hi = mid;
      else lo = mid;
    }
    grid = Math.min(a.mw_ac, hi / 1000);
  }
  return {
    cap,
    grid,
    monotone,
    extra: value(Math.min(cap + 1, a.mw_ac)),
    aggregation: Math.max(0, hourly - current.mwh),
  };
}
