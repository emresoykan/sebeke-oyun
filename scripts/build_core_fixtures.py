#!/usr/bin/env python3
"""Mühendislik çekirdeği için bağımsız referans değerleri üretir → scripts/fixtures/core.json
Kurulum: pip install pvlib pandapower numba numpy-financial windpowerlib NREL-PySAM
"""
import json, math, pathlib, warnings, itertools
import numpy as np, pandas as pd, pvlib, pandapower as pp, numpy_financial as npf, windpowerlib, PySAM, PySAM.Pvwattsv8 as pvw
warnings.filterwarnings("ignore")
R = pathlib.Path(__file__).resolve().parents[1]; rng = np.random.default_rng(7)
out = {"versions": {"pvlib": pvlib.__version__, "pandapower": pp.__version__, "numpy_financial": npf.__version__, "windpowerlib": getattr(windpowerlib, "__version__", "0.2"), "PySAM": PySAM.__version__}}
f = lambda x: round(float(np.ravel(x)[0]), 6)

# 1) güneş konumu ve ışınım zinciri
rows = []
for lat, lon in [(37.9, 32.42), (60.2, 25.0), (1.35, 103.8), (-33.9, 18.6), (64.1, -21.8), (40.7, -74.0)]:
    t = pd.DatetimeIndex(sorted(pd.Timestamp("2019-01-01", tz="UTC") + pd.Timedelta(minutes=int(m)) for m in rng.integers(0, 525600, 60)))
    s = pvlib.solarposition.get_solarposition(t, lat, lon, altitude=0, pressure=101325, temperature=12)
    for ts, r in zip(t, s.itertuples()):
        rows.append([int(ts.timestamp() * 1000), lat, lon, f(r.zenith), f(r.apparent_zenith), f(r.azimuth)])
out["sun"] = rows
poa = []
for _ in range(240):
    zen, azi, tilt, az, doy = rng.uniform(5, 86), rng.uniform(60, 300), rng.uniform(0, 60), rng.uniform(90, 270), int(rng.integers(1, 366))
    ext = float(pvlib.irradiance.get_extra_radiation(doy, method="spencer")); ghi = ext * math.cos(math.radians(zen)) * rng.uniform(.08, .78)
    e = pvlib.irradiance.erbs(ghi, zen, doy); dni, dhi = float(e["dni"]), float(e["dhi"]); am = float(pvlib.atmosphere.get_relative_airmass(zen))
    v = dict(inp=[f(x) for x in (ghi, zen, azi, tilt, az)] + [doy], dni=f(dni), dhi=f(dhi), aoi=f(pvlib.irradiance.aoi(tilt, az, zen, azi)))
    for m in ("isotropic", "haydavies", "perez"):
        q = pvlib.irradiance.get_total_irradiance(tilt, az, zen, azi, dni, ghi, dhi, dni_extra=ext, airmass=am, albedo=.2, model=m); v[m] = f(q["poa_global"])
    v["iam"] = f(pvlib.iam.physical(v["aoi"])); v["mask"] = f(pvlib.shading.sky_diffuse_passias(pvlib.shading.masking_angle_passias(tilt, .4))) if tilt > 1 else None
    v["shade"] = f(pvlib.shading.shaded_fraction1d(zen, azi, (az - 90) % 360, tilt, collector_width=.4, pitch=1.0)) if v["aoi"] < 90 else None
    tr = pvlib.tracking.singleaxis(zen, azi, 0, 180, 60, True, .4); v["trk"] = None if np.isnan(np.ravel(tr["tracker_theta"])[0]) else f(tr["tracker_theta"])
    v["tc"] = f(pvlib.temperature.faiman(800 * math.cos(math.radians(zen)), 20, 3)); poa.append(v)
out["poa"] = poa
out["inv"] = [[f(p), f(pvlib.inverter.pvwatts(p, 1 / .98, .98))] for p in np.linspace(.02, 1.4, 24)]

# 2) yıllık GES: NREL PVWatts V8, aynı hava dosyasıyla
ix = json.load(open(R / "public/data/wx/index.json"))["sites"]; ann = {}
def wx(id):
    a = np.fromfile(R / f"public/data/wx/{id}.bin", "<u2").reshape(5, 8760).astype(float); return a[0] / 10, a[1] / 10, a[2] / 10, a[3] / 100 - 80, a[4] / 100
for id in ("konya", "balikesir", "helsinki", "dubai", "berlin", "singapur"):
    s = ix[id]; ghi, dni, dhi, T, ws = wx(id); d = pd.date_range("2019-01-01", periods=8760, freq="h"); ann[id] = {}
    for name, trk, tilt in (("fixed", 0, 30), ("track", 3, 0)):
        m = pvw.default("PVWattsNone")
        m.SolarResource.solar_resource_data = dict(lat=s["lat"], lon=s["lon"], tz=s["tz"], elev=s["alt"], year=list(map(int, d.year)), month=list(map(int, d.month)), day=list(map(int, d.day)), hour=list(map(int, d.hour)), minute=[30] * 8760, dn=list(dni), df=list(dhi), gh=list(ghi), tdry=list(T), wspd=list(ws * (10 / 50) ** .14))
        sd = m.SystemDesign; sd.system_capacity = 1000; sd.dc_ac_ratio = 1.25; sd.tilt = tilt; sd.azimuth = 180; sd.array_type = trk; sd.gcr = .4; sd.inv_eff = 98; sd.losses = 10; sd.module_type = 0
        m.SolarResource.albedo = [.2] * 12; m.execute(0); ann[id][name] = dict(kwh=f(m.Outputs.ac_annual), poa=f(sum(m.Outputs.poa_monthly)))
out["pvwatts"] = ann

# 3) rüzgâr
out["wind"] = {"rho": [[a, t, f(101325 * (1 - 2.25577e-5 * a) ** 5.25588 / (287.05 * (t + 273.15)))] for a in (0, 500, 1200, 2500) for t in (-10, 15, 35)],
  "shear": [f(windpowerlib.wind_speed.hellman(pd.Series([v]), 50, h, hellman_exponent=.2).iloc[0]) for v in (4, 9) for h in (85, 120)]}
cw, cp = np.arange(0, 26, 1.0), np.array([0, 0, 0, .05, .17, .37, .67, 1.08, 1.6, 2.15, 2.65, 2.95, 3.0] + [3.0] * 13); vs, rh = rng.uniform(3, 24, 60), rng.uniform(.95, 1.3, 60)
dc = [float(windpowerlib.power_output.power_curve_density_correction(pd.Series([v]), pd.Series(cw), pd.Series(cp), pd.Series([r])).iloc[0]) for v, r in zip(vs, rh)]
out["wind"]["curve"] = dict(v=list(cw), p=list(map(float, cp)), pts=[[f(a), f(b), f(c)] for a, b, c in zip(vs, rh, dc)])

# 4) şebeke
def build(spec):
    n = pp.create_empty_network(sn_mva=100); ids = {}
    for b in spec["buses"]: ids[b["id"]] = pp.create_bus(n, b["kv"])
    for b in spec["buses"]:
        if b.get("slack"): pp.create_ext_grid(n, ids[b["id"]], vm_pu=b.get("v", 1))
        elif b.get("p") or b.get("q"): pp.create_sgen(n, ids[b["id"]], b.get("p", 0), b.get("q", 0))
    for r in spec["branches"]:
        if "line" in r:
            l = r["line"]; pp.create_line_from_parameters(n, ids[r["a"]], ids[r["b"]], r["km"], l["r"], l["x"], l["c"], l["ka"], name=r["id"], parallel=r.get("n", 1))
        else:
            t = r["trafo"]; pp.create_transformer_from_parameters(n, ids[r["a"]], ids[r["b"]], t["s"], t["hv"], t["lv"], vkr_percent=t["pk"] / 10 / t["s"], vk_percent=t["uk"], pfe_kw=t["pfe"], i0_percent=t["i0"], name=r["id"])
    res = {}
    for m in ("nr", "bfsw", "dc"):
        (pp.rundcpp(n, trafo_model="pi") if m == "dc" else pp.runpp(n, algorithm=m, trafo_model="pi", calculate_voltage_angles=False, tolerance_mva=1e-9, max_iteration=200))
        br = {**{n.line.name[i]: dict(p=f(n.res_line.p_from_mw[i]), loss=f(n.res_line.pl_mw[i]), load=f(n.res_line.loading_percent[i] / 100)) for i in n.line.index}, **{n.trafo.name[i]: dict(p=f(n.res_trafo.p_hv_mw[i]), loss=f(n.res_trafo.pl_mw[i]), load=f(n.res_trafo.loading_percent[i] / 100)) for i in n.trafo.index}}
        res[m] = dict(v={k: f(n.res_bus.vm_pu[i]) for k, i in ids.items()}, th={k: f(n.res_bus.va_degree[i]) for k, i in ids.items()}, br=br, slack=f(n.res_ext_grid.p_mw[0]))
    return res
LN = [dict(r=.337, x=.35, c=10, ka=.31), dict(r=.119, x=.32, c=11, ka=.645), dict(r=.122, x=.112, c=304, ka=.421)]; TR = [dict(s=1, hv=34.5, lv=.4, uk=6, pk=7.6, pfe=.69, i0=.25), dict(s=50, hv=154, lv=34.5, uk=16.2, pk=170, pfe=20, i0=.05)]
nets = []
for k in range(8):
    nb = 6 + 4 * k; buses = [dict(id="hv", kv=154, slack=True, v=1.02), dict(id="mv", kv=34.5, p=0, q=0)]; br = [dict(id="tp", a="hv", b="mv", trafo=TR[1])]
    for i in range(nb): 
        gen = rng.random() < .25; buses.append(dict(id=f"m{i}", kv=34.5, p=f(rng.uniform(.5, 3) if gen else -rng.uniform(.2, 1.4)), q=f(0 if gen else -rng.uniform(.05, .5)))); br.append(dict(id=f"l{i}", a="mv" if i == 0 or rng.random() < .15 else f"m{int(rng.integers(max(0, i - 4), i))}", b=f"m{i}", line=LN[int(rng.integers(0, 3))], km=f(rng.uniform(.3, 3))))
    for i in range(0, nb, 3): buses.append(dict(id=f"d{i}", kv=.4, p=-f(rng.uniform(.1, .7)), q=-f(rng.uniform(.02, .2)))); br.append(dict(id=f"t{i}", a=f"m{i}", b=f"d{i}", trafo=TR[0]))
    if k % 2: 
        for j in range(1 + k // 3): br.append(dict(id=f"x{j}", a=f"m{nb - 1 - j}", b=f"m{j + 1}", line=LN[1], km=2.0))
    spec = dict(buses=buses, branches=br)
    r = build(spec)
    nets.append(dict(spec=spec, meshed=bool(k % 2), ref=r))
out["nets"] = nets

# 5) finans
cfs = [[-1000.0] + [float(x) for x in rng.uniform(50, 250, int(rng.integers(8, 30)))] for _ in range(12)]
out["fin"] = dict(irr=[[c, f(npf.irr(c)), f(npf.npv(.08, c))] for c in cfs], pmt=[[p, r, n, f(-npf.pmt(r, n, p)), f(-npf.ipmt(r, 3, n, p)), f(-npf.ppmt(r, 3, n, p))] for p, r, n in [(1e6, .075, 12), (5e5, .1, 20), (2e7, .05, 15)]])
(R / "scripts/fixtures/core.json").write_text(json.dumps(out, separators=(",", ":")))
print({k: len(v) for k, v in out.items()}, out["versions"]); print(json.dumps(ann))
