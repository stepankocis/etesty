"""Dodávka/sanitka, nákladní auto, autobus, tramvaj, pickup, přívěsy. Rozměry odpovídají kresbě v learn/gfx.js (1 jednotka = 10 cm)."""
import numpy as np

import car as carmod
import stage
from sdf import Field, capsule, cut, cylinder_x, ellipsoid, mirror_half, poly_lut, rbox, smax, smin, spline
from skin import D, LINE, Skin


def mats():
    return (stage.bsdf("tyre", (0.014, 0.014, 0.015, 1), 0.75, spec=0.25), stage.bsdf("rim", (0.55, 0.57, 0.60, 1), 0.3, metal=0.85),
            stage.bsdf("disc", (0.03, 0.03, 0.033, 1), 0.5, metal=0.4))


def wheels(m, xs, ys, z, r, w, spokes=8):
    for y in ys:
        for k in (-1, 1):
            carmod.wheel(m, k * xs, y, z, r, w, spokes, k)


def shell(F, side, plan, front, r1=0.12, r2=0.10, crown=0.03, half=1.0, zc=1.0):
    """Průnik tří siluet se zaoblenými hranami: z boku (y, z), shora (x, y), zepředu (x, z)."""
    X, Y, Z = F.X, F.Y, F.Z
    lo, hi = F.lo, (F.lo[0] + F.h * F.shape[0], F.lo[1] + F.h * F.shape[1], F.lo[2] + F.h * F.shape[2])
    cz = Z + crown * (np.abs(X) / half) ** 2 * np.clip((Z - zc) / 0.4, 0, 1)
    a = poly_lut(side, Y, cz, (lo[1] - .2, lo[2] - .2), (hi[1] + .2, hi[2] + .3), 0.006)
    b = poly_lut(plan, X, Y, (lo[0] - .2, lo[1] - .2), (hi[0] + .2, hi[1] + .2), 0.006)
    c = poly_lut(front, X, Z, (lo[0] - .2, lo[2] - .2), (hi[0] + .2, hi[2] + .3), 0.006)
    return smax(smax(a, b, r1), c, r2)


def arches(F, d, ys, z, r, inner):
    ax = np.abs(F.X)
    for y in ys:
        d = np.where(ax > inner, cut(d, cylinder_x(F.X, F.Y, F.Z, y, z, r), 0.015), d)
    return d


def under(lo, hi):
    F = Field((lo[0] - .1, lo[1] - .1, lo[2] - .1), (hi[0] + .1, hi[1] + .1, hi[2] + .1), 0.05)
    c = [(lo[i] + hi[i]) / 2 for i in range(3)]
    F.mesh("under", rbox(F.X, F.Y, F.Z, c, [(hi[i] - lo[i]) / 2 for i in range(3)], 0.06), stage.bsdf("dark", (0.006, 0.006, 0.007, 1), 0.9, spec=0.1))


def box(name, c, half, mat, r=0.03, h=0.03):
    F = Field([c[i] - half[i] - 2 * h for i in range(3)], [c[i] + half[i] + 2 * h for i in range(3)], h)
    return F.mesh(name, rbox(F.X, F.Y, F.Z, c, half, r), mat)


# ---------- dodávka (sanitka, minibus) ----------
VAN_LO, VAN_HI = (-1.2, -2.75, 0.0), (1.2, 2.75, 2.45)


def van(masks_extra=None, h=0.016, windows=False, livery=None):
    """Dodávka 5,2 m; pro sanitku shora se obraz zkrátí na 4,2 m (viz pack.py)."""
    side = spline([(2.52, 0.24), (2.60, 0.45), (2.60, 0.72), (2.54, 0.90), (2.30, 1.10), (2.02, 1.22), (1.78, 1.32), (1.35, 1.86), (1.12, 2.08), (0.80, 2.18), (0.2, 2.215),
                   (-1.5, 2.215), (-2.40, 2.18), (-2.56, 2.08), (-2.60, 1.6), (-2.61, 0.8), (-2.59, 0.40), (-2.50, 0.26, 0), (2.3, 0.21, 0)])
    plan = spline(mirror_half([(0, 2.61), (0.45, 2.58), (0.75, 2.46), (0.91, 2.18), (0.965, 1.7), (0.975, 0.5), (0.975, -2.2), (0.96, -2.48), (0.85, -2.60), (0.5, -2.62), (0, -2.62)]))
    front = spline(mirror_half([(0, 2.40, 0), (0.62, 2.40, 0), (0.78, 2.20), (0.86, 1.95), (0.93, 1.45), (0.975, 1.05), (0.98, 0.6), (0.96, 0.32), (0.90, 0.21, 0), (0, 0.2, 0)]))
    glass_side = [D("black", "M1.92 1.24 L1.40 1.83 L1.18 1.95 L0.62 1.97 L0.60 1.26 Z"), D("glass", "M1.72 1.29 L1.36 1.76 L1.16 1.89 L0.68 1.91 L0.66 1.30 Z")]
    if windows:
        glass_side = [D("black", "M1.92 1.24 L1.40 1.83 L1.18 1.95 L-2.40 1.97 L-2.42 1.26 Z"), glass_side[1],
                      D("glass", "M0.56 1.31 H-0.72 V1.91 H0.56 Z M-0.84 1.31 H-2.30 V1.91 H-0.84 Z")]
    masks = {
        "side": glass_side + [
            LINE("gap", "M1.62 1.23 C1.70 1.0 1.70 0.6 1.62 0.42 M0.58 2.0 V0.34 M1.55 0.40 H0.58 M-0.72 2.0 V0.34 M0.58 0.34 H-0.72", 0.010),
            LINE("gap", "M0.55 1.17 H-2.3", 0.012), LINE("black", "M0.82 1.12 h0.16 M0.38 1.12 h0.16", 0.03),
            D("head", "M2.52 0.86 L2.20 1.08 L1.98 1.12 L2.10 0.96 L2.40 0.80 Z"), D("tail", "M-2.62 0.95 H-2.50 V1.55 H-2.62 Z"),
            D("black", "M-2.7 0.18 H2.7 V0.40 H-2.7 Z")] + (livery or {}).get("side", []),
        "top": [D("black", "M0 1.86 C0.45 1.84 0.76 1.76 0.92 1.62 L0.70 1.12 C0.45 1.20 0.2 1.22 0 1.225 Z"),
                D("glass", "M0 1.81 C0.42 1.79 0.70 1.72 0.85 1.59 L0.655 1.17 C0.42 1.24 0.2 1.26 0 1.265 Z"),
                LINE("gap", "M0.86 1.72 C0.80 2.10 0.60 2.36 0 2.44", 0.012),
                D("head", "M0.60 2.50 L0.80 2.36 L0.93 2.05 L0.90 1.95 L0.76 2.18 L0.55 2.36 Z")] + (livery or {}).get("top", []),
        "front": [D("black", "M0 0.52 H0.52 L0.60 0.72 L0.55 0.80 H0 Z"), LINE("silver", "M0 0.66 H0.56", 0.02), D("black", "M0 0.24 H0.85 V0.40 H0 Z"),
                  D("head", "M0.62 0.72 L0.95 0.80 V1.05 L0.80 1.02 L0.62 0.86 Z"), D("white", "M0 0.41 H0.26 V0.51 H0 Z")],
        "rear": [D("glass", "M0.05 1.30 H0.72 V1.88 H0.05 Z"), LINE("gap", "M0 0.4 V2.1", 0.014), D("tail", "M0.84 0.95 H1.0 V1.60 H0.84 Z"), D("white", "M0 0.62 H0.26 V0.73 H0 Z")],
    }
    skin = Skin("van", masks, (0, VAN_LO[1], 0.0), VAN_HI, end_y=2.1)
    F = Field(VAN_LO, VAN_HI, h)
    d = shell(F, side, plan, front, 0.14, 0.10, 0.03, 0.9, 1.6)
    d = arches(F, d, (1.62, -1.55), 0.35, 0.41, 0.60)
    for k in (-1, 1):
        d = smin(d, ellipsoid(F.X, F.Y, F.Z, (k * 1.07, 1.45, 1.42), (0.09, 0.06, 0.16)), 0.01)
        d = smin(d, capsule(F.X, F.Y, F.Z, (k * 0.88, 1.52, 1.32), (k * 1.05, 1.46, 1.36), 0.03), 0.02)
    F.mesh("van", d, skin.mat)
    under((-0.62, -2.4, 0.2), (0.62, 2.3, 0.75))
    wheels(mats(), 0.85, (1.62, -1.55), 0.34, 0.34, 0.22)


# ---------- nákladní auto ----------
def rescale(d, zz):
    """Přepočte svislé souřadnice v SVG cestě (absolutní příkazy M L H V, relativní h v)."""
    import re
    out, tok, i, cmd = [], re.findall(r"[A-Za-z]|-?[\d.]+", d), 0, "M"
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]
            out.append(cmd)
            i += 1
            continue
        if cmd in "MLml":
            y = float(tok[i + 1])
            out += [tok[i], "%.4f" % (zz(y) if cmd in "ML" else y)]
            i += 2
        else:
            out.append("%.4f" % zz(float(tok[i])) if cmd == "V" else tok[i])
            i += 1
    return " ".join(out)


def cab(y0, w=1.22, z1=3.0, h=0.018):
    """Kabina trambus: čelo v y0, délka 1,75 m."""
    def zz(z):  # svislé míry jsou pro kabinu vysokou 3 m
        return 0.38 + (z - 0.38) * (z1 - 0.38) / 2.62

    side = spline([(y0 - 0.02, 0.45), (y0, 0.75), (y0 - 0.02, zz(1.45)), (y0 - 0.13, zz(2.25)), (y0 - 0.24, zz(2.62)), (y0 - 0.50, zz(2.86)), (y0 - 1.1, z1), (y0 - 1.60, z1 + 0.02), (y0 - 1.72, z1 - 0.06), (y0 - 1.73, 2.0), (y0 - 1.73, 0.6), (y0 - 1.70, 0.45, 0), (y0 - .2, 0.38, 0)])
    plan = spline(mirror_half([(0, y0 + 0.02), (0.6, y0 - 0.01), (1.0, y0 - 0.09), (w - .03, y0 - 0.30), (w, y0 - 0.7), (w, y0 - 1.5), (w - .02, y0 - 1.70), (w - .15, y0 - 1.74), (0, y0 - 1.74)]))
    front = spline(mirror_half([(0, z1 + .3, 0), (1.0, z1 + .3, 0), (1.08, z1 - 0.12), (w - .06, zz(2.5)), (w, zz(1.6)), (w, 0.6), (w - .06, 0.42, 0), (0, 0.38, 0)]))
    masks = {
        "side": [D("black", "M%f 1.50 L%f 2.28 L%f 2.40 L%f 2.40 L%f 1.42 Z" % (y0 - .12, y0 - .26, y0 - .40, y0 - 1.06, y0 - 1.06)),
                 D("glass", "M%f 1.56 L%f 2.22 L%f 2.33 L%f 2.33 L%f 1.50 Z" % (y0 - .22, y0 - .33, y0 - .43, y0 - .99, y0 - .99)),
                 LINE("gap", "M%f 2.5 V1.1 M%f 0.95 V1.5 M%f 1.05 H%f" % (y0 - 1.12, y0 - .16, y0 - .2, y0 - 1.12), 0.014), LINE("black", "M%f 1.32 h.18" % (y0 - 1.02), 0.035),
                 D("black", "M%f 0.3 H%f V0.62 H%f Z" % (y0 + .1, y0 - 1.8, y0 + .1)), LINE("gap", "M%f 0.80 H%f" % (y0 - 1.1, y0 - 1.7), 0.012)],
        "front": [D("black", "M0 1.50 H1.12 L1.02 2.52 L0.9 2.60 H0 Z"), D("glass", "M0 1.56 H1.06 L0.97 2.46 L0.87 2.53 H0 Z"),
                  D("black", "M0 0.84 H0.80 L0.84 1.30 H0 Z"), LINE("silver", "M0 0.95 H0.80 M0 1.07 H0.81 M0 1.19 H0.82", 0.022), D("black", "M0 0.42 H1.2 V0.56 H0 Z"),
                  D("head", "M0.84 0.62 H1.16 V0.80 H0.84 Z"), D("white", "M0 0.60 H0.27 V0.71 H0 Z")],
        "top": [D("black", "M0 %f L1.0 %f L0.98 %f L0 %f Z" % (y0 - .06, y0 - .13, y0 - .34, y0 - .25)), D("glass", "M0 %f L0.96 %f L0.94 %f L0 %f Z" % (y0 - .08, y0 - .15, y0 - .31, y0 - .22)),
                LINE("gap", "M0.98 %f V%f M0 %f H0.95" % (y0 - .45, y0 - 1.6, y0 - .56), 0.014),
                D("black", "M0 %f H0.40 V%f H0 Z" % (y0 - .72, y0 - 1.12)), D("glass", "M0 %f H0.36 V%f H0 Z" % (y0 - .76, y0 - 1.08)),
                D("head", "M0.86 %f L1.10 %f L1.13 %f L0.88 %f Z" % (y0 + .02, y0 - .10, y0 - .16, y0 - .05))],
    }
    if z1 != 3.0:
        for proj in ("side", "front"):
            masks[proj] = [(cat, rescale(d, zz), sw) for cat, d, sw in masks[proj]]
    lo, hi = (0, y0 - 1.95, 0.2), (1.35, y0 + 0.15, z1 + 0.25)
    skin = Skin("cab", masks, lo, hi, end_y=y0 - 0.35)
    F = Field((-1.62, y0 - 1.9, 0.25), (1.62, y0 + 0.12, z1 + 0.2), h)
    d = shell(F, side, plan, front, 0.14, 0.12, 0.05, 1.1, z1 - .5)
    d = arches(F, d, (y0 - 0.85,), 0.52, 0.60, 0.75)
    F.mesh("cab", d, skin.mat)
    blk = stage.bsdf("plast", (0.018, 0.019, 0.021, 1), 0.5)
    for k in (-1, 1):
        box("mirror", (k * 1.42, y0 - 0.12, zz(2.05)), (0.10, 0.06, 0.20), blk, 0.04, 0.02)
        F2 = Field((min(k * 1.05, k * 1.5), y0 - 0.3, zz(2.1)), (max(k * 1.05, k * 1.5), y0, zz(2.45)), 0.02)
        F2.mesh("arm", capsule(F2.X, F2.Y, F2.Z, (k * 1.12, y0 - .2, zz(2.33)), (k * 1.42, y0 - .12, zz(2.27)), 0.025), blk)


def cargo(y1, y2, w=1.25, z0=0.95, z1=3.25, top_ribs=True, tail=True):
    """Skříňová nástavba od y1 (záď) po y2."""
    white = stage.bsdf("box", (0.74, 0.76, 0.78, 1), 0.5, coat=0.12)
    frame = stage.bsdf("frame", (0.42, 0.44, 0.47, 1), 0.35, metal=0.6)
    L = (y2 - y1) / 2
    c = (0, (y1 + y2) / 2, (z0 + z1) / 2)
    box("cargo", c, (w - .015, L - .015, (z1 - z0) / 2 - .015), white, 0.03, 0.022)
    e = 0.05
    for k in (-1, 1):
        box("edge", (k * (w - e / 2), c[1], z1 - e / 2), (e / 2 + .004, L, e / 2 + .004), frame, 0.012, 0.012)
        box("edge2", (k * (w - e / 2), c[1], z0 + e / 2), (e / 2 + .004, L, e / 2 + .01), frame, 0.012, 0.012)
        for y in (y1, y2):
            box("post", (k * (w - e / 2), y + (e / 2 if y == y1 else -e / 2), c[2]), (e / 2 + .006, e / 2 + .006, (z1 - z0) / 2), frame, 0.012, 0.012)
    for y in (y1, y2):
        box("edge3", (0, y + (e / 2 if y == y1 else -e / 2), z1 - e / 2), (w, e / 2 + .004, e / 2 + .004), frame, 0.012, 0.012)
    if top_ribs:
        n = int(L * 2 / 0.62)
        for i in range(1, n):
            box("rib", (0, y1 + i * 2 * L / n, z1 - .004), (w - .06, 0.018, 0.018), white, 0.012, 0.012)
    n = int(L * 2 / 0.75)
    for i in range(1, n):  # svislé spoje bočních panelů
        for k in (-1, 1):
            box("seam", (k * w, y1 + i * 2 * L / n, c[2]), (0.010, 0.014, (z1 - z0) / 2 - .05), frame, 0.008, 0.009)
    blk = stage.bsdf("plast2", (0.02, 0.021, 0.023, 1), 0.6)
    box("chassis", (0, c[1], z0 - .16), (0.45, L, 0.12), blk, 0.02, 0.04)
    if tail:
        red = stage.bsdf("tl", stage.RED_LAMP, 0.15, coat=1)
        for k in (-1, 1):
            box("tail", (k * 0.95, y1 - 0.02, z0 - 0.12), (0.22, 0.05, 0.07), red, 0.02, 0.012)
        box("bumper", (0, y1 + 0.02, z0 - 0.30), (1.15, 0.05, 0.06), blk, 0.02, 0.02)


def guard(y1, y2, z=0.72):
    m = stage.bsdf("rail", (0.5, 0.52, 0.55, 1), 0.35, metal=0.7)
    for k in (-1, 1):
        for zz in (z, z - .2):
            box("guard", (k * 1.18, (y1 + y2) / 2, zz), (0.02, abs(y2 - y1) / 2, 0.045), m, 0.01, 0.015)


# ---------- autobus ----------
def bus(L=11.0, h=0.03, zt=3.05, hatches=True):
    e = L / 2
    side = spline([(e - 0.05, 0.40), (e, 0.70), (e - 0.02, 1.6), (e - 0.16, 2.6), (e - 0.40, zt - .06), (e - 0.9, zt), (0, zt + .01), (-e + 0.5, zt), (-e + 0.14, zt - .12), (-e + 0.02, 2.2), (-e, 0.8), (-e + 0.06, 0.40), (-e + .3, 0.34, 0), (e - .3, 0.34, 0)])
    plan = spline(mirror_half([(0, e + .02), (0.6, e), (1.0, e - 0.08), (1.20, e - 0.30), (1.25, e - 0.8), (1.25, 0), (1.25, -e + 0.5), (1.20, -e + 0.16), (1.02, -e + .03), (0.5, -e), (0, -e)]))
    front = spline(mirror_half([(0, zt + .3, 0), (1.0, zt + .3, 0), (1.12, zt - 0.12), (1.22, 2.4), (1.25, 1.5), (1.25, 0.6), (1.20, 0.36, 0), (0, 0.33, 0)]))
    n = int((L - 2.2) / 1.35)
    y0, step = -e + 0.45, (L - 1.6) / n
    wins = "".join("M%.3f 1.42 H%.3f V2.52 H%.3f Z " % (y0 + i * step + .05, y0 + (i + 1) * step - .05, y0 + i * step + .05) for i in range(n))
    doors = "".join("M%.3f 0.42 h1.15 v2.12 h-1.15 Z M%.3f 0.42 v2.12 " % (y, y + .575) for y in ((e - 1.45, -0.6) if L > 8 else (e - 1.6,)))
    masks = {
        "side": [D("black", "M%f 1.36 H%f V2.58 H%f Z" % (-e + .35, e - .12, -e + .35)), D("glass", wins + "M%f 1.42 L%f 1.42 L%f 2.52 H%f Z" % (y0 + n * step + .04, e - .16, e - .24, y0 + n * step + .04)),
                 D("black", doors.replace(" M", " M").split("Z")[0] + "Z" + "".join(x + "Z" for x in doors.split("Z")[1:-1] if "h1.15" in x)),
                 LINE("silver", doors, 0.03), D("black", "M%f 0.3 H%f V0.52 H%f Z" % (-e, e, -e)), LINE("gap", "M%f 1.0 H%f" % (-e + .2, e - .3), 0.012)],
        "front": [D("black", "M0 1.02 H1.14 L1.10 2.86 H0 Z"), D("glass", "M0 1.10 H1.09 L1.05 2.50 H0 Z"), D("head", "M0.84 0.66 L1.18 0.74 V0.92 L0.84 0.86 Z"), D("black", "M0 0.34 H1.2 V0.50 H0 Z"), D("white", "M0 0.56 H.27 V.67 H0 Z")],
        "rear": [D("black", "M0 1.7 H1.0 V2.6 H0 Z"), D("glass", "M0 1.76 H0.95 V2.54 H0 Z"), D("tail", "M1.02 0.8 H1.18 V1.5 H1.02 Z"), D("white", "M0 0.70 H.27 V.81 H0 Z"), LINE("gap", "M0 1.0 H0.9 V1.6 H0", 0.015)],
        "top": [D("black", "M0 %f L1.04 %f L1.06 %f L0 %f Z" % (e - .0, e - .11, e - .36, e - .27)), D("glass", "M0 %f L1.0 %f L1.02 %f L0 %f Z" % (e - .03, e - .14, e - .33, e - .24)),
                D("head", "M0.86 %f L1.08 %f L1.16 %f L0.90 %f Z" % (e + .02, e - .08, e - .17, e - .06)),
                LINE("gap", "M1.02 %f V%f" % (e - .6, -e + .4), 0.02)],
    }
    lo, hi = (0, -e - .15, 0.2), (1.35, e + .15, zt + .2)
    skin = Skin("bus", masks, lo, hi, end_y=e - 0.45)
    F = Field((-1.4, -e - .12, 0.22), (1.4, e + .12, zt + .15), h)
    d = shell(F, side, plan, front, 0.16, 0.14, 0.05, 1.2, zt - .5)
    ys = (e - 2.35, -e + 2.55) if L > 8 else (e - 1.25, -e + 1.6)
    r = 0.48 if L > 8 else 0.38
    d = arches(F, d, ys, r, r + 0.08, 0.85)
    F.mesh("bus", d, skin.mat)
    under((-0.85, -e + .3, 0.3), (0.85, e - .4, 1.2))
    wheels(mats(), 1.10, ys, r, r, 0.27, 8)
    grey = stage.bsdf("hatch", (0.62, 0.64, 0.66, 1), 0.45, coat=0.2)
    dk = stage.bsdf("vent", (0.05, 0.052, 0.056, 1), 0.6)
    if hatches:
        for y, hy in ((-e * .62, .42), (e * .62, .42)):
            box("hatch", (0, y, zt + .03), (0.42, hy, 0.05), grey, 0.05, 0.02)
        box("ac", (0, -.1, zt + .08), (0.62, 0.95, 0.12), grey, 0.08, 0.025)
        for i in range(5):
            box("vent", (0, -.7 + i * .3, zt + .195), (0.44, 0.035, 0.02), dk, 0.01, 0.014)
    blk = stage.bsdf("plastb", (0.018, 0.019, 0.021, 1), 0.5)
    for k in (-1, 1):
        F2 = Field((min(k * .95, k * 1.55), e - .3, 1.9), (max(k * .95, k * 1.55), e + .35, 2.75), 0.02)
        dd = capsule(F2.X, F2.Y, F2.Z, (k * 1.05, e - .16, 2.62), (k * 1.36, e + .12, 2.55), 0.028)
        dd = smin(dd, rbox(F2.X, F2.Y, F2.Z, (k * 1.38, e + .10, 2.28), (0.10, 0.05, 0.20), 0.04), 0.02)
        F2.mesh("bmir", dd, blk)


# ---------- tramvaj ----------
def tram(h=0.035):
    L, zt = 15.0, 3.2
    e = L / 2
    side = spline([(e - .10, 0.35), (e, 0.8), (e - .04, 1.4), (e - .30, 2.5), (e - .70, 3.05), (e - 1.3, zt), (0, zt + .01), (-e + 1.3, zt), (-e + .70, 3.05), (-e + .30, 2.5), (-e + .04, 1.4), (-e, .8), (-e + .10, .35, 0)])
    half = [(0, e + .02), (0.40, e - .03), (0.72, e - 0.20), (0.98, e - 0.62), (1.14, e - 1.3), (1.20, e - 2.0)]
    plan = spline(mirror_half(half + [(1.20, 0)] + [(x, -y) for x, y in reversed(half)]))
    front = spline(mirror_half([(0, zt + .3, 0), (0.9, zt + .3, 0), (1.05, zt - 0.12), (1.18, 2.4), (1.20, 1.5), (1.20, 0.6), (1.12, 0.32, 0), (0, 0.30, 0)]))
    wins = "".join("M%.3f 1.45 h1.12 v1.10 h-1.12 Z " % y for y in (-6.0, -4.75, -3.95 + .0, -1.95, -0.6, 0.75, 2.95, 4.2, 5.0)[:0] or [-5.9, -4.65, -1.9, -0.56, 0.78, 3.45, 4.7])
    top = []
    for s in (1, -1):
        top += [D("black", "M0 %f L0.55 %f L0.94 %f L0.90 %f L0 %f Z" % (s * (e - .16), s * (e - .28), s * (e - .72), s * (e - 1.02), s * (e - .92))),
                D("glass", "M0 %f L0.52 %f L0.88 %f L0.85 %f L0 %f Z" % (s * (e - .20), s * (e - .32), s * (e - .72), s * (e - .97), s * (e - .87))),
                D("white", "M0 %f H1.0 V%f H0 Z" % (s * (e - 1.35), s * 2.75))]
    top += [D("white", "M0 2.25 H1.0 V-2.25 H0 Z")]
    fr = [D("black", "M0 1.35 H0.95 L0.85 2.75 H0 Z"), D("glass", "M0 1.42 H0.90 L0.80 2.68 H0 Z"), D("head", "M0.55 0.85 h.3 v.14 h-.3 Z")]
    masks = {"side": [D("black", "M%f 1.38 H%f V2.62 H%f Z" % (-e + .5, e - .5, -e + .5)), D("glass", wins), D("black", "M%f 0.2 H%f V0.55 H%f Z" % (-e, e, -e))], "top": top, "front": fr, "rear": fr}
    skin = Skin("tram", masks, (0, -e - .15, 0.2), (1.3, e + .15, zt + .2), end_y=e - 1.4)
    F = Field((-1.32, -e - .12, 0.22), (1.32, e + .12, zt + .15), h)
    d = shell(F, side, plan, front, 0.16, 0.16, 0.06, 1.2, zt - .5)
    ax = np.abs(F.X)
    for y in (-2.5, 2.5):  # klouby
        d = np.maximum(d, -(np.abs(F.Y - y) - 0.26))
    F.mesh("tram", d, skin.mat)
    bel = stage.bsdf("bellows", (0.035, 0.037, 0.042, 1), 0.8)
    for y in (-2.5, 2.5):
        F3 = Field((-1.25, y - .32, 0.4), (1.25, y + .32, 3.2), 0.025)
        w = 0.035 * np.cos(F3.Y * 2 * np.pi / 0.13)
        F3.mesh("bellows", rbox(F3.X, F3.Y, F3.Z, (0, y, 1.75), (1.10, .30, 1.30), 0.15) - w, bel)
    grey = stage.bsdf("roofbox", (0.55, 0.57, 0.60, 1), 0.45, metal=0.3)
    dk = stage.bsdf("vent", (0.05, 0.052, 0.056, 1), 0.6)
    for y in (-4.4, 4.4):
        box("ac", (0, y, zt + .14), (0.62, 0.95, 0.16), grey, 0.06, 0.025)
        for i in range(5):
            box("v", (0, y - .6 + i * .3, zt + .31), (0.44, 0.04, 0.02), dk, 0.01, 0.014)
    # sběrač
    met = stage.bsdf("panto", (0.12, 0.125, 0.135, 1), 0.4, metal=0.7)
    F4 = Field((-1.1, -1.6, zt), (1.1, 1.6, zt + 1.1), 0.022)
    P = [((-.5, -1.2, zt + .15), (.5, -1.2, zt + .15)), ((-.5, -.3, zt + .15), (.5, -.3, zt + .15)), ((-.5, -1.2, zt + .15), (-.5, -.3, zt + .15)), ((.5, -1.2, zt + .15), (.5, -.3, zt + .15)),
         ((-.38, -.75, zt + .2), (0, .75, zt + .6)), ((.38, -.75, zt + .2), (0, .75, zt + .6)), ((0, .75, zt + .6), (-.3, -.15, zt + .95)), ((0, .75, zt + .6), (.3, -.15, zt + .95)),
         ((-.85, -.15, zt + .98), (.85, -.15, zt + .98)), ((-.85, .12, zt + .98), (.85, .12, zt + .98)), ((-.4, -.15, zt + .98), (-.4, .12, zt + .98)), ((.4, -.15, zt + .98), (.4, .12, zt + .98))]
    dd = np.full(F4.shape, 1.0, np.float32)
    for a, b in P:
        dd = np.minimum(dd, capsule(F4.X, F4.Y, F4.Z, a, b, 0.032))
    F4.mesh("panto", dd, met)


# ---------- pickup ----------
def pickup(h=0.014):
    side = spline([(2.12, 0.30), (2.20, 0.50), (2.20, 0.78), (2.14, 0.92), (1.95, 1.0), (1.45, 1.06), (1.02, 1.10, 0), (-2.42, 1.10, 0), (-2.50, 1.05), (-2.52, 0.80), (-2.50, 0.45), (-2.42, 0.32), (-2.2, 0.29, 0), (2.0, 0.27, 0)])
    cabin = spline([(1.30, 1.02, 0), (0.92, 1.28), (0.55, 1.56), (0.30, 1.68), (0.0, 1.73), (-0.30, 1.72), (-0.45, 1.66, 0), (-0.55, 1.35), (-0.58, 1.02, 0)])
    plan = spline(mirror_half([(0, 2.21), (0.40, 2.19), (0.68, 2.11), (0.84, 1.95), (0.92, 1.65), (0.94, 1.0), (0.94, -2.2), (0.93, -2.42), (0.86, -2.51), (0.5, -2.53), (0, -2.53)]))
    front = spline(mirror_half([(0, 1.4, 0), (0.80, 1.4, 0), (0.87, 1.10), (0.93, 0.95), (0.945, 0.70), (0.93, 0.42), (0.88, 0.29, 0), (0, 0.27, 0)]))
    cabf = spline(mirror_half([(0, 1.9, 0), (0.56, 1.9, 0), (0.60, 1.70), (0.66, 1.60), (0.78, 1.32), (0.86, 1.08), (0.88, 0.98, 0), (0, 0.9, 0)]))
    masks = {
        "side": [D("black", "M1.10 1.16 L0.55 1.52 L0.30 1.62 L-0.40 1.62 L-0.46 1.14 Z"), D("glass", "M0.88 1.20 L0.53 1.47 L0.28 1.57 L-0.32 1.57 L-0.36 1.19 Z"),
                 LINE("gap", "M1.0 1.12 C1.06 0.95 1.06 0.62 1.0 0.46 H-0.50 V1.14 M-0.62 1.10 V0.40", 0.009), LINE("silver", "M-0.22 0.99 h-0.16", 0.028), LINE("gap", "M-0.66 1.02 H-2.44", 0.010),
                 D("head", "M2.16 0.74 L2.10 0.90 L1.82 0.96 L1.68 0.95 L1.80 0.86 L2.0 0.74 Z"), D("tail", "M-2.55 0.72 H-2.40 V1.02 H-2.55 Z"), D("black", "M-2.6 0.2 H2.3 V0.42 H-2.6 Z"),
                 LINE("amber", "M1.9 0.62 h0.08", 0.022), LINE("red", "M-2.2 0.62 h-0.1", 0.022)],
        "top": [D("black", "M0 1.30 C0.4 1.29 0.70 1.23 0.85 1.12 L0.63 0.46 C0.42 0.52 0.2 0.54 0 0.545 Z"), D("glass", "M0 1.245 C0.4 1.235 0.66 1.18 0.79 1.08 L0.59 0.505 C0.42 0.555 0.2 0.575 0 0.58 Z"),
                LINE("gap", "M0.84 1.16 C0.85 1.5 0.80 1.8 0.66 2.02 C0.45 2.09 0.2 2.11 0 2.115", 0.009), LINE("gap", "M0.42 1.32 C0.46 1.6 0.42 1.85 0.34 2.05", 0.005),
                D("head", "M0.52 2.18 L0.72 2.10 L0.90 1.90 L0.93 1.70 L0.87 1.72 L0.76 1.92 L0.50 2.06 Z"), LINE("gap", "M0 -0.40 H0.58", 0.01)],
        "front": [D("black", "M0 0.62 L0.52 0.62 L0.58 0.86 L0 0.88 Z"), LINE("silver", "M0 0.75 H0.55", 0.03), D("head", "M0.60 0.70 L0.95 0.74 V0.95 L0.62 0.88 Z"), D("black", "M0 0.30 H0.8 V0.48 H0 Z"), D("white", "M0 0.50 H.26 V.60 H0 Z")],
        "rear": [D("tail", "M0.80 0.66 H0.95 V1.02 H0.80 Z"), D("white", "M0 0.60 H.26 V.70 H0 Z")],
    }
    lo, hi = (0, -2.6, 0.0), (1.15, 2.3, 1.85)
    skin = Skin("pickup", masks, lo, hi, end_y=1.7)
    F = Field((-1.12, -2.6, 0.2), (1.12, 2.3, 1.82), h)
    X, Y, Z = F.X, F.Y, F.Z
    ax = np.abs(X)
    d = shell(F, side, plan, front, 0.09, 0.05, 0.04, 0.9, 0.7)
    for s in (1.42, -1.55):
        r = np.sqrt((Y - s) ** 2 + (Z - .36) ** 2)
        d = d - 0.022 * np.exp(-((r - 0.46) / 0.08) ** 2) * (ax > 0.5)
    lo2, hi2 = (-2.8, 0), (2.5, 2.1)
    c = poly_lut(cabin, Y * 1.0 + 0.07 * (ax / .8) ** 2 * np.sign(Y + .1), Z + 0.04 * (ax / .6) ** 2 * np.clip((Z - 1.4) / .3, 0, 1), lo2, hi2)
    c = smax(c, poly_lut(cabf, X, Z, (-1.3, 0), (1.3, 2.1)), 0.07)
    d = smin(d, c, 0.03)
    d = cut(d, rbox(X, Y, Z, (0, -1.545, 1.35), (0.83, 0.90, 0.62), 0.04), 0.01)  # ložná plocha
    d = arches(F, d, (1.42, -1.55), 0.36, 0.42, 0.56)
    for k in (-1, 1):
        d = smin(d, ellipsoid(X, Y, Z, (k * 1.0, 0.86, 1.18), (0.10, 0.065, 0.09)), 0.012)
        d = smin(d, capsule(X, Y, Z, (k * .84, 0.89, 1.13), (k * .98, 0.87, 1.15), 0.03), 0.03)
    F.mesh("pickup", d, skin.mat)
    bed = stage.bsdf("bed", (0.045, 0.047, 0.05, 1), 0.65)
    box("bed", (0, -1.545, 0.72), (0.82, 0.885, 0.02), bed, 0.01, 0.014)
    for i in range(9):
        box("rib", (-0.72 + i * .18, -1.545, 0.745), (0.03, 0.86, 0.014), bed, 0.01, 0.010)
    under((-0.60, -2.3, 0.3), (0.60, 2.0, 0.66))
    wheels(mats(), 0.82, (1.42, -1.55), 0.36, 0.36, 0.22, 6)


def trailer(L=2.2, caravan=False, z1=None):
    """Přívěs; oj míří dopředu (+y). Vzadu y = −L/2."""
    blk = stage.bsdf("plast3", (0.03, 0.031, 0.034, 1), 0.5)
    if caravan:
        side = spline([(L / 2, .60), (L / 2 + .02, 1.1), (L / 2 - .10, 1.9), (L / 2 - .35, 2.35), (L / 2 - .9, 2.48), (-L / 2 + .6, 2.46), (-L / 2 + .15, 2.30), (-L / 2, 1.8), (-L / 2, .7), (-L / 2 + .15, .45, 0), (L / 2 - .3, .42, 0)])
        plan = spline(mirror_half([(0, L / 2 + .03), (.7, L / 2), (1.02, L / 2 - .15), (1.08, L / 2 - .5), (1.08, -L / 2 + .3), (1.02, -L / 2 + .06), (.8, -L / 2), (0, -L / 2)]))
        front = spline(mirror_half([(0, 2.8, 0), (.9, 2.8, 0), (1.0, 2.40), (1.07, 2.0), (1.08, .8), (1.05, .42, 0), (0, .4, 0)]))
        masks = {"side": [D("black", "M%f 1.30 h.95 v.62 h-.95 Z M%f 1.30 h.95 v.62 h-.95 Z" % (-L / 2 + .45, L / 2 - 1.45)), D("glass", "M%f 1.35 h.85 v.52 h-.85 Z M%f 1.35 h.85 v.52 h-.85 Z" % (-L / 2 + .5, L / 2 - 1.40)),
                          LINE("silver", "M%f 1.05 H%f" % (-L / 2, L / 2), .05), LINE("amber", "M%f .95 H%f" % (-L / 2, L / 2), .05), LINE("gap", "M-.35 .55 V2.15 H.35 V.55 Z", .014), D("tail", "M%f .7 h.10 v.35 h-.10 Z" % (-L / 2 - .02))],
                 "top": [D("black", "M0 .5 H.4 V-.3 H0 Z"), D("glass", "M0 .44 H.35 V-.24 H0 Z")], "front": [D("glass", "M0 1.35 H.8 V1.9 H0 Z")]}
        skin = Skin("caravan", masks, (0, -L / 2 - .1, .3), (1.2, L / 2 + .1, 2.6), paint_mat=stage.bsdf("cream", (.80, .78, .72, 1), .4, coat=.4), end_y=L / 2 - .3)
        skin.mat.node_tree.nodes["paintcol"].outputs[0].default_value = (.80, .78, .72, 1)
        F = Field((-1.2, -L / 2 - .08, .35), (1.2, L / 2 + .1, 2.6), .02)
        d = shell(F, side, plan, front, .14, .12, .04, 1.0, 2.0)
        d = arches(F, d, (0,), .36, .43, .75)
        F.mesh("caravan", d, skin.mat)
        under((-.7, -L / 2 + .2, .35), (.7, L / 2 - .2, .8))
        r = .34
    else:
        side_m = stage.bsdf("trl", (.42, .44, .47, 1), .35, metal=.55)
        top = z1 or .95
        for k in (-1, 1):
            box("s", (k * .72, 0, (top + .5) / 2), (.03, L / 2, (top - .5) / 2), side_m, .01, .014)
        for k in (-1, 1):
            box("s2", (0, k * (L / 2 - .03), (top + .5) / 2), (.72, .03, (top - .5) / 2), side_m, .01, .014)
        box("floor", (0, 0, .52), (.72, L / 2, .02), blk, .01, .014)
        for i in range(4):
            for k in (-1, 1):
                box("st", (k * .755, -L / 2 + .1 + i * (L - .2) / 3, (top + .5) / 2), (.012, .025, (top - .5) / 2), side_m, .006, .008)
        red = stage.bsdf("tl2", stage.RED_LAMP, .15, coat=1)
        for k in (-1, 1):
            box("tl", (k * .60, -L / 2 - .02, .45), (.12, .03, .05), red, .01, .01)
            F6 = Field((min(k * .74, k * 1.0), -.5, .4), (max(k * .74, k * 1.0), .5, .85), .014)
            rr = np.sqrt(F6.Y ** 2 + (F6.Z - .31) ** 2)
            F6.mesh("fender", np.maximum(np.maximum(np.abs(rr - .39) - .012, np.abs(np.abs(F6.X) - .87) - .11), .42 - F6.Z), blk)
        r = .30
    wheels(mats(), .86 if not caravan else .92, (0,), r, r, .18, 5)
    F5 = Field((-.8, L / 2 - .5, .3), (.8, L / 2 + 1.15, .75), .018)
    d = np.minimum(capsule(F5.X, F5.Y, F5.Z, (-.55, L / 2 - .3, .48), (0, L / 2 + .75, .46), .035), capsule(F5.X, F5.Y, F5.Z, (.55, L / 2 - .3, .48), (0, L / 2 + .75, .46), .035))
    d = np.minimum(d, capsule(F5.X, F5.Y, F5.Z, (0, L / 2 + .7, .46), (0, L / 2 + 1.0, .45), .05))
    F5.mesh("oj", d, blk)


def register(JOBS, OUT, N, light_top, light_side):
    def top(name, build, w, l, px, tint=True, y=0):
        def run():
            stage.reset(N)
            light_top()
            build()
            stage.camera("top", (0, y, 0), w, l, px, dist=40)
            stage.render(OUT + "/" + name, tint)
        JOBS[name] = run

    def side(name, build, l, hh, px, tint=True, y=0):
        def run():
            stage.reset(N)
            light_side()
            build()
            stage.camera("right", (0, y, hh / 2 - .04), l, hh, px, dist=40)
            stage.render(OUT + "/" + name, tint)
        JOBS[name] = run

    star = "".join("M%s Z " % " L".join("%.3f %.3f" % (cx + a * c - b * s, cy + a * s + b * c) for a, b in ((-.075, -.36), (.075, -.36), (.075, .36), (-.075, .36)))
                   for cx, cy in ((0, -1.05),) for c, s in ((1, 0), (.5, .866), (.5, -.866)))

    def ambulance():
        """Bílá sanitka s červenými pruhy; hvězda života na střeše se dokreslí v SVG."""
        van(livery={"top": [LINE("red", "M0.80 0.9 V-2.42", 0.13), LINE("red", "M0 -2.36 H0.86", 0.11), LINE("amber", "M0.80 0.9 V-2.42", 0.0001)],
                    "side": [D("red", "M1.55 0.92 H-2.62 V1.12 H1.62 Z"), D("amber", "M1.5 0.80 H-2.62 V0.88 H1.52 Z")]})
        stage.set_paint(0.86)
    top("ambulance_top", ambulance, 2.60, 5.60, 78, False)
    side("van_side", lambda: van(windows=True), 5.6, 2.4, 110)

    def truck_top():
        cab(4.0)
        cargo(-4.0, 2.0)
        under((-.5, 1.6, .5), (.5, 2.6, .9))
        wheels(mats(), 1.08, (3.15, -1.8, -2.85), .52, .52, .30, 8)
    top("truck_top", truck_top, 3.30, 8.40, 62)

    def truck75():
        cab(3.0, 1.1, 2.5)
        cargo(-3.2, 1.15, 1.15, .85, 2.75)
        guard(-1.2, 1.0)
        wheels(mats(), .98, (2.15, -1.9), .42, .42, .27, 6)
    side("truck75_side", truck75, 6.6, 3.0, 90)

    def truck_side():
        cab(4.0)
        cargo(-4.0, 2.1)
        guard(-1.2, 1.9)
        wheels(mats(), 1.08, (3.15, -1.8, -2.95), .52, .52, .30, 8)
    side("truck_side", truck_side, 8.4, 3.5, 80)

    def trailer_side():
        cargo(-3.0, 3.0)
        guard(-1.3, 1.3)
        wheels(mats(), 1.08, (2.1, -2.0), .52, .52, .30, 8)
        F = Field((-.6, 2.9, .5), (.6, 4.4, .9), .03)
        F.mesh("oj", capsule(F.X, F.Y, F.Z, (0, 2.6, .72), (0, 4.3, .68), .06), stage.bsdf("oj", (.03, .03, .033, 1), .5))
    side("trailerbig_side", trailer_side, 7.6, 3.5, 80, False, .6)

    top("bus_top", lambda: bus(), 3.40, 11.6, 50)
    side("bus_side", lambda: bus(), 11.4, 3.5, 64)
    side("minibus_side", lambda: bus(7.0, .024, 2.75, False), 7.3, 3.1, 86)
    top("tram_top", lambda: tram(), 2.80, 15.4, 44)
    top("pickup_top", lambda: pickup(), 2.40, 5.10, 170, True, -.15)
    side("pickup_side", lambda: pickup(), 5.10, 1.90, 170, True, -.15)
    side("trailer_side", lambda: trailer(), 3.6, 1.3, 130, False, .45)
    top("trailer_top", lambda: trailer(), 2.2, 3.5, 90, False, .45)
    side("caravan_side", lambda: trailer(4.2, True), 5.4, 2.7, 100, False, .45)
