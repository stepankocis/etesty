#!/usr/bin/env python3
"""Modely aut pro 3D scénu na úvodní stránce → home/car-data.js.

  blender -b --python-exit-code 1 -P tools/webcar.py            (stačí Blender, nic dalšího se neinstaluje)
  … -P tools/webcar.py -- hatch                                  jen vyjmenované modely (rychlejší ladění)
  … -P tools/webcar.py -- hatch --blend /tmp/auto.blend         navíc uloží model k prohlédnutí v Blenderu (u více modelů auto-hatch.blend …)

Postup: karoserie je průnik hladkých ploch (bok, kapota, příď, záď, skla, střecha) se zaoblenými přechody. Z nich
vznikne hustá síť a do ní se podle křivek opravdu vyříznou okna, světla, maska, dveře a podběhy. Každý díl se pak
zvlášť zjednoduší, takže hrany zůstanou ostré. Normály se berou z původních ploch, proto jsou odlesky hladké i na
malé síti. Ukládá se jen pravá polovina, levou scéna kreslí zrcadlově; co souměrné není (volant, anténa), je zvlášť.

Osy: x = vpravo, y = vpřed, z = nahoru, metry, střed mezi nápravami v počátku."""
import base64
import json
import os
import subprocess
import sys
import tempfile
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "render"))
from sdf import Field, capsule, poly, rbox  # noqa: E402

OUT = os.path.join(HERE, "..", "home", "car-data.js")
np.seterr(invalid="ignore")  # numpy tu u mocnin hlásí planý poplach

# Materiály; stejná čísla používá shader v home/scene.js.
K = {k: i for i, k in enumerate(
    "paint glass gloss matte chrome lens bowl beam tail red amber white cabin grille rubber rim rimdark gap".split())}
CLEAR = (K["glass"], K["lens"])  # kreslí se průhledně, až po všem ostatním


# ======================= Křivky =======================
def smin(a, b, k):
    """Hladké minimum; k (šířka přechodu) může být i pole."""
    k = np.maximum(k, 1e-6)
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k * .25


def smax(a, b, k):
    return -smin(-a, -b, k)


def cubic(pts):
    """Hladká křivka (spojitá i druhá derivace, jinak by se lámaly odlesky) přes body; za konci pokračuje přímkou."""
    p = np.array(sorted(pts), float)
    x, y = p[:, 0], p[:, 1]
    n, h = len(x), np.diff(p[:, 0])
    A, r = np.eye(n), np.zeros(n)
    for i in range(1, n - 1):
        A[i, i - 1:i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        r[i] = 6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
    m = np.linalg.solve(A, r)
    s0 = (y[1] - y[0]) / h[0] - h[0] * (2 * m[0] + m[1]) / 6
    s1 = (y[-1] - y[-2]) / h[-1] + h[-1] * (m[-2] + 2 * m[-1]) / 6

    def f(t):
        t = np.asarray(t, float)
        i = np.clip(np.searchsorted(x, t) - 1, 0, n - 2)
        a, b = x[i + 1] - t, t - x[i]
        v = (m[i] * a ** 3 + m[i + 1] * b ** 3) / (6 * h[i]) + (y[i] / h[i] - m[i] * h[i] / 6) * a + (y[i + 1] / h[i] - m[i + 1] * h[i] / 6) * b
        return np.where(t < x[0], y[0] + s0 * (t - x[0]), np.where(t > x[-1], y[-1] + s1 * (t - x[-1]), v))
    return f


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


def rounded(pts, r=0.02, n=7):
    """Mnohoúhelník se zaoblenými rohy; bod (u, v, r) má vlastní poloměr."""
    out, m = [], len(pts)
    for i in range(m):
        p = np.array(pts[i][:2], float)
        R = pts[i][2] if len(pts[i]) > 2 else r
        a, b = np.array(pts[i - 1][:2], float) - p, np.array(pts[(i + 1) % m][:2], float) - p
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        k = min(R, la * .48, lb * .48)
        if k < 1e-4:
            out.append(p)
            continue
        a, b = p + a / la * k, p + b / lb * k
        for t in np.linspace(0, 1, n):
            out.append((1 - t) ** 2 * a + 2 * t * (1 - t) * p + t * t * b)
    return np.array(out)


def area(pts, u, v, r=0.02):
    """Vzdálenost k obrysu, uvnitř záporná. Body na ose auta se posunou za ni, aby tam obrys neudělal hranu."""
    pts = [(-.2,) + tuple(q[1:]) if q[0] == 0 else q for q in pts]
    return poly(rounded(pts, r), u, v)


# ======================= Tvar karoserie =======================
HATCH = dict(
    axle=1.275, wr=0.322, tyre=0.205, wx=0.768, arch=0.356, nose=2.10, tail=2.02,
    # bok: šířka podle výšky, zúžení k přídi a zádi
    side=[(.14, .795), (.24, .842), (.34, .864), (.50, .872), (.66, .877), (.80, .876), (.88, .866), (.96, .840), (1.04, .800)],
    plan=[(-2.1, -.165), (-1.9, -.085), (-1.6, -.026), (-1.25, -.004), (-.4, .0), (.5, -.004), (1.2, -.004), (1.55, -.022), (1.85, -.080), (2.1, -.175)],
    crease=[(-2.0, .880), (-1.0, .868), (.3, .838), (1.3, .806), (2.0, .775)], crease_a=.017, flare=.021,
    # příď a záď: poloha podle výšky, vyklenutí do stran
    front=[(.12, 1.99), (.22, 2.055), (.34, 2.088), (.48, 2.100), (.60, 2.094), (.70, 2.070), (.78, 2.025), (.88, 1.93)], front_c=(.075, .150),
    rear=[(.14, 1.93), (.26, 1.992), (.40, 2.018), (.53, 2.020), (.61, 2.004), (.68, 1.975), (.80, 1.968), (.92, 1.955), (1.02, 1.925)], rear_c=(.050, .120),
    # kapota a pokračování pod okny
    deck=[(-2.1, .985), (-1.6, 1.015), (-.8, 1.012), (0, 1.000), (.6, .992), (.98, .972), (1.3, .938), (1.6, .894), (1.88, .830), (2.10, .755)], deck_c=.045,
    floor=[(-2.1, .245), (-1.6, .205), (0, .185), (1.6, .19), (2.1, .215)],
    # kabina
    cab=[(.88, .824), (1.0, .790), (1.1, .752), (1.2, .705), (1.3, .647), (1.4, .580), (1.5, .50)],
    cab_plan=[(-2.0, -.115), (-1.6, -.060), (-1.0, -.014), (-.3, .0), (.4, -.010), (.9, -.035)],
    screen=[(.88, 1.14), (1.0, .935), (1.1, .760), (1.2, .575), (1.3, .372), (1.4, .130), (1.5, -.19)], screen_c=(.080, .030),
    back=[(.88, 1.985), (1.0, 1.935), (1.1, 1.887), (1.2, 1.835), (1.3, 1.775), (1.4, 1.700), (1.5, 1.61)], back_c=(.055, .020),
    roof=[(.5, 1.33), (.15, 1.420), (-.3, 1.462), (-.8, 1.460), (-1.3, 1.428), (-1.85, 1.368)], roof_c=.046, spoiler=(-1.50, -1.825),
    # výřezy: bok (y, z), příď a záď (u = vzdálenost od osy po obvodu, z), shora (x, y)
    glass=[(.95, .985, .0), (.40, 1.50, .02), (-.75, 1.402, .5), (-1.20, 1.350, .10), (-1.470, 1.165, .05), (-1.40, 1.066, .03), (-.4, 1.030, .3)],
    pillars=[(-.205, .050), (-1.045, .040)],
    doors=[(.805, 1.06, .0), (.832, .70, .3), (.815, .34, .10), (.77, .238, .05), (-.74, .238, .05), (-.845, .36, .12), (-.90, .66, .18), (-1.075, .82, .12), (-1.075, 1.08, .0)], split=-.215,
    lamp=[(.455, .690, .012), (.452, .728, .012), (.70, .775, .2), (1.02, .823, .2), (1.36, .862, .006), (1.24, .790, .06), (1.03, .728, .10), (.78, .690, .1)],
    drl=[(.475, .700), (.475, .7115), (.78, .7125, .1), (1.02, .748, .1), (1.215, .800, .06), (1.30, .845), (1.275, .800, .05), (1.03, .7355, .1), (.78, .6985, .1)],
    beams=[(.672, .735, .031), (.838, .762, .031)],
    grille=[(0, .652, 0), (.415, .656, .02), (.448, .700, .02), (.436, .738, .012), (0, .752, 0)],
    intake=[(0, .262, 0), (.50, .262, .03), (.60, .330, .03), (.52, .420, .03), (0, .428, 0)],
    pocket=[(.700, .285, .02), (.90, .300, .02), (1.005, .500, .02), (.955, .520, .015), (.86, .420, .04), (.685, .395, .02)], fog=(.780, .345, .031),
    bonnet=[(0, 2.004, 0), (.30, 1.992, .1), (.52, 1.945, .1), (.665, 1.83, .12), (.722, 1.60, .2), (.752, 1.20, .2), (.742, .80, .02), (.60, .915, .1), (0, 1.010, 0)],
    tail_lamp=[(.43, .800, .02), (.415, .868, .02), (.62, .908, .1), (.95, .938, .1), (1.24, .945, .01), (1.20, .880, .06), (1.02, .800, .08), (.78, .770, .1)],
    tail_strip=[(.445, .846, .006), (.442, .863, .006), (.64, .895, .1), (.95, .923, .1), (1.20, .932, .006), (1.165, .880, .05), (1.00, .812, .08), (.80, .785, .06), (.80, .799, .006), (.985, .826, .06), (1.12, .882, .04), (1.10, .908, .02), (.95, .902, .1), (.66, .874, .1)],
    tail_white=[(.47, .808, .006), (.465, .833, .006), (.60, .853, .006), (.61, .796, .006)],
    tail_amber=[(.655, .802, .006), (.645, .826, .006), (.93, .856, .006), (.90, .822, .006)],
    gate=[(0, 1.60, 0), (.80, 1.60, 0), (.80, 1.00, .1), (.70, .90, .06), (.61, .75, .06), (.565, .702, .04), (0, .694, 0)],
    diffuser=[(0, .10, 0), (.86, .10, 0), (.80, .330, .04), (.62, .395, .04), (0, .400, 0)], reflector=(.70, .455, .085, .013),
    plate_f=.545, plate_r=.765, mirror=(.955, .585, 1.045), handle=[(-.075, .862), (-.915, .884)],
)


def restyle(p, y, z, dx=0.0, **over):
    """Nový model z hotového: y a z jsou převodní tabulky [(původní, nová)], dx změna poloviční šířky, over přepíše cokoli."""
    ky, kz = np.array(y, float).T, np.array(z, float).T
    fy = lambda v: float(np.interp(v, *ky)) if ky[0][0] <= v <= ky[0][-1] else float(v + (ky[1][-1] - ky[0][-1] if v > 0 else ky[1][0] - ky[0][0]))  # noqa: E731
    fz = lambda v: float(np.interp(v, *kz)) if kz[0][0] <= v <= kz[0][-1] else float(v + (kz[1][-1] - kz[0][-1] if v > 1 else kz[1][0] - kz[0][0]))  # noqa: E731
    fx = lambda v: v + dx * float(np.clip(v / .6, 0, 1))  # noqa: E731
    q, m = dict(p), lambda k, a, b: [(a(t[0]), b(t[1])) + tuple(t[2:]) for t in p[k]]
    same, shift = float, lambda v: v + dx
    for keys, a, b in ((("plan", "cab_plan"), fy, same), (("crease", "deck", "floor", "roof", "glass", "doors", "handle"), fy, fz), (("side", "cab"), fz, shift),
                       (("front", "screen"), fz, fy), (("rear", "back"), fz, lambda v: -fy(-v)), (("bonnet",), fx, fy), (("pillars",), fy, same),
                       (("lamp", "drl", "beams", "grille", "intake", "pocket", "tail_lamp", "tail_strip", "tail_white", "tail_amber", "gate", "diffuser"), fx, fz)):
        for k in keys:
            q[k] = m(k, a, b) if p[k] else p[k]
    q.update(nose=fy(p["nose"]), tail=-fy(-p["tail"]), axle=fy(p["axle"]), split=fy(p["split"]), wx=p["wx"] + dx, dx=dx, fz=fz, dash=fy(.60), plate_f=fz(p["plate_f"]), plate_r=fz(p["plate_r"]),
             spoiler=(fy(p["spoiler"][0]), fy(p["spoiler"][1])), mirror=(p["mirror"][0] + dx, fy(p["mirror"][1]), fz(p["mirror"][2])),
             reflector=(fx(p["reflector"][0]), fz(p["reflector"][1])) + p["reflector"][2:], fog=(fx(p["fog"][0]), fz(p["fog"][1]), p["fog"][2]))
    q.update(over)
    return q


class Shape:
    """Plochy karoserie jako funkce bodu; záporná hodnota = uvnitř."""

    def __init__(self, p):
        self.p = p
        for k in ("side", "plan", "crease", "front", "rear", "deck", "floor", "cab", "cab_plan", "screen", "back", "roof"):
            setattr(self, k + "_", cubic(p[k]))

    def width(self, y, z):
        p = self.p
        c = z - self.crease_(y)
        x = self.side_(z) + self.plan_(y)
        x = x + p["crease_a"] * np.exp(-np.sqrt(c * c + .004 ** 2) / np.where(c > 0, .055, .045)) * sstep(2.05, 1.35, np.abs(y))
        mid = sstep(1.02, .62, np.abs(y + .02))
        x = x - .019 * np.exp(-((z - p.get("fz", float)(.50)) / .10) ** 2) * mid + .006 * np.exp(-((z - p.get("fz", float)(.315)) / .04) ** 2) * mid  # prolis dveří a lem prahu
        for s in (p["axle"], -p["axle"]):
            r = np.hypot(y - s, z - p["wr"])
            x = x + p["flare"] * sstep(p["arch"] + .125, p["arch"] + .012, r)
        return x

    def tailgate(self, X, Y, Z):
        p, ax = self.p, np.abs(X)
        return -Y - self.rear_(Z) + p["rear_c"][0] * (ax / .6) ** 2 + p["rear_c"][1] * (ax / .85) ** 6

    def lower(self, X, Y, Z):
        p, ax = self.p, np.abs(X)
        side = ax - self.width(Y, Z)
        front = Y - self.front_(Z) + p["front_c"][0] * (ax / .6) ** 2 + p["front_c"][1] * (ax / .85) ** 6
        rear = self.tailgate(X, Y, Z)
        bulge = .013 * sstep(.60, .50, ax - .06 * (1.9 - Y)) * sstep(2.02, 1.7, Y)  # vystouplý střed kapoty
        deck = (Z - self.deck_(Y) + p["deck_c"] * (ax / .75) ** 2 - bulge) * .97
        d = smax(side, front, .17)
        d = smax(d, rear, .17)
        d = smax(d, deck, .06 + .025 * sstep(.5, 1.1, Y))
        return smax(d, self.floor_(Y) - Z, .05)

    def cabin(self, X, Y, Z):
        """Bok, čelní sklo, zadní sklo a střecha kabiny – zvlášť, podle nich se počítají i sloupky."""
        p, ax = self.p, np.abs(X)
        side = (ax - self.cab_(Z) - self.cab_plan_(Y)) * .90
        q = (ax / .6) ** 2
        screen = (Y - self.screen_(Z) + p["screen_c"][0] * q + p["screen_c"][1] * q * q) * .47
        back = (-Y - self.back_(Z) + p["back_c"][0] * q + p["back_c"][1] * q * q) * .87
        roof = Z - self.roof_(Y) + p["roof_c"] * (ax / .55) ** 2
        return side, screen, back, roof

    def __call__(self, X, Y, Z):
        p, ax = self.p, np.abs(X)
        side, screen, back, roof = self.cabin(X, Y, Z)
        c = smax(smax(side, screen, .07), smax(back, roof, .06), .10)
        # pod okny nesmí kabina vyčnívat z boků ani z pátých dveří
        zb = p.get("fz", float)
        above, below = .6 * np.clip(Z - zb(.93), 0, None), .25 * np.clip(zb(.90) - Z, 0, None)
        c = smax(smax(c, self.tailgate(X, Y, Z) + .002 + below, .04), ax - self.width(Y, Z) + .006 - above + below, .02)
        c = smax(c, .7 - Z, 0)
        if p["spoiler"]:
            y0, y1 = p["spoiler"]
            edge = y1 + .06 * (ax / .55) ** 2
            s = smax(smax(roof + .007 - .013 * sstep(y0, y0 - .20, Y), -roof - .034 * (1 - .55 * np.clip(ax / .58, 0, 1) ** 3) - .12 * np.clip(Y - edge, 0, 1), .012), smax(edge - Y, Y - y0, .01), .012)
            c = smin(c, smax(s, side + .012, .05), .012)
        return smin(self.lower(X, Y, Z), c, .022)


def grad(f, P, e=6e-4):
    g = np.stack([f(*(P + np.eye(3)[k] * e).T) - f(*(P - np.eye(3)[k] * e).T) for k in range(3)], 1) / (2 * e)
    return g


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)


def settle(f, P, n=4, keep_x=True):
    """Dotáhne body přesně na plochu f = 0."""
    for _ in range(n):
        g = grad(f, P)
        if keep_x:
            g[P[:, 0] < 1e-6, 0] = 0
        P = P - g * (np.clip(f(*P.T), -.01, .01) / np.maximum((g * g).sum(1), .2))[:, None]
    return P


# ======================= Síť =======================
def iso(f, lo, hi, h, name="t"):
    F = Field(lo, hi, h)
    ob = F.mesh(name, f(F.X, F.Y, F.Z))
    v, t = arrays(ob.data)
    bpy.data.objects.remove(ob)
    return v, t


def arrays(me):
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", v)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", t)
    return v.reshape(-1, 3).astype(float), t.reshape(-1, 3)


def compact(V, T):
    u, inv = np.unique(T, return_inverse=True)
    return V[u], inv.reshape(-1, 3)


class Sheet:
    """Plocha rozřezávaná křivkami: split() vloží hranu přesně na phi = 0, díly se poznají podle štítku trojúhelníku."""

    def __init__(self, V, T, f):
        self.V, self.T, self.f, self.L = V, T, f, np.zeros(len(T), int)

    def split(self, phi):
        """phi = funkce (V) → vzdálenost. Vrátí masku trojúhelníků uvnitř (phi < 0)."""
        d = np.asarray(phi(self.V), float)
        d = np.where(np.abs(d) < 2e-5, 2e-5, d)
        s = d[self.T] < 0
        n = s.sum(1)
        keep, cut = (n == 0) | (n == 3), (n == 1) | (n == 2)
        T, C, odd = self.T[keep], self.T[cut], np.where(n[cut] == 1, True, False)
        lone = np.argmax(s[cut] == odd[:, None], axis=1)  # osamocený vrchol
        r = np.arange(len(C))
        a, b, c = C[r, lone], C[r, (lone + 1) % 3], C[r, (lone + 2) % 3]
        E = np.sort(np.concatenate([np.stack([a, b], 1), np.stack([a, c], 1)]), axis=1)
        ue, inv = np.unique(E, axis=0, return_inverse=True)
        inv = inv.reshape(-1)
        t = (d[ue[:, 0]] / (d[ue[:, 0]] - d[ue[:, 1]]))[:, None]
        W = self.V[ue[:, 0]] * (1 - t) + self.V[ue[:, 1]] * t
        o = len(self.V)
        ab, ac = o + inv[:len(C)], o + inv[len(C):]
        L = self.L[cut]
        self.V = np.concatenate([self.V, W])
        self.T = np.concatenate([T, np.stack([a, ab, ac], 1), np.stack([ab, b, c], 1), np.stack([ab, c, ac], 1)])
        self.L = np.concatenate([self.L[keep], L, L, L])
        return np.concatenate([n[keep] == 3, odd, ~odd, ~odd])

    def mark(self, phi, label, only=None):
        """Trojúhelníky uvnitř phi dostanou nový štítek (jen ty, které teď mají některý z only)."""
        m = self.split(phi)
        if only is not None:
            m &= np.isin(self.L, only)
        self.L[m] = label

    def part(self, *labels):
        return compact(self.V, self.T[np.isin(self.L, labels)])


def decimate(V, T, faces):
    if len(T) <= faces or not len(T):
        return V, T
    me = bpy.data.meshes.new("d")
    me.from_pydata(V.tolist(), [], T.tolist())
    ob = bpy.data.objects.new("d", me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio = faces / len(T)
    m.use_collapse_triangulate = True
    v, t = arrays(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh())
    bpy.data.objects.remove(ob)
    return v, t


def rim_edges(T):
    """Okrajové hrany (v pořadí podle trojúhelníku)."""
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    _, i, n = np.unique(np.sort(E, 1), axis=0, return_index=True, return_counts=True)
    return E[i[n == 1]]


def orient(V, T, N):
    a, b, c = (V[T[:, i]] for i in range(3))
    flip = np.einsum("ij,ij->i", np.cross(b - a, c - a), N[T].sum(1)) < 0
    T = T.copy()
    T[flip] = T[flip][:, ::-1]
    return T


class Model:
    def __init__(self):
        self.parts = []  # V, T, N, materiál (po vrcholech), jen jednou?

    def add(self, V, T, N, kind, once=False):
        V, T, N = np.asarray(V, float), np.asarray(T, int), np.asarray(N, float)
        if not len(T):
            return
        kind = np.full(len(V), K[kind]) if isinstance(kind, str) else np.asarray(kind)
        self.parts.append((V, orient(V, T, N), N, kind, once))

    def flat(self, V, T, kind, once=False, smooth=False, out=None):
        """Díl bez předepsané plochy: ploché nebo zprůměrované normály."""
        V, T = np.asarray(V, float), np.asarray(T, int)
        n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        if smooth:
            N = np.zeros_like(V)
            for i in range(3):
                np.add.at(N, T[:, i], n)
            self.add(V, T, unit(N), kind, once)
        else:
            self.add(V[T].reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3), np.repeat(unit(n), 3, 0), kind, once)

    def solid(self, f, lo, hi, h, faces, kind, once=False, cuts=()):
        """Těleso z funkce; cuts = [(phi, materiál)] rozdělí povrch na víc materiálů s čistou hranou."""
        S = Sheet(*iso(f, lo, hi, h), f)
        for i, (phi, _) in enumerate(cuts):
            S.mark(phi, i + 1)
        for i, k in enumerate([kind] + [c[1] for c in cuts]):
            v, t = decimate(*S.part(i), int(faces * np.mean(S.L == i)) + 8)
            if len(t):
                v = settle(f, v, 2, False)
                self.add(v, t, unit(grad(f, v)), k, once)

    def lathe(self, prof, kind, n=48, c=(0, 0, 0), axis="x", smooth=30, once=False):
        """Rotační těleso kolem osy x (nebo y). Hrany ostřejší než smooth stupňů zůstanou ostré."""
        P = np.array(prof, float)
        seg = np.diff(P, axis=0)
        m = np.stack([-seg[:, 1], seg[:, 0]], 1)
        m = m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
        v, t, nn = [], [], []
        for i in range(len(seg)):
            ends = []
            for j, k in ((i, i - 1), (i + 1, i + 1)):
                q = m[i]
                if 0 <= k < len(seg) and m[i] @ m[k] > cos(smooth * pi / 180):
                    q = m[i] + m[k]
                ends.append((P[j], q / np.linalg.norm(q)))
            o = len(v)
            for a in np.arange(n) * 2 * pi / n:
                for p, q in ends:
                    v.append((p[0], p[1] * cos(a), p[1] * sin(a)))
                    nn.append((q[0], q[1] * cos(a), q[1] * sin(a)))
            for a in range(n):
                p, q = o + 2 * a, o + 2 * ((a + 1) % n)
                if P[i][1] > 1e-6:
                    t.append((p, q, p + 1))
                if P[i + 1][1] > 1e-6:
                    t.append((p + 1, q, q + 1))
        v, nn = np.array(v), np.array(nn)
        if axis == "y":
            v, nn = v[:, [1, 0, 2]], nn[:, [1, 0, 2]]
        self.add(v + np.array(c), t, nn, kind, once)

    def merged(self, want):
        """Spojí díly; want(kind, once) vybírá trojúhelníky."""
        Vs, Ts, Ns, Cs, o = [], [], [], [], 0
        for V, T, N, C, once in self.parts:
            m = want(C[T[:, 0]], once)
            if not m.any():
                continue
            u, inv = np.unique(T[m], return_inverse=True)
            Vs.append(V[u]), Ns.append(N[u]), Cs.append(C[u]), Ts.append(inv.reshape(-1, 3) + o)
            o += len(u)
        if not Vs:
            return np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3)), np.zeros(0, int)
        return np.concatenate(Vs), np.concatenate(Ts), np.concatenate(Ns), np.concatenate(Cs)


# ======================= Auto =======================
def build(p, h, detail):
    f, M = Shape(p), Model()
    ya, zr, ra = p["axle"], p["wr"], p["arch"]
    top = max(z for _, z in p["roof"]) + .08
    V, T = iso(f, (-3 * h, -p["tail"] - .1, .1), (1.02, p["nose"] + .1, top), h)
    V = settle(f, V, 3, False)
    S = Sheet(V, T, f)
    S.mark(lambda v: v[:, 0], -1)  # levou polovinu pryč
    S.V[np.abs(S.V[:, 0]) < 1e-4, 0] = 0
    S.T, S.L = S.T[S.L >= 0], S.L[S.L >= 0]

    def parts(v):
        return f.cabin(*v.T)
    front = lambda v: v[:, 0] + (p["nose"] - v[:, 1])  # noqa: E731  obvodová souřadnice od středu přídě
    rear = lambda v: v[:, 0] + (p["tail"] + v[:, 1])  # noqa: E731
    big = lambda ok, d: np.where(ok, d, 1.0)  # noqa: E731
    fz = p.get("fz", lambda z: z)  # výšky zadané pro základní model převede na tento
    PAINT, GAP, BLACK, GLASS, PLAST, LAMP, GRILLE, INTAKE, POCKET, TAIL, STRIP, WHITE, AMBER, HOLE, RED = range(15)

    # --- skla: okraj otvoru se počítá od sousedních ploch, takže sloupky mají stálou šířku ---
    def glass_side(v):
        s, w, b, r = parts(v)
        return big((v[:, 2] > fz(.93)) & (v[:, 0] > .3), smax(smax(area(p["glass"], v[:, 1], v[:, 2]), w + .028, .03), r + .046, .04))

    def glass_front(v):
        s, w, b, r = parts(v)
        base = fz(.992) - .035 * (v[:, 0] / .7) ** 2 - v[:, 2]
        return big((v[:, 1] > -.6) & (w > -.045), smax(smax(s + .052, r + .036, .05), base, .03))

    def glass_back(v):
        s, w, b, r = parts(v)
        return big((v[:, 1] < -1.2) & (b > -.045), smax(smax(s + .058, r + .062, .07), fz(1.045) - v[:, 2], .06))

    S.mark(glass_side, BLACK)
    S.mark(glass_front, BLACK)
    S.mark(glass_back, BLACK)
    side_in = lambda v: smax(glass_side(v) + .012, np.max([w - np.abs(v[:, 1] - y) for y, w in p["pillars"]], 0) - .0, .012)  # noqa: E731
    S.mark(side_in, GLASS, [BLACK])
    S.mark(lambda v: glass_front(v) + .024, GLASS, [BLACK])
    S.mark(lambda v: glass_back(v) + .026, GLASS, [BLACK])

    # --- černé spodky, stěrače, maska, světla ---
    low = lambda v: v[:, 2] - f.floor_(v[:, 1]) - .042 - p.get("clad", 0)  # noqa: E731
    S.mark(low, PLAST, [PAINT])
    S.mark(lambda v: big(v[:, 1] < -1.7, area(p["diffuser"], rear(v), v[:, 2])), PLAST, [PAINT])
    ru, rz, rw, rh = p["reflector"]
    S.mark(lambda v: big(v[:, 1] < -1.6, area([(ru - rw, rz - rh), (ru + rw, rz - rh * .4), (ru + rw, rz + rh * 1.6), (ru - rw, rz + rh)], rear(v), v[:, 2], .008)), RED, [PAINT, PLAST])
    S.mark(lambda v: big(v[:, 1] > p["nose"] - .6, area(p["grille"], front(v), v[:, 2])), GRILLE)
    S.mark(lambda v: big(v[:, 1] > p["nose"] - .6, area(p["intake"], front(v), v[:, 2])), INTAKE, [PAINT, PLAST])
    if p["pocket"]:
        S.mark(lambda v: big(v[:, 1] > 1.2, area(p["pocket"], front(v), v[:, 2])), POCKET, [PAINT, PLAST])
    S.mark(lambda v: big(v[:, 1] > 1.0, area(p["lamp"], front(v), v[:, 2])), LAMP, [PAINT])
    tl = lambda v: big(v[:, 1] < -1.2, area(p["tail_lamp"], rear(v), v[:, 2]))  # noqa: E731
    S.mark(tl, TAIL, [PAINT])
    for k, lab in (("tail_strip", STRIP), ("tail_white", WHITE), ("tail_amber", AMBER)):
        S.mark(lambda v: big(v[:, 1] < -1.2, area(p[k], rear(v), v[:, 2])), lab, [TAIL])

    # --- spáry ---
    def even(phi, near=.03):
        """Přepočítá phi na vzdálenost měřenou po povrchu, aby spára byla všude stejně široká i na šikmých plochách."""
        def g(v):
            d = np.array(phi(v), float)
            i = np.flatnonzero(np.abs(d) < near)
            q, N = v[i], unit(grad(f, v[i]))
            G = grad(lambda x, y, z: phi(np.stack([x, y, z], 1)), q)
            G -= N * (G * N).sum(1, keepdims=True)
            d[i] /= np.clip(np.linalg.norm(G, axis=1), .12, 1.5)
            return d
        return g

    def gap(phi, w=.0028, only=(PAINT,)):
        phi = even(phi)
        a = S.split(lambda v: phi(v) - w)
        S.L[a & np.isin(S.L, only)] += 100
        b = S.split(lambda v: phi(v) + w)
        S.L[~b & (S.L >= 100) & (np.abs(phi(S.V[S.T].mean(1))) < 2 * w)] = GAP
        S.L[S.L >= 100] -= 100

    def within(ok, d):
        """Mimo oblast ok spára není: vzdálenost se tam jen odsune od nuly, znaménko zůstane."""
        return np.where(ok, d, np.where(d < 0, -1.0, 1.0))
    bonnet = lambda v: big((v[:, 1] > .5) & (v[:, 2] > .6), area(p["bonnet"], v[:, 0], v[:, 1]))  # noqa: E731
    gap(bonnet)
    # mezi kapotou a sklem je černý kryt stěračů
    S.mark(lambda v: big((v[:, 1] > .55) & (v[:, 1] < 1.2) & (v[:, 2] > fz(.85)), np.maximum(np.maximum(.010 - parts(v)[1], -bonnet(v)), v[:, 0] - .735 - p.get("dx", 0))), PLAST, [PAINT])

    def door(v):
        body = area(p["doors"], v[:, 1], v[:, 2])
        frame = np.where(np.abs(v[:, 1]) < 1.8, glass_side(v) - .022, 1.0)
        c, up = parts(v), v[:, 2] > fz(.97)
        return within((v[:, 0] > .3) & ~(up & ((c[0] < -.05) | (c[1] > -.010))), smin(body, frame, .02))
    gap(door)
    gap(lambda v: within((v[:, 0] > .3) & (door(v) < 0), v[:, 1] - p["split"]))
    gate = lambda v: within((v[:, 1] < .57 - p["tail"]) & (parts(v)[3] < -.055), smax(area(p["gate"], v[:, 0], v[:, 2]), parts(v)[0] + .030, .04))  # noqa: E731
    gap(gate, only=(PAINT, TAIL, STRIP))
    # nárazníky končí spárou od podběhu ke světlu
    for k, y0, y1, z0, z1 in p.get("seams", [(1, ya + .325, ya + .385, fz(.575), fz(.800)), (-1, -ya - .335, -ya - .385, fz(.640), fz(.830))]):
        gap(lambda v: within((v[:, 1] * k > 1.3) & (v[:, 0] > .4) & (v[:, 2] > z0) & (v[:, 2] < z1), v[:, 1] - np.interp(v[:, 2], [z0, z1], [y0, y1])), .0024)

    # --- podběhy ---
    for s in (ya, -ya):
        if p.get("clad"):  # plastový lem
            S.mark(lambda v: big((v[:, 0] > .45) & (v[:, 2] < fz(.90)), np.hypot(v[:, 1] - s, v[:, 2] - zr) - ra - p["clad"]), PLAST, [PAINT, GAP])
        S.mark(lambda v: big(v[:, 0] > .45, np.hypot(v[:, 1] - s, v[:, 2] - zr) - ra), HOLE)

    n = detail
    outer = [((PAINT,), "paint", 7600), ((GAP,), "gap", 1500), ((BLACK,), "gloss", 900), ((GLASS,), "glass", 900), ((PLAST,), "matte", 700),
             ((TAIL,), "red", 260), ((STRIP,), "tail", 260), ((WHITE,), "white", 40), ((AMBER,), "amber", 40), ((RED,), "red", 24), ((LAMP,), "lens", 260)]
    for labs, kind, faces in outer:
        v, t = decimate(*S.part(*labs), int(faces * n))
        if not len(t):
            continue
        v[np.abs(v[:, 0]) < 4e-4, 0] = 0  # poloviny na sebe musí navazovat přesně
        v = settle(f, v, 3)
        N = unit(grad(f, v))
        N[v[:, 0] < 1e-6, 0] = 0
        M.add(v, t, unit(N), kind)

    # --- zapuštěné díly: dno posunuté dovnitř + stěna po obvodu ---
    def recess(lab, depth, floor_kind, wall_kind, faces, dirn):
        v, t = decimate(*S.part(lab), int(faces * n))
        if not len(t):
            return
        v = settle(f, v, 3)
        N = unit(grad(f, v))
        w = v + np.array(dirn) * depth
        M.add(w, t, N, floor_kind)
        E = rim_edges(orient(v, t, N))
        E = E[~((v[E[:, 0], 0] < 1e-5) & (v[E[:, 1], 0] < 1e-5))]
        a, b, c, d = v[E[:, 0]], v[E[:, 1]], w[E[:, 1]], w[E[:, 0]]
        q = np.stack([a, b, c, d], 1).reshape(-1, 3)
        nn = np.repeat(unit(np.cross(b - a, d - a)), 4, 0)
        i = np.arange(len(E))[:, None] * 4
        M.add(q, np.concatenate([i + [0, 1, 2], i + [0, 2, 3]]), nn, wall_kind)
    recess(GRILLE, .022, "grille", "gloss", 160, (0, -1, 0))
    recess(INTAKE, .040, "grille", "matte", 160, (0, -1, 0))
    recess(POCKET, .022, "matte", "matte", 120, (-.35, -.93, 0))
    recess(LAMP, .045, "bowl", "bowl", 300, (-.45, -.89, 0))

    # --- vnitřek světlometu: proužek denního svícení a dvě čočky ---
    def on_nose(u, z, back=0.0):
        """Bod na přídi: u po obvodu od osy, výška z."""
        lo, hi = 0.0, u
        for _ in range(40):
            x = (lo + hi) / 2
            y = p["nose"] - (u - x)
            if f(np.array([x]), np.array([y]), np.array([z]))[0] < 0:
                lo, hi = x, hi
            else:
                lo, hi = lo, x
        return np.array([lo, p["nose"] - (u - lo), z])
    D = Sheet(*S.part(LAMP), f)
    D.mark(lambda v: area(p["drl"], front(v), v[:, 2], .006), 1)
    v, t = decimate(*D.part(1), int(240 * n))
    N = unit(grad(f, v))
    M.add(v - N * .010, t, N, "beam")
    for u, z, r in p["beams"]:
        c = on_nose(u, z) + np.array([-.45, -.89, 0]) * .030
        M.lathe([(-.006, r * 1.14), (.004, r * 1.12), (.008, r * 1.04), (.004, r * .93)], "chrome", 28, c, "y")
        M.lathe([(.004, r * .93)] + [(.004 + .016 * sin(a), r * .93 * cos(a)) for a in np.linspace(.25, pi / 2, 6)], "beam", 28, c, "y", 60)
    if p["pocket"] and p["fog"]:
        u, z, r = p["fog"]
        c = on_nose(u, z) + np.array([-.62, -.78, 0]) * .034
        M.lathe([(-.01, r * 1.18), (.008, r * 1.12), (.008, r)], "gloss", 24, c, "y")
        M.lathe([(.006, r)] + [(.006 + .006 * sin(a), r * cos(a)) for a in np.linspace(.3, pi / 2, 4)], "beam", 24, c, "y", 60)

    # --- podběhy: lem a černá vana, spodek auta ---
    for s in (ya, -ya):
        A = np.linspace(-.62, pi + .62, 45)
        yy, zz = s + ra * np.cos(A), zr + ra * np.sin(A)
        ok = zz > fz(.17)
        yy, zz = yy[ok], zz[ok]
        xo = f.width(yy, zz)
        for _ in range(60):  # kde se nárazník stáčí, je povrch blíž k ose než samotný bok
            xo = xo - np.clip(f(xo, yy, zz), -.01, .01)
        rad = np.stack([0 * yy, s - yy, zr - zz], 1) / ra
        for x0, x1, kind in ((xo, xo - .016, "matte" if p.get("clad") else "paint"), (xo - .016, 0 * xo + .54, "matte")):
            v = np.concatenate([np.stack([x0, yy, zz], 1), np.stack([x1, yy, zz], 1)])
            m = len(yy)
            i = np.arange(m - 1)[:, None]
            M.add(v, np.concatenate([i + [0, 1, m], i + [1, m + 1, m]]), np.concatenate([rad, rad]), kind)
        m = len(yy)
        v = np.concatenate([[[.54, s, zr]], np.stack([0 * yy + .54, yy, zz], 1)])
        i = np.arange(1, m)[:, None]
        M.add(v, np.concatenate([0 * i, i, i + 1], 1), np.tile([1., 0, 0], (m + 1, 1)), "matte")
    under = [(-p["tail"] + .16, fz(.28)), (-ya - ra, fz(.24)), (ya + ra, fz(.23)), (p["nose"] - .22, fz(.24))]
    v = [(x, y, z) for y, z in under for x in (0, .56)]
    M.add(v, [(i, i + 1, i + 2) for i in range(0, 6, 2)] + [(i + 1, i + 3, i + 2) for i in range(0, 6, 2)], np.tile([0, 0, -1.], (len(v), 1)), "matte")
    M.add([(x, y, fz(.235)) for y in (ra - ya, ya - ra) for x in (.54, .84 + p.get("dx", 0))], [(0, 1, 2), (1, 3, 2)], np.tile([0, 0, -1.], (4, 1)), "matte")

    # --- zrcátka, kliky ---
    mx, my, mz = p["mirror"]

    def mirror(X, Y, Z):
        b = rbox(X, Y + .10 * (X - mx), Z - .10 * (X - mx), (mx, my, mz), (.108, .062, .068), .048)
        b = smax(b, my - .040 - .1 * (X - mx) - Y, .008)
        return smin(b, capsule(X, Y, Z, (mx - .15, my + .045, mz - .085), (mx - .05, my + .02, mz - .05), .024, .028), .03)
    M.solid(mirror, (mx - .2, my - .12, mz - .14), (mx + .15, my + .12, mz + .12), .006, int(620 * n),
            "paint", cuts=[(lambda v: v[:, 2] - mz + .044, "gloss"), (lambda v: np.maximum(v[:, 1] - (my - .0385 - .1 * (v[:, 0] - mx)), rbox(v[:, 0], 0, v[:, 2] - .10 * (v[:, 0] - mx), (mx, 0, mz), (.098, 1, .058), .04)), "chrome")])
    for y, z in p["handle"]:
        x = f.width(np.array([y]), np.array([z]))[0]
        M.solid(lambda X, Y, Z: rbox(X, Y, Z, (x + .006, y, z), (.020, .098, .0135), .012), (x - .03, y - .12, z - .03), (x + .05, y + .12, z + .03), .004, int(150 * n), "paint")

    # --- kabina ---
    seat = lambda x, y, z: lambda X, Y, Z: smin(smin(  # noqa: E731
        rbox(X, Y + .24 * (Z - z), Z, (x, y, z + .33), (.225, .055, .33), .05), rbox(X, Y, Z, (x, y + .26, z), (.23, .27, .075), .05), .05),
        rbox(X, Y + .24 * (Z - z), Z, (x, y - .005, z + .745), (.115, .045, .075), .04), .02)
    lift = fz(.50) - .50
    zs = .50 + lift
    M.solid(seat(.36, -.30, zs), (.05, -.75, zs - .1), (.65, .35, zs + .95), .018, 420, "cabin")
    M.solid(lambda X, Y, Z: rbox(X, Y + .30 * (Z - zs), Z, (0, -1.10, zs + .34), (.60, .07, .36), .06), (0, -1.5, zs - .1), (.7, -.8, zs + .85), .022, 160, "cabin")
    M.solid(lambda X, Y, Z: rbox(X, Y + .30 * (Z - zs), Z, (.33, -1.10, zs + .74), (.12, .045, .08), .04), (.15, -1.45, zs + .55), (.5, -1.0, zs + .95), .016, 100, "cabin")
    dash = p.get("dash", .60)
    M.solid(lambda X, Y, Z: smax(rbox(X, Y, Z, (0, dash, .80 + lift), (.72, .26, .17), .07), f(X, Y, Z) + .03, .02), (0, dash - .3, .6 + lift), (.8, dash + .35, 1.05 + lift), .02, 240, "cabin")
    wy, wz = dash - .33, .90 + lift  # volant vlevo
    M.solid(lambda X, Y, Z: smin(np.hypot(np.hypot(X + .36, (Z - wz) * .92 + (Y - wy) * .39) - .175, (Y - wy) * .92 - (Z - wz) * .39) - .014,
                                 capsule(X, Y, Z, (-.53, wy, wz), (-.19, wy, wz), .018), .02), (-.6, wy - .15, wz - .25), (-.1, wy + .15, wz + .25), .008, 420, "cabin", True)
    v = np.array([(x, y, .42 + lift) for x in (0, .78 + p.get("dx", 0)) for y in (.22 - p["tail"], ya - .275)])
    M.add(v, [(0, 1, 2), (1, 3, 2)], np.tile([0, 0, 1.], (4, 1)), "cabin")

    # --- anténa, stěrače ---
    yr = p["back"][-1][1] * -1 + .19
    zr0 = float(f.roof_(yr))
    M.solid(lambda X, Y, Z: smax(np.hypot(X / .5, (Y - yr - .35 * (Z - zr0)) * .36) * .6 - .017 * np.clip(1 - (Z - zr0) / .062, 0, 1) ** .6, zr0 - .02 - Z, .003),
            (-.05, yr - .14, zr0 - .02), (.05, yr + .16, zr0 + .08), .004, 160, "gloss", True)

    def ws(x, z):  # bod na čelním skle
        q = (x / .6) ** 2
        return np.array([x, float(f.screen_(z)) - p["screen_c"][0] * q - p["screen_c"][1] * q * q, z])
    for a, b in (((-.56, fz(1.000)), (.02, fz(1.035))), ((.05, fz(1.000)), (.60, fz(1.045)))):
        pts = np.array([ws(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, 7)])
        off = np.array([0, .47, .88])
        v, t = [], []
        for q in pts:
            v += [q + off * .004 + [0, .010, -.006], q + off * .022, q + off * .004 - [0, .010, -.006]]
        for i in range(6):
            o = i * 3
            t += [(o, o + 3, o + 1), (o + 1, o + 3, o + 4), (o + 1, o + 4, o + 2), (o + 2, o + 4, o + 5)]
        M.flat(v, t, "matte", True)
    return f, M


# ======================= Kolo =======================
def build_wheel(p, detail):
    """Pravé kolo, střed v počátku, líc k +x."""
    M, R, w = Model(), p["wr"], p["tyre"] / 2
    r = R * .705  # ráfek
    prof = [(-w * .86, r * 1.0), (-w * .98, r * 1.08), (-w, r * 1.22), (-w * .95, R * .93), (-w * .80, R * .985)]
    for g in (-.45, 0, .45):  # obvodové drážky
        prof += [(w * g - .0045, R), (w * g - .003, R - .007), (w * g + .003, R - .007), (w * g + .0045, R)]
    prof += [(w * .80, R * .985), (w * .95, R * .93), (w * 1.0, r * 1.22), (w * .98, r * 1.08), (w * .90, r * 1.0)]
    M.lathe(prof, "rubber", 44, smooth=50)
    M.lathe([(w * .84, r * 1.03), (w * .95, r * 1.02), (w * .97, r * .985), (w * .90, r * .955)], "rim", 44)
    M.lathe([(w * .90, r * .955), (w * .55, r * .93), (-w * .8, r * .90)], "rimdark", 44)
    M.lathe([(-w * .1, r * .92), (-w * .1, .0)], "matte", 24)
    M.lathe([(0, r * .66), (.012, r * .66), (.012, r * .30)], "chrome", 32)  # brzdový kotouč

    def lic(rr):  # vydutí ráfku
        return w * .52 + .040 * (rr / r) ** 2 - .010 * np.exp(-(rr / .035) ** 2)

    def spokes(X, Y, Z):
        rr = np.hypot(Y, Z)
        a = np.arctan2(Z, Y)
        a = np.abs(np.mod(a + pi / 5, 2 * pi / 5) - pi / 5)  # pět dvojitých paprsků
        u, v = rr * np.cos(a), rr * np.sin(a)
        c = .013 + .20 * np.clip(u - .03, 0, None)
        d = np.abs(v - c) * .98 - (.0135 - .018 * np.clip(u - .10, 0, .2))
        d = smin(d, rr - .052, .03)
        d = smin(d, np.abs(rr - r * .985) - .010, .022)
        face = lic(rr)
        return smax(smax(d, np.abs(X - face + .014) - .014, .007), rr - r * .985, .004)
    M.solid(spokes, (0, -r - .01, -r - .01), (w + .02, r + .01, r + .01), .0042, int(3000 * detail),
            "rimdark", cuts=[(lambda v: lic(np.hypot(v[:, 1], v[:, 2])) - .0022 - v[:, 0], "rim")])
    M.lathe([(w * .52 + .002, .029), (w * .52 + .007, .027), (w * .52 + .008, 0)], "gloss", 20)
    for i in range(5):
        a = (i + .5) * 2 * pi / 5
        c = (w * .52 - .002, .041 * cos(a), .041 * sin(a))
        M.lathe([(0, .0065), (.007, .0065), (.007, 0)], "rimdark", 6, c)
    return M


# ======================= Zastínění =======================
def occlusion(M, kind_out, mirrored, ground, n=72, reach=1.1):
    """Podíl volné oblohy nad každým vrcholem (paprsky ve scéně celého auta)."""
    V, T, N, C = M
    Bv, Bt, _, Bc = kind_out
    solid = ~np.isin(Bc[Bt[:, 0]], CLEAR)
    Bt = Bt[solid]
    if mirrored:
        m = Bv * [-1, 1, 1]
        Bv, Bt = np.concatenate([Bv, m]), np.concatenate([Bt, Bt[:, ::-1] + len(Bv)])
    tree = BVHTree.FromPolygons(Bv.tolist(), Bt.tolist())
    i = np.arange(n) + .5
    ph, ct = i * pi * (3 - 5 ** .5), np.sqrt(1 - i / n)  # kosinově rozložené směry
    st = np.sqrt(1 - ct * ct)
    A = np.empty(len(V))
    for k in range(len(V)):
        nn = N[k]
        t = np.cross(nn, [1, 0, 0] if abs(nn[0]) < .8 else [0, 1, 0])
        t /= np.linalg.norm(t)
        b = np.cross(nn, t)
        D = np.outer(st * np.cos(ph), t) + np.outer(st * np.sin(ph), b) + np.outer(ct, nn)
        o, s = Vector(V[k] + nn * .004), 0.0
        for d in D:
            hit = tree.ray_cast(o, Vector(d), reach)[3]
            q = 1.0 if hit is None else min(1.0, hit / reach) ** 1.5 * .8
            if ground and d[2] < 0:
                q = min(q, min(1.0, V[k][2] / max(-d[2], 1e-3) / reach) * .9)
            s += q
        A[k] = s / n
    return A


# ======================= Zápis =======================
def b64(x):
    return base64.b64encode(x.tobytes()).decode()


def order(V, T):
    """Pořadí trojúhelníků a vrcholů, při kterém spolu sousedí i v paměti: kreslí se rychleji a líp se komprimuje."""
    near = [[] for _ in range(len(V))]
    for i, t in enumerate(T):
        for v in t:
            near[v].append(i)
    done, out, cache = np.zeros(len(T), bool), [], []
    start = iter(np.lexsort((V[T].mean(1)[:, 0], V[T].mean(1)[:, 2].round(1), V[T].mean(1)[:, 1].round(1))))
    while len(out) < len(T):
        best, bs = -1, -1
        for v in reversed(cache[-16:]):
            for i in near[v]:
                if not done[i]:
                    s = sum(3 if w in cache[-3:] else 2 if w in cache[-16:] else 0 for w in T[i]) + 1 / len(near[v])
                    if s > bs:
                        best, bs = i, s
        if best < 0:
            best = next(i for i in start if not done[i])
        done[best] = True
        out.append(best)
        for v in T[best]:
            near[v].remove(best)
            if v in cache:
                cache.remove(v)
            cache.append(v)
        cache = cache[-24:]
    T = T[out]
    u, first = np.unique(T, return_index=True)
    perm = u[np.argsort(first)]
    inv = np.empty(len(V), int)
    inv[perm] = np.arange(len(perm))
    return perm, inv[T]


def delta(q):
    """Rozdíly proti předchozímu vrcholu, zvlášť dolní a horní bajty."""
    d = np.diff(q.astype(np.int64), axis=0, prepend=0)
    z = np.where(d < 0, -2 * d - 1, 2 * d).astype(np.uint32)
    return z


def pack(groups, ao):
    """groups = [(V, T, N, C)] → jedna síť; pořadí skupin je dáno (neprůhledné, průhledné, jen jednou)."""
    Vs, Ns, Cs, As, Ts, counts, o = [], [], [], [], [], [], 0
    for (V, T, N, C), A in zip(groups, ao):
        if len(T):
            perm, T = order(V, T)
            Vs.append(V[perm]), Ns.append(N[perm]), Cs.append(C[perm]), As.append(A[perm]), Ts.append(T + o)
            o += len(perm)
        counts.append(int(len(T) * 3))
    V, N, C, A, T = (np.concatenate(x) for x in (Vs, Ns, Cs, As, Ts))
    assert len(V) < 65536
    lo, hi = V.min(0), V.max(0)
    step = float((hi - lo).max()) / 16380  # 0,25 mm
    lo = np.floor(lo / step) * step  # osa auta padne přesně na mřížku, jinak by mezi polovinami prosvítalo pozadí
    q = np.round((V - lo) / step).astype(int)
    z = delta(q)
    N = unit(N)
    n = np.round(N * 127).astype("i1")
    nd = np.diff(n.astype(int), axis=0, prepend=0).astype("i1")
    a = np.round(np.clip(A, 0, 1) * 127).astype("u1")
    i = T.reshape(-1)
    top = np.maximum.accumulate(np.concatenate([[-1], i[:-1]])) + 1
    code = top - i  # 0 = nový vrchol, jinak jak dávno byl použit
    return {"lo": [float("%.9g" % x) for x in lo], "step": step, "n": len(V), "count": counts,
            "p": b64(np.concatenate([(z & 255).T.reshape(-1), (z >> 8).T.reshape(-1)]).astype("u1")), "q": b64(nd.T.copy()), "a": b64(np.diff(a, prepend=np.uint8(0))),
            "c": b64(C.astype("u1")), "i": b64(np.concatenate([code & 255, code >> 8]).astype("u1"))}


def export(p, h, detail):
    f, M = build(p, h, detail)
    clear = lambda c: np.isin(c, CLEAR)  # noqa: E731
    G = [M.merged(lambda c, o: ~clear(c) & (not o)), M.merged(lambda c, o: clear(c) & (not o)), M.merged(lambda c, o: np.full(len(c), o))]
    ao = [occlusion(g, G[0], True, True) if i != 1 else np.ones(len(g[0])) for i, g in enumerate(G)]
    out = {"body": pack(G, ao)}
    W = build_wheel(p, detail)
    g = W.merged(lambda c, o: np.full(len(c), True))
    out["wheel"] = pack([g], [occlusion(g, g, False, False, reach=.25)])
    P = lambda x, y, z: settle(f, np.array([[x, y, z]], float), 8)[0]  # noqa: E731
    beam = [b for b in p["beams"]][-1]
    ux = np.linspace(0, .9, 400)  # poloha světel pro záři
    fr = np.array([f(ux, p["nose"] - (beam[0] - ux), 0 * ux + beam[1])])[0]
    x = float(ux[np.argmin(np.abs(np.where(ux <= beam[0], fr, 9)))])
    rl = P(.72, -p["tail"] + .06, p["tail_lamp"][0][1] + .06)
    out["meta"] = {k: [round(float(t), 3) for t in v] for k, v in {
        "axle": (p["wx"], p["axle"], p["wr"]), "head": (x, p["nose"] - (beam[0] - x), beam[1]), "tail": rl,
        "plateF": (max(P(0, p["nose"], p["plate_f"] + d)[1] for d in (-.055, 0, .055)), p["plate_f"]),
        "plateR": (min(P(0, -p["tail"], p["plate_r"] + d)[1] for d in (-.055, 0, .055)), p["plate_r"]), "roof": (float(f.roof_(-.12)),)}.items()}
    print("  karoserie %d + skla %d + jednou %d trojúhelníků (polovina), kolo %d, vrcholů %d + %d" % (*[len(g[1]) for g in G], len(W.merged(lambda c, o: np.full(len(c), True))[1]), out["body"]["n"], out["wheel"]["n"]))
    return out, G, g


# SUV: vyšší stavba, větší kola, plastové lemy, velká maska a úzká světla.
SUV = restyle(
    HATCH, [(-2.02, -2.12), (-1.72, -1.86), (-1.275, -1.33), (-.215, -.235), (.80, .80), (1.275, 1.33), (2.10, 2.17)],
    [(.14, .235), (.50, .600), (.88, .985), (1.0, 1.105), (1.46, 1.640)], .025, wr=.350, arch=.392, tyre=.225, clad=.040, flare=.026,
    lamp=[(.50, .840, .012), (.50, .872, .012), (.74, .892, .2), (1.06, .925, .2), (1.36, .955, .006), (1.26, .905, .05), (1.05, .855, .1), (.78, .832, .1)],
    drl=[(.52, .850), (.52, .862), (.78, .8545, .1), (1.03, .879, .1), (1.20, .912, .05), (1.27, .938), (1.24, .904, .05), (1.05, .8645, .1), (.78, .8405, .1)],
    beams=[(.70, .868, .019), (.80, .874, .019), (.90, .884, .019)],
    grille=[(0, .660, 0), (.36, .660, .03), (.485, .740, .03), (.485, .868, .02), (0, .878, 0)],
    intake=[(0, .330, 0), (.56, .330, .03), (.68, .410, .03), (.60, .490, .03), (0, .495, 0)],
    pocket=[(.72, .590, .02), (.98, .620, .02), (1.02, .740, .02), (.90, .760, .02), (.72, .720, .02)], fog=(.820, .672, .036), plate_f=.612)
# Městské auto: krátké převisy, velká kulatější světla.
CITY = restyle(
    HATCH, [(-2.02, -1.735), (-1.72, -1.515), (-1.275, -1.150), (-.215, -.260), (.80, .725), (1.275, 1.175), (2.10, 1.800)],
    [(.14, .150), (.50, .500), (.88, .875), (1.0, .995), (1.46, 1.500)], -.050, wr=.300, arch=.332, tyre=.185, crease_a=.011, flare=.017,
    lamp=[(.46, .655, .05), (.455, .735, .05), (.66, .800, .10), (.98, .840, .06), (1.045, .790, .05), (.96, .690, .08), (.72, .635, .08)],
    drl=[(.63, .7270, .02), (.63, .7390, .02), (.78, .7580, .05), (.955, .7700, .02), (.955, .7580, .02), (.79, .7460, .05)],
    beams=[(.575, .705, .036), (.815, .700, .036)],
    grille=[(0, .668, 0), (.35, .672, .02), (.38, .700, .012), (.36, .722, .012), (0, .728, 0)],
    intake=[(0, .270, 0), (.42, .270, .05), (.50, .345, .05), (.42, .430, .05), (0, .435, 0)], pocket=None,
    bonnet=[(0, 1.722, 0), (.28, 1.710, .1), (.47, 1.665, .1), (.60, 1.560, .12), (.668, 1.40, .15), (.702, 1.08, .2), (.692, .715, .02), (.56, .830, .1), (0, .920, 0)],
    tail_lamp=[(.545, .700, .03), (.545, .905, .03), (.80, .930, .05), (.93, .900, .05), (.89, .720, .05), (.72, .690, .05)],
    tail_strip=[(.565, .730, .01), (.565, .888, .01), (.80, .912, .03), (.905, .888, .03), (.875, .740, .03), (.857, .740, .006), (.884, .876, .02), (.80, .894, .02), (.583, .872, .006), (.583, .730, .006)],
    tail_white=[(.61, .715, .006), (.61, .765, .006), (.72, .765, .006), (.72, .712, .006)],
    tail_amber=[(.61, .780, .006), (.61, .830, .006), (.84, .840, .006), (.835, .780, .006)])

# (tvar, krok sítě, podíl trojúhelníků); hlavní auto je vidět zblízka, ostatní jen z dálky
MODELS = {"hatch": (HATCH, .009, 1.0), "suv": (SUV, .010, .5), "city": (CITY, .010, .5)}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    blend = args[args.index("--blend") + 1] if "--blend" in args else None
    out = args[args.index("--out") + 1] if "--out" in args else OUT
    names = [a for a in args if a in MODELS] or list(MODELS)
    data = {}
    if len(names) > 1:  # každý model ve vlastním Blenderu, ať běží zároveň
        with tempfile.TemporaryDirectory() as tmp:
            run = [(k, os.path.join(tmp, k + ".js")) for k in names]
            jobs = [subprocess.Popen([bpy.app.binary_path, "-b", "--python-exit-code", "1", "-P", os.path.abspath(__file__), "--", k, "--out", o]
                                     + (["--blend", "%s-%s.blend" % (os.path.splitext(blend)[0], k)] if blend else [])) for k, o in run]
            if any([j.wait() for j in jobs]):
                sys.exit("Některý model se nepodařilo sestavit.")
            for _, o in run:
                with open(o, encoding="utf-8") as fh:
                    data.update(json.loads(fh.read().split("window.HOME_CAR = ")[1].rstrip(";\n")))
        write(out, data)
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, k in enumerate(names):
        print(k)
        data[k], G, W = export(*MODELS[k])
        if blend:
            for j, g in enumerate(G + [W]):
                me = bpy.data.meshes.new("%s-%d" % (k, j))
                me.from_pydata((g[0] + [i * 3, 0, 0]).tolist(), [], g[1].tolist())
                ob = bpy.data.objects.new(me.name, me)
                bpy.context.scene.collection.objects.link(ob)
    if blend:
        bpy.ops.wm.save_as_mainfile(filepath=blend)
    write(out, data)


def write(out, data):
    with open(out, "w", encoding="utf-8") as fh:
        fh.write("/* Vygenerováno tools/webcar.py v Blenderu – neupravujte ručně. */\n")
        fh.write("window.HOME_CAR = " + json.dumps(data, separators=(",", ":")) + ";\n")
    print("→", os.path.normpath(out), os.path.getsize(out) // 1024, "kB")


main()
