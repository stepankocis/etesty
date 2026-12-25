#!/usr/bin/env python3
"""Model auta pro 3D scénu na úvodní stránce → home/car-data.js.

  python3 tools/webcar.py        (numpy, scikit-image, fast-simplification; Blender není potřeba)

Stejný tvar a stejné masky (okna, světla, spáry) jako u obrázků v Učení (tools/render/car.py), jen jako úsporná síť
pro WebGL: polohy int16, normály int8 ze spádu SDF (zůstanou hladké i po zjednodušení), zastínění a indexy uint16.
Masky se ukládají jako SVG a do textury je vykreslí až prohlížeč."""
import base64
import json
import os
import sys
import types
from math import cos, pi, sin

import fast_simplification
import numpy as np
from skimage.measure import marching_cubes

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "render"))
# car.py a sdf.py importují Blender; tvar samotný ho nepotřebuje.
for name in ("bpy", "openvdb"):
    sys.modules.setdefault(name, types.ModuleType(name))
import car  # noqa: E402
from sdf import Field, capsule, smin  # noqa: E402
from skin import CAT  # noqa: E402

OUT = os.path.join(HERE, "..", "home", "car-data.js")


def surface(F, d, faces):
    d = np.broadcast_to(d, F.shape).astype(np.float32)
    v, f, _, _ = marching_cubes(d, 0.0)
    v = (v * F.h + np.array(F.lo)).astype(np.float32)
    v, f = fast_simplification.simplify(v, f.astype(np.int32), target_count=faces, agg=3)
    at = sampler(F, d)
    n = np.stack([at(v + np.eye(3)[k] * F.h) - at(v - np.eye(3)[k] * F.h) for k in range(3)], 1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    a, b, c = (v[f[:, i]] for i in range(3))  # sjednotit orientaci ven
    flip = np.einsum("ij,ij->i", np.cross(b - a, c - a), n[f[:, 0]]) < 0
    f[flip] = f[flip][:, ::-1]
    return v, f, n, at


def sampler(F, d):
    lo, h, top = np.array(F.lo), F.h, np.array(d.shape) - 1.001

    def at(P):
        q = np.clip((P - lo) / h, 0, top)
        i = q.astype(int)
        f = q - i
        out = 0
        for c in range(8):
            o = np.array([(c >> k) & 1 for k in range(3)])
            j = i + o
            out = out + np.prod(np.where(o, f, 1 - f), axis=1) * d[j[:, 0], j[:, 1], j[:, 2]]
        return out
    return at


def b64(x):
    return base64.b64encode(x.tobytes()).decode()


def pack(V, N, A, T, kind=None):
    lo, hi = V.min(0), V.max(0)
    q = np.round((V - lo) / (hi - lo) * 65535 - 32768).astype("<i2")
    n = np.round(np.clip(N, -1, 1) * 127).astype("i1")
    a = np.round(np.clip(A, 0, 1) * 127).astype("i1")  # čtvrtý bajt u normály = zastínění
    out = {"lo": [round(float(x), 5) for x in lo], "size": [round(float(x), 5) for x in hi - lo], "n": len(V),
           "p": b64(q), "q": b64(np.concatenate([n, a[:, None]], 1).astype("i1")), "i": b64(T.astype("<u2"))}
    if kind is not None:
        out["c"] = b64(kind.astype("u1"))
    return out


# ---------- karoserie ----------
F = Field((-1.16, -2.24, -0.02), (1.16, 2.24, 1.60), 0.012)
V, T, N, at = surface(F, car.body(F), 17000)
occ = np.zeros(len(V))
for k, s in enumerate((0.03, 0.07, 0.14, 0.26, 0.42)):  # zastínění: vzorky SDF podél normály + zem pod autem
    P = V + N * s
    occ += np.clip(s - np.minimum(at(P), P[:, 2] + 0.02), 0, None) / s * 0.62 ** k
print("karoserie:", len(V), "vrcholů,", len(T), "trojúhelníků")
model = {"body": pack(V, N, np.clip(1 - 0.95 * occ, 0.04, 1), T)}

# ---------- kolo (pravé, střed v počátku); stejné profily jako car.wheel ----------
r, w = car.WR, 0.205
h = w / 2
Vs, Ts, Ns, Cs = [], [], [], []


def add(v, t, n, kind):
    o = sum(len(x) for x in Vs)
    Vs.append(v), Ts.append(t + o), Ns.append(n), Cs.append(np.full(len(v), kind))


def lathe(prof, kind, n=48):
    prof = np.array(prof)
    seg = np.diff(prof, axis=0)
    nr = np.stack([-seg[:, 1], seg[:, 0]], 1) * -1
    nr /= np.linalg.norm(nr, axis=1, keepdims=True)
    v, t, nn = [], [], []
    for (p0, p1), m in zip(zip(prof, prof[1:]), nr):  # každý pás zvlášť, aby hrany profilu zůstaly ostré
        o = len(v)
        for i in range(n):
            a = 2 * pi * i / n
            for p in (p0, p1):
                v.append((p[0], p[1] * cos(a), p[1] * sin(a)))
                nn.append((m[0], m[1] * cos(a), m[1] * sin(a)))
        for i in range(n):
            a, b, c, d = o + 2 * i, o + 2 * i + 1, o + 2 * ((i + 1) % n), o + 2 * ((i + 1) % n) + 1
            t += [(a, b, c), (c, b, d)]
    add(np.array(v, np.float32), np.array(t), np.array(nn, np.float32), kind)


lathe([(-h, r * .62), (-h, r * .9), (-h * .82, r * .985), (-h * .3, r), (h * .3, r), (h * .82, r * .985), (h, r * .9), (h * 1.02, r * .78), (h * .92, r * .68), (h * .6, r * .67)], 0)
lathe([(h * .6, r * .69), (h * .93, r * .69), (h * .96, r * .65), (h * .80, r * .61), (h * .1, r * .60)], 1)
lathe([(h * .08, r * .62), (h * .08, 0.001)], 2, 32)
lathe([(h * .72, r * .17), (h * .82, r * .13), (h * .84, 0.001)], 1, 24)
S = Field((-h, -r * .7, -r * .7), (h, r * .7, r * .7), 0.006)
d = np.full(S.shape, 1.0, np.float32)
for i in range(10):
    a = 2 * pi * i / 10 + 0.05
    d = smin(d, capsule(S.X * 1.4, S.Y, S.Z, (h * .72 * 1.4, r * .08 * cos(a), r * .08 * sin(a)),
                        (h * .66 * 1.4, r * .64 * cos(a), r * .64 * sin(a)), r * .055, r * .042), 0.012)
v, t, n, _ = surface(S, d, 3200)
add(v, t, n, 1)
V, T, N, C = (np.concatenate(x) for x in (Vs, Ts, Ns, Cs))
A = np.where(C == 0, np.where(V[:, 0] > 0.09, 0.9, 0.7), np.clip(0.35 + V[:, 0] * 7, 0.25, 1))
print("kolo:", len(V), "vrcholů,", len(T), "trojúhelníků")
model["wheel"] = pack(V, N, A, T, C)
model["axle"] = {"y": car.WY, "z": car.WZ, "x": 0.785, "r": car.WR}

# ---------- masky: čtvercový atlas 4,4 × 4,4 m, dva obrázky po třech kanálech ----------
CH = {"glass": (0, "#f00"), "black": (0, "#0f0"), "gap": (0, "#0f0"), "silver": (0, "#00f"),
      "head": (1, "#f00"), "tail": (1, "#0f0"), "red": (1, "#0f0"), "amber": (1, "#0f0"), "white": (1, "#00f")}
assert set(CH) == set(CAT)
# průmět: (levý dolní roh v metrech modelu, velikost, poloha v atlasu); stejné hodnoty používá shader v home/scene.js
SLOT = {"side": ((-2.2, 0.0), (4.4, 1.56), (0.0, 0.0)), "top": ((0.0, -2.2), (1.12, 4.4), (0.0, 1.60)),
        "front": ((0.0, 0.0), (1.12, 1.56), (0.0, 2.78)), "rear": ((0.0, 0.0), (1.12, 1.56), (1.2, 2.78))}


def atlas(layer):
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 4.4 4.4"><rect width="4.4" height="4.4"/>']
    for proj, items in car.MASKS.items():
        (u, v), (sw, sh), (ax, ay) = SLOT[proj]
        if proj == "top":  # položený na bok, aby se vešel do čtverce
            tr, box = "matrix(0 1 1 0 %g %g)" % (ax - v, ay - u), (ax, ay, sh, sw)
        else:
            tr, box = "matrix(1 0 0 -1 %g %g)" % (ax - u, ay + sh + v), (ax, ay, sw, sh)
        out.append('<svg x="%g" y="%g" width="%g" height="%g" viewBox="%g %g %g %g"><g transform="%s">' % (box * 2 + (tr,)))
        for cat, path, lw in items:
            ly, col = CH[cat]
            c = col if ly == layer else "#000"
            out.append('<path d="%s" %s/>' % (path, 'fill="none" stroke="%s" stroke-width="%g" stroke-linejoin="round" stroke-linecap="round"' % (c, lw) if lw else 'fill="%s"' % c))
        out.append("</g></svg>")
    return "".join(out) + "</svg>"


model["masks"] = [atlas(0), atlas(1)]
with open(OUT, "w", encoding="utf-8") as fh:
    fh.write("/* Vygenerováno tools/webcar.py z modelu tools/render/car.py – neupravujte ručně. */\n")
    fh.write("window.HOME_CAR = " + json.dumps(model, separators=(",", ":")) + ";\n")
print("→", os.path.normpath(OUT), os.path.getsize(OUT) // 1024, "kB")
