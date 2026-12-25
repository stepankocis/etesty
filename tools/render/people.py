"""Lidé: kostra -> SDF tělo a oblečení. Chodci (cyklus chůze), policista, jezdci. Metry, postava stojí v počátku a dívá se ve směru +y."""
import math

import numpy as np

import stage
from sdf import Field, capsule, cut, ellipsoid, rbox, smax, smin

V = np.array


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


LOOKS = [
    {"skin": "#e2b188", "hair": "#3b2a1f", "legs": "#2f4668", "shoe": "#e9e9e4", "style": "short"},
    {"skin": "#dba67c", "hair": "#241b16", "legs": "#343a46", "shoe": "#7c4f2e", "style": "long"},
    {"skin": "#ecc39c", "hair": "#a06c34", "legs": "#474b57", "shoe": "#24272d", "style": "short", "bag": "#4f5d3c"},
    {"skin": "#7b4d33", "hair": "#15100d", "legs": "#2a4166", "shoe": "#e9e9e4", "style": "short", "bag": "#b0642a"},
    {"skin": "#ecc09a", "hair": "#7c3d22", "legs": "#4e4258", "shoe": "#24272d", "style": "long"},
]


# ---------- pomocníci ----------
def norm(v):
    return v / max(np.linalg.norm(v), 1e-9)


def ik(a, c, l1, l2, hint):
    """Dvoučlánková končetina z a do c; hint = směr, kam se láme kloub. Vrací (kloub, konec)."""
    a, c, hint = V(a, float), V(c, float), V(hint, float)
    d = c - a
    L = min(np.linalg.norm(d), (l1 + l2) * 0.999)
    u = norm(d)
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    hgt = math.sqrt(max(l1 * l1 - x * x, 0))
    n = norm(hint - u * np.dot(hint, u))
    return a + u * x + n * hgt, a + u * L


def oriented(F, c, R, r):
    """Elipsoid natočený podle báze R (sloupce = vpravo, vpřed, nahoru)."""
    X, Y, Z = F.X - c[0], F.Y - c[1], F.Z - c[2]
    a = X * R[0, 0] + Y * R[1, 0] + Z * R[2, 0]
    b = X * R[0, 1] + Y * R[1, 1] + Z * R[2, 1]
    e = X * R[0, 2] + Y * R[1, 2] + Z * R[2, 2]
    return ellipsoid(a, b, e, (0, 0, 0), r), (a, b, e)


def basis(up, fwd):
    u = norm(V(up, float))
    f = norm(V(fwd, float) - u * np.dot(fwd, u))
    return np.stack([np.cross(f, u), f, u], axis=1)


# ---------- chůze ----------
HIP = [30, 29, 22, 12, 2, -7, -12, -6, 12, 28, 34, 32]
KNEE = [6, 17, 18, 12, 6, 8, 22, 48, 62, 46, 18, 5]
ANK = [2, -5, 2, 7, 10, 12, 2, -16, -8, 0, 3, 3]


def cyc(tab, p):
    p = (p % 1) * len(tab)
    i = int(p)
    t = p - i
    n = len(tab)
    a, b, c, d = tab[(i - 1) % n], tab[i % n], tab[(i + 1) % n], tab[(i + 2) % n]
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


def walk_pose(phase=None, k=1.0, arm_r=None):
    """phase 0–1 = fáze kroku, None = stoj. k = měřítko končetin. arm_r: (loket, zápěstí) pevná pravá paže."""
    th, sh = 0.43 * k, 0.42 * k
    J = {}
    legs = {}
    for s, name, off in ((1, "R", 0.0), (-1, "L", 0.5)):
        if phase is None:
            hip, kn, an, spread = 1, 3, 0, 0.012
        else:
            q = phase + off
            hip, kn, an, spread = cyc(HIP, q) * 0.82, cyc(KNEE, q), cyc(ANK, q), 0
        a = math.radians(hip)
        b = math.radians(hip - kn)
        h = V([s * 0.088 * k, 0, 0.0])
        kj = h + V([s * spread, math.sin(a) * th, -math.cos(a) * th])
        aj = kj + V([0, math.sin(b) * sh, -math.cos(b) * sh])
        f = b + math.radians(an)
        toe = aj + V([s * 0.02, math.cos(f) * 0.15 * k, math.sin(f) * 0.15 * k - 0.045 * k])
        heel = aj + V([0, -math.cos(f) * 0.045 * k, -math.sin(f) * 0.045 * k - 0.04 * k])
        legs[name] = (h, kj, aj, toe, heel)
    low = min(min(l[3][2], l[4][2]) for l in legs.values()) - 0.035 * k
    zp = -low
    up = V([0, 0, zp])
    for n, l in legs.items():
        J["hip" + n], J["knee" + n], J["ank" + n], J["toe" + n], J["heel" + n] = [p + up for p in l]
    lean = 0.0 if phase is None else 0.035
    J["pelvis"] = V([0, 0, zp + 0.03 * k])
    J["chest"] = V([0, lean * 0.6, zp + 0.34 * k])
    J["neck"] = V([0, lean, zp + 0.545 * k])
    J["head"] = V([0, lean + 0.025, zp + 0.70 * k])
    J["headR"] = basis((0, 0, 1), (0, 1, 0))
    J["bodyR"] = basis(J["neck"] - J["pelvis"], (0, 1, 0))
    for s, name, off in ((1, "R", 0.5), (-1, "L", 0.0)):
        sw = 4 if phase is None else 24 * math.sin(2 * math.pi * (phase + off) + math.pi / 2)
        el = 12 if phase is None else 24 + 14 * max(0, math.sin(2 * math.pi * (phase + off) + math.pi / 2))
        S = V([s * 0.178 * k, lean * .9, zp + 0.475 * k])
        a, b = math.radians(sw), math.radians(sw + el)
        E = S + V([s * 0.045, math.sin(a) * 0.27 * k, -math.cos(a) * 0.27 * k])
        W = E + V([-s * 0.012, math.sin(b) * 0.245 * k, -math.cos(b) * 0.245 * k])
        J["sh" + name], J["el" + name], J["wr" + name] = S, E, W
    if arm_r:
        J["elR"], J["wrR"] = V(arm_r[0]), V(arm_r[1])
    return J


# ---------- tělo ----------
def hand(W, q, s, mat, k=1.0, h=.012):
    """Ruka s prsty. q = (směr ruky, normála dlaně, pokrčení prstů ve stupních); s = 1 pravá, −1 levá."""
    d, n = norm(V(q[0], float)), V(q[1], float)
    n = norm(n - d * np.dot(n, d))
    t = np.cross(d, n) * s  # k palci
    curl = math.radians(q[2] if len(q) > 2 else 14)
    lo, hi = W - .20 * k, W + .20 * k
    F = Field(tuple(lo), tuple(hi), h * .42)
    X, Y, Z = F.X, F.Y, F.Z

    def loc(c, ax):
        return (X - c[0]) * ax[0] + (Y - c[1]) * ax[1] + (Z - c[2]) * ax[2]
    c = W + d * .048 * k
    r = rbox(loc(c, t), loc(c, d), loc(c, n), (0, 0, 0), (.040 * k, .046 * k, .0145 * k), .0135 * k)
    r = smin(r, capsule(X, Y, Z, W - d * .035 * k, W + d * .02 * k, .029 * k, .026 * k), .02 * k)
    for i, L in enumerate((.070, .080, .076, .060)):
        b = W + (d * .088 + t * (.0305 - .0205 * i)) * k
        m = b + (d * math.cos(curl) + n * math.sin(curl)) * L * .5 * k
        e = m + (d * math.cos(curl * 2.4) + n * math.sin(curl * 2.4)) * L * .5 * k
        f = smin(capsule(X, Y, Z, b, m, .0108 * k, .0098 * k), capsule(X, Y, Z, m, e, .0098 * k, .0085 * k), .004)
        r = smin(r, f, .006)
    b = W + (d * .022 + t * .034) * k
    m = b + (d * .75 + t * .62 + n * .2) * .042 * k
    e = m + (d * .95 + t * .22 + n * .2) * .036 * k
    r = smin(r, smin(capsule(X, Y, Z, b, m, .0145 * k, .0118 * k), capsule(X, Y, Z, m, e, .0118 * k, .0098 * k), .005), .010)
    F.mesh("hand", r, mat)


def fabric(name, color, tint=False, rough=0.88, bump=0.22, scale=9):
    m = stage.bsdf(name, color, rough, spec=0.22)
    if tint:
        m["is_paint"] = True
    nt = m.node_tree
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 3
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = bump
    b.inputs["Distance"].default_value = 0.03
    nt.links.new(n.outputs[0], b.inputs["Height"])
    nt.links.new(b.outputs[0], nt.nodes["Principled BSDF"].inputs["Normal"])
    return m


def figure(J, look, h=0.013, k=1.0, girl=False, top=None, helmet=None, vest=None, gloves=None, cap=None, glasses=False, bands=False, bag=None,
           bare_arms=False, legs_col=None, shoes_col=None, eyes=True, closed=False, pad=0.16, coat=True, mouth=True, fingers=False, dent=None, stain=None):
    """Postaví postavu z kloubů J. top = pevná barva svršku (None = přebarvitelný).
    fingers = ruce s prsty (směr a dlaň v J["qL_R"], J["qR_R"]); dent = (střed, poloměr) koule vtlačené do hrudi; stain = (střed, poloměr) krvavé skvrny."""
    pts = np.array([v for n, v in J.items() if not n.endswith("R") or n[:2] in ("sh", "el", "wr", "hi", "kn", "an", "to", "he") and v.ndim == 1])
    lo, hi = pts.min(0) - pad, pts.max(0) + pad + V([0, 0, 0.04])
    F = Field(tuple(lo), tuple(hi), h)
    X, Y, Z = F.X, F.Y, F.Z

    def cap_(a, b, r1, r2=None):
        return capsule(X, Y, Z, a, b, r1 * k, None if r2 is None else r2 * k)

    R = J["bodyR"]
    pel, che, nec, hd, HR = J["pelvis"], J["chest"], J["neck"], J["head"], J["headR"]
    w = 0.92 if girl else 1.0
    # svršek
    t1, loc = oriented(F, che + R @ V([0, 0.0, 0.02 * k]), R, (0.172 * w * k, 0.108 * k, 0.20 * k))
    t2, _ = oriented(F, pel + R @ V([0, 0.0, 0.06 * k]), R, ((0.158 if girl else 0.152) * k, 0.106 * k, 0.17 * k))
    d_top = smin(t1, t2, 0.10 * k)
    d_top = smin(d_top, cap_(J["shL"] * .82 + J["shR"] * .18, J["shR"] * .82 + J["shL"] * .18, 0.062), 0.08 * k)
    d_top = smin(d_top, cap_(nec - R @ V([0, 0.01, 0.06 * k]), nec + R @ V([0, 0.0, -0.005 * k]), 0.066, 0.056), 0.05 * k)
    ha, hb_, hc_ = [q for q in oriented(F, pel, R, (1, 1, 1))[1]]
    hem = (np.sqrt((ha / 0.183) ** 2 + ((hb_ - 0.004 * k) / 0.116) ** 2 + 1e-9) - k) * 0.12
    hem = smax(hem, np.abs(hc_ + 0.005 * k) - 0.125 * k, 0.03 * k)
    if coat:
        d_top = smin(d_top, hem, 0.05 * k)
    arms = None
    for s in "LR":
        up = cap_(J["sh" + s], J["el" + s], 0.058 * w, 0.050 * w)
        fo = cap_(J["el" + s], J["wr" + s], 0.049 * w, 0.041 * w)
        a = up if bare_arms else smin(up, fo, 0.02 * k)
        arms = a if arms is None else np.minimum(arms, a)
    d_top = smin(d_top, arms, 0.035 * k)
    if dent:
        d_top = smax(d_top, dent[1] - np.sqrt((X - dent[0][0]) ** 2 + (Y - dent[0][1]) ** 2 + (Z - dent[0][2]) ** 2), 0.05)
    # nohy
    d_leg = cap_(J["hipL"] * .8 + J["hipR"] * .2, J["hipR"] * .8 + J["hipL"] * .2, 0.10)
    for s in "LR":
        l = smin(cap_(J["hip" + s], J["knee" + s], 0.082, 0.064), cap_(J["knee" + s], J["ank" + s] * .97 + J["knee" + s] * .03, 0.062, 0.052), 0.03 * k)
        d_leg = smin(d_leg, l, 0.025 * k)
    d_leg = np.maximum(d_leg, -(d_top + 0.004)) if coat else d_leg
    # boty
    d_shoe = None
    for s in "LR":
        a, t, hl = J["ank" + s], J["toe" + s], J["heel" + s]
        b = smin(cap_(hl, t, 0.040, 0.036), cap_(a, hl * .6 + t * .4, 0.044, 0.036), 0.03 * k)
        d_shoe = b if d_shoe is None else np.minimum(d_shoe, b)
    # hlava a ruce
    skull, (hx, hy, hz) = oriented(F, hd, HR, (0.074 * k, 0.092 * k, 0.108 * k))
    hs = k * (1.12 if k < 0.8 else 1.0)
    if hs != k:
        skull, (hx, hy, hz) = oriented(F, hd, HR, (0.074 * hs, 0.092 * hs, 0.106 * hs))
    jaw = ellipsoid(hx, hy, hz, (0, 0.028 * hs, -0.058 * hs), (0.054 * hs, 0.060 * hs, 0.062 * hs))
    d_skin = smin(skull, jaw, 0.03 * hs)
    d_skin = smin(d_skin, capsule(hx, hy, hz, (0, 0.088 * hs, 0.005 * hs), (0, 0.108 * hs, -0.022 * hs), 0.008 * hs, 0.013 * hs), 0.012 * hs)
    d_skin = smin(d_skin, cap_(nec - (hd - nec) * .1, hd - HR @ V([0, 0.02 * k, 0.03 * k]), 0.050), 0.02 * k)
    for s in (-1, 1):
        d_skin = smin(d_skin, ellipsoid(hx, hy, hz, (s * 0.076 * hs, -0.004 * hs, -0.012 * hs), (0.011 * hs, 0.018 * hs, 0.028 * hs)), 0.008 * hs)
    hands = None
    for s in "" if fingers else "LR":
        W, E = J["wr" + s], J["el" + s]
        dr = norm(W - E)
        hnd = smin(cap_(W - dr * .02, W + dr * 0.055 * k, 0.034, 0.030), cap_(W + dr * 0.05 * k, W + dr * 0.105 * k, 0.027, 0.018), 0.02 * k)
        if bare_arms:
            hnd = smin(hnd, cap_(J["el" + s] - dr * .06, W, 0.041, 0.032), 0.02 * k)
        hands = hnd if hands is None else np.minimum(hands, hnd)
    skin = stage.bsdf("skin", srgb(look["skin"]), 0.55, spec=0.35)
    if fingers:
        gm = fabric("gl", srgb(gloves), rough=.45, bump=.06) if gloves else skin
        for s in "LR":
            hand(J["wr" + s], J["q%s_R" % s], 1 if s == "R" else -1, gm, k, h)
    elif gloves:
        F.mesh("gloves", hands, fabric("gl", srgb(gloves)))
    else:
        d_skin = np.minimum(d_skin, hands)
    F.mesh("skin", d_skin, skin)
    if eyes:
        dk = stage.bsdf("eye", (0.012, 0.010, 0.010, 1), 0.25)
        F2 = Field(tuple(hd - .13 * hs), tuple(hd + .13 * hs), h * .45)
        _, (ex, ey, ez) = oriented(F2, hd, HR, (1, 1, 1))
        e = None
        for s in (-1, 1):
            b = ellipsoid(ex, ey, ez, (s * 0.030 * hs, 0.082 * hs, -0.004 * hs), (0.0105 * hs, 0.012 * hs, 0.0035 * hs if closed else 0.0085 * hs))
            b = np.minimum(b, capsule(ex, ey, ez, (s * 0.018 * hs, 0.090 * hs, 0.021 * hs), (s * 0.044 * hs, 0.080 * hs, 0.022 * hs), 0.0042 * hs))
            e = b if e is None else np.minimum(e, b)
        F2.mesh("eyes", e, dk)
        if mouth:
            F2.mesh("mouth", capsule(ex, ey, ez, (-0.017 * hs, 0.083 * hs, -0.062 * hs), (0.017 * hs, 0.083 * hs, -0.062 * hs), 0.0052 * hs), stage.bsdf("lip", (0.34, 0.09, 0.07, 1), 0.5))
        if glasses:
            g = None
            for s in (-1, 1):
                b = rbox(ex, ey, ez, (s * 0.032 * hs, 0.094 * hs, 0.0), (0.028 * hs, 0.007 * hs, 0.018 * hs), 0.006)
                b = np.minimum(b, capsule(ex, ey, ez, (s * 0.058 * hs, 0.090 * hs, 0.005 * hs), (s * 0.078 * hs, 0.0, 0.005 * hs), 0.004))
                g = b if g is None else np.minimum(g, b)
            F2.mesh("glasses", np.minimum(g, capsule(ex, ey, ez, (-.02, 0.098 * hs, 0.006), (.02, 0.098 * hs, 0.006), 0.004)), dk)
    # vlasy
    if helmet is None:
        hair = ellipsoid(hx, hy, hz, (0, -0.010 * hs, 0.014 * hs), (0.085 * hs, 0.100 * hs, 0.112 * hs))
        hair = cut(hair, ellipsoid(hx, hy, hz, (0, 0.108 * hs, -0.036 * hs), (0.080 * hs, 0.090 * hs, 0.110 * hs)), 0.012)
        hair = cut(hair, hz + (0.055 if look["style"] == "short" else 0.2) * hs, 0.01)
        if look["style"] == "long":
            lng = smax(ellipsoid(hx, hy, hz, (0, -0.045 * hs, -0.085 * hs), (0.098 * hs, 0.066 * hs, 0.165 * hs)), hy - 0.012 * hs, 0.02)
            hair = smin(hair, lng, 0.02)
        hc = srgb(look["hair"])
        hm = fabric("hair", hc, rough=0.5, bump=0.35, scale=34)
        if cap:
            hair = np.maximum(hair, hz - 0.045 * hs)
        F.mesh("hair", hair, hm)
    if helmet == "bike":
        base = ellipsoid(hx, hy, hz, (0, -0.012, 0.034), (0.108, 0.138, 0.108))
        base = smax(base, -(hz - 0.012), 0.012)
        for sx in (-0.048, 0.0, 0.048):
            base = cut(base, capsule(hx, hy, hz, (sx, 0.10, 0.125 - abs(sx) * .55), (sx * .8, -0.11, 0.132 - abs(sx) * .55), 0.017), 0.008)
        F.mesh("helmet", base, stage.bsdf("helmet", (0.86, 0.87, 0.88, 1), 0.3, coat=0.7))
        F.mesh("helmin", ellipsoid(hx, hy, hz, (0, -0.012, 0.030), (0.098, 0.128, 0.093)), stage.bsdf("helmin", (0.02, 0.02, 0.022, 1), 0.6))
    if helmet == "moto":
        base = ellipsoid(hx, hy, hz, (0, 0.0, 0.0), (0.128, 0.155, 0.145))
        shell_ = cut(base, rbox(hx, hy, hz, (0, 0.13, 0.012), (0.11, 0.08, 0.042), 0.03), 0.01)
        F.mesh("helmet", shell_, stage.bsdf("helmet", (0.84, 0.85, 0.87, 1), 0.22, coat=1))
        F.mesh("visor", ellipsoid(hx, hy, hz, (0, 0.002, 0.004), (0.122, 0.150, 0.132)), stage.glass("visor"))
        F.mesh("stripe", np.maximum(np.maximum(base - 0.002, np.abs(hx) - 0.016), -(hz - 0.03)), stage.bsdf("stripe", (0.55, 0.03, 0.02, 1), 0.3, coat=1))
    if cap == "police":
        crown = ellipsoid(hx, hy, hz, (0, -0.004, 0.092), (0.128, 0.140, 0.050))
        crown = smax(crown, -(hz - 0.078), 0.02)
        F.mesh("capw", crown, fabric("capw", (0.86, 0.87, 0.88, 1), rough=0.6, bump=.05))
        band = np.maximum(np.sqrt((hx / 0.090) ** 2 + ((hy + .004) / 0.106) ** 2) * 0.095 - 0.095, np.abs(hz - 0.062) - 0.024)
        F.mesh("capb", band, stage.bsdf("capb", (0.012, 0.018, 0.045, 1), 0.5))
        peak = smax(ellipsoid(hx, hy, hz, (0, 0.085, 0.040), (0.082, 0.072, 0.016)), -(hy - 0.06), 0.01)
        F.mesh("peak", peak, stage.bsdf("peak", (0.008, 0.008, 0.010, 1), 0.15, coat=1))
        F3 = Field(tuple(hd + HR @ V([0, .10, .07]) - .035), tuple(hd + HR @ V([0, .10, .07]) + .035), .003)
        _, (bx, by, bz) = oriented(F3, hd, HR, (1, 1, 1))
        F3.mesh("badge", ellipsoid(bx, by, bz, (0, 0.104, 0.066), (0.014, 0.008, 0.016)), stage.bsdf("badge", (0.7, 0.6, 0.3, 1), 0.3, metal=.9))
    # oblečení do scény
    F.mesh("top", d_top, fabric("top", srgb(top) if top else (1, 1, 1, 1), tint=top is None))
    F.mesh("legs", d_leg, fabric("legs", srgb(legs_col or look["legs"]), scale=11))
    if stain:
        c, rs = stain
        q = np.sqrt((X - c[0]) ** 2 + (Y - c[1]) ** 2 + (Z - c[2]) ** 2) - rs * (1 + .22 * np.sin(X * 47 + 1) * np.cos(Y * 39) + .12 * np.sin(Z * 61))
        F.mesh("stain", np.maximum(np.minimum(d_leg, d_top) - 0.005, q), stage.bsdf("bloodw", (.20, .004, .004, 1), .35))
    F.mesh("shoes", d_shoe, stage.bsdf("shoes", srgb(shoes_col or look["shoe"]), 0.5))
    bx, by, bz = loc
    torso = smin(t1, t2, 0.10 * k)
    torso = smin(torso, cap_(J["shL"] * .82 + J["shR"] * .18, J["shR"] * .82 + J["shL"] * .18, 0.062), 0.08 * k)
    hi_vis = stage.bsdf("reflex", (0.62, 0.80, 0.03, 1), 0.5, emit=(0.75, 1.0, 0.06, 1), strength=0.35)
    silver = stage.bsdf("refs", (0.80, 0.82, 0.84, 1), 0.35, metal=0.3, emit=(0.9, 0.95, 1, 1), strength=0.12)
    if bands:
        b = np.maximum(d_top - 0.006, np.minimum(np.abs(bz + 0.02 * k), np.abs(bz + 0.15 * k)) - 0.024 * k)
        F.mesh("bands", b, hi_vis)
        lb = None
        for s in "LR":
            m = J["knee" + s] * .25 + J["ank" + s] * .75
            u = norm(J["knee" + s] - J["ank" + s])
            q = np.maximum(d_leg - 0.006, np.abs((X - m[0]) * u[0] + (Y - m[1]) * u[1] + (Z - m[2]) * u[2]) - 0.024)
            q = np.maximum(q, cap_(J["knee" + s], J["ank" + s], 0.10))
            lb = q if lb is None else np.minimum(lb, q)
        F.mesh("bandsl", lb, hi_vis)
    if vest:
        v = np.maximum(smin(torso, hem, 0.05 * k) - 0.012, bz - 0.185 * k)
        v = cut(v, capsule(bx, by, bz, (0, 0.12, 0.23 * k), (0, 0.10, 0.10 * k), 0.055 * k, 0.012 * k), 0.01)
        F.mesh("vest", v, fabric("vest", (0.62, 0.80, 0.03, 1), rough=0.6, bump=0.12))
        F.mesh("vests", np.maximum(v - 0.004, np.minimum(np.abs(bz + 0.07 * k), np.abs(bz + 0.19 * k)) - 0.024 * k), silver)
    if bag:
        b = rbox(bx, by, bz, (0, -0.165 * k, 0.03 * k), (0.125 * k, 0.065 * k, 0.185 * k), 0.05 * k)
        p = rbox(bx, by, bz, (0, -0.225 * k, -0.04 * k), (0.090 * k, 0.03 * k, 0.09 * k), 0.028 * k)
        bm = fabric("bag", srgb(bag), rough=0.7, bump=0.12)
        F.mesh("bag", smin(b, p, 0.012), bm)
        st = None
        for s in (-1, 1):
            q = np.maximum(d_top - 0.010, np.abs(bx - s * 0.095 * k) - 0.018 * k)
            q = np.maximum(q, -(bz + 0.10 * k))
            st = q if st is None else np.minimum(st, q)
        F.mesh("straps", st, bm)
    return F


# ---------- chodci ----------
CHARS = {  # jméno: (číslo vzhledu, další volby)
    "p0": (0, {}), "p1": (1, {"girl": True}), "p2": (2, {"bag": "#4f5d3c"}), "p3": (3, {"bag": "#b0642a"}), "p4": (4, {"girl": True}),
    "child": (2, {"k": 0.70, "bag": "#2f5fa8"}), "cane": (0, {"glasses": True, "cane": True}), "reflex": (0, {"bands": True}),
}
FRAMES = 10
ELEV = math.radians(27)


def light_ped():
    stage.world(0.85, 0.50, 0.16)
    stage.area((-4, -6, 8), (5, 5), 520, (0, 0, 0.9))
    stage.area((4, -5, 3), (4, 4), 90, (0, 0, 0.9))


def ped_scene(char, view, phase):
    n, o = CHARS[char]
    o = dict(o)
    k = o.pop("k", 1.0)
    cane = o.pop("cane", False)
    J = walk_pose(phase, k)
    if cane:
        S = J["shR"]
        J["elR"] = S + V([0.05, 0.06, -0.265])
        J["wrR"] = J["elR"] + V([-0.02, 0.215, -0.07])
    figure(J, LOOKS[n], 0.012 if k > .9 else 0.010, k, **o)
    # postavu natočí kamera: angle 0 = zády, 90 = vpravo, 180 = čelem
    a = {"back": 0, "right": 90, "front": 180}[view]
    import bpy
    piv = bpy.data.objects.new("piv", None)
    bpy.context.scene.collection.objects.link(piv)
    for ob in list(bpy.context.scene.collection.objects):
        if ob.type == "MESH":
            ob.parent = piv
    piv.rotation_euler = (0, 0, -math.radians(a))


def ped_camera(px):
    """Šikmý pohled od jihu; počátek obrazu = zem pod postavou."""
    u = (0, math.sin(ELEV), math.cos(ELEV))
    stage.camera(((1, 0, 0), u), V(u) * 0.86, 1.30, 1.96, px)


# ---------- policista ----------
PO_ARM = {"out": (1, 0.0, 0.03), "up": (0.10, 0.02, 1), "fwd": (-0.05, 1, 0.04), "terc": (0.42, 0.16, 0.90), "down": (0.16, 0.03, -1)}
PO_GEST = {"arms": ("out", "out"), "raise": ("up", "down"), "fwd": ("fwd", "out"), "terc": ("terc", "down")}


def officer(gesture, baton=True):
    J = walk_pose(None)
    for i, s in enumerate((1, -1)):
        n = "RL"[i]
        a = PO_GEST[gesture][i]
        d = norm(V(PO_ARM[a], float) * V([s, 1, 1]))
        if a in ("up", "terc"):  # zvednuté rameno
            J["sh" + n] = J["sh" + n] + V([-s * .012, 0, .045])
        S = J["sh" + n]
        J["el" + n] = S + d * .275
        J["wr" + n] = S + d * .52
    figure(J, dict(LOOKS[0], skin="#e2b48d", hair="#4b3323", legs="#1d2942", shoe="#101216"), .0115, top="#1f2c4b", vest=True, gloves="#f2f3f5", cap="police")
    d = norm(J["wrR"] - J["elR"])
    if gesture == "terc":
        a, b = J["wrR"] + d * .03, J["wrR"] + d * .26
        F = Field(tuple(np.minimum(a, b) - .05), tuple(np.maximum(a, b) + .05), .008)
        F.mesh("handle", capsule(F.X, F.Y, F.Z, a, b, .014), stage.bsdf("hnd", (.02, .02, .022, 1), .5))
    elif baton:
        a, m, b = J["wrR"] + d * .02, J["wrR"] + d * .26, J["wrR"] + d * .34
        F = Field(tuple(np.minimum(a, b) - .05), tuple(np.maximum(a, b) + .05), .008)
        F.mesh("bat", capsule(F.X, F.Y, F.Z, a, m, .0165), stage.bsdf("batw", (.88, .89, .9, 1), .3, coat=.5))
        F.mesh("batr", capsule(F.X, F.Y, F.Z, m, b, .0172), stage.bsdf("batr", (.65, .015, .01, 1), .3, coat=.5))


def turn(deg):
    import bpy
    piv = bpy.data.objects.new("piv", None)
    bpy.context.scene.collection.objects.link(piv)
    for ob in list(bpy.context.scene.collection.objects):
        if ob.type == "MESH":
            ob.parent = piv
    piv.rotation_euler = (0, 0, math.radians(deg))


def light_po():
    stage.world(0.80, 0.52, 0.20)
    stage.area((-3, -5, 5), (3.5, 3.5), 210, (0, 0, 1.1))
    stage.area((4, -4, 2.5), (3, 3), 55, (0, 0, 1.0))
    stage.area((1, 5, 4), (3, 3), 120, (0, 0, 1.2))


def register(JOBS, OUT, N, light_top, light_side):
    def po(g, view):
        def run():
            stage.reset(N)
            light_po()
            officer(g)
            turn({"front": 180, "back": 0, "left": 90, "right": -90}[view])
            c, s_ = math.cos(math.radians(4)), math.sin(math.radians(4))
            stage.camera(((1, 0, 0), (0, s_, c)), (0, 0, 1.18), 2.36, 2.56, 190, dist=6.5, persp=True)
            stage.render(OUT + "/po_%s_%s" % (g, view), False)
        JOBS["po_%s_%s" % (g, view)] = run
    for g_ in ("arms", "raise", "fwd"):
        for v_ in ("front", "back", "left", "right"):
            po(g_, v_)
    po("terc", "front")

    def po_top(g):
        def run():
            stage.reset(N)
            light_top()
            officer(g)
            stage.camera("top", (0, 0, 0), 2.4, 2.4, 110)
            stage.render(OUT + "/potop_" + g, False)
        JOBS["potop_" + g] = run
    for g_ in ("arms", "raise", "fwd"):
        po_top(g_)

    def make(char, view):
        def run():
            for i in range(FRAMES + 1):
                sc = stage.reset(min(N, 40))
                light_ped()
                ped_scene(char, view, None if i == 0 else (i - 1) / FRAMES)
                ped_camera(100)
                stage.render(OUT + "/ped/%s_%s_%02d" % (char, view, i))
        JOBS["ped_%s_%s" % (char, view)] = run
    for c in CHARS:
        for v in ("back", "right", "front"):
            make(c, v)

    def test():
        for c, v, i in (("p0", "right", .1), ("p1", "front", .35), ("p3", "back", .6), ("child", "right", .85), ("cane", "right", .0), ("reflex", "front", None)):
            stage.reset(16)
            light_ped()
            ped_scene(c, v, i)
            ped_camera(200)
            stage.render(OUT + "/pt_" + c)
    JOBS["ped_test"] = test
