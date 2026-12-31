#!/usr/bin/env python3
"""Şehir bölümlerinin gerçek yükseklik haritası.

Kaynak: Copernicus DEM GLO-30 (© DLR e.V. 2010-2014 ve © Airbus Defence and Space GmbH 2014-2018, COPERNICUS
kapsamında Avrupa Birliği ve ESA tarafından sağlanmıştır). Yüzey modelidir: ağaç ve bina yüksekliği içerebilir.
Çıktı: src/data/cityterrain.js  her bölüm için (N+1)×(N+1) köşe yüksekliği (dm, int16, base64; satır 0 = kuzey).
Kullanım: pip install numpy tifffile imagecodecs pillow && python3 scripts/build_cityterrain.py [--preview DIZIN]
"""
import base64, io, json, math, pathlib, sys, tempfile, urllib.request
import numpy as np, tifffile

N, CELL = 28, 100
AREAS = {"konya": (37.960, 32.456), "balikesir": (40.390, 27.876), "helsinki": (60.243, 25.185), "izmir": (38.310, 26.348), "istanbul": (41.280, 28.828)}
CACHE = pathlib.Path(tempfile.gettempdir()) / "wattlas-dem"
tiles = {}
def tile(la, lo):
    if (la, lo) not in tiles:
        n = f"Copernicus_DSM_COG_10_{'N' if la >= 0 else 'S'}{abs(la):02d}_00_{'E' if lo >= 0 else 'W'}{abs(lo):03d}_00_DEM"
        CACHE.mkdir(exist_ok=True); f = CACHE / (n + ".tif")
        if not f.exists():
            f.write_bytes(urllib.request.urlopen(f"https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif", timeout=90).read())
        tiles[(la, lo)] = tifffile.imread(f)
    return tiles[(la, lo)]
def height(lat, lon):
    la, lo = math.floor(lat), math.floor(lon); a = tile(la, lo); H, W = a.shape
    y = min(H - 1.001, max(0, (la + 1 - lat) * H - .5)); x = min(W - 1.001, max(0, (lon - lo) * W - .5))
    y0, x0 = int(y), int(x); fy, fx = y - y0, x - x0
    return float((a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy)
def area(lat, lon, n=N, sub=3):
    """100 m köşe = çevresindeki 3×3 örneğin ortancası (bina ve ağaç sivrilerini yumuşatır)."""
    m = 111320; k = m * math.cos(math.radians(lat)); h = n * CELL / 2; o = [(i - (sub - 1) / 2) * CELL / sub for i in range(sub)]
    return np.array([[np.median([height(lat + (h - r * CELL + dy) / m, lon + (c * CELL - h + dx) / k) for dy in o for dx in o]) for c in range(n + 1)] for r in range(n + 1)])
if __name__ == "__main__":
    out = {}
    for id, (lat, lon) in AREAS.items():
        a = area(lat, lon); out[id] = dict(lat=lat, lon=lon, h=base64.b64encode(np.rint(a * 10).astype("<i2").tobytes()).decode())
        print(id, "min %.1f max %.1f ort %.1f" % (a.min(), a.max(), a.mean()), "deniz %%%.0f" % (100 * (a <= 0.3).mean()))
        if "--preview" in sys.argv:
            from PIL import Image
            p = pathlib.Path(sys.argv[sys.argv.index("--preview") + 1]); s = (a - a.min()) / max(1, np.ptp(a)) * 200 + 55; s[a <= .3] = 0
            Image.fromarray(s.astype("u1")).resize((290, 290), 0).save(p / f"dem_{id}.png")
    (pathlib.Path(__file__).resolve().parents[1] / "src/data/cityterrain.js").write_text(
        "// Üretildi: scripts/build_cityterrain.py — elle düzenlemeyin. Kaynak: Copernicus DEM GLO-30, birim dm.\n"
        f"export const N={N},CELL={CELL};\nexport const TERRAIN={json.dumps(out,separators=(',',':'))};\n")
