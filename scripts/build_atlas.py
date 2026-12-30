"""Prepare projected-map source geometry from Natural Earth (public domain).
Run with python3 scripts/build_atlas.py [--src folder-with-geojson].
Uses only the standard library. No raster tiles or third party map keys.
"""
import argparse
import json
import struct
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"


def features(layer, folder):
    name = f"ne_50m_{layer}.geojson"
    with (folder / name).open() if folder else urlopen(NE + name, timeout=60) as src:
        yield from json.load(src)["features"]


def paths(layer, kind, folder):
    for f in features(layer, folder):
        g, info = f["geometry"], f["properties"]
        if info["featurecla"] == "Lake Centerline":
            continue
        parts = g["coordinates"]
        if not g["type"].startswith("Multi"):
            parts = [parts]
        for p in parts:
            for line in ([p] if kind == 2 else p):
                yield kind, info["scalerank"], line


def build(folder):
    # Land and lake rings use the even-odd fill rule. Replace the Türkiye
    # rectangle with the exact same 1:10m rings used by the simulation.
    tr = json.loads((ROOT / "src/data/coast-tr.json").read_text())
    records = [*paths("land", 0, folder), *paths("lakes", 1, folder),
               *paths("rivers_lake_centerlines", 2, folder)]
    for ring in tr["rings"]:
        records.append((3, 0, list(zip(ring[::2], ring[1::2]))))
    dest = ROOT / "public/data/atlas.bin"
    with dest.open("wb") as out:
        out.write(struct.pack("<4s4fI", b"WAT1", *tr["bb"], len(records)))
        for kind, rank, line in records:
            out.write(struct.pack("<BBI", kind, rank, len(line)))
            for x, y in line:
                out.write(struct.pack("<ii", round(x * 10000), round(y * 10000)))
    print(f"{len(records)} paths, {dest.stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", type=Path)
    build(parser.parse_args().src)
