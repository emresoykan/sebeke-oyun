# La Haute Borne

Source: [ENGIE La Haute Borne, 2014–2015 SCADA, via OpenOA](https://github.com/NatLabRockies/OpenOA/tree/develop/examples/data), updated 2019-10-09, [Licence Ouverte / Open Licence 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). The original archive `la_haute_borne.zip` has SHA-256 `be5ea66a3355286e491f5618250dc83e85252a8cb337748d7ba19edc50df6138`.

The two derived files store one unsigned little-endian 32-bit integer per 10-minute interval starting at 00:00 UTC on January 1. Divide by 10,000,000 to get aggregate MW, then by 6 for MWh. Wattlas uses a historical gross positive generation proxy. No claims about actual grid constraints, sales, expenses, borrowing, lender compliance or endorsement by ENGIE are intended.

To reproduce, unzip `la-haute-borne-data-2014-2015.csv` and run the following using pandas and NumPy.

```python
import pandas as pd
import numpy as np
data = pd.read_csv("la-haute-borne-data-2014-2015.csv")
data["time"] = pd.to_datetime(data.Date_time, utc=True)
profiles = data.pivot_table(index="time", columns="Wind_turbine_name", values="P_avg", aggfunc="mean")
for year in (2014, 2015):
    series = profiles.reindex(pd.date_range(str(year), periods=52560, freq="10min", tz="UTC"))
    gross = series.clip(0, 2050).fillna(0).sum(axis=1) / 1000
    np.rint(gross.round(11).to_numpy() * 1e7).astype("<u4").tofile(f"wind-{year}.bin")
```

Of 420,480 input rows there are 48 repeated turbine/timestamp pairs beyond the first. There are 519 missing turbine observations in 2014 and 2,098 in 2015 after alignment. The power treatment clips negative consumption and 68 readings above nameplate in 2015. Interval-start timing and filling missing values with zero are assumptions. The example deliberately places annual debt payments close to break-even to demonstrate the effect of interval choice. The contract and meter determine which interval applies.
