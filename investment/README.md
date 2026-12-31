# Wattlas Investment Lab

The game links to an isolated bilingual site at `investment/`. The Vite plugin emits the self-contained page during every Pages build. The lab uses no game account or telemetry.

## Run locally

Use the project's Node 22 environment. From the repository root, run the following.

```sh
npm ci
node investment/build.mjs
npm test
node investment/test.mjs
npx playwright install chromium
node investment/browser.mjs
npm run build -- --base=/sebeke-oyun/
# Serve dist under /sebeke-oyun/, then in another shell run the browser journey
node investment/release.mjs http://127.0.0.1:4181/sebeke-oyun/
```

Open `dist/investment/index.html` in a modern browser. The file embeds the logo, Bricolage Grotesque, weather, CSS and JavaScript. No application server, analytics, account, API, project storage or network request is needed. Refresh clears the in-memory session. Downloaded files and printed reports can retain sensitive data. Check your company's data policy and try aliases and synthetic values first.

The build script accepts an optional output directory. The offline browser scripts accept the path of the built HTML file and an optional result directory, defaulting to `dist/investment-checks`. The Playwright acceptance test runs the HTML in memory, offline. It checks English and Turkish, desktop and mobile layouts, form edits, validation, annual and hourly CSV round trips, case results and exports. It also writes screenshots and an illustrative A4 report.

## Operating assets

The opening view is the operating portfolio. Choose the language from the top bar, or use `?lang=tr` or `?lang=en`. The three samples are fictional. Exiting the sample session starts a new portfolio. For your own inputs, choose one of the 14 currencies before adding any plants. Use one currency and the same 12 months for all plants. There is no FX conversion.

Enter individual assets or use the annual CSV or values-only single-sheet XLSX template. The first row has eight columns.

| Column | Meaning |
| --- | --- |
| project | Unique name or alias, up to 75 characters |
| mw_ac | AC nameplate in MW |
| net_mwh | Electricity actually exported in MWh |
| ppa_pct | Percent of delivered energy sold under the fixed-price PPA, 0 to 100 |
| ppa_price | Fixed contracted price per MWh |
| merchant_price | Volume-weighted merchant price actually realized per MWh |
| cash_costs | Annual cash outflows before debt, including operations, cash taxes, maintenance capex and working capital movements |
| debt_service | Annual principal and interest payments, zero if unlevered |

Use plain numbers without thousands separators or currency symbols. All eight columns are required. Use zero for unused price columns. UTF-8 CSV accepts comma, tab or semicolon delimiters. Quote decimal commas when using comma delimiters. Up to 100 projects and 3 MiB per input file. Imports append to the current list and reject duplicate names. The input download for annual portfolios omits currency, which is included in the file name. Choose that currency before reimporting.

To add a physical export limit to one project, attach a 10, 15, 30 or 60 minute CSV in the asset form. This replaces annual net sales and the market price. Use `timestamp,available_mwh,market_price` with exactly 8,760 or 8,784 hours of chronological intervals, fixed local time from `2025-01-01 00:00` or another calendar year. Use pre-grid AC energy in MWh per interval after internal losses. Normalize daylight saving time before import. The included example assumes at least 8 MW AC. Keep your original data. Results exports contain totals, not the raw hourly series.

The model scales available energy, then clips each interval to the grid limit in MW times its length in hours. Annual rows respond to volume but have no additional grid clipping. The fixed PPA covers a fraction of every delivered MWh. Remaining volumes receive signed market prices multiplied by the price shock factor. For negative prices a factor below one reduces their magnitude. Cash costs and debt service are separate. Under fixed-volume terms the contracted share of each base interval is preserved. Shortfalls are purchased at market. Floating-rate interest increments apply to declared outstanding exposure. The FX multiplier applies only to the declared fraction of debt service. The outage starts in January. A negative-price override replaces the first producing intervals with −20 per MWh before merchant scaling. Annual rows cannot use interval-specific shocks.

Estimated CFADS equals revenue less cash costs. DSCR equals CFADS divided by annual debt service. Debt-free assets have no ratio. Portfolio DSCR uses total CFADS and total debt. The deficit map counts each asset with a negative residual cash flow, including debt-free plants. The combined shortfall sums deficits without transfers. The warning highlights the largest deficit and its break-even merchant price where defined. The 25 sensitivity cells vary generation and merchant price while retaining the selected cost and export shocks. The monthly model spreads annual costs and annual-only volume over twelve equal buckets. Optional semicolon-separated debt payments must sum to annual service. Monthly liquidity includes opening cash and excludes transfers or distributions. An illustrative distribution threshold uses annual CFADS. Contract-specific ratios and tax are not recalculated.

For metered profiles the grid calculator holds contracted base deliveries fixed, values an additional MW up to nameplate and solves for the required expansion at kW precision. It avoids a monotone search when extra output could earn negative prices. The fine versus hourly comparison concerns energy only. Save the optional JSON locally to reopen detailed inputs, scenario settings and raw profiles. This file is unencrypted. Limits are 1.2 million intervals per session and 64 MiB for a reloaded session.

## Field case and capital

Use `#field` to inspect historical wind data with hypothetical financial assumptions. See [data provenance](data/README.md). Use `#capital` for four editable USD investment cases, project and equity IRRs, discounted unit costs and two separate debt choices. Storage uses entered annual discharge and charging expenses. Engineering dispatch belongs to the feasibility studio. The comparison is a screening model. A delay postpones operation and debt service by one year while keeping initial capital at time zero. The game at `#board` is a deterministic ten-turn training exercise with fictional events.

## Investment challenge

Choose The challenge or open with `#challenge` for two pre-signing decisions at one 10 MWp Konya solar site. The scenario reuses `src/studio/model.js`, the existing NASA POWER typical year, and synthetic hourly prices with an illustrative evening premium. The original assumptions and formulas are available via Method. The financial horizon is 25 years, independent of the operating portfolio. No project data flows between the two modes. Neither mode is an independently validated financing or investment opinion.

The font files are from @fontsource-variable/bricolage-grotesque 6.0.3, latin and latin-ext subsets, under the included SIL OFL. The original Wattlas mark is taken from `public/icons/icon-192.png`. The illustration is generated by `landscape.js`.
