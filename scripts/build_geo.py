"""Natural Earth verisinden oyunun harita verisini üretir (src/data/*.json).

Kaynak: Natural Earth (kamu malı), https://www.naturalearthdata.com
Kullanım:  python3 scripts/build_geo.py            # indirir ve üretir
           python3 scripts/build_geo.py --src DIR  # önceden indirilmiş GeoJSON klasörü
"""
import argparse, json, math, os, re, unicodedata, urllib.request

NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
FILES = ["ne_50m_admin_0_countries", "ne_50m_admin_0_boundary_lines_land", "ne_50m_populated_places", "ne_10m_populated_places", "ne_50m_geography_regions_polys", "ne_50m_coastline", "ne_50m_admin_1_states_provinces"]
DETAIL_COUNTRIES = {"TUR"}  # bu ülkelerde il merkezleri için 10m şehir katmanı eklenir
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "data")

# --- Yer arama için başka adlar (İngilizce ve yerel): Natural Earth NAME_EN ve NAME alanlarından, Türkçe addan farklıysa ---
# Eşleştirme src/ui/search.js'teki gibi Türkçe karakter ve büyük/küçük harf duyarsız; "|" ile ayrılmış tek metin olarak yazılır.
fold = lambda s: re.sub("[̀-ͯ]", "", unicodedata.normalize("NFD", s.replace("I", "ı").replace("İ", "i").lower())).replace("ı", "i")
# Alınmayanlar: kısaltmalar ("St.  Paul", "Dem. Rep. Congo"), Türkçe adın başı olanlar (baştan eşleşme zaten bulur) ve BAD.
def alias(n, *names, a3=None):
    out, seen = [], {fold(n)}
    for v in names:
        v = " ".join((v or "").replace("’", "'").split())
        if not v or "." in v or (a3, v) in BAD or fold(v) in seen or fold(n).startswith(fold(v)): continue
        seen.add(fold(v)); out.append(v)
    return "|".join(out) or None
# Natural Earth'te başka bir yerin adı (Wikidata eşleştirme hatası: Oujda için "Taza", Maradi için "Niamey" …) ya da yazım hatası olan
# şehir adları: alınmaz
BAD = {("MAR", "Taza"), ("IND", "Pochinki"), ("SDN", "Karma"), ("MEX", "Juarez"), ("MEX", "Ciudad Madero Tamaulipas"), ("NER", "Niamey"),
       ("CHN", "Shenyeng"),
       ("CHN", "Baicheng")}

# --- İngilizce arayüzde görünen şehir adı (cities.json satırında dizin 8; yalnızca Türkçe addan farklıysa yazılır) ---
# Yalnızca şehrin gerçekten Türkçe bir adı (exonym) varsa farklıdır. NAME_TR yoksa ya da Türkçe harf farkı dışında NAME ile aynıysa
# (Kırşehir/Kirsehir) Türkçe adın kendisi; farklıysa (Münih/Munich, Meksiko/Mexico City, Budapeşte/Budapest) NAME_EN, o
# kullanılamazsa NAME, o da kullanılamazsa Türkçe ad. Başka adlardaki (dizin 7) ilk ad bunun için kullanılmaz: arama için üretilir,
# Wikidata eşleştirme hataları içerir (Jinxi için "Lianshan") ve Türkçe adın başı olan İngilizce adı (Milano → Milan) içermez.
# Kullanılamayanlar: kısaltmalar ("St.  Paul"), BAD ve EN_BAD. NAME_EN, NAME'in kesilmiş hâliyse NAME alınır ("Troll" / "Troll
# Station"). Çin'de NAME_EN çoğunlukla Wikidata'daki idari birimin adıdır; " City" / " County" eki atılır ("Kashgar City" → Kashgar).
# EN_BAD: görünen ad olarak alınmayan, aramada başka ad olarak kalan NAME_EN (Kumul/Hami için "Yizhou": merkez ilçesinin adı)
EN_BAD = {("CHN", "Yizhou")}
# Türkçe şehir adı düzeltmeleri. TR_FIX: Wikidata eşleme hatasıyla başka bir yerin adını taşıyan satırlar, (ülke, NAME, NAME_TR) ->
# (Türkçe ad, İngilizce ad). 23,9°K 106,6°D Guangxi'deki Baise (NE NAME "Bose", eski yazımı); NAME_TR/NAME_EN "Baicheng" Jilin'deki
# başka bir şehrin adı. 31,3°K 120,6°D Jiangsu'daki Suzhou; NAME_TR "Wuzhong" onun bir ilçesi. Rumence ș/Ș (U+0219/U+0218) yerine
# Türkçe ş/Ş (Bükreş, Yaş). Eski kayıtlardaki adlar src/state.js'te taşınır (CITY_RENAME).
TR_FIX = {("CHN", "Bose", "Baicheng"): ("Baise", "Baise"), ("CHN", "Suzhou", "Wuzhong"): ("Suzhou", "Suzhou")}
def tr_name(p):
    fx = TR_FIX.get((p["ADM0_A3"], p["NAME"], p.get("NAME_TR")))
    return fx[0] if fx else (p.get("NAME_TR") or p["NAME"]).replace("ș", "ş").replace("Ș", "Ş")
def city_en(p, n, a3):
    fx = TR_FIX.get((a3, p["NAME"], p.get("NAME_TR")))
    if fx: return fx[1]
    tr, name = p.get("NAME_TR"), p["NAME"]
    if not tr or fold(tr) == fold(name): return n
    norm = lambda v: " ".join((v or "").replace("’", "'").split())
    ok = lambda v: v and "." not in v and (a3, v) not in BAD and (a3, v) not in EN_BAD
    en, name = norm(p.get("NAME_EN")), norm(name)
    if ok(en) and ok(name) and fold(name).startswith(fold(en) + " "): en = name
    for v in (en, name):
        if ok(v): return re.sub(" (City|County)$", "", v) if a3 == "CHN" else v
    return n
# şehir satırının sonu: başka adlar (dizin 7) ve İngilizce ad (dizin 8; başka ad yoksa dizin 7 null)
def city_row(c, al, en): return c + [al, en] if en != c[0] else c + [al] if al else c
# 1. düzey bölgelerde Natural Earth'teki hatalı ya da eksik adların düzeltmesi: (ülke, NAME) -> (Türkçe ad, İngilizce ad)
A1_FIX = {("RUS", "Altay"): ("Altay Krayı", "Altai Krai"),            # NE Altay Krayı'nı da "Altai Republic" diye adlandırıyor
          ("RUS", "Yevrey"): (None, "Jewish Autonomous Oblast"),       # NE: "Jewish"
          ("RUS", "Leningrad"): ("Leningrad Oblastı", None),            # NE: "Leningrad eyaleti" (diğerleri "… Oblastı")
          ("BRA", "Distrito Federal"): (None, "Federal District")}     # NE: "Federal"

# İngilizce arayüzde görünen ülke adı (country-labels.json "en"): Natural Earth NAME_EN; Türkiye resmî İngilizce adıyla.
# countries.json'daki "en" yalnızca arama için başka adlardır (Türkçe adla aynı ya da onun başı olan ad alınmaz: İtalya, İran).
EN_NAME = {"TUR": "Türkiye"}

# --- Ülke -> oyun piyasası (REG kodları, src/config.js) ---
def market(p):
    a3, cont, sub = p["ADM0_A3"], p["CONTINENT"], p["SUBREGION"]
    if a3 == "TUR": return "T"
    if a3 in ("ATA", "ATF", "HMD", "SGS"): return "X"
    if a3 == "GRL": return "G"
    if a3 in ("RUS",): return "A"          # eski haritada Rusya'nın büyük kısmı Asya piyasasındaydı
    if a3 in ("CYP",): return "E"
    if a3 in ("IRN",): return "M"
    # Avrupa'nın ayrı piyasaları (src/config.js REG): İberya (11.11.2026); Fransa, İtalya, İskandinavya (12.11.2026)
    if a3 in ("ESP", "PRT"): return "I"
    if a3 in ("FRA", "MCO"): return "R"
    if a3 in ("ITA", "SMR", "MLT"): return "L"
    if a3 in ("NOR", "SWE", "FIN", "ISL", "FRO", "ALD"): return "K"
    if cont == "Europe": return "E"
    if cont == "North America": return "N"
    if cont == "South America": return "S"
    if cont == "Africa": return "F"
    if cont == "Oceania": return "O"
    if sub == "Western Asia": return "M"
    if cont == "Asia": return "A"
    lon = p["LABEL_X"]                     # açık okyanustaki ada devletleri
    return "A" if lon > 60 else "F"

# --- Arazi: Natural Earth bölge poligonları ---
MOUNTAIN_EXTRA = {"PLATEAU OF TIBET", "ALTIPLANO"}
FOREST = {"AMAZON BASIN", "CONGO BASIN", "GUIANA SHIELD", "WESTERN SIBERIAN PLAIN", "CENTRAL SIBERIAN PLATEAU", "LES LAURENTIDES"}
# Natural Earth 50m'de olmayan Türkiye dağları (elle, yaklaşık çizim; oyun dengesi için)
HAND_MOUNTAINS = {
    "Toros Dağları": [[29.3,36.4],[30.6,36.3],[31.8,36.7],[33.2,36.4],[34.6,36.9],[35.8,37.3],[37.2,37.6],[38.8,38.0],[40.2,38.2],[40.4,38.9],[38.9,38.8],[37.3,38.4],[35.7,38.0],[34.3,37.6],[32.9,37.3],[31.6,37.5],[30.4,37.3],[29.3,37.0],[29.3,36.4]],
    "Doğu Anadolu": [[38.6,38.6],[40.5,38.3],[42.4,38.2],[44.3,38.4],[44.6,39.4],[43.6,40.9],[42.0,41.1],[40.3,40.5],[38.6,39.7],[38.6,38.6]],
}

def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dx, dy = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dy)
    best, idx = -1, 0
    for i in range(1, len(pts)-1):
        p = pts[i]
        d = abs(dy*(p[0]-a[0]) - dx*(p[1]-a[1]))/L if L else math.hypot(p[0]-a[0], p[1]-a[1])
        if d > best: best, idx = d, i
    if best <= eps: return [a, b]
    return rdp(pts[:idx+1], eps)[:-1] + rdp(pts[idx:], eps)

def ring(r, eps, nd):
    r = rdp(r, eps)
    out = []
    for x, y in r:
        q = [round(x, nd), round(y, nd)]
        if not out or out[-1] != q: out.append(q)
    return out if len(out) >= 4 else None

def polys(geom, eps, nd):
    ps = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    res = []
    for p in ps:
        rings = [ring(r, eps, nd) for r in p]
        if rings[0]: res.append([r for r in rings if r])
    return res

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--src", default=None); a = ap.parse_args()
    def load(name):
        if a.src: return json.load(open(os.path.join(a.src, name + ".geojson"), encoding="utf-8"))
        with urllib.request.urlopen(NE + name + ".geojson") as r: return json.load(r)
    os.makedirs(OUT, exist_ok=True)

    cfc = load("ne_50m_admin_0_countries")
    countries, labels = [], []
    for f in cfc["features"]:
        p = f["properties"]; m = market(p)
        name = p.get("NAME_TR") or p["NAME"]
        ps = polys(f["geometry"], 0.02, 2)
        if not ps: continue
        props = {"a3": p["ADM0_A3"], "n": name, "m": m}; al = alias(name, p["NAME_EN"], p["NAME"], p["NAME_LONG"], p["ADMIN"])
        if al: props["en"] = al
        countries.append({"type": "Feature", "properties": props, "geometry": {"type": "MultiPolygon", "coordinates": ps}})
        labels.append({"type": "Feature", "properties": {"n": name, "en": EN_NAME.get(p["ADM0_A3"], p["NAME_EN"]), "mz": round(max(0, p["MIN_LABEL"] - 1.5), 1), "r": p["LABELRANK"]},
                       "geometry": {"type": "Point", "coordinates": [round(p["LABEL_X"], 2), round(p["LABEL_Y"], 2)]}})

    # şehir: [ad, ülke, enlem, boylam, nüfus, en küçük yakınlık, başkent, (başka adlar), (İngilizce ad)]
    pfc = load("ne_50m_populated_places")
    cities = []
    for f in pfc["features"]:
        p = f["properties"]; lon, lat = f["geometry"]["coordinates"]; n = tr_name(p)
        c = [n, p["ADM0_A3"], round(lat, 3), round(lon, 3), int(p["POP_MAX"] or 0),
             round(max(0, p["MIN_ZOOM"] - 2), 1), 1 if p["FEATURECLA"].startswith("Admin-0 capital") else 0]
        al = alias(n, p.get("NAME_EN"), p["NAME"], a3=p["ADM0_A3"])
        cities.append(city_row(c, al, city_en(p, n, p["ADM0_A3"])))
    have = {(c[1], c[0]) for c in cities}
    for f in load("ne_10m_populated_places")["features"]:
        p = f["properties"]; lon, lat = f["geometry"]["coordinates"]; n = tr_name(p)
        if p["ADM0_A3"] not in DETAIL_COUNTRIES or (p["ADM0_A3"], n) in have: continue
        have.add((p["ADM0_A3"], n))
        c = [n, p["ADM0_A3"], round(lat, 3), round(lon, 3), int(p["POP_MAX"] or 0), round(max(0, p["MIN_ZOOM"] - 2), 1), 0]
        al = alias(n, p.get("NAME_EN"), p["NAME"], a3=p["ADM0_A3"])
        cities.append(city_row(c, al, city_en(p, n, p["ADM0_A3"])))
    cities.sort(key=lambda c: -c[4])

    # 1. düzey yönetim bölgeleri (eyalet, il, oblast): Natural Earth 50m'de yalnızca büyük ülkeler var (ABD, Kanada, Avustralya,
    # Brezilya, Rusya, Çin, Hindistan, Endonezya, Güney Afrika). [Türkçe ad, ülke, enlem, boylam, yakınlık, (başka adlar)]
    # Yakınlık en büyük kara parçasının kutusundan (ülkelerdeki gibi). Şehirle aynı adlı şehir-bölgeler (Moskova, Pekin, Delhi,
    # Washington DC …) şehir olarak zaten var, alınmaz. Rusya ve Çin'de NAME kısaltılmış/bozuk olduğundan ("Nizhegorod",
    # "Inner Mongol") yalnızca İngilizce ad eklenir.
    ccity = {(c[1], fold(c[0])) for c in cities}
    admin1 = []
    for f in load("ne_50m_admin_1_states_provinces")["features"]:
        p = f["properties"]; a3 = p["adm0_a3"]; tr, en = A1_FIX.get((a3, p["name"]), (None, None))
        en = en or p["name_en"] or p["name"]; tr = tr or p.get("name_tr") or en
        if a3 == "RUS" and p["type_en"] == "Region" and not en.endswith(("Oblast", "Krai")): en += " Oblast"   # NE: "Tomsk"
        if (a3, fold(tr)) in ccity and p["type_en"] not in ("State", "Province"): continue
        g = f["geometry"]; ps = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        bbs = [(min(x for x, y in q[0]), min(y for x, y in q[0]), max(x for x, y in q[0]), max(y for x, y in q[0])) for q in ps]
        b = max(bbs, key=lambda b: (b[2] - b[0]) * (b[3] - b[1])); span = max(b[2] - b[0], b[3] - b[1])
        zoom = round(max(3.5, min(8, math.log2(360 / max(span, 0.5)) + 0.4)), 1)
        lon, lat = p["longitude"], p["latitude"]
        if not (b[0] - 1 <= lon <= b[2] + 1 and b[1] - 1 <= lat <= b[3] + 1): zoom = 6   # geometrisi bozuk (NE 50m Karelya)
        al = alias(tr, en, None if a3 in ("RUS", "CHN") else p["name"])
        r = [tr, a3, round(lat, 2), round(lon, 2), zoom]
        admin1.append(r + [al] if al else r)
    admin1.sort(key=lambda r: (r[1], r[0]))

    gfc = load("ne_50m_geography_regions_polys")
    terrain = []
    for f in gfc["features"]:
        p = f["properties"]; n, c = p["NAME"], p["FEATURECLA"]
        t = "m" if (c == "Range/mtn" or n in MOUNTAIN_EXTRA) else "d" if (c == "Desert" and n != "PUNJAB") else "f" if n in FOREST else None
        if not t: continue
        ps = polys(f["geometry"], 0.05, 2)
        if ps: terrain.append({"t": t, "n": n, "p": ps})
    for n, r in HAND_MOUNTAINS.items(): terrain.append({"t": "m", "n": n, "p": [[r]]})

    coast = []
    for f in load("ne_50m_coastline")["features"]:
        g = f["geometry"]; ls = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
        for l in ls:
            l = rdp(l, 0.05); l = [[round(x, 2), round(y, 2)] for x, y in l]
            if len(l) >= 2: coast.append(l)

    # haritada çizilecek kara sınırları (kıyı çizgileri hariç; kıyılar uydu görüntüsünde zaten görünür)
    borders = []
    for f in load("ne_50m_admin_0_boundary_lines_land")["features"]:
        g = f["geometry"]; ls = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
        for l in ls:
            l = rdp(l, 0.02); l = [[round(x, 2), round(y, 2)] for x, y in l]
            if len(l) >= 2: borders.append(l)

    w = lambda name, obj: json.dump(obj, open(os.path.join(OUT, name), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    w("countries.json", {"type": "FeatureCollection", "features": countries})
    w("country-labels.json", {"type": "FeatureCollection", "features": labels})
    w("cities.json", cities)
    w("admin1.json", admin1)
    w("terrain.json", terrain)
    w("coast.json", coast)
    w("borders.json", borders)
    for n in ("countries", "country-labels", "cities", "admin1", "terrain", "coast", "borders"):
        print(n, os.path.getsize(os.path.join(OUT, n + ".json")) // 1024, "KB")

if __name__ == "__main__": main()
