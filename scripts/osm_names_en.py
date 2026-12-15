#!/usr/bin/env python3
"""Mevcut santral verisine (public/data/plants/) OpenStreetMap'teki İngilizce adları ekler; veri yeniden üretilmez.

build_osm_plants.py adı iki dilli yazar ([Türkçe, İngilizce]); bu betik aynı sonucu tek dilli eski veriye kıta dosyalarını
yeniden indirmeden verir. Overpass'tan yalnızca name:en ya da name:tr etiketi olan power=plant nesnelerinin adı ve merkezi
sorgulanır (12 boylam dilimi; yalnızca sunucu sorguyu zaman aşımıyla reddederse dilim dörde bölünür). Ortak sunucu
GitHub Actions'tan çoğu zaman HTTP 502/504 döndürüyor (15.12.2026: dört istekten yaklaşık biri başarılı; yedek sunuculardan
geçerli yanıt gelmedi); bu yüzden yalnızca overpass-api.de, artan beklemeyle yeniden denenir. Süre bütçesi dolarsa alınan
dilimlerle devam edilir, eksik dilimler yazdırılır. Adlar build_osm_plants.py ile aynı kuralla hesaplanır; İngilizce adı
Türkçeden farklı olanlar ülke dosyalarındaki satırlara Türkçe adın birebir aynısı ve yakınlıkla (en çok 20 km, en yakını)
eşlenir. Yalnızca ad alanı değişir. GEM birleştirmesinin katılan ("f") ve çıkarılan ("x") satırları da güncellenir, böylece
merge_gem.py yeniden çalıştığında adlar korunur. world.json'daki satırlar da aynı kuralla güncellenir.

Kullanım: python3 scripts/osm_names_en.py public/data/plants [--save adlar.json.gz] [--load adlar.json.gz]
GitHub Actions'ta çalışır (osm-plants.yml, names_only); bu oturumun ağından Overpass'a erişilemiyor.
Veri: OpenStreetMap katkıcıları, ODbL 1.0.
"""
import argparse, gzip, json, os, sys, time, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_osm_plants import UA, km  # noqa: E402

URL = "https://overpass-api.de/api/interpreter"
BAND, MIN_STEP, MAX_KM = 30.0, 3.75, 20.0

def fetch(q, deadline, tries=12):
    """yanıt öğeleri; sunucu sorguyu zaman aşımıyla reddederse "split"; denemeler ya da süre biterse None.
    429/502/503/504 sunucu yoğunluğu: artan beklemeyle aynı sorgu yeniden denenir"""
    wait = 30
    for k in range(tries):
        try:
            req = urllib.request.Request(URL, data=urllib.parse.urlencode({"data": q}).encode(), headers=UA)
            with urllib.request.urlopen(req, timeout=600) as r: d = json.load(r)
            rem = d.get("remark", "")
            if "error" in rem.lower(): print(f"    {rem[:160]}"); return "split"
            return d["elements"]
        except urllib.error.HTTPError as e:
            print(f"    HTTP {e.code} (deneme {k + 1})")
            if e.code == 400: print(e.read().decode("utf-8", "replace")[:800]); raise
        except Exception as e:
            print(f"    {e} (deneme {k + 1})")
        if time.time() + wait > deadline: return None
        time.sleep(wait); wait = min(240, wait * 2)
    return None

def query(s, w, n, e):
    b = f"({s},{w},{n},{e})"
    return f'[out:json][timeout:240];(nwr["power"="plant"]["name:en"]{b};nwr["power"="plant"]["name:tr"]{b};);out tags center;'

def harvest(budget):
    """({(tür, kimlik): (enlem, boylam, Türkçe ad, İngilizce ad)}, alınamayan dilimler); budget dakika"""
    out, failed, i, deadline = {}, [], 0, time.time() + budget * 60
    stack = [(-90.0, float(x), 90.0, x + BAND) for x in range(-180, 180, int(BAND))][::-1]
    while stack:
        s, w, n, e = stack.pop(); i += 1
        if time.time() > deadline: failed.append((s, w, n, e)); print(f"  [{i}] {s},{w},{n},{e}: süre bitti"); continue
        r = fetch(query(s, w, n, e), deadline); time.sleep(5)
        if r is None: failed.append((s, w, n, e)); print(f"  [{i}] {s},{w},{n},{e}: BAŞARISIZ"); continue
        if r == "split":
            if n - s > MIN_STEP:
                hy, hx = (n - s) / 2, (e - w) / 2
                stack += [(s, w, s + hy, w + hx), (s, w + hx, s + hy, e), (s + hy, w, n, w + hx), (s + hy, w + hx, n, e)][::-1]
                print(f"  [{i}] {s},{w},{n},{e}: bölünüyor"); continue
            failed.append((s, w, n, e)); print(f"  [{i}] {s},{w},{n},{e}: BAŞARISIZ (bölünemiyor)"); continue
        for el in r:
            t = el.get("tags", {}); c = el.get("center") or el
            if "lat" not in c: continue
            # build_osm_plants.py process() ile aynı kural
            tr = (t.get("name:tr") or t.get("name") or t.get("name:en") or "").strip()[:80]
            en = (t.get("name:en") or t.get("name") or t.get("name:tr") or "").strip()[:80]
            out[(el["type"], el["id"])] = (c["lat"], c["lon"], tr, en)
        print(f"  [{i}] {s},{w},{n},{e}: {len(r)} öğe (toplam {len(out)})")
    return out, failed

def patch(rows, idx, st):
    """satır listesinde düz metin adı İngilizce karşılığı olanlarla [Türkçe, İngilizce] yapar (yerinde)"""
    for r in rows:
        if not isinstance(r, list) or len(r) < 6: continue
        x = r[-1] if isinstance(r[-1], dict) else None  # GEM bilgisi (ülke dosyasında 7., world.json'da 8. alan)
        if x and x.get("f"): patch(x["f"], idx, st)
        n = r[4]
        if not isinstance(n, str) or not n or n not in idx: continue
        best, bd = None, MAX_KM
        for la, lo, en in idx[n]:
            d = km((r[0], r[1]), (la, lo))
            if d <= bd: best, bd = en, d
        if best is None: st["far"] += 1; continue
        r[4] = [n, best]; st["rows"] += 1

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("out", help="public/data/plants")
    ap.add_argument("--save", help="sorgu sonucunu yaz (json.gz)")
    ap.add_argument("--load", help="sorgu yerine bu dosyayı oku (json.gz)")
    ap.add_argument("--budget", type=float, default=120, help="sorgu süre bütçesi (dk)"); a = ap.parse_args()
    if a.load:
        els = [tuple(v) for v in json.load(gzip.open(a.load, "rt", encoding="utf-8"))["elements"]]; failed = []
    else:
        t0 = time.time(); got, failed = harvest(a.budget); els = list(got.values())
        print(f"Overpass: {len(els)} öğe, {round(time.time() - t0)} sn; alınamayan dilim: {failed or 'yok'}")
    if a.save:
        with gzip.open(a.save, "wt", encoding="utf-8") as f: json.dump({"elements": els, "failed": failed}, f, ensure_ascii=False)
    if not els: print("Hiç öğe alınamadı; veri değiştirilmedi"); sys.exit(1)
    # eksik dilim varsa alınanlarla devam edilir (o dilimdeki satırların adı değişmez); eksikler yukarıda yazıldı
    idx = {}
    for la, lo, tr, en in els:
        if tr and en and en != tr: idx.setdefault(tr, []).append((la, lo, en))
    print(f"İngilizce adı Türkçeden farklı: {sum(len(v) for v in idx.values())} öğe, {len(idx)} ayrı ad")
    tot = {"rows": 0, "far": 0}; files = 0
    for fn in sorted(os.listdir(a.out)):
        if not fn.endswith(".json") or fn == "index.json": continue
        p = os.path.join(a.out, fn); raw = open(p, encoding="utf-8").read(); d = json.loads(raw)
        st = {"rows": 0, "far": 0}
        patch(d.get("p", []), idx, st); patch(d.get("x", []), idx, st)
        tot["rows"] += st["rows"]; tot["far"] += st["far"]
        if not st["rows"]: continue
        new = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
        if new != raw: open(p, "w", encoding="utf-8").write(new); files += 1
    print(f"Güncellenen: {tot['rows']} satır, {files} dosya; aynı adlı ama {MAX_KM:.0f} km'den uzak: {tot['far']}")

if __name__ == "__main__":
    main()
