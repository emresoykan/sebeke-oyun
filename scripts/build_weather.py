#!/usr/bin/env python3
"""Şehirlerin saatlik tipik meteorolojik yılı (TMY) ve dünyanın aylık iklim ızgarası.

Kaynak: NASA POWER (AWS Open Data, s3://nasa-power, kimlik gerekmez).
  Işınım  : CERES SYN1deg, 1°×1°, saatlik GHI, DNI, DHI (W/m²)
  Meteoroloji: MERRA-2, 0,5°×0,625°, saatlik T2M (°C), WS50M (m/s)
Yöntem: 2013-2020 arasındaki her ay için, günlük dağılımı uzun dönem dağılımına en yakın gerçek ay seçilir
(Finkelstein-Schafer; ağırlık GHI 0,50, DNI 0,25, rüzgâr 0,15, sıcaklık 0,10). Seçilen 12 gerçek ay birleştirilir.
Çıktı: public/data/wx/<id>.bin  5×8760 uint16 (GHI, DNI, DHI: W/m² ×10; T: (°C+80)×100; WS50: m/s ×100), yerel standart saat
       public/data/wx/index.json   konum, yıl seçimi, yıllar arası sapma
       public/data/wx/climate.bin  12 ay × 3 değişken × 68×180 (2°) uint8
Kullanım: pip install numpy numcodecs pillow && python3 scripts/build_weather.py
"""
import concurrent.futures as cf, datetime as dt, io, json, math, pathlib, sys, urllib.request
import numpy as np
from numcodecs import Blosc
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "public/data/wx"
S3 = "https://nasa-power.s3.us-west-2.amazonaws.com/"
SYN, MER = "syn1deg/temporal/power_syn1deg_%s_temporal_utc.zarr/", "merra2/temporal/power_merra2_%s_temporal_utc.zarr/"
Y0, Y1 = 2013, 2020
# kimlik: (ad, İngilizce ad, enlem, boylam, UTC farkı)
SITES = {
 "konya": ("Konya", "Konya", 37.90, 32.42, 3), "karapinar": ("Karapınar", "Karapınar", 37.72, 33.55, 3),
 "balikesir": ("Balıkesir", "Balıkesir", 39.62, 27.60, 3), "helsinki": ("Helsinki", "Helsinki", 60.22, 25.05, 2),
 "izmir": ("İzmir", "İzmir", 38.42, 27.14, 3), "istanbul": ("İstanbul", "Istanbul", 41.10, 28.90, 3),
 "antalya": ("Antalya", "Antalya", 36.95, 30.72, 3), "erzurum": ("Erzurum", "Erzurum", 39.90, 41.27, 3),
 "berlin": ("Berlin", "Berlin", 52.52, 13.40, 1), "amsterdam": ("Amsterdam", "Amsterdam", 52.40, 4.70, 1),
 "madrid": ("Madrid", "Madrid", 40.42, -3.70, 1), "oslo": ("Oslo", "Oslo", 59.95, 10.75, 1),
 "londra": ("Londra", "London", 51.50, -0.12, 0), "dubai": ("Dubai", "Dubai", 25.00, 55.35, 4),
 "kahire": ("Kahire", "Cairo", 30.05, 31.35, 2), "nairobi": ("Nairobi", "Nairobi", -1.28, 36.82, 3),
 "mumbai": ("Mumbai", "Mumbai", 19.10, 72.95, 5.5), "tokyo": ("Tokyo", "Tokyo", 35.68, 139.70, 9),
 "seul": ("Seul", "Seoul", 37.55, 127.00, 9), "pekin": ("Pekin", "Beijing", 39.90, 116.40, 8),
 "sidney": ("Sidney", "Sydney", -33.85, 151.05, 10), "losangeles": ("Los Angeles", "Los Angeles", 34.05, -118.20, -8),
 "newyork": ("New York", "New York", 40.75, -73.90, -5), "toronto": ("Toronto", "Toronto", 43.70, -79.40, -5),
 "saopaulo": ("São Paulo", "São Paulo", -23.55, -46.63, -3), "santiago": ("Santiago", "Santiago", -33.45, -70.65, -4),
 "capetown": ("Cape Town", "Cape Town", -33.90, 18.60, 2), "reykjavik": ("Reykjavik", "Reykjavik", 64.13, -21.80, 0),
 "singapur": ("Singapur", "Singapore", 1.35, 103.82, 8),
}

def get(path):
    for i in range(4):
        try:
            return urllib.request.urlopen(S3 + path, timeout=60).read()
        except Exception:
            if i == 3: raise

def chunk(store, var, idx, shape):
    raw = Blosc().decode(get(f"{store}{var}/{'.'.join(map(str, idx))}"))
    return np.frombuffer(raw, "<f4").reshape(shape) / 100 + 1000  # Zarr fixedscaleoffset süzgeci

T_SYN, T_MER = dt.datetime(2000, 12, 31), dt.datetime(1980, 12, 31)
def series(store, var, t0, lat_i, lon_i, ct, cy, cx, a, b):
    """[a, b) UTC saat aralığını, gerekirse birden çok zaman parçasından oku."""
    h0, h1 = int((a - t0).total_seconds() // 3600), int((b - t0).total_seconds() // 3600)
    parts = []
    for k in range(h0 // ct, (h1 - 1) // ct + 1):
        c = chunk(store, var, (k, lat_i // cy, lon_i // cx), (ct, cy, cx))[:, lat_i % cy, lon_i % cx]
        parts.append(c[max(0, h0 - k * ct):min(ct, h1 - k * ct)])
    v = np.concatenate(parts).astype(float)
    if np.isnan(v).any() or (v < -900).any():
        raise ValueError(f"{var}: eksik veri")
    return v

def fs(month, longterm):
    """Finkelstein-Schafer: iki birikimli dağılımın ortalama mutlak farkı."""
    s = np.sort(longterm)
    m = np.sort(month)
    return np.mean(np.abs(np.arange(1, len(m) + 1) / len(m) - np.searchsorted(s, m, "right") / len(s)))

def elevation(lat, lon, z=11):
    n = 2 ** z; x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    b = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{int(x)}/{int(y)}.png", timeout=40).read()
    r, g, bl = Image.open(io.BytesIO(b)).convert("RGB").getpixel((int(x % 1 * 256), int(y % 1 * 256)))
    return round(r * 256 + g + bl / 256 - 32768)

def build(id):
    name, en, lat, lon, tz = SITES[id]
    # Yarım saatlik dilimler tam saate yuvarlanır (Mumbai); index.json'da gerçek fark durur.
    off = math.floor(tz)
    a, b = dt.datetime(Y0, 1, 1) - dt.timedelta(hours=off), dt.datetime(Y1 + 1, 1, 1) - dt.timedelta(hours=off)
    i, j = int(math.floor(lat + 90)), int(math.floor(lon + 180))
    mi, mj = int(round((lat + 90) / 0.5)), int(round((lon + 180) / 0.625)) % 576
    v = {k: series(SYN % "hourly", n, T_SYN, i, j, 96000, 4, 4, a, b)
         for k, n in (("ghi", "ALLSKY_SFC_SW_DWN"), ("dni", "ALLSKY_SFC_SW_DNI"), ("dhi", "ALLSKY_SFC_SW_DIFF"))}
    v.update({k: series(MER % "hourly", n, T_MER, mi, mj, 70128, 5, 5, a, b) for k, n in (("t", "T2M"), ("ws", "WS50M"))})
    days = [dt.date(Y0, 1, 1) + dt.timedelta(days=k) for k in range(len(v["ghi"]) // 24)]
    ym = np.array([(d.year, d.month, d.day) for d in days])
    daily = {k: x.reshape(-1, 24).mean(1) for k, x in v.items()}
    w = {"ghi": .5, "dni": .25, "ws": .15, "t": .1}
    picks, out = [], {k: [] for k in v}
    for m in range(1, 13):
        lt = ym[:, 1] == m
        score = {y: sum(q * fs(daily[k][lt & (ym[:, 0] == y)], daily[k][lt]) for k, q in w.items()) for y in range(Y0, Y1 + 1)}
        y = min(score, key=score.get); picks.append(y)
        sel = np.where(lt & (ym[:, 0] == y) & ~((ym[:, 1] == 2) & (ym[:, 2] == 29)))[0]
        for k in v: out[k].append(v[k].reshape(-1, 24)[sel].ravel())
    out = {k: np.concatenate(x) for k, x in out.items()}
    assert all(len(x) == 8760 for x in out.values())
    enc = [np.clip(np.rint(out["ghi"] * 10), 0, 65535), np.clip(np.rint(out["dni"] * 10), 0, 65535),
           np.clip(np.rint(out["dhi"] * 10), 0, 65535), np.rint((out["t"] + 80) * 100), np.rint(out["ws"] * 100)]
    (OUT / f"{id}.bin").write_bytes(np.stack(enc).astype("<u2").tobytes())
    yr = lambda k: np.array([daily[k][ym[:, 0] == y].mean() for y in range(Y0, Y1 + 1)])
    g, s = yr("ghi"), yr("ws")
    return id, dict(n=name, en=en, lat=lat, lon=lon, tz=tz, alt=elevation(lat, lon), years=picks,
        ghi=round(float(out["ghi"].sum() / 1000)), ghiLT=round(float(g.mean() * 8.76)), ghiSd=round(float(g.std(ddof=1) / g.mean()), 4),
        ws=round(float(out["ws"].mean()), 2), wsLT=round(float(s.mean()), 2), wsSd=round(float(s.std(ddof=1) / s.mean()), 4), t=round(float(out["t"].mean()), 1))

def climate():
    """Aylık iklim: GHI (W/m², 1,6 adım), T2M (°C +70, 0,5 adım), WS50M (m/s, 0,08 adım); 2° hücre ortalaması, 60G-76K."""
    def grid(store, var, ny, nx, cy, cx):
        g = np.zeros((13, ny, nx))
        jobs = [(y, x) for y in range(0, -(-ny // cy)) for x in range(0, -(-nx // cx))]
        with cf.ThreadPoolExecutor(12) as ex:
            for (y, x), c in zip(jobs, ex.map(lambda q: chunk(store, var, (0, *q), (13, cy, cx)), jobs)):
                g[:, y * cy:(y + 1) * cy, x * cx:(x + 1) * cx] = c[:, :ny - y * cy, :nx - x * cx]
        return g[:12]
    z = json.loads(get(MER % "climatology" + ".zmetadata"))["metadata"]
    c = z["T2M/.zarray"]["chunks"]
    ghi = grid(SYN % "climatology", "ALLSKY_SFC_SW_DWN", 180, 360, 45, 45)
    t2, ws = (grid(MER % "climatology", v, 361, 576, c[1], c[2]) for v in ("T2M", "WS50M"))
    lat = np.arange(-59, 77, 2.0); lon = np.arange(-179, 181, 2.0)
    G = ghi[:, 30:166].reshape(12, 68, 2, 180, 2).mean((2, 4))
    pick = lambda g: g[:, np.rint((lat + 90) / 0.5).astype(int)][:, :, np.rint((lon + 180) / 0.625).astype(int) % 576]
    enc = [G / 1.6, (pick(t2) + 70) / 0.5, pick(ws) / 0.08]
    (OUT / "climate.bin").write_bytes(np.stack([np.clip(np.rint(e), 0, 255) for e in enc]).astype("u1").tobytes())
    print("climate", G.mean().round(1), pick(t2).mean().round(1), pick(ws).mean().round(2))

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    ids = sys.argv[1:] or list(SITES)
    idx = json.loads((OUT / "index.json").read_text())["sites"] if (OUT / "index.json").exists() else {}
    with cf.ThreadPoolExecutor(8) as ex:
        for id, r in ex.map(build, [i for i in ids if i != "climate"]):
            idx[id] = r; print(id, r)
    if not sys.argv[1:] or "climate" in ids: climate()
    (OUT / "index.json").write_text(json.dumps(dict(source="NASA POWER (CERES SYN1deg, MERRA-2)", period=f"{Y0}-{Y1}", method="TMY, Finkelstein-Schafer",
        sites={k: idx[k] for k in SITES if k in idx}), ensure_ascii=False, separators=(",", ":")))
