"""Kolo a motocykl s jezdcem (shora i z boku), moped a traktor z boku."""
import math

import numpy as np

import car as carmod
import stage
from people import LOOKS, basis, fabric, figure, ik, srgb
from sdf import Field, capsule, cut, ellipsoid, rbox, smax, smin

V = np.array


def ring_x(F, x, y, z, R, r, squash=1.0):
    """Pneumatika: prstenec v rovině y–z."""
    q = np.sqrt((F.Y - y) ** 2 + (F.Z - z) ** 2) - R
    return np.sqrt(q * q + ((F.X - x) * squash) ** 2) - r


def wire(name, y, z, R, mat, n=18, w=0.0035):
    F = Field((-.03, y - R, z - R), (.03, y + R, z + R), .0065)
    d = np.full(F.shape, 1.0, np.float32)
    for i in range(n):
        a = 2 * math.pi * i / n
        d = np.minimum(d, capsule(F.X, F.Y, F.Z, (0, y, z), (0, y + R * math.cos(a), z + R * math.sin(a)), w))
    F.mesh(name, smin(d, capsule(F.X, F.Y, F.Z, (-.03, y, z), (.03, y, z), .022), .01), mat)


def tubes(F, segs, k=0.012):
    d = None
    for a, b, r in segs:
        c = capsule(F.X, F.Y, F.Z, a, b, r)
        d = c if d is None else smin(d, c, k)
    return d


def bicycle(crank=0.0):
    tyre = stage.bsdf("tyre", (0.014, 0.014, 0.015, 1), 0.7)
    metal = stage.bsdf("alu", (0.62, 0.64, 0.67, 1), 0.25, metal=0.9)
    black = stage.bsdf("blk", (0.016, 0.017, 0.019, 1), 0.45)
    frame = stage.bsdf("frame", (0.78, 0.80, 0.83, 1), 0.25, metal=0.4, coat=0.8)
    for y in (0.52, -0.52):
        F = Field((-.05, y - .37, -.01), (.05, y + .37, .72), .007)
        F.mesh("tyre", ring_x(F, 0, y, .345, .325, .019), tyre)
        F.mesh("rim", ring_x(F, 0, y, .345, .298, .011), metal)
        wire("spokes", y, .345, .30, metal)
    F = Field((-.34, -.62, .25), (.34, .72, 1.12), .008)
    st, hd, bb, ra, fa = (0, -.20, .86), (0, .34, .88), (0, -.07, .30), (0, -.52, .345), (0, .52, .345)
    F.mesh("frame", tubes(F, [((0, -.18, .80), hd, .017), ((0, .355, .80), bb, .020), (bb, (0, -.19, .84), .017), ((.0, -.18, .78), (.03, -.52, .345), .010), ((0, -.18, .78), (-.03, -.52, .345), .010),
                              (bb, (.03, -.52, .345), .011), (bb, (-.03, -.52, .345), .011), (hd, (.03, .52, .345), .012), (hd, (-.03, .52, .345), .012)]), frame)
    F.mesh("bar", tubes(F, [((0, .335, .88), (0, .37, .99), .014), ((-.27, .32, 1.0), (-.05, .38, 1.0), .013), ((.27, .32, 1.0), (.05, .38, 1.0), .013), ((-.05, .38, 1.0), (.05, .38, 1.0), .013)]), black)
    F.mesh("sadd", smin(ellipsoid(F.X, F.Y, F.Z, (0, -.25, .93), (.07, .10, .025)), capsule(F.X, F.Y, F.Z, (0, -.2, .93), (0, -.07, .925), .022), .03), black)
    a = crank
    pr = V([.10, -.07 + .17 * math.cos(a), .30 + .17 * math.sin(a)])
    pl = V([-.10, -.07 - .17 * math.cos(a), .30 - .17 * math.sin(a)])
    F2 = Field((-.2, -.35, .08), (.2, .2, .55), .007)
    d = tubes(F2, [((.05, -.07, .30), pr * V([.6, 1, 1]), .011), ((-.05, -.07, .30), pl * V([.6, 1, 1]), .011), ((-.05, -.07, .3), (.05, -.07, .3), .018)])
    d = np.minimum(d, np.maximum(np.abs(np.sqrt((F2.Y + .07) ** 2 + (F2.Z - .30) ** 2) - .085) - .008, np.abs(F2.X - .045) - .004))
    for p in (pr, pl):
        d = np.minimum(d, rbox(F2.X, F2.Y, F2.Z, p, (.045, .04, .011), .008))
    F2.mesh("crank", d, metal)
    red = stage.bsdf("rl", stage.RED_LAMP, .2, coat=1, emit=(1, .02, .01, 1), strength=.6)
    F3 = Field((-.04, -.36, .72), (.04, -.24, .82), .006)
    F3.mesh("rl", rbox(F3.X, F3.Y, F3.Z, (0, -.30, .77), (.02, .012, .022), .008), red)
    return pr, pl


def rider(pr, pl, hands, seat, chest, neck, head, facing, look, lift=.045, **o):
    J = {"pelvis": V(seat, float), "chest": V(chest, float), "neck": V(neck, float), "head": V(head, float)}
    J["bodyR"] = basis(J["neck"] - J["pelvis"], (0, .3, -1) if J["neck"][1] - J["pelvis"][1] > .3 else (0, 1, 0))
    J["headR"] = basis(facing[0], facing[1])
    R = J["bodyR"]
    for s, n, foot in ((1, "R", pr), (-1, "L", pl)):
        h = J["pelvis"] + R @ V([s * .088, 0, -.02])
        kn, an = ik(h, V(foot) + V([-s * .01, -.05, .075 + lift]), .43, .42, (s * .10, 1, .35))
        J["hip" + n], J["knee" + n], J["ank" + n] = h, kn, an
        J["toe" + n], J["heel" + n] = V(foot) + V([0, .08, .05]), V(foot) + V([-s * .01, -.10, .06 + lift * .4])
        S = J["neck"] + R @ V([s * .175, 0, -.075])
        hd = V(hands, float) * V([s, 1, 1])
        el, wr = ik(S, hd, .275, .27, (s * o.get("elbow", .9), -.1, -.8))
        J["sh" + n], J["el" + n], J["wr" + n] = S, el, wr
    o.pop("elbow", None)
    return figure(J, look, eyes=False, coat=False, **o)


def cyclist(crank=0.0):
    pr, pl = bicycle(crank)
    rider(pr, pl, (.25, .285, 1.035), (0, -.24, .99), (0, .01, 1.21), (0, .17, 1.36), (0, .29, 1.47), ((0, -.30, 1), (0, 1, .1)), dict(LOOKS[0], legs="#1f2733", shoe="#e9e9e4"), helmet="bike", h=.011, bare_arms=True, elbow=.35)


def motorcycle(o=None):
    """Naháč asi 2,1 m; lak je přebarvitelný."""
    o = o or {}
    s = o.get("s", 1.0)
    tyre = stage.bsdf("tyre", (0.014, 0.014, 0.015, 1), 0.7)
    metal = stage.bsdf("alu", (0.55, 0.57, 0.60, 1), 0.28, metal=0.9)
    black = stage.bsdf("blk", (0.016, 0.017, 0.019, 1), 0.42)
    eng = stage.bsdf("eng", (0.16, 0.165, 0.175, 1), 0.4, metal=0.7)
    paint = stage.paint("mpaint")
    wf, wr_, R = .72, -.70, .31
    for y, w in ((wf, .058), (wr_, .078)):
        F = Field((-.11, y - .33, -.01), (.11, y + .33, .65), .009)
        F.mesh("tyre", smax(ring_x(F, 0, y, R, R - w * .85, w, .95), np.abs(F.X) - w * .95, .02), tyre)
        F.mesh("rim", ring_x(F, 0, y, R, .205, .018, .5), metal)
        F.mesh("disc", np.maximum(np.maximum(np.sqrt((F.Y - y) ** 2 + (F.Z - R) ** 2) - .145, np.abs(np.abs(F.X) - .055) - .004), -(np.sqrt((F.Y - y) ** 2 + (F.Z - R) ** 2) - .10)), metal)
        F4 = Field((-.05, y - .22, R - .22), (.05, y + .22, R + .22), .009)
        d = capsule(F4.X, F4.Y, F4.Z, (-.05, y, R), (.05, y, R), .035)
        for i in range(5):
            a = 2 * math.pi * i / 5 + .3
            d = smin(d, capsule(F4.X, F4.Y, F4.Z, (0, y, R), (0, y + .205 * math.cos(a), R + .205 * math.sin(a)), .017, .013), .02)
        F4.mesh("spk", d, eng)
    F = Field((-.42, -1.0, .10), (.42, 1.06, 1.18), .010)
    X, Y, Z = F.X, F.Y, F.Z
    ax = np.abs(X)
    # vidlice, kyvka, rám, řídítka
    F.mesh("fork", tubes(F, [((k * .085, wf, R), (k * .085, .50, .88), .024) for k in (-1, 1)]), metal)
    F.mesh("arm", tubes(F, [((k * .075, wr_, R), (k * .09, -.18, .42), .028) for k in (-1, 1)] + [((k * .10, -.22, .45), (k * .06, .42, .82), .024) for k in (-1, 1)] + [((k * .07, -.2, .5), (k * .05, -.72, .76), .016) for k in (-1, 1)]), black)
    F.mesh("bars", tubes(F, [((0, .47, .93), (k * .16, .44, .99), .013) for k in (-1, 1)] + [((k * .16, .44, .99), (k * .36, .37, .99), .017) for k in (-1, 1)]), black)
    e = smin(rbox(X, Y, Z, (0, -.02, .37), (.15, .22, .13), .05), rbox(X, Y, Z, (0, .14, .52), (.10, .13, .15), .04), .04)
    e = e + .006 * np.cos(Z * 2 * np.pi / .035) * (Z > .42)
    e = smin(e, np.maximum(np.sqrt((Y + .10) ** 2 + (Z - .36) ** 2) - .11, ax - .185), .02)
    F.mesh("engine", e, eng)
    F.mesh("exh", tubes(F, [((.10, .24, .45), (.13, .20, .22), .024), ((.13, .20, .22), (.15, -.20, .20), .026), ((.15, -.20, .20), (.17, -.38, .30), .034), ((.17, -.38, .30), (.19, -.78, .44), .055)], .03), metal)
    tank = smax(ellipsoid(X, Y, Z, (0, .20, .80), (.165, .30, .155)), -(Z - .68), .04)
    tank = cut(tank, ellipsoid(ax, Y, Z, (.19, -.02, .74), (.07, .16, .10)), .04)
    side = smax(rbox(X, Y, Z, (0, -.10, .64), (.125, .14, .08), .05), -(Z - .56), .02)
    tail = capsule(X * .75, Y, Z, (0, -.42, .80), (0, -.82, .90), .075, .045)
    fend = np.maximum(np.maximum(np.abs(np.sqrt((Y - wf) ** 2 + (Z - R) ** 2) - (R + .035)) - .012, ax - .075), -(Z - (R + .10) - .35 * (Y - wf)))
    F.mesh("paint", np.minimum(np.minimum(smin(tank, side, .02), tail), fend), paint)
    seat = smin(capsule(X * .62, Y, Z, (0, -.06, .775), (0, -.30, .79), .072), capsule(X * .7, Y, Z, (0, -.38, .85), (0, -.66, .90), .055), .05)
    F.mesh("seat", seat, black)
    lamp = ellipsoid(X, Y, Z, (0, .64, .84), (.085, .085, .088))
    F.mesh("lampb", np.maximum(lamp, Y - .685), black)
    F.mesh("lamp", np.maximum(ellipsoid(X, Y, Z, (0, .64, .84), (.075, .088, .078)), -(Y - .66)), stage.bsdf("hl", (.85, .87, .9, 1), .08, coat=1, emit=(1, .97, .9, 1), strength=.5))
    F.mesh("dash", rbox(X, Y, Z, (0, .55, 1.0), (.06, .035, .03), .015), black)
    red = stage.bsdf("rl", stage.RED_LAMP, .15, coat=1, emit=(1, .02, .01, 1), strength=.35)
    F.mesh("tl", rbox(X, Y, Z, (0, -.885, .90), (.045, .022, .022), .012), red)
    F.mesh("plate", rbox(X, Y, Z, (0, -.93, .68), (.09, .006, .06), .004), stage.bsdf("pl", (.85, .86, .87, 1), .4))
    F.mesh("platearm", tubes(F, [((0, -.80, .86), (0, -.92, .70), .012)]), black)
    F.mesh("mir", np.minimum(tubes(F, [((k * .20, .43, 1.0), (k * .27, .46, 1.12), .008) for k in (-1, 1)]), ellipsoid(ax, Y, Z, (.29, .46, 1.13), (.058, .016, .034))), black)
    F.mesh("pegs", tubes(F, [((k * .10, -.18, .34), (k * .23, -.18, .34), .013) for k in (-1, 1)]), metal)
    am = stage.bsdf("am", stage.AMBER, .2, coat=1)
    F.mesh("ind", ellipsoid(ax, np.abs(Y + .10) , Z, (.15, .70, .84), (.035, .022, .018)), am)


def moto_rider():
    motorcycle()
    rider((.19, -.20, .345), (-.19, -.20, .345), (.335, .33, 1.03), (0, -.24, .93), (0, -.05, 1.17), (0, .09, 1.37), (0, .17, 1.53), ((0, -.12, 1), (0, 1, .05)),
          dict(LOOKS[0], legs="#20262f", shoe="#15181d"), helmet="moto", top="#39424f", gloves="#15181d", h=.012, lift=.03)


def moped():
    """Skútr do 50 cm³."""
    tyre = stage.bsdf("tyre", (0.014, 0.014, 0.015, 1), 0.7)
    metal = stage.bsdf("alu", (0.55, 0.57, 0.60, 1), 0.28, metal=0.9)
    black = stage.bsdf("blk", (0.016, 0.017, 0.019, 1), 0.42)
    paint = stage.paint("mpaint")
    for y in (.62, -.58):
        F = Field((-.08, y - .25, -.01), (.08, y + .25, .48), .009)
        F.mesh("tyre", ring_x(F, 0, y, .225, .175, .05, 1.0), tyre)
        F.mesh("rim", np.maximum(np.sqrt((F.Y - y) ** 2 + (F.Z - .225) ** 2) - .135, np.abs(F.X) - .03), metal)
    F = Field((-.4, -.95, .08), (.4, .92, 1.22), .011)
    X, Y, Z = F.X, F.Y, F.Z
    ax = np.abs(X)
    front = smin(capsule(X * .55, Y, Z, (0, .50, .42), (0, .36, .88), .075), capsule(X * .6, Y, Z, (0, .36, .86), (0, .34, 1.0), .07), .05)
    fend = np.maximum(np.maximum(np.abs(np.sqrt((Y - .62) ** 2 + (Z - .225) ** 2) - .26) - .014, ax - .07), -(Z - .30))
    floor = rbox(X, Y, Z, (0, .14, .30), (.15, .30, .045), .04)
    rear = smin(ellipsoid(X, Y, Z, (0, -.45, .56), (.155, .40, .19)), rbox(X, Y, Z, (0, -.18, .50), (.12, .08, .20), .05), .08)
    rear = cut(rear, np.maximum(np.sqrt((Y + .58) ** 2 + (Z - .225) ** 2) - .27, -10), .02)
    F.mesh("paint", np.minimum(smin(smin(front, floor, .07), rear, .07), fend), paint)
    F.mesh("seat", smin(rbox(X, Y, Z, (0, -.30, .755), (.13, .22, .05), .045), rbox(X, Y, Z, (0, -.60, .79), (.11, .14, .045), .04), .05), black)
    F.mesh("bars", tubes(F, [((0, .33, 1.0), (k * .14, .31, 1.06), .016) for k in (-1, 1)] + [((k * .14, .31, 1.06), (k * .33, .24, 1.05), .019) for k in (-1, 1)] + [((k * .2, .29, 1.06), (k * .26, .31, 1.18), .008) for k in (-1, 1)]), black)
    F.mesh("mir", ellipsoid(ax, Y, Z, (.27, .31, 1.185), (.05, .014, .03)), black)
    F.mesh("lamp", ellipsoid(X, Y, Z, (0, .43, .95), (.07, .035, .05)), stage.bsdf("hl", (.85, .87, .9, 1), .08, coat=1, emit=(1, .97, .9, 1), strength=.4))
    F.mesh("tl", rbox(X, Y, Z, (0, -.85, .62), (.07, .02, .03), .012), stage.bsdf("rl", stage.RED_LAMP, .15, coat=1))
    F.mesh("eng", smin(rbox(X, Y, Z, (.06, -.42, .28), (.07, .24, .075), .05), capsule(X, Y, Z, (.13, -.35, .28), (.15, -.80, .36), .045), .03), black)
    F.mesh("fork", tubes(F, [((k * .06, .62, .225), (k * .04, .47, .55), .02) for k in (-1, 1)]), metal)


def moped_rider():
    moped()
    rider((.11, .17, .335), (-.11, .13, .335), (.31, .23, 1.075), (0, -.30, .905), (0, -.20, 1.17), (0, -.13, 1.39), (0, -.08, 1.55), ((0, -.10, 1), (0, 1, .02)),
          dict(LOOKS[0], legs="#33435e", shoe="#e9e9e4"), helmet="moto", top="#a9b2bd", gloves="#15181d", h=.012, lift=.02)


def tractor():
    from skin import D, LINE, Skin
    m = stage.paint("tpaint")
    black = stage.bsdf("blk", (0.02, 0.021, 0.023, 1), 0.55)
    rim = stage.bsdf("rimy", (0.72, 0.70, 0.62, 1), 0.4, coat=.4)
    tyre = stage.bsdf("tyre", (0.016, 0.016, 0.017, 1), 0.8, spec=.2)
    for y, R, w, x in ((-.85, .82, .22, .72), (1.28, .55, .16, .70)):
        for k in (-1, 1):
            F = Field((k * x - w - .05, y - R - .06, -.03), (k * x + w + .05, y + R + .06, 2 * R + .08), .022 if R > .6 else .017)
            r = np.sqrt((F.Y - y) ** 2 + (F.Z - R) ** 2)
            th = np.arctan2(F.Z - R, F.Y - y)
            n = 22 if R > .6 else 18
            lug = .035 * (np.cos(n * th + np.abs(F.X - k * x) * 14) > .15)
            d = smax(np.abs(r - R * .80) - R * .20 + .035 - lug * (r > R * .9), np.abs(F.X - k * x) - w, .06)
            F.mesh("tyre", d, tyre)
            q = np.maximum(r - R * .62, np.abs(F.X - k * x) - w * .45)
            q = cut(q, np.maximum(r - R * .54, -(k * (F.X - k * x) - w * .12)), .02)
            q = smin(q, np.maximum(r - R * .2, np.abs(F.X - k * x) - w * .55), .03)
            for i in range(6):
                a = i * math.pi / 3
                q = cut(q, np.sqrt((F.Y - y - R * .38 * math.cos(a)) ** 2 + (F.Z - R - R * .38 * math.sin(a)) ** 2) - R * .075, .01)
            F.mesh("rim", q, rim)
    F = Field((-1.05, -1.9, .3), (1.05, 2.0, 2.75), .022)
    X, Y, Z = F.X, F.Y, F.Z
    ax = np.abs(X)
    hood = rbox(X, Y, Z + .10 * np.clip(Y - .4, 0, 2) ** 1.4, (0, 1.05, 1.22), (.36, .85, .34), .12)
    fen = np.maximum(np.maximum(np.abs(np.sqrt((Y + .85) ** 2 + (Z - .82) ** 2) - .93) - .03, np.abs(ax - .72) - .24), -(Z - 1.05) - .15 * np.sign(Y + .85) * 0)
    base = rbox(X, Y, Z, (0, -.35, 1.05), (.48, .62, .22), .06)
    roof = rbox(X, Y, Z - .05 * (1 - (Y + .5) ** 2), (0, -.52, 2.52), (.66, .82, .07), .06)
    F.mesh("paint", np.minimum(np.minimum(np.minimum(hood, fen), base), roof), m)
    F.mesh("grill", rbox(X, Y, Z, (0, 1.90, 1.08), (.28, .03, .24), .03), black)
    posts = tubes(F, [((k * .52, .16, 1.2), (k * .55, .02, 2.48), .035) for k in (-1, 1)] + [((k * .56, -.62, 1.2), (k * .58, -.60, 2.48), .03) for k in (-1, 1)] + [((k * .54, -1.15, 1.4), (k * .56, -1.22, 2.48), .035) for k in (-1, 1)])
    F.mesh("posts", posts, black)
    F.mesh("glass", rbox(X, Y, Z, (0, -.55, 1.85), (.50, .60, .62), .05), stage.bsdf("gl", (.03, .05, .065, 1), .05, spec=.7, coat=.3))
    F.mesh("axle", np.minimum(tubes(F, [((-.6, 1.28, .55), (.6, 1.28, .55), .07), ((-.6, -.85, .82), (.6, -.85, .82), .14)]), rbox(X, Y, Z, (0, .4, .78), (.24, 1.2, .20), .06)), black)
    F.mesh("exh", tubes(F, [((.30, .62, 1.4), (.30, .62, 2.35), .04), ((.30, .62, 2.35), (.30, .52, 2.45), .035)]), black)
    F.mesh("hl", rbox(ax, Y, Z, (.22, 1.90, 1.34), (.08, .03, .05), .02), stage.bsdf("hl", (.85, .87, .9, 1), .08, coat=1))
    F.mesh("tl", rbox(ax, Y, Z, (.72, -1.72, 1.25), (.08, .03, .05), .02), stage.bsdf("rl", stage.RED_LAMP, .15, coat=1))
    F.mesh("step", np.minimum(rbox(ax, Y, Z, (.60, .22, .72), (.12, .16, .015), .01), rbox(ax, Y, Z, (.60, .22, .46), (.12, .14, .015), .01)), black)


def register(JOBS, OUT, N, light_top, light_side):
    def reg(name, build, light, view, center, w, h, px, tint=True):
        def run():
            stage.reset(N)
            light()
            build()
            stage.camera(view, center, w, h, px, dist=20)
            stage.render(OUT + "/" + name, tint)
        JOBS[name] = run
    for i in range(6):
        reg("bike_top_%d" % i, lambda i=i: cyclist(-i * math.pi / 3), light_top, "top", (0, 0, 0), 1.10, 2.20, 170)
    reg("moto_top", moto_rider, light_top, "top", (0, 0, 0), 1.20, 2.50, 170)
    reg("moto_side", motorcycle, light_side, "right", (0, 0, .62), 2.30, 1.36, 230)
    reg("motorider_side", moto_rider, light_side, "right", (0, 0, .88), 2.30, 1.84, 230)
    reg("moped_side", moped, light_side, "right", (0, 0, .62), 2.10, 1.36, 200)
    reg("mopedrider_side", moped_rider, light_side, "right", (0, 0, .88), 2.10, 1.84, 200)
    reg("tractor_side", tractor, light_side, "right", (0, 0, 1.36), 4.30, 2.84, 110)
    reg("bike_side", lambda: cyclist(.5), light_side, "right", (0, 0, .82), 2.0, 1.72, 200)
