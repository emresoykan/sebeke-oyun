# Wattlas Finance

[Portfolio](https://emresoykan.github.io/sebeke-oyun/#portfolio) · [Türkçe](https://emresoykan.github.io/sebeke-oyun/?lang=tr) · [International cases](https://emresoykan.github.io/sebeke-oyun/?lang=en#cases) · [Model guide](https://emresoykan.github.io/sebeke-oyun/?lang=en#method)

Wattlas Finance screens renewable energy projects for debt coverage and liquidity risk. It opens in English with a three-project illustration. Switch to Turkish without resetting your inputs. Open **My projects → New portfolio** to start with unstressed values. Enter an asset, or download the input template, replace the sample rows and import the single, values-only worksheet or CSV. The template accepts up to 100 rows and 3 MB. Set reserves, loan terms, monthly profiles and ownership inside each project.

All SPVs share one 12-month period and one of 14 reporting currencies. Convert inputs to that currency beforehand. The FX slider shocks the exposed share of debt service. It does not fetch exchange rates. Enter decimal points or commas without thousands separators. Annual numbers use MW AC, MWh, currency per MWh and whole currency units. Use `15` for 15%, `1.15` for a DSCR of 1.15× and 100 basis points for one percentage point.

## One company, three modes

[Career](https://emresoykan.github.io/sebeke-oyun/?lang=en#career) · [Professional](https://emresoykan.github.io/sebeke-oyun/?lang=en#professional) · [CEO Challenge](https://emresoykan.github.io/sebeke-oyun/?lang=en#ceo)

The three roles use a single in-memory company. Switching tabs never closes a year. A confirmed investment, a signed PPA, a refinanced facility or a crisis decision updates that company across roles. Use **Save world** to export the current balance sheet, annual assumptions, site plans and year history. Use **My projects → Open session** to continue. Unsaved changes disappear on refresh. A downloaded JSON file has real aliases and can contain precise coordinates.

- **Career** lets you manage the current company or start a new one at a selected market. Build a service road and a grid connection, place neighborhoods and compare the loan and PPA before commissioning. A ready rival plant costs a 13% premium. Equity issuance dilutes the founders at a simplified valuation of opening cash plus six times CFADS. After two years, two plants, positive closing cash and zero covenant breaches, an IPO is available with a 3% flotation fee. A negative closing balance ends the run. Undo is available for the latest move while the state has not been edited.
- **Professional** projects 25 operating years from the current portfolio without advancing it. The stress scenario persists. Measured or entered production takes priority for imported projects. The model rolls trapped balances and restricted reserves, assumes flat annual debt service until expiry, releases remaining reserves into next year's opening cash and moves expiring PPA volumes to market price. Default remaining terms are 12 years for loans and 10 for PPAs. Change these and project coordinates in the asset editor. The net present value covers future holding flows only. There is no terminal value or assumed refinancing of deficits. Export the annual values and assumptions as a workbook. The separate one-year Finance workbook exposes the detailed formulas.
- **CEO Challenge** tests three shocks at the current company. Each confirmed action settles one year. The hedge fixes 65% of the open volume at 94% of baseline market price. The cost and debt intervention reduces annual cash costs by 12% and removes floating and FX exposure. The one-time fee is 10% of stressed costs plus 2% of stressed service, weighted by ownership. A negative closing balance ends the scenario.
- **Weekly duel** starts from a separate public fixture. An invitation contains only a UTC week index and up to three decisions. The recipient's browser replays them using the same engine. Results are informal peer comparisons without a verified global ranking, account or automatic publication.
- **Legacy saves** can be copied from the same browser using the Play and City option. Operating wind and solar locations and capacity transfer into a new scenario. Hourly game balances, zoning and unrelated technologies remain in their original saves. The legacy real-time screens are still available via `play.html`.

### Market and site assumptions

`node finance/prepare-markets.mjs` generates the 29 illustrated markets. The Studio dispatch model runs a 10 MWp / 8 MW AC fixed PV design and a 2 MW turbine for each bundled NASA POWER typical year. The builder scales monthly MWh per MW AC linearly. Market, land and financing offers are simulated. One grid step adds 0.2 percentage points of line loss. Each served neighborhood can contract up to 660 MWh of open annual generation at 124% of the market reference price. New plants fund two months of scheduled service in the reserve. Roads and lines are abstract planning tiles. Cross-mode cash settlement uses the same monthly debt reserve and annual distribution tests as the Finance workbook. Interim liquidity is displayed separately and assumed available at zero cost in the career game.

## Read the demonstration

The downside combines a 20% merchant price decline, 10% less energy and 5% higher cash costs. Cash after debt is positive at $233,957.40. The aggregate DSCR of 1.057× hides a $239,138 funding need at Bergama and $62,628 of restricted cash at Konya. Çorum may distribute $410,467.40 at year-end. A sponsor with no opening cash needs funding before those receipts arrive.

- **Portfolio** applies annual coverage and distribution tests to each project separately. CFADS excludes reserve movements and equity. A missing DSCR indicates no debt. The heatmap counts negative after-debt cash flows at each price and generation combination with other shocks held constant.
- **Project details** show monthly payment timing. Free balances roll forward, the DSRA can only fund debt service, then assumed sponsor cash meets the deficit. Surpluses restore the reserve to the specified number of average months of stressed service. Any remaining reserve gap or failure of the annual distribution test blocks year-end transfers. The parent receives and funds its stated equity share.
- **Deal analysis** prices new contracts on previously open production. The minimum price is the unrounded break-even value in Excel and rounds upward to cents in the interface. Equity cures require explicit agreement terms. The illustrative CFADS credit is capped at the covenant gap, net of eligible support already paid. It has no automatic effect on distributions. Refinancing compares local fixed-rate annual annuities against a level continuation of current stressed debt service. Savings are discounted at year-end and fees deducted upfront.
- **Committee memo** exports an A4 PDF of the active portfolio scenario with up to five priority exposures. **Excel** exports linked inputs, tests, monthly cash and distribution schedules. **Offers · Excel** adds the selected project's separate bid, cure and loan calculations where applicable. Input amounts in the workbook are editable. Maintain valid shares, thresholds and positive terms when editing directly in Excel.
- **Privacy** — Finance runs locally in the tab. No autosave. Export a private JSON session before refreshing. The file contains original aliases and portfolio terms, excluding independent offer experiments. Masking replaces project names in reports. Country codes, amounts and other identifying attributes can still reveal a project. Keep downloads private.

This is a screening model. Validate contract-specific test periods, hedges, waivers, fees, cash sweeps, tax and working capital against the agreements and source data. No legal determination of default or dividend entitlement is made.

## Case data

[La Haute Borne](https://emresoykan.github.io/sebeke-oyun/?lang=en#fr) uses [ENGIE wind turbine data distributed through OpenOA](https://github.com/NatLabRockies/OpenOA/tree/develop/examples/data) under Licence Ouverte 2.0. Four 2015 series are clipped at 0 and 2,050 kW per turbine. Missing readings are treated as zero. A hypothetical 4 MW site limit applies to 10-minute intervals before monthly aggregation.

Madrid, Los Angeles, Dubai, Cape Town and Sydney use [NASA POWER](https://power.larc.nasa.gov/) hourly irradiance and temperature (CERES and MERRA-2) from the bundled typical year derived from 2013–2020. Wattlas Studio design A models fixed PV. These outputs are simulations. Commercial terms, debt and costs in all cases are illustrative. Regenerate `yield.json` from the repository root with `node finance/prepare-cases.mjs`.

## Release checks

Use Node 22 and the repository's installed Playwright Chromium. Run `npm test`, `npm run test:smoke`, then `npm run build -- --base=/sebeke-oyun/`. Serve the build with `npm run preview -- --base=/sebeke-oyun/ --port 4186 --strictPort`. In a second terminal run the following checks.

```sh
node finance/world-release.mjs http://localhost:4186/sebeke-oyun/ ../fin-qa/world
node finance/release.mjs http://localhost:4186/sebeke-oyun/ ../fin-qa/release
node investment/release.mjs http://localhost:4186/sebeke-oyun/ ../fin-qa/legacy
```

Finance is served at the root. The interval lab remains at `investment/` and the game at `play.html`. The original game and Studio query links redirect to the game entry point.
