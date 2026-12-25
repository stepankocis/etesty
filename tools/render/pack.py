#!/usr/bin/env python3
"""Z renderů (render.py) složí learn/sprites.js: obrázky AVIF v data URI + obrys laku pro přebarvení.

Použití:  python3 tools/render/pack.py SLOŽKA_S_RENDERY

Každý obrázek je průhledná vrstva (odlesky, stíny, skla, kola). Pod ni gfx.js kreslí cestu `p` v barvě vozidla,
takže jeden obrázek stačí pro všechny barvy. Souřadnice cesty i výřezu jsou v jednotkách grafiky (viz gfx.js)."""
import base64
import io
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageFilter

import compose
import textures

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "learn", "sprites.js")


# ---------- obrys masky ----------
def contours(mask):
    """Hranice binární masky jako uzavřené lomené čáry po hranách pixelů (vnitřek vždy vpravo)."""
    m = np.pad(mask.astype(bool), 1)
    edges = {}

    def add(a, b):
        edges.setdefault(a, []).append(b)
    ys, xs = np.nonzero(m)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if not m[y - 1, x]:
            add((x, y), (x + 1, y))
        if not m[y, x + 1]:
            add((x + 1, y), (x + 1, y + 1))
        if not m[y + 1, x]:
            add((x + 1, y + 1), (x, y + 1))
        if not m[y, x - 1]:
            add((x, y + 1), (x, y))
    out = []
    while edges:
        start = next(iter(edges))
        cur, loop, prev = start, [start], None
        while True:
            nxts = edges[cur]
            i = 0
            if len(nxts) > 1 and prev is not None:  # v křížení zatočit vpravo
                d = (cur[0] - prev[0], cur[1] - prev[1])
                right = (-d[1], d[0])
                i = next((k for k, n in enumerate(nxts) if (n[0] - cur[0], n[1] - cur[1]) == right), 0)
            n = nxts.pop(i)
            if not nxts:
                del edges[cur]
            prev, cur = cur, n
            if cur == start:
                break
            loop.append(cur)
        out.append(np.array(loop, float) - 1)
    return out


def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def rdp(p, eps):
    if len(p) < 3:
        return p
    a, b = p[0], p[-1]
    d = b - a
    L = np.hypot(*d)
    dist = np.hypot(*(p - a).T) if L < 1e-9 else np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / L
    i = int(dist.argmax())
    if dist[i] <= eps:
        return np.array([a, b])
    return np.concatenate([rdp(p[:i + 1], eps)[:-1], rdp(p[i:], eps)])


def smooth_closed(p):
    for _ in range(2):  # schody po pixelech vyhladit
        p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
    return p


def trace(paint, cover, eps, min_area):
    """Cesta pod lakem: lak o 2 px rozšířený, ale jen kde je vozidlo neprůhledné."""
    pm = Image.fromarray(((paint > 0.03) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    mask = (np.asarray(pm) > 0) & (cover > 0.55)
    # díry, které stejně zakryje neprůhledná vrstva, vyplnit
    loops = []
    for c in contours(mask):
        a = area(c)
        if abs(a) < min_area:
            continue
        if a < 0:  # díra: zůstane jen tam, kde je skutečně vidět skrz
            x0, y0 = np.floor(c.min(0)).astype(int)
            x1, y1 = np.ceil(c.max(0)).astype(int)
            sub = cover[max(y0, 0):y1, max(x0, 0):x1]
            if (sub < 0.5).sum() < min_area:
                continue
        c = smooth_closed(c)
        k = len(c) // 2
        loops.append(np.concatenate([rdp(c[:k + 1], eps)[:-1], rdp(np.concatenate([c[k:], c[:1]]), eps)[:-1]]))
    return loops


def path_str(loops, fx, fy):
    def n(v):
        s = "%.1f" % v
        return s[:-2] if s.endswith(".0") else s
    out = []
    for l in loops:
        out.append("M" + "L".join("%s %s" % (n(fx(x)), n(fy(y))) for x, y in l) + "Z")
    return "".join(out).replace(" -", "-")


# ---------- obrázky ----------
def resize(a, w, h):
    """Zmenšení s přednásobenou průhledností (bez tmavých lemů)."""
    pm = a.copy()
    pm[..., :3] *= a[..., 3:4]
    ch = [np.asarray(Image.fromarray(pm[..., i].astype(np.float32), "F").resize((w, h), Image.LANCZOS)) for i in range(4)]
    pm = np.clip(np.stack(ch, 2), 0, 1)
    al = pm[..., 3:4]
    rgb = np.where(al > 1e-3, pm[..., :3] / np.maximum(al, 1e-3), 0)
    return np.concatenate([np.clip(rgb, 0, 1), al], 2)


def bleed(a, n=3):
    """Pod průhledné okraje roztáhne barvu, aby komprese nedělala tmavé lemy."""
    rgb, al = a[..., :3].copy(), a[..., 3]
    known = al > 0.02
    for _ in range(n):
        acc, cnt = np.zeros_like(rgb), np.zeros(al.shape)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            k = np.roll(known, (dy, dx), (0, 1))
            acc += np.roll(rgb, (dy, dx), (0, 1)) * k[..., None]
            cnt += k
        new = ~known & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        known |= new
    return np.concatenate([rgb, al[..., None]], 2)


def encode(a, q):
    im = compose.to_img(bleed(a) if a.shape[2] == 4 else a)
    b = io.BytesIO()
    im.save(b, "AVIF", quality=q, speed=2)
    return b.getvalue()


def uri(data):
    return "data:image/avif;base64," + base64.b64encode(data).decode()


SPR, SIZES = {}, {}
firstaid_span = (2.30, 1.56)  # záběr bočních scén první pomoci (SPAN ve firstaid.py)


def load(name, tint):
    if tint:
        return compose.overlay(os.path.join(SRC, name + ".0.png"), os.path.join(SRC, name + ".1.png"))
    a = compose.load(os.path.join(SRC, name + ".png"))
    return a, a[..., 3], None


def crop_box(cover, pad=2):
    ys, xs = np.nonzero(cover > 0.02)
    h, w = cover.shape
    return max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + 1 + pad, w), min(ys.max() + 1 + pad, h)


def sprite(name, span, ux, uy=None, out_px=8.0, tint=True, q=62, origin=(0.5, 0.5), eps=0.10, src=None, shadow=0):
    """span = záběr kamery (m); ux/uy = jednotek na metr; out_px = pixelů na jednotku; origin = kde v záběru leží počátek (0–1)."""
    uy = uy or ux
    a, cover, paint = load(src or name, tint)
    H, W = cover.shape
    kx, ky = span[0] * ux / W, span[1] * uy / H  # jednotek na pixel renderu
    x0, y0, x1, y1 = crop_box(cover)
    ox, oy = origin[0] * W, origin[1] * H
    e = {"x": round((x0 - ox) * kx, 2), "y": round((y0 - oy) * ky, 2), "w": round((x1 - x0) * kx, 2), "h": round((y1 - y0) * ky, 2)}
    if tint:
        lp = trace(paint, cover, eps / min(kx, ky), 6 / (kx * ky) * 0.04)
        e["p"] = path_str(lp, lambda x: (x - ox) * kx, lambda y: (y - oy) * ky)
    im = resize(a[y0:y1, x0:x1], max(1, round(e["w"] * out_px)), max(1, round(e["h"] * out_px)))
    data = encode(im, q)
    e["i"] = uri(data)
    if shadow:  # rozmazaná silueta; posun po směru světla řeší gfx.js podle natočení vozidla
        sp = min(2.4, 2.4 * 42 / e["h"] * (1.6 if e["h"] > 60 else 1))  # pixelů na jednotku
        pad = shadow * 2.2
        sil = resize(np.concatenate([np.zeros_like(a[..., :3]), cover[..., None]], 2)[y0:y1, x0:x1], round(e["w"] * sp), round(e["h"] * sp))[..., 3]
        P = round(pad * sp)
        L = Image.fromarray((np.pad(sil, P) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(float(shadow * sp)))
        al = np.asarray(L, float) / 255
        sd = encode(np.concatenate([np.zeros(al.shape + (3,)), al[..., None]], 2), 60)
        e["s"] = {"x": round(e["x"] - pad, 2), "y": round(e["y"] - pad, 2), "w": round(e["w"] + 2 * pad, 2), "h": round(e["h"] + 2 * pad, 2), "i": uri(sd)}
    SPR[name] = e
    SIZES[name] = (len(data), len(e.get("p", "")), im.shape[1], im.shape[0])


def sheet(name, files, span, u, out_px, origin, tint=True, q=55, cols=None, eps=0.22):
    """Více snímků v jednom obrázku; všechny mají stejný výřez."""
    fr = [load(f, tint) for f in files]
    H, W = fr[0][1].shape
    k = span[0] * u / W
    x0, y0, x1, y1 = crop_box(np.max([f[1] for f in fr], 0))
    ox, oy = origin[0] * W, origin[1] * H
    w, h = (x1 - x0) * k, (y1 - y0) * k
    pw, ph = round(w * out_px), round(h * out_px)
    cols = cols or len(fr)
    rows = (len(fr) + cols - 1) // cols
    big = np.zeros((rows * ph, cols * pw, 4))
    paths = []
    for i, (a, cover, paint) in enumerate(fr):
        r, c = divmod(i, cols)
        big[r * ph:(r + 1) * ph, c * pw:(c + 1) * pw] = resize(a[y0:y1, x0:x1], pw, ph)
        if tint:
            paths.append(path_str(trace(paint, cover, eps / k, 0.5 / (k * k)), lambda x: (x - ox) * k, lambda y: (y - oy) * k))
    data = encode(big, q)
    e = {"x": round((x0 - ox) * k, 2), "y": round((y0 - oy) * k, 2), "w": round(w, 2), "h": round(h, 2), "c": cols, "r": rows, "i": uri(data)}
    if tint:
        e["p"] = paths
    SPR[name] = e
    SIZES[name] = (len(data), sum(map(len, paths)), big.shape[1], big.shape[0])


def tree(name, u=100 / 1.0, px=2.2):
    """Strom shora: poloměr koruny 1 m = 100 jednotek (gfx.js měřítko přepočte); vlastní měkký stín vpravo dole."""
    a = compose.load(os.path.join(SRC, name + ".png"))
    h, w = a.shape[:2]
    pad = int(w * .16)
    big = np.zeros((h + pad, w + pad, 4))
    al = Image.fromarray((a[..., 3] * 255).astype(np.uint8))
    sh = Image.new("L", (w + pad, h + pad))
    sh.paste(al, (int(w * .085), int(h * .115)))
    s = np.asarray(sh.filter(ImageFilter.GaussianBlur(float(w * .018))), float) / 255 * .42
    big[..., 3] = s
    A = a[..., 3:4]
    dst = big[:h, :w]
    out = A + dst[..., 3:4] * (1 - A)
    dst[..., :3] = np.where(out > 1e-3, a[..., :3] * A / np.maximum(out, 1e-3), 0)
    dst[..., 3:4] = out
    k = 2.36 * u / w
    im = resize(big, round((w + pad) * k * px / 2.36 * 1.0), round((h + pad) * k * px / 2.36))
    data = encode(im, 56)
    SPR[name] = {"x": round(-w * k / 2, 1), "y": round(-h * k / 2, 1), "w": round((w + pad) * k, 1), "h": round((h + pad) * k, 1), "i": uri(data)}
    SIZES[name] = (len(data), 0, im.shape[1], im.shape[0])


def texture(name):
    fn, units, q = textures.TEX[name]
    a = fn()
    b = io.BytesIO()
    compose.to_img(a).save(b, "AVIF", quality=q, speed=2)
    SPR[name] = {"w": units, "h": units, "i": uri(b.getvalue())}
    SIZES[name] = (len(b.getvalue()), 0, a.shape[1], a.shape[0])


def have(*names):
    return all(os.path.exists(os.path.join(SRC, n)) for n in names)


def tasks():
    """Seznam úloh (funkce, argumenty); každá běží ve vlastním procesu."""
    out = []

    def add(fn):
        return lambda *a, **k: out.append((fn, a, k))
    sprite, sheet, tree, texture = (add(n) for n in ("sprite", "sheet", "tree", "texture"))
    sprite("car", (2.40, 4.60), 11.0, 9.98, 7.6, src="car_top", shadow=1.1)
    sprite("ambulance", (2.60, 5.60), 9.9, 8.2, 7.6, tint=False, src="ambulance_top", shadow=1.2)
    sprite("truck", (3.30, 8.40), 10, None, 6.2, src="truck_top", shadow=1.6)
    sprite("bus", (3.40, 11.6), 10, None, 5.0, src="bus_top", shadow=1.6)
    sprite("tram", (2.80, 15.4), 10, None, 4.4, src="tram_top", shadow=1.6)
    sprite("moto", (1.20, 2.50), 12, None, 13, src="moto_top", shadow=.8)
    sheet("bike", ["bike_top_%d" % i for i in range(6)], (1.10, 2.20), 11.5, 13, (0.5, 0.5))
    sprite("trailerTop", (2.2, 3.5), 11, 10, 6, tint=False, src="trailer_top", shadow=1.0, origin=(.5, .5 + .45 / 3.5))
    # z boku: 100 jednotek = 1 m, počátek = vozovka pod středem vozu
    for n, src, span, px, dy, tint in (("carSide", "car_side", (4.40, 1.60), 1.62, .02, 1), ("pickupSide", "pickup_side", (5.10, 1.90), 1.65, .02, 1), ("motoSide", "moto_side", (2.30, 1.36), 2.2, -.06 + .06, 1),
                                       ("motoriderSide", "motorider_side", (2.30, 1.84), 2.2, .04, 1), ("mopedSide", "moped_side", (2.10, 1.36), 1.9, .06, 1), ("mopedriderSide", "mopedrider_side", (2.10, 1.84), 1.9, .06, 1), ("tractorSide", "tractor_side", (4.30, 2.84), 1.05, .06, 1),
                                       ("vanSide", "van_side", (5.6, 2.4), 1.0, .04, 1), ("busSide", "bus_side", (11.4, 3.5), .62, .04, 1), ("minibusSide", "minibus_side", (7.3, 3.1), .82, .04, 1),
                                       ("truckSide", "truck_side", (8.4, 3.5), .78, .04, 1), ("truck75Side", "truck75_side", (6.6, 3.0), .88, .04, 1), ("trailerBigSide", "trailerbig_side", (7.6, 3.5), .78, .04, 0),
                                       ("trailerSide", "trailer_side", (3.6, 1.3), 1.2, .04, 0), ("caravanSide", "caravan_side", (5.4, 2.7), 1.0, .04, 0)):
        c = {"carSide": .78, "motoSide": .62, "motoriderSide": .88, "mopedSide": .62, "mopedriderSide": .88, "tractorSide": 1.36}.get(n, span[1] / 2 - .04)
        yo = {"trailerBigSide": .6, "trailerSide": .45, "caravanSide": .45, "pickupSide": -.15}.get(n, 0)
        sprite(n, span, 100, None, px, tint=bool(tint), src=src, origin=(.5 - yo / span[0], .5 + c / span[1]), eps=.8, q=60)
    sprite("pickupTop", (2.40, 5.10), 100, None, 1.6, src="pickup_top", shadow=9, origin=(.5, .5 - .15 / 5.10), eps=.8, q=60)
    # zepředu a zezadu pro „Která světla rozsvítit“ (perspektiva; měřítko platí zhruba)
    for n in ("car_front", "car_rear"):
        sprite(n.replace("_f", "F").replace("_r", "R"), (2.40, 1.76), 100, None, 2.9, src=n, origin=(.5, .5 + .74 / 1.76), eps=.6, q=62)
    for n in textures.TEX:
        texture(n)
    for i in range(4):
        tree("tree%d" % i)
    for i in range(3):
        n = "treeside%d" % i
        w, h = ((2.5, 3.1), (2.5, 3.0), (2.0, 2.6))[i]
        sprite("treeSide%d" % i, (w, h), 100, None, .8, tint=False, src=n, origin=(.5, 1), q=52)
    sprite("dog", (1.34, .96), 18.5, None, 7, tint=False, origin=(.5, .5 + .36 * .974 / .96 - 6.6 / 18.5 / .96), q=56)  # tlapky na y = 6,6
    sprite("railcar", (18.6, 4.1), 100, None, .52, src="railcar", origin=(.5, .5 + 1.96 / 4.1), eps=1.5, q=58)
    U = 17.2  # chodec: jednotek na metr (nadživotní měřítko oproti autům, aby byl na mapě čitelný), chodidla na y = 6
    for c in ("p0", "p1", "p2", "p3", "p4", "child", "cane", "reflex"):
        fs = ["ped/%s_%s_%02d" % (c, v, i) for v in ("back", "right", "front") for i in range(11)]
        if have(*[f + ".0.png" for f in fs]):
            sheet("ped_" + c, fs, (1.30, 1.96), U, 4.6, (.5, .5 + (.86 - 5.6 / U) / 1.96), cols=11, q=48)
    for g in ("arms", "raise", "fwd"):
        for v in ("front", "back", "left", "right"):
            sprite("po_%s_%s" % (g, v), (2.36, 2.56), 100, None, 1.55, tint=False, origin=(.5, .5 + 1.18 / 2.56), q=58)
        sprite("potop_" + g, (2.4, 2.4), 100, None, 1.0, tint=False, q=56)
    sprite("po_terc_front", (2.36, 2.56), 100, None, 1.55, tint=False, origin=(.5, .5 + 1.18 / 2.56), q=58)
    # povoz, cyklista, výbava řidiče
    sprite("bikeSide", (2.0, 1.72), 100, None, 1.6, src="bike_side", origin=(.5, .5 + .82 / 1.72), eps=.8, q=55)
    sprite("cartSide", (5.7, 2.7), 100, None, .85, tint=False, src="cart_side", origin=(.5 - .15 / 5.7, .5 + 1.28 / 2.7), q=55)
    sprite("triangle", (.74, .66), 100, None, 3.2, tint=False, origin=(.5 - .02 / .74, .5 + .257 / .66), q=55)
    sprite("vest", (.62, .80), 100, None, 2.6, tint=False, q=55)
    # první pomoc: 100 jednotek = 1 m, počátek = zem uprostřed postiženého (viz firstaid.py)
    W, H = firstaid_span
    org = (.5 - .12 / W, .5 + .56 / H)
    for n in ("talk", "airway", "breath", "give", "bleed", "press", "awake", "recovery"):
        sprite("aid_" + n, (W, H), 100, None, 2.6, tint=False, origin=org, q=50)
    sheet("aid_cpr", ["aid_cpr%d" % i for i in range(3)], (W, H), 100, 2.6, org, tint=False, q=50)
    sheet("aidtop", ["aidtop_%02d" % i for i in range(31)], (1.92, 1.92), 100, 2.1, (.5 - .27 / 1.92, .5 - .06 / 1.92), tint=False, q=42, cols=6)
    return out


def work(job):
    SPR.clear()
    SIZES.clear()
    globals()[job[0]](*job[1], **job[2])
    return dict(SPR), dict(SIZES)


def main():
    with ProcessPoolExecutor(max_workers=8) as ex:
        done = list(ex.map(work, tasks()))
    for spr, sizes in done:
        SPR.update(spr)
        SIZES.update(sizes)
    lines = ["/* Vygenerováno tools/render/pack.py z 3D modelů v tools/render/ – neupravujte ručně.",
             " * x, y, w, h = výřez v jednotkách grafiky; i = obrázek (AVIF); p = obrys laku pod obrázkem; c, r = sloupce a řádky snímků. */",
             "(function (root) {", "  root.GfxSprites = {"]
    lines += ["    %s: %s," % (json.dumps(k), json.dumps(v, separators=(",", ":"), default=float)) for k, v in SPR.items()]
    lines[-1] = lines[-1][:-1]
    lines += ["  };", '})(typeof window !== "undefined" ? window : globalThis);', ""]
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))
    for k, (a, p, w, h) in sorted(SIZES.items(), key=lambda t: -t[1][0]):
        print("%-18s %6.1f kB  cesta %5d  %d×%d" % (k, a / 1024, p, w, h))
    print("celkem %.0f kB (soubor %.0f kB)" % (sum(s[0] for s in SIZES.values()) / 1024, os.path.getsize(OUT) / 1024))


if __name__ == "__main__":
    main()
