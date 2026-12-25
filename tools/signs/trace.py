#!/usr/bin/env python3
"""Obtažení symbolů dopravních značek do SVG cest: tools/signs/symbols.json -> learn/signs-symbols.js

  python3 tools/signs/trace.py [--commons SLOŽKA] [id …]

Potřebuje potrace, ffmpeg (nebo pillow s AVIF), numpy a pillow. Symboly značek jsou součást přílohy vyhlášky
č. 294/2015 Sb. (úřední dílo, § 3 autorského zákona). Zdroj "media:Q_W_2033" je obrázek značky v media/,
"commons:Název.svg" soubor z Wikimedia Commons (public domain) stažený jako PNG do SLOŽKY; když chybí,
zůstane symbol, který už v learn/signs-symbols.js je.

symbols.json: {"id": {"src": …, "frame": "tri|ring|blue|sq|…", "ink": "black|white|grey|red",
               "clip"/"cut": oblasti v jednotkách značky 0–100, "foot": odříznutá patička obrázku,
               "fit": obrys předlohy bez lemu v jednotkách značky, "blur", "alpha", "opt", "turd"}}
Souřadnice se převedou do rámečku learn/signs-lib.js (vnější rozměr značky = 1–99, trojúhelník 6,5–93), takže
poloha i velikost symbolu odpovídají předloze. Výstup: id: [d, střed x, střed y, velikost]; d je vystředěná na 0
a delší strana má 1000 jednotek.
"""
import argparse, json, os, re, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UP = 2000  # px na výšku/šířku značky při obtahování
# vnější obrys značky v jednotkách: x0, y0, x1, y1 a tvar vnitřní plochy (kde se symbol hledá)
FRAMES = {"tri": (1, 6.5, 99, 93), "ring": (1, 1, 99, 99), "sq": (3, 3, 97, 97), "portrait": (18, 2, 82, 98), "full": (0, 0, 100, 100)}


def inner(frame, X, Y):
    if frame == "tri":   # vnitřní bílý trojúhelník (vepsaná kružnice r = 18,4 kolem 50; 62,27), o chlup menší
        r = 18.1
        return (Y < 62.27 + r) & ((62.27 - Y) * .5 + abs(X - 50) * .8660 < r)
    if frame == "ring":
        return (X - 50) ** 2 + (Y - 50) ** 2 < 34.0 ** 2
    if frame == "blue":
        return (X - 50) ** 2 + (Y - 50) ** 2 < 46.0 ** 2
    if frame == "sq":
        return (abs(X - 50) < 41) & (abs(Y - 50) < 41)
    if frame == "portrait":
        return (abs(X - 50) < 27) & (abs(Y - 50) < 43)
    return X > -1


def load(j):
    im = Image.open(j["src"]).convert("RGBA")
    bg = Image.new("RGBA", im.size, "white"); bg.alpha_composite(im)
    im = bg.convert("RGB")
    if j.get("foot"): im = im.crop((0, 0, im.width, round(im.height * (1 - j["foot"]))))  # patička s textem pod značkou
    a = np.asarray(im).astype(int)
    if j.get("bbox"): x0, y0, x1, y1 = j["bbox"]
    else:
        m = a.min(axis=2) < j.get("edge", 160)
        ys, xs = np.where(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    f = j.get("fit") or FRAMES["ring" if j["frame"] == "blue" else j["frame"]]
    k = UP / 100
    w, h = round((f[2] - f[0]) * k), round((f[3] - f[1]) * k)
    im = im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)
    if j.get("blur"): im = im.filter(ImageFilter.GaussianBlur(j["blur"] * k))
    return np.asarray(im).astype(float), f


def trace(j, tmp):
    a, f = load(j)
    k = UP / 100
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W) / k + f[0], np.arange(H) / k + f[1])
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    ink = j.get("ink", "black")
    t = j.get("t", 128)
    if ink == "black": m = np.maximum(np.maximum(r, g), b) < t
    elif ink == "white": m = np.minimum(np.minimum(r, g), b) > t
    elif ink == "grey": m = (np.maximum(np.maximum(r, g), b) < 215) & (np.minimum(np.minimum(r, g), b) > 120)
    else: m = (r > 150) & (g < 110) & (b < 110)
    m &= inner(j.get("inner", j["frame"]), X, Y)
    c = j.get("clip")
    if c: m &= (X >= c[0]) & (X <= c[2]) & (Y >= c[1]) & (Y <= c[3])
    for c in j.get("cut", []): m &= ~((X >= c[0]) & (X <= c[2]) & (Y >= c[1]) & (Y <= c[3]))
    p = os.path.join(tmp, j["id"])
    Image.fromarray((~m).astype("uint8") * 255).convert("1").save(p + ".pbm")
    subprocess.run(["potrace", "-b", "svg", "--flat", "-t", str(j.get("turd", 400)), "-a", str(j.get("alpha", 1.0)), "-O", str(j.get("opt", 1.2)), "-u", "1", p + ".pbm", "-o", p + ".svg"], check=True)
    d = " ".join(re.findall(r'<path[^>]* d="([^"]+)"', open(p + ".svg").read()))
    # potrace: souřadnice v px, osa y nahoru od spodního okraje
    segs, cur, start = [], (0, 0), (0, 0)
    for cmd, body in re.findall(r"([MmLlCcHhVvZz])([^MmLlCcHhVvZz]*)", d):
        n = [float(v) for v in re.findall(r"-?\d*\.?\d+", body)]
        if cmd in "Zz": segs.append(("Z",)); cur = start; continue
        i = 0
        st = 6 if cmd in "Cc" else 2
        while i < len(n):
            q = [(n[i + z], n[i + z + 1]) for z in range(0, st, 2)]
            if cmd.islower(): q = [(x + cur[0], y + cur[1]) for x, y in q]
            cur = q[-1]
            if cmd in "Mm" and i == 0: start = cur; segs.append(("M", *q))
            else: segs.append(("C" if st == 6 else "L", *q))
            i += st
    def S(p): return (p[0] / k + f[0], (H - p[1]) / k + f[1])
    segs = [(s[0], *[S(q) for q in s[1:]]) for s in segs]
    on = [s[-1] for s in segs if len(s) > 1]
    xs, ys = [p[0] for p in on], [p[1] for p in on]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    size = max(max(xs) - min(xs), max(ys) - min(ys))
    q = lambda p: (round((p[0] - cx) / size * 1000), round((p[1] - cy) / size * 1000))
    out, cur, last = [], (0, 0), ""
    for s in segs:
        if s[0] == "Z": out.append("z"); last = "z"; cur = start; continue
        pts = [q(p) for p in s[1:]]
        if s[0] == "M": start = pts[0]; txt = "M%d %d" % pts[0]; last = "M"
        else:
            c = s[0].lower()
            rel = [(p[0] - cur[0], p[1] - cur[1]) for p in pts]
            if c == "l" and rel[0] == (0, 0): continue
            body = ""
            for v in [v for p in rel for v in p]: body += ("" if v < 0 or not body else " ") + str(v)
            txt = (c if last != c else ("" if body[0] == "-" else " ")) + body
            last = c
        out.append(txt); cur = pts[-1]
    return j["id"], ["".join(out), round(cx, 2), round(cy, 2), round(size, 2)]


def source(src, commons, tmp):
    kind, name = src.split(":", 1)
    if kind == "commons":
        p = os.path.join(commons or "", name.rsplit(".", 1)[0] + ".png")
        return p if commons and os.path.exists(p) else None
    f = json.load(open(os.path.join(ROOT, "media_map.json"))).get(name + ".jpg", name + ".avif")  # shodné obrázky jsou uložené jen jednou
    out = tempfile.mktemp(".png", dir=tmp)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", os.path.join(ROOT, "media", f), "-frames:v", "1", out], check=True)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--commons")
    ap.add_argument("ids", nargs="*")
    o = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(ROOT, "learn", "signs-symbols.js")
    jobs = json.load(open(os.path.join(here, "symbols.json"), encoding="utf-8"))
    old = {}
    if os.path.exists(out):
        old = json.loads(re.search(r"SignSymbols = (\{.*\});", open(out, encoding="utf-8").read(), re.S).group(1))
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(6) as ex:
        def one(i):
            if o.ids and i not in o.ids:
                return i, old.get(i)
            src = source(jobs[i]["src"], o.commons, tmp)
            return trace(dict(jobs[i], id=i, src=src), tmp) if src else (i, old.get(i))
        res = {i: v for i, v in ex.map(one, jobs) if v}
    with open(out, "w", encoding="utf-8") as f:
        f.write("/* learn/signs-symbols.js – GENEROVÁNO: tools/signs/trace.py. Symboly z přílohy vyhlášky 294/2015 Sb. (úřední dílo).\n"
                " * id: [cesta vystředěná na 0 (delší strana 1000), střed x, střed y, velikost na značce 100×100] */\n"
                "(typeof window !== \"undefined\" ? window : globalThis).SignSymbols = {\n"
                + ",\n".join('"%s":%s' % (i, json.dumps(v, separators=(",", ":"))) for i, v in res.items()) + "\n};\n")
    for i, v in res.items():
        print("%-12s %5d zn.  střed %5.1f %5.1f  velikost %5.1f%s" % (i, len(v[0]), v[1], v[2], v[3], "" if v is not old.get(i) else "  (beze změny)"))
    print("chybí:", ", ".join(i for i in jobs if i not in res) or "nic", "|", os.path.getsize(out) // 1000, "kB")


if __name__ == "__main__":
    main()
