"""Osobní auto (hatchback 4,2 m). Volá se z render.py."""
import numpy as np

import stage
from sdf import (Field, capsule, cylinder_x, ellipsoid, mirror_half, poly_lut, rbox, smax, smin, spline, cut)
from skin import D, LINE, P, Skin

LO, HI = (-1.12, -2.2, 0.0), (1.12, 2.2, 1.56)
WY, WZ, WR = 1.27, 0.315, 0.315  # poloha náprav, výška středu a poloměr kola

SIDE = spline([(2.00, 0.21), (2.075, 0.34), (2.10, 0.50), (2.085, 0.63), (2.03, 0.735), (1.90, 0.81), (1.55, 0.905), (1.15, 0.965), (0.95, 0.985, 0),
               (-1.55, 1.035, 0), (-1.90, 1.03), (-2.00, 0.97), (-2.055, 0.84), (-2.08, 0.70), (-2.10, 0.55), (-2.09, 0.38), (-2.03, 0.22), (-1.6, 0.19, 0), (1.7, 0.18, 0)])
CABIN = spline([(1.16, 0.90, 0), (0.80, 1.13), (0.42, 1.345), (0.20, 1.425), (-0.15, 1.475), (-0.60, 1.485), (-1.10, 1.465), (-1.55, 1.415), (-1.76, 1.365, 0),
                (-1.86, 1.22), (-1.98, 1.0), (-2.0, 0.90, 0)])
PLAN = spline(mirror_half([(0, 2.105), (0.35, 2.085), (0.60, 2.02), (0.76, 1.89), (0.845, 1.68), (0.885, 1.35), (0.895, 0.6), (0.90, -0.4), (0.895, -1.25), (0.87, -1.70),
                           (0.80, -1.94), (0.62, -2.06), (0.35, -2.095), (0, -2.105)]))
FRONT = spline(mirror_half([(0, 1.12, 0), (0.70, 1.12, 0), (0.795, 1.0), (0.862, 0.90), (0.893, 0.76), (0.90, 0.58), (0.893, 0.40), (0.865, 0.27), (0.80, 0.19, 0), (0, 0.17, 0)]))
CABF = spline(mirror_half([(0, 1.62, 0), (0.50, 1.62, 0), (0.545, 1.45), (0.60, 1.38), (0.70, 1.20), (0.79, 0.98), (0.82, 0.86, 0), (0, 0.80, 0)]))


def lines(*segs):
    return [LINE("gap", d) for d in segs]


# ---------- masky (metry) ----------
WIN_SIDE = [
    D("black", "M0.99 1.005 L0.80 1.10 L0.44 1.315 L0.22 1.385 L-0.15 1.428 L-0.60 1.436 L-1.08 1.415 L-1.40 1.365 L-1.66 1.21 L-1.50 1.075 L0 1.035 Z"),
    D("glass", "M0.76 1.055 L0.74 1.10 L0.42 1.295 L0.20 1.362 L-0.155 1.405 L-0.155 1.062 Z"),
    D("glass", "M-0.215 1.063 L-0.215 1.408 L-0.60 1.413 L-0.98 1.396 L-1.02 1.085 Z"),
    D("glass", "M-1.06 1.09 L-1.03 1.392 L-1.36 1.342 L-1.57 1.215 L-1.47 1.105 Z"),
]
MASKS = {
    "side": WIN_SIDE + lines(
        "M0.86 1.02 C0.92 0.85 0.93 0.60 0.86 0.36 L0.80 0.31 L-0.20 0.30",
        "M-0.185 1.04 L-0.20 0.30",
        "M-1.08 1.07 C-1.09 0.92 -1.00 0.78 -0.88 0.66 C-0.80 0.55 -0.78 0.42 -0.80 0.31 L-0.20 0.30",
        "M1.62 0.90 L1.70 0.62") + [
        D("black", "M-0.93 0.17 L0.93 0.17 L0.92 0.265 L-0.92 0.265 Z"),
        LINE("gap", "M-0.02 0.86 h0.0", 0.0001),
        LINE("silver", "M0.02 0.862 L-0.13 0.866", 0.026), LINE("silver", "M-0.72 0.872 L-0.87 0.876", 0.026),
        D("head", "M2.02 0.66 L1.97 0.755 L1.70 0.845 L1.52 0.855 L1.60 0.80 L1.80 0.69 Z"),
        LINE("gap", "M2.02 0.66 L1.97 0.755 L1.70 0.845 L1.52 0.855 L1.60 0.80 L1.80 0.69 Z", 0.008),
        D("tail", "M-2.08 0.78 L-2.05 0.955 L-1.80 0.985 L-1.66 0.955 L-1.80 0.86 L-1.95 0.79 Z"),
        LINE("gap", "M-2.08 0.78 L-2.05 0.955 L-1.80 0.985 L-1.66 0.955 L-1.80 0.86 L-1.95 0.79 Z", 0.008),
        LINE("gap", "M-1.70 0.62 L-2.08 0.64", 0.006),
        LINE("amber", "M1.62 0.52 h0.09", 0.022), LINE("red", "M-1.72 0.50 h-0.12", 0.022)],
    "top": [
        D("black", "M0 1.17 C0.35 1.165 0.66 1.10 0.80 1.00 L0.60 0.36 C0.45 0.40 0.25 0.425 0 0.43 Z"),
        D("glass", "M0 1.10 C0.35 1.09 0.60 1.04 0.735 0.955 L0.565 0.41 C0.42 0.445 0.25 0.462 0 0.466 Z"),
        LINE("gap", "M0 1.13 C0.2 1.125 0.4 1.10 0.62 1.035", 0.012),  # stěrače
        LINE("gap", "M0.80 1.02 C0.80 1.35 0.76 1.65 0.62 1.88 C0.45 1.96 0.2 1.985 0 1.99"),
        LINE("gap", "M0.44 1.18 C0.46 1.45 0.42 1.70 0.34 1.92", 0.004),
        D("head", "M0.50 2.075 L0.70 2.0 L0.85 1.80 L0.88 1.56 L0.82 1.60 L0.74 1.76 L0.60 1.90 L0.46 1.965 Z"),
        LINE("gap", "M0.50 2.075 L0.46 1.965 L0.60 1.90 L0.74 1.76 L0.82 1.60 L0.88 1.56", 0.009),
        LINE("gap", "M0.545 0.32 C0.58 -0.2 0.575 -1.0 0.545 -1.62", 0.008),
        D("tail", "M0.60 -2.12 L0.66 -2.0 L0.80 -1.88 L0.86 -1.72 L0.95 -1.70 L0.95 -2.12 Z")],
    "front": [
        D("black", "M0 0.60 L0.40 0.60 L0.47 0.685 L0.45 0.725 L0 0.735 Z"),  # maska
        LINE("silver", "M0 0.738 L0.45 0.728 L0.478 0.686 L0.405 0.597 L0 0.597", 0.012),
        LINE("gap", "M0 0.63 H0.43 M0 0.665 H0.455 M0 0.70 H0.455", 0.012),
        D("black", "M0 0.27 L0.48 0.27 L0.56 0.33 L0.52 0.455 L0 0.46 Z"),
        LINE("gap", "M0 0.32 H0.52 M0 0.37 H0.54 M0 0.42 H0.53", 0.012),
        D("black", "M0.60 0.29 L0.78 0.31 L0.83 0.44 L0.79 0.49 L0.63 0.45 Z"),
        D("head", "M0.65 0.38 a0.055 0.055 0 1 0 0.11 0 a0.055 0.055 0 1 0 -0.11 0 Z"),
        LINE("silver", "M0.65 0.38 a0.055 0.055 0 1 0 0.11 0 a0.055 0.055 0 1 0 -0.11 0 Z", 0.008),
        # světlomet
        D("black", "M0.495 0.665 L0.52 0.735 L0.66 0.785 L0.88 0.85 L0.90 0.70 L0.80 0.655 L0.60 0.632 Z"),
        D("head", "M0.515 0.672 L0.535 0.722 L0.67 0.770 L0.87 0.825 L0.89 0.71 L0.79 0.670 L0.60 0.648 Z"),
        D("black", "M0.715 0.717 a0.047 0.047 0 1 0 0.094 0 a0.047 0.047 0 1 0 -0.094 0 Z"),
        D("head", "M0.727 0.717 a0.035 0.035 0 1 0 0.07 0 a0.035 0.035 0 1 0 -0.07 0 Z"),
        D("black", "M0.592 0.700 a0.038 0.038 0 1 0 0.076 0 a0.038 0.038 0 1 0 -0.076 0 Z"),
        D("head", "M0.602 0.700 a0.028 0.028 0 1 0 0.056 0 a0.028 0.028 0 1 0 -0.056 0 Z"),
        # značka
        D("white", "M0 0.468 H0.262 V0.572 H0 Z"), LINE("gap", "M0 0.468 H0.262 V0.572 H0", 0.007)],
    "rear": [
        D("black", "M0 0.985 L0.70 0.985 C0.745 0.99 0.74 1.03 0.72 1.07 L0.565 1.335 C0.54 1.36 0.4 1.372 0 1.378 Z"),
        D("glass", "M0 1.015 L0.66 1.015 C0.69 1.02 0.69 1.04 0.675 1.07 L0.545 1.305 C0.52 1.325 0.4 1.335 0 1.34 Z"),
        LINE("tail", "M0 1.392 H0.16", 0.018),
        LINE("gap", "M0.74 1.0 L0.72 0.80 L0.66 0.64 L0 0.62", 0.008),
        D("tail", "M0.56 0.80 L0.55 0.90 L0.62 0.945 L0.95 0.975 L0.95 0.76 L0.72 0.775 Z"),
        LINE("gap", "M0.56 0.80 L0.55 0.90 L0.62 0.945 L0.95 0.975 M0.95 0.76 L0.72 0.775 L0.56 0.80", 0.009),
        D("amber", "M0.70 0.79 L0.95 0.772 L0.95 0.815 L0.70 0.83 Z"),
        D("white", "M0.57 0.812 L0.685 0.793 L0.685 0.832 L0.57 0.848 Z"),
        D("black", "M0 0.19 L0.78 0.19 L0.80 0.36 L0.72 0.40 L0 0.40 Z"),
        D("tail", "M0.60 0.33 h0.14 v0.045 h-0.14 Z"),
        D("white", "M0 0.695 H0.262 V0.80 H0 Z"), LINE("gap", "M0 0.695 H0.262 V0.80 H0", 0.007),
        LINE("silver", "M0 0.83 H0.20", 0.012)],
}


def body(F):
    X, Y, Z = F.X, F.Y, F.Z
    ax = np.abs(X)
    crown = 0.055 * (ax / 0.9) ** 2
    lo2, hi2 = (-2.3, -0.1), (2.3, 1.8)
    side = poly_lut(SIDE, Y, Z + crown * np.clip((Z - 0.6) / 0.4, 0, 1), lo2, hi2)
    plan = poly_lut(PLAN, X, Y - 0.05 * np.clip((0.75 - Z) / 0.5, -0.6, 0.0) * 0, (-1.2, -2.3), (1.2, 2.3))
    front = poly_lut(FRONT, X, Z, (-1.2, -0.1), (1.2, 1.8))
    b = smax(smax(side, plan, 0.10), front, 0.05)
    # lemy blatníků a prolis v boku
    for s in (WY, -WY):
        r = np.sqrt((Y - s) ** 2 + (Z - WZ) ** 2)
        b = b - 0.022 * np.exp(-((r - 0.40) / 0.075) ** 2) * (ax > 0.5)
    b = b + 0.010 * np.exp(-((Z - 0.66) / 0.05) ** 2) * np.clip((ax - 0.5) / 0.3, 0, 1) * (np.abs(Y) < 1.0)
    # kabina
    bow = 1 + 0.085 * (ax / 0.8) ** 2
    cz = Z + 0.05 * (ax / 0.6) ** 2 * np.clip((Z - 1.2) / 0.25, 0, 1)
    cab = poly_lut(CABIN, -0.45 + (Y + 0.45) * bow, cz, lo2, hi2)
    cab = smax(cab, poly_lut(CABF, X * (1 + 0.05 * (Y + 0.4) ** 2), Z, (-1.4, -0.1), (1.4, 1.8)), 0.07)
    d = smin(b, cab, 0.03)
    d = smin(d, ellipsoid(X, Y, Z, (0, -1.44, 1.425), (0.017, 0.075, 0.055)), 0.015)  # anténa
    # podběhy kol
    for s in (WY, -WY):
        d = np.where(ax > 0.52, cut(d, cylinder_x(X, Y, Z, s, WZ, 0.365), 0.018), d)
    # zpětná zrcátka
    for k in (-1, 1):
        d = smin(d, ellipsoid(X, Y, Z, (k * 0.965, 0.70, 1.05), (0.115, 0.07, 0.08)), 0.012)
        d = smin(d, capsule(X, Y, Z, (k * 0.78, 0.735, 0.985), (k * 0.94, 0.71, 1.02), 0.034), 0.03)
    return d


def wheel(mats, x, y, z=WZ, r=WR, w=0.205, spokes=10, side=1):
    """Kolo s ráfkem; side = strana, na kterou se dívá ráfek (+1 vpravo)."""
    import bpy
    import bmesh
    from math import cos, pi, sin
    tyre, rim, dark = mats

    def lathe(name, prof, mat, n=64):
        bm = bmesh.new()
        rings = []
        for px, pr in prof:
            rings.append([bm.verts.new((x + side * px, y + pr * cos(2 * pi * i / n), z + pr * sin(2 * pi * i / n))) for i in range(n)])
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth()
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob
    h = w / 2
    lathe("tyre", [(-h, r * .62), (-h, r * .9), (-h * .82, r * .985), (-h * .3, r), (h * .3, r), (h * .82, r * .985), (h, r * .9), (h * 1.02, r * .78), (h * .92, r * .68), (h * .6, r * .67)], tyre)
    lathe("rimring", [(h * .6, r * .69), (h * .93, r * .69), (h * .96, r * .65), (h * .80, r * .61), (h * .1, r * .60)], rim)
    lathe("disc", [(h * .08, r * .62), (h * .08, 0.001)], dark)
    lathe("hub", [(h * .72, r * .17), (h * .82, r * .13), (h * .84, 0.001)], rim)
    F = Field((-h, -r * .7, -r * .7), (h, r * .7, r * .7), 0.006)
    d = np.full(F.shape, 1.0, np.float32)
    for i in range(spokes):
        a = 2 * pi * i / spokes + 0.05
        d = smin(d, capsule(F.X * 1.4, F.Y, F.Z, (h * .72 * 1.4, r * .08 * cos(a), r * .08 * sin(a)), (h * .66 * 1.4, r * .64 * cos(a), r * .64 * sin(a)), r * .055, r * .042), 0.012)
    ob = F.mesh("spokes", d, rim)
    ob.location = (x, y, z)
    if side < 0:
        ob.rotation_euler = (0, 0, pi)
    return ob


def build(h=0.012, wheels=True, masks=None, extra=None):
    skin = Skin("lak", masks or MASKS, (0, LO[1], LO[2]), HI)
    F = Field(LO, HI, h)
    d = body(F)
    if extra:
        d = extra(F, d)
    ob = F.mesh("body", d, skin.mat)
    dark = stage.bsdf("dark", (0.006, 0.006, 0.007, 1), 0.9, spec=0.1)
    # černá výplň podběhů a podlahy
    F2 = Field((-0.9, -2.0, 0.1), (0.9, 2.0, 0.8), 0.03)
    F2.mesh("under", rbox(F2.X, F2.Y, F2.Z, (0, 0, 0.45), (0.60, 1.85, 0.24), 0.05), dark)
    if wheels:
        mats = (stage.bsdf("tyre", (0.014, 0.014, 0.015, 1), 0.75, spec=0.25), stage.bsdf("rim", (0.60, 0.62, 0.65, 1), 0.25, metal=0.9), stage.bsdf("disc", (0.03, 0.03, 0.033, 1), 0.5, metal=0.4))
        for sy in (WY, -WY):
            for k in (-1, 1):
                wheel(mats, k * 0.785, sy, side=k)
    return ob
