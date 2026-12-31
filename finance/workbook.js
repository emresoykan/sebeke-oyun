import { xlsx, Formula as F } from "../src/core/workbook.js";

// Each cell has a typed formula and a cached number for mobile workbook readers.
// References are constructed from column letters and row indexes only.
export function workbook({ study, year, t, s, holding, currency, title, labels, illustrative, deal }) {
  const tab = (n, headers) => ({
    n,
    w: headers.map((x, i) => (i ? Math.max(18, x.length + 3) : 32)),
    r: [headers],
  });
  const summary = tab("Summary", ["Wattlas Finance by VIRTENS", currency, "Calculation"]);
  summary.w = [34, 24, 85];
  const scenario = tab("Scenario", ["Driver", "Value", "Unit"]);
  scenario.w = [33, 22, 60];
  scenario.r.push(
    ["Merchant price", s.price, "%"],
    ["Output", s.output, "%"],
    ["Costs", s.cost, "%"],
    ["Floating interest", s.rate, "bp"],
    ["FX", s.fx, "%"],
    ["Parent opening cash", holding.opening, currency],
    ["Parent outflows", holding.costs, currency],
  );
  const inputs = tab("Inputs", [
    "Project",
    "Net MWh",
    "PPA %",
    "PPA price",
    "Market price",
    "Cash costs",
    "Debt service",
    "Covenant",
    "Distribution",
    "Free cash",
    "DSRA",
    "DSRA months",
    "Stake %",
    "Floating debt",
    "FX %",
    "MW AC",
    "Country",
  ]);
  const model = tab("Tests", [
    "Project",
    "Sales MWh",
    "Market price",
    "Open MWh",
    "PPA revenue",
    "Revenue",
    "Cash costs",
    "CFADS",
    "Service",
    "After debt",
    "DSCR",
    "Covenant gap",
    "Lock gap",
    "DSRA target",
    "Breakeven spot",
    "Covenant flag",
    "Distribution spot",
  ]);
  const flow = tab("Monthly", [
    "Project",
    "Month",
    "Energy fraction",
    "Payment fraction",
    "Operating CFADS",
    "Debt service",
    "Opening free",
    "Opening DSRA",
    "Pre-draw balance",
    "DSRA draw",
    "Support",
    "Replenishment",
    "Closing free",
    "Closing DSRA",
  ]);
  const hold = tab("Distribution", [
    "Project",
    "Closing free",
    "Closing DSRA",
    "DSRA gap",
    "Blocked flag",
    "Retained",
    "Distributable",
    "Parent receipt",
    "Support",
    "Parent funding",
    "Parent net",
    "DSRA draws",
    "Top-ups",
  ]);
  t.rows.forEach((r, i) => {
    const a = r.a,
      id = labels[i],
      n = i + 2;
    inputs.r.push([
      id,
      a.net_mwh,
      a.ppa_pct,
      a.ppa_price,
      a.merchant_price,
      a.cash_costs,
      a.debt_service,
      a.test,
      a.lock,
      a.reserve,
      a.dsra,
      a.months,
      a.ownership,
      a.floating,
      a.fx,
      a.mw_ac,
      a.country,
    ]);
    const f = (expr, val, style) => new F(expr.replaceAll("@", String(n)), val, style);
    model.r.push([
      id,
      f("Inputs!B@*(1+Scenario!B3/100)", r.sales),
      f("Inputs!E@*(1+Scenario!B2/100)", r.price),
      f("B@*(1-Inputs!C@/100)", r.exposure),
      f("B@*Inputs!C@/100*Inputs!D@", r.hedged * a.ppa_price),
      f("E@+D@*C@", r.revenue),
      f("Inputs!F@*(1+Scenario!B4/100)", r.costs),
      f("F@-G@", r.cfads),
      f("(Inputs!G@+Inputs!N@*Scenario!B5/10000)*(1+Inputs!O@*Scenario!B6/10000)", r.debt),
      f("H@-I@", r.cash),
      f('IF(I@>0,H@/I@,"")', r.dscr, 3),
      f("MAX(0,Inputs!H@*I@-H@)*IF(I@>0,1,0)", r.testGap),
      f("MAX(0,Inputs!I@*I@-H@)*IF(I@>0,1,0)", r.lockGap),
      f("I@*Inputs!L@/12", r.target),
      f('IF(D@>0.000001,(G@+I@-E@)/D@,"")', r.servicePrice, 3),
      f("IF(L@>0.000001,1,0)", +r.breach, 4),
      f('IF(AND(I@>0,D@>0.000001),(G@+I@*Inputs!I@-E@)/D@,"")', r.lockPrice, 3),
    ]);
    const start = 2 + i * 12,
      end = start + 11;
    r.monthly.forEach((m, j) => {
      const line = start + j;
      const g = (expr, val) => f(expr.replaceAll("#", String(line)), val);
      flow.r.push([
        id,
        j + 1,
        m.weight,
        a.schedule && a.debt_service ? a.schedule[j] / a.debt_service : 1 / 12,
        g("Tests!F@*C#-Tests!G@/12", m.flow),
        g("(Inputs!G@*D#+Inputs!N@*Scenario!B5/120000)*(1+Inputs!O@*Scenario!B6/10000)", m.service),
        g(j ? "M" + (line - 1) : "Inputs!J@", m.opening),
        g(j ? "N" + (line - 1) : "Inputs!K@", m.before),
        g("G#+E#-F#", m.opening + m.flow - m.service),
        g("MIN(H#,F#,MAX(0,-I#))", m.draw),
        g("MAX(0,-I#-J#)", m.support),
        g("MIN(MAX(0,I#),MAX(0,Tests!N@-H#+J#))", m.recharge),
        g("MAX(0,I#+J#+K#-L#)", m.free),
        g("MAX(0,H#-J#+L#)", m.restricted),
      ]);
    });
    const sum = (k) => `SUM(Monthly!${k}${start}:${k}${end})`;
    hold.r.push([
      id,
      f("Monthly!M" + end, r.free),
      f("Monthly!N" + end, r.restricted),
      f("MAX(0,Tests!N@-C@)", r.shortReserve),
      f("IF(OR(Tests!M@>0.000001,D@>0.000001),1,0)", +r.blocked, 4),
      f("B@*E@", r.retained),
      f("B@-F@", r.dividend),
      f("G@*Inputs!M@/100", r.upstream),
      f(sum("K"), r.support),
      f("I@*Inputs!M@/100", r.contribution),
      f("H@-J@", r.net),
      f(sum("J"), r.draw),
      f(sum("L"), r.recharge),
    ]);
  });
  const add = (k, expr, v, desc, style) => summary.r.push([k, new F(expr, v, style), desc]);
  const sum = (sheet, c) => `SUM(${sheet}!${c}2:${c}${t.rows.length + 1})`;
  summary.r.push([
    title,
    illustrative ? "Illustrative" : "User scenario",
    "Annual screening only. No legal default or dividend determination.",
  ]);
  add("CFADS", sum("Tests", "H"), t.cfads, "Revenue less pre-debt cash costs.");
  add("Debt service", sum("Tests", "I"), t.debt, "Includes rate and currency shocks.");
  add("Portfolio DSCR", 'IF(B4>0,B3/B4,"")', t.dscr, "Aggregate coverage. Blank if no debt.", 3);
  add("After debt", "B3-B4", t.cash, "Before reserves, opening cash and sponsor funding.");
  add("Below covenant", sum("Tests", "P"), t.breaches, "Number of SPVs below the annual DSCR test.", 4);
  add("DSRA draws", sum("Distribution", "L"), t.draw, "Restricted to scheduled service.");
  add("Cash retained", sum("Distribution", "F"), t.retained, "Free cash blocked by DSCR or reserve tests.");
  add(
    "Sponsor support",
    sum("Distribution", "I"),
    t.support,
    "Gross monthly shortfalls following DSRA draws.",
  );
  add(
    "Parent receipts",
    sum("Distribution", "H"),
    t.upstream,
    "Potential year-end distributions times equity stake.",
  );
  add("Parent funding", sum("Distribution", "J"), t.contribution, "Share of sponsor obligations.");
  add("Parent closing cash", "Scenario!B7+B11-B12-Scenario!B8", t.end, "Before any bridge financing.");
  add(
    "Interim need",
    "MAX(0,B12+Scenario!B8-Scenario!B7)",
    t.bridge,
    "Parent outflows and support precede distributions.",
  );
  summary.r.push(
    ["Assumptions", "", "Edit Scenario and Inputs. Monthly weights in C and D must sum to 1 per SPV."],
    ["Contract tests", "", "An SPV fails if CFADS falls below the threshold times annual service."],
    ["Cash model", "", "Cash support and reserve draws are excluded from operating CFADS."],
    ["PPA", "", "Fixed share of realized volume. Price shock affects uncontracted volume only."],
    ["Units", "", "Inputs in % use 15 for 15%. Monthly fractions use 0.15 for 15%."],
  );
  if(study)summary.r.push(
    ["Historical generation", study.row, "WRI / US EIA · "+year+" · CC BY 4.0 · GWh × 1,000 = MWh"],
    ["Source", "WRI", "https://github.com/wri/global-power-plant-database"],
    ["Illustrative inputs", "USD", "All financing and pricing assumptions are fictional. Uniform monthly profile."],
  );
  const tabs = [summary, scenario, inputs, model, flow, hold];
  if (deal) tabs.push(offerTab(deal, t.rows[deal.index], labels[deal.index], currency));
  return xlsx(tabs);
}

function offerTab({ index, values: v, q, c, loans }, r, id, currency) {
  const n = index + 2;
  const tab = { n: "Offers", w: [37, 24, 67], r: [["Selected SPV", id, currency]] };
  const put = (k, val, note = "") => tab.r.push([k, val, note]);
  const calc = (k, expr, num, style = 2) => put(k, new F(expr.replaceAll("@", String(n)), num, style));
  put("Target fixed share %", v.cover, "Input. Must be within existing share and 100%.");
  put("Bid per MWh", v.offer, "Input. Existing contract is unchanged.");
  calc("Additional MWh", "Tests!B@*(B2-Inputs!C@)/100", q.volume);
  calc("Revenue change", "B4*(B3-Tests!C@)", q.delta);
  calc("New operating DSCR", 'IF(Tests!I@>0,(Tests!H@+B5)/Tests!I@,"")', q.result.dscr, 3);
  for (const [k, t, threshold] of [
    ["Price to cover debt", "1", 1],
    ["Price for covenant", "Inputs!H@", r.a.test],
    ["Price for distribution", "Inputs!I@", r.a.lock],
  ]) {
    calc(
      k,
      `IF(AND(Tests!I@>0,B4>0.000001),Tests!C@+(${t}*Tests!I@-Tests!H@)/B4,"")`,
      q.floor == null ? null : r.price + (threshold * r.debt - r.cfads) / q.volume,
      3,
    );
  }
  calc(
    "Minimum total share %",
    'IF(Tests!I@<=0,"",IF(Tests!M@<=0.000001,Inputs!C@,IF(AND(B3>Tests!C@,Tests!D@*(B3-Tests!C@)>=Tests!M@-0.000001),MIN(100,Inputs!C@+100*Tests!M@/(Tests!B@*(B3-Tests!C@))),"")))',
    q.minShare,
    3,
  );
  put("Note", "PPA", "Blank target means no debt, no volume or not feasible.");
  if (!c) return tab;
  put("Eligible support %", v.eligible, "Input. Check lender consent and cure rights first.");
  put("Additional cash budget", v.newCash, "Input. Cash credit capped at annual covenant gap.");
  calc("Credited support", "MIN(Tests!L@,Distribution!I@*B12/100)", c.credited);
  calc("New equity needed", "MAX(0,Tests!L@-B14)", c.extra);
  calc("Budget used", "MIN(B15,B13)", c.applied);
  calc("Remaining gap", "B15-B16", c.remaining);
  calc("Adjusted test DSCR", 'IF(Tests!I@>0,(Tests!H@+B14+B16)/Tests!I@,"")', c.ratio, 3);
  calc("Parent contribution", "B16*Inputs!M@/100", c.parent);
  put("Balance", v.balance, "Input. Refinance the outstanding principal in full.");
  put("Remaining term", v.remaining, "Input. Years of level annual debt service.");
  put("Discount %", v.disc, "Input. Discount all year-end payments at this rate.");
  const pv = (amt, term) => `IF(B22=0,${amt}*${term},${amt}*(1-(1+B22/100)^(-${term}))/(B22/100))`;
  loans.forEach((p, i) => {
    const k = "AB"[i] + " · ",
      offset = 23 + i * 8,
      rate = "B" + offset,
      years = "B" + (offset + 1),
      fee = "B" + (offset + 2),
      pay = "B" + (offset + 3);
    put(k + "Rate %", p.rate, "Input. Fixed, local currency.");
    put(k + "Term", p.years, "Input. Years.");
    put(k + "Fee", p.fee, "Input. Upfront.");
    calc(
      k + "Annual service",
      `IF(${rate}=0,B20/${years},B20*${rate}/100/(1-(1+${rate}/100)^(-${years})))`,
      p.service,
    );
    calc(k + "Annual saving", "Tests!I@-" + pay, p.saving);
    calc(k + "Interest", pay + "*" + years + "-B20", p.interest);
    calc(k + "DSCR", "Tests!H@/" + pay, p.result.dscr, 3);
    calc(k + "NPV gain", pv("Tests!I@", "B21") + "-" + pv(pay, years) + "-" + fee, p.npv);
  });
  put("Independent tests", "", "Offers and cures do not change base portfolio results.");
  return tab;
}
