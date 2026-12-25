"""Pes a motorový vůz (železniční přejezd)."""
import numpy as np

import stage
from people import fabric, srgb
from sdf import Field, capsule, cut, ellipsoid, mirror_half, rbox, smax, smin, spline
from skin import D, LINE, Skin

V = np.array


def dog():
    """Hnědý pes v chůzi, hlava vpravo (+y)."""
    F = Field((-.22, -.62, -.02), (.22, .66, .80), .0085)
    X, Y, Z = F.X, F.Y, F.Z
    body = smin(ellipsoid(X, Y, Z, (0, .16, .43), (.115, .20, .145)), ellipsoid(X, Y, Z, (0, -.20, .44), (.095, .19, .115)), .10)
    neck = capsule(X, Y, Z, (0, .28, .48), (0, .40, .62), .078, .066)
    head = smin(ellipsoid(X, Y, Z, (0, .43, .665), (.072, .088, .072)), capsule(X, Y, Z, (0, .48, .645), (0, .585, .615), .044, .031), .03)
    tail = smin(capsule(X, Y, Z, (0, -.37, .48), (0, -.48, .55), .024, .020), capsule(X, Y, Z, (0, -.48, .55), (0, -.53, .67), .020, .011), .02)
    legs = None
    for s, y, f, z in ((1, .20, .09, 0), (-1, .20, -.08, .02), (1, -.28, -.09, .03), (-1, -.28, .07, 0)):
        hip = V([s * .065, y, .36])
        front = y > 0
        kn = hip + V([0, f * .5 + (.02 if front else .05), -.17])
        ft = V([s * .065, y + f, .035 + z])
        kn2 = kn if front else kn + V([0, -.07, -.05])
        l = smin(capsule(X, Y, Z, hip, kn, .052 if front else .064, .030), capsule(X, Y, Z, kn, kn2, .030, .025), .02)
        l = smin(l, capsule(X, Y, Z, kn2, ft, .025, .021), .02)
        l = smin(l, ellipsoid(X, Y, Z, ft + V([0, .025, -.008]), (.030, .044, .024)), .015)
        legs = l if legs is None else np.minimum(legs, l)
    d = smin(smin(smin(body, neck, .07), head, .035), tail, .03)
    d = smin(d, legs, .035)
    fur = fabric("fur", srgb("#a4703f"), rough=.8, bump=.35, scale=26)
    F.mesh("dog", d, fur)
    dk = fabric("furd", srgb("#5f3d20"), rough=.8, bump=.3, scale=26)
    ear = None
    for s in (-1, 1):
        e = ellipsoid(X, Y - .35 * (Z - .64), Z, (s * .068, .395, .645), (.020, .040, .062))
        ear = e if ear is None else np.minimum(ear, e)
    F.mesh("ears", ear, dk)
    blk = stage.bsdf("n", (.012, .011, .011, 1), .3)
    F.mesh("nose", ellipsoid(X, Y, Z, (0, .612, .628), (.018, .014, .014)), blk)
    F.mesh("eyes", ellipsoid(np.abs(X), Y, Z, (.044, .492, .688), (.010, .010, .010)), blk)
    col = np.maximum(smin(neck, body, .07) - .008, np.abs((Y - .345) * .64 + (Z - .56) * .77) - .017)
    F.mesh("collar", col, stage.bsdf("collar", srgb("#c22a22"), .4))


def railcar():
    """Motorový vůz 18 m z boku; barva pláště přebarvitelná."""
    L, zt, e = 18.0, 3.75, 9.0
    side = spline([(e - .25, .85), (e, 1.2), (e - .05, 1.9), (e - .55, 3.0), (e - 1.0, 3.55), (e - 1.6, zt), (0, zt + .02), (-e + 1.6, zt), (-e + 1.0, 3.55), (-e + .55, 3.0), (-e + .05, 1.9), (-e, 1.2), (-e + .25, .85), (-e + .8, .75, 0), (e - .8, .75, 0)])
    plan = spline(mirror_half([(0, e + .02), (.7, e - .06), (1.15, e - .35), (1.40, e - 1.0), (1.42, e - 2), (1.42, -e + 2), (1.40, -e + 1.0), (1.15, -e + .35), (.7, -e + .06), (0, -e)]))
    front = spline(mirror_half([(0, zt + .3, 0), (1.0, zt + .3, 0), (1.25, zt - .15), (1.40, 2.8), (1.42, 1.6), (1.36, .8, 0), (0, .75, 0)]))
    wins = "".join("M%.2f 2.05 h1.35 v.85 h-1.35 Z " % y for y in (-6.4, -4.9, -1.9, -.4, 1.1, 4.0, 5.5))
    doors = "".join("M%.2f .95 h1.2 v2.15 h-1.2 Z M%.2f .95 v2.15 " % (y, y + .6) for y in (-3.3, 2.6))
    masks = {"side": [D("black", "M-7.0 1.98 H7.1 V2.98 H-7.0 Z"), D("glass", wins), D("glass", "M7.35 2.05 L8.55 2.05 L8.25 2.95 L7.35 2.95 Z M-7.35 2.05 L-8.55 2.05 L-8.25 2.95 L-7.35 2.95 Z"),
                      D("white", "M-9 1.30 H9 V1.62 H-9 Z"), D("black", "".join(x + "Z" for x in doors.split("Z")[:-1] if "h1.2" in x)), LINE("silver", doors, .05),
                      D("glass", "M-3.15 2.05 h.42 v.85 h-.42 Z M-2.67 2.05 h.42 v.85 h-.42 Z M2.75 2.05 h.42 v.85 h-.42 Z M3.23 2.05 h.42 v.85 h-.42 Z"), D("black", "M-9 .7 H9 V.98 H-9 Z")],
             "top": [LINE("gap", "M1.0 7 V-7", .03)], "front": [D("glass", "M0 1.95 H1.0 L.9 3.0 H0 Z")], "rear": [D("glass", "M0 1.95 H1.0 L.9 3.0 H0 Z")]}
    skin = Skin("rail", masks, (0, -e - .2, .3), (1.5, e + .2, zt + .2), end_y=e - .5)
    F = Field((-1.55, -e - .1, .6), (1.55, e + .1, zt + .12), .045)
    from vehicles import box, shell
    F.mesh("rail", shell(F, side, plan, front, .18, .18, .06, 1.4, zt - .5), skin.mat)
    grey = stage.bsdf("rb", (.45, .47, .5, 1), .5)
    for y in (-5, 0, 5):
        box("ac", (0, y, zt + .12), (.7, 1.0, .14), grey, .06, .03)
    blk = stage.bsdf("bogie", (.03, .03, .033, 1), .6)
    met = stage.bsdf("whl", (.22, .22, .24, 1), .35, metal=.8)
    for y in (-6.3, 6.3):
        box("bog", (0, y, .55), (1.15, 1.7, .16), blk, .05, .035)
        for dy in (-1.15, 1.15):
            F2 = Field((.7, y + dy - .5, -.02), (1.0, y + dy + .5, .98), .022)
            r = np.sqrt((F2.Y - y - dy) ** 2 + (F2.Z - .46) ** 2)
            F2.mesh("wheel", np.maximum(r - .46, np.abs(F2.X - .85) - .07), met)
            F2.mesh("hub", np.maximum(r - .17, np.abs(F2.X - .92) - .07), blk)
    for y in (-3.2, 0, 3.0):
        box("eq", (0, y, .62), (1.0, 1.1, .24), blk, .05, .04)


def register(JOBS, OUT, N, light_top, light_side):
    def run_dog():
        stage.reset(N)
        stage.world(.85, .5, .16)
        stage.area((5, -2, 5), (4, 4), 330, (0, 0, .4))
        dog()
        c, s_ = .974, .225  # mírný pohled shora
        stage.camera(((0, 1, 0), (-s_, 0, c)), (0, 0, .36), 1.34, .96, 300)
        stage.render(OUT + "/dog", False)
    JOBS["dog"] = run_dog

    def run_rail():
        stage.reset(N)
        light_side()
        railcar()
        stage.camera("right", (0, 0, 1.96), 18.6, 4.1, 56, dist=40)
        stage.render(OUT + "/railcar")
    JOBS["railcar"] = run_rail
