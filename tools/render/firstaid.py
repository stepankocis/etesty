"""První pomoc: postižený (leží) a zachránce (klečí) v krocích, které popisuje učební text; výbava řidiče; povoz.

Boční scény: hlava postiženého vlevo (−x), kamera se dívá od −y mírně shora, zachránce klečí za postiženým čelem k nám.
Zotavovací poloha: pohled shora, hlava nahoře (+y), zachránce vpravo (+x) – stejně jako v textu widgetu."""
import math

import numpy as np

import stage
from people import LOOKS, basis, fabric, figure, ik, norm, srgb
from sdf import Field, capsule, cut, ellipsoid, poly, rbox, smax, smin

V = np.array
VICTIM = dict(LOOKS[0], legs="#59627a", shoe="#d9dadb")
RESCUER = dict(LOOKS[2], legs="#2b3346", shoe="#1e2127")
VTOP, RTOP, GLOVE = "#3d6db4", "#39434f", "#3c8fd2"


def body(pel, up, fwd, hands, feet, head=None, headpos=None):
    """Kostra z cílů. hands[s] = (zápěstí, směr lokte, směr ruky, normála dlaně, pokrčení); feet[s] = (kotník, směr kolena, směr špičky, směr podrážky)."""
    pel = V(pel, float)
    R = basis(up, fwd)
    J = {"pelvis": pel, "chest": pel + R @ V([0, 0, .31]), "neck": pel + R @ V([0, 0, .515]), "bodyR": R}
    HR = basis(*(head or (up, fwd)))
    J["headR"] = HR
    J["head"] = V(headpos, float) if headpos is not None else J["neck"] + (HR @ V([0, .03, .155]) * .75 + R @ V([0, .02, .155]) * .25)
    for n, s in (("R", 1), ("L", -1)):
        w, hint, hd, pn = hands[n][:4]
        S = pel + R @ V([s * .178, 0, .445])
        J["sh" + n] = S
        J["el" + n], J["wr" + n] = ik(S, w, .275, .255, hint)
        J["q%s_R" % n] = (hd, pn, hands[n][4] if len(hands[n]) > 4 else 14)
        a, kh, td, sd = feet[n]
        h = pel + R @ V([s * .088, 0, -.03])
        J["hip" + n] = h
        J["knee" + n], an = ik(h, a, .43, .42, kh)
        td, sd = norm(V(td, float)), norm(V(sd, float))
        J["ank" + n], J["toe" + n], J["heel" + n] = an, an + td * .15 + sd * .045, an - td * .045 + sd * .04
    return J


def victim(tilt=0, arms=None, legs=None, **o):
    """Leží na zádech, hlava k −x; tilt = záklon hlavy ve stupních."""
    t = math.radians(tilt)
    J = body((.10, 0, .118), (-1, 0, 0), (0, 0, 1),
             arms or {"R": ((.13, -.285, .045), (0, -1, .15), (1, -.05, 0), (0, .3, -1), 20), "L": ((.13, .25, .045), (0, 1, .15), (1, 0, 0), (0, -.3, -1), 20)},
             legs or {"R": ((.955, -.115, .075), (0, -.2, 1), (.30, -.42, .86), (.95, 0, -.2)), "L": ((.955, .115, .075), (0, .2, 1), (.30, .42, .86), (.95, 0, -.2))},
             head=((-math.cos(t), 0, -math.sin(t)), (-math.sin(t), 0, math.cos(t))))
    J["head"] = J["head"] + V([0, 0, -.012 + .02 * math.sin(t)])
    figure(J, VICTIM, .0105, top=VTOP, closed=True, fingers=True, **o)
    return J


def kneel(x, y, z, lean, hands, look, headpos=None, spread=.17, turn=0.0):
    """Zachránce klečí za postiženým čelem ke kameře. lean = předklon ve stupních, look = (nahoru, vpřed) hlavy."""
    a = math.radians(lean)
    up, fwd = V([turn * math.sin(a), -math.sin(a), math.cos(a)]), V([turn, -math.cos(a), -math.sin(a)])
    feet = {}
    for n, s in (("R", -1), ("L", 1)):  # čelem ke kameře je pravá strana na −x
        feet[n] = ((x + s * (spread * .75), y + .26, .075), (s * .25, -1, .05), (0, .55, -.62), (0, .62, .55))
    J = body((x, y, z), up, fwd, hands, feet, head=look, headpos=headpos)
    for n, s in (("R", -1), ("L", 1)):  # kolena na zemi
        kn = V([x + s * spread, y - .155, .075])
        h = J["hip" + n]
        d = kn - h
        J["knee" + n] = h + norm(d) * .43 if np.linalg.norm(d) > .43 else kn
        J["knee" + n][2] = max(J["knee" + n][2], .075)
        J["ank" + n] = V([x + s * spread * .8, y + .25, .075])
        J["toe" + n], J["heel" + n] = J["ank" + n] + V([0, .115, -.035]), J["ank" + n] + V([0, .02, .055])
    figure(J, RESCUER, .0105, top=RTOP, vest=True, gloves=GLOVE, fingers=True)
    return J


# ---------- scény ----------
def talk():
    victim()
    kneel(-.27, .50, .42, 47, {"R": ((-.40, .175, .245), (-1, .2, -.1), (-.15, -1, -.35), (0, -.3, -1), 22), "L": ((-.20, .115, .255), (1, .2, -.1), (-.25, -1, -.2), (0, -.1, -1), 14)},
          ((-.05, -.35, .95), (-.42, -.72, -.55)))


def head_points(tilt):
    t = math.radians(tilt)
    u, f = V([-math.cos(t), 0, -math.sin(t)]), V([-math.sin(t), 0, math.cos(t)])
    c = V([.10 - .515, 0, .118]) + (V([-.155 * math.cos(t) - .03 * math.sin(t), 0, .03 * math.cos(t) - .155 * math.sin(t)]) * .75 + V([-.155, 0, .02]) * .25) + V([0, 0, -.012 + .02 * math.sin(t)])
    return c, u, f


def airway():
    victim(27)
    c, u, f = head_points(27)
    fore, chin = c + u * .055 + f * .090, c - u * .115 + f * .055
    kneel(-.50, .47, .41, 50, {"R": (fore + V([-.012, .095, .040]), (-1, .3, .1), (.02, -1, -.22), -f, 16), "L": (chin + V([.060, .105, .020]), (1, .3, -.1), (-.22, -1, -.10), (-.75, 0, .5), 24)},
          ((0, -.4, .92), (-.10, -.75, -.68)))


def breath():
    victim(27)
    c, u, f = head_points(27)
    fore, chin = c + u * .060 + f * .088, c - u * .115 + f * .055
    kneel(-.50, .56, .40, 74, {"R": (fore + V([-.035, .100, .035]), (-1, .4, .3), (.10, -1, -.22), -f, 16), "L": (chin + V([.075, .105, .015]), (1, .4, .1), (-.30, -1, -.10), (-.75, 0, .5), 24)},
          ((-.10, -.80, -.42), (1, -.18, -.14)), headpos=(-.485, -.012, .395))


def give_breath():
    victim(27)
    c, u, f = head_points(27)
    fore, chin = c + u * .070 + f * .080, c - u * .115 + f * .050
    kneel(-.52, .56, .40, 76, {"R": (fore + V([-.055, .100, .030]), (-1, .4, .3), (.12, -1, -.22), -f, 16), "L": (chin + V([.080, .105, .010]), (1, .4, .1), (-.30, -1, -.10), (-.75, 0, .5), 24)},
          ((.10, -.93, .20), (-.12, -.22, -1)), headpos=(-.535, .015, .372))


def cpr(d):
    """d = 0 nahoře … 1 stlačeno o 5 cm."""
    top = .222 - .050 * d
    victim(16, dent=((-.235, 0, top + .13), .13) if d > .05 else None)
    s = .012 * d
    kneel(-.235, .485, .50 - s, 51.5 + 6.5 * d, {"L": ((-.232, .052, top + .024), (.55, .5, 0), (-.05, -1, -.02), (0, 0, -1), 4), "R": ((-.238, .058, top + .054), (-.55, .5, 0), (.10, -1, -.06), (0, 0, -1), 10)},
          ((0, -.55, .83), (0, -.80, -.60)))


def blood_pool(c, r, seed=1):
    F = Field((c[0] - r * 1.6, c[1] - r * 1.2, -.004), (c[0] + r * 1.6, c[1] + r * 1.2, .012), .004)
    rng = np.random.RandomState(seed)
    d = None
    for _ in range(9):
        a, q = rng.uniform(0, 6.28), rng.uniform(0, .75)
        p = (c[0] + math.cos(a) * r * q * 1.25, c[1] + math.sin(a) * r * q * .8)
        e = np.sqrt((F.X - p[0]) ** 2 + ((F.Y - p[1]) * 1.25) ** 2) - r * rng.uniform(.22, .5)
        d = e if d is None else smin(d, e, .05)
    F.mesh("pool", smax(d, F.Z - .004, .006), stage.bsdf("blood", (.19, .003, .004, 1), .08, spec=.6, coat=.6))


def bleed():
    leg = {"R": ((.90, -.15, .075), (.1, -.35, 1), (.30, -.5, .8), (.95, 0, -.2)), "L": ((.955, .115, .075), (0, .2, 1), (.30, .42, .86), (.95, 0, -.2))}
    victim(6, legs=leg, stain=((.40, -.17, .17), .095))
    blood_pool((.44, -.29), .19)


def press():
    leg = {"R": ((.95, -.12, .075), (0, -.2, 1), (.30, -.42, .86), (.95, 0, -.2)), "L": ((.955, .125, .075), (0, .2, 1), (.30, .42, .86), (.95, 0, -.2))}
    victim(6, legs=leg, stain=((.36, -.12, .15), .10))
    blood_pool((.32, -.27), .10, 4)
    F = Field((.24, -.24, .12), (.50, .06, .28), .006)
    X, Y, Z = F.X, F.Y, F.Z
    wave = .006 * np.sin(X * 40) * np.cos(Y * 34)
    d = smin(rbox(X, Y, Z - wave + .55 * (Y + .09) ** 2, (.37, -.09, .196), (.088, .078, .010), .009), rbox(X, Y, Z - wave * .7 + .55 * (Y + .09) ** 2, (.362, -.082, .214), (.074, .066, .009), .008), .003)
    F.mesh("cloth", d, fabric("cloth", srgb("#efe6d0"), bump=.3, scale=30))
    q = np.sqrt((X - .40) ** 2 + (Y + .145) ** 2) - .042
    F.mesh("clst", np.maximum(d - .002, q), stage.bsdf("bl2", (.30, .008, .008, 1), .5))
    kneel(.36, .40, .47, 58, {"L": ((.372, -.018, .243), (.55, .5, 0), (-.05, -1, -.10), (0, 0, -1), 8), "R": ((.350, -.010, .272), (-.55, .5, 0), (.12, -1, -.14), (0, 0, -1), 12)},
          ((0, -.5, .86), (0, -.78, -.62)))


def awake():
    """Sedí zabalený v izotermické fólii, zachránce klečí vedle něj."""
    J = body((-.02, 0, .115), (0, .08, 1), (0, -1, 0),
             {"R": ((-.05, -.21, .27), (-.45, .1, -1), (.75, -.5, .1), (0, .4, -1), 30), "L": ((.05, -.22, .30), (.45, .1, -1), (-.75, -.5, .1), (0, .4, -1), 30)},
             {"R": ((.13, -.33, .075), (-1, -.55, .20), (.85, -.35, 0), (0, -.2, -1)), "L": ((-.13, -.40, .075), (1, -.55, .20), (-.85, -.35, 0), (0, -.2, -1))},
             head=((0, .02, 1), (.12, -1, -.05)))
    figure(J, VICTIM, .0105, top=VTOP, fingers=True)
    F = Field((-.46, -.42, -.01), (.42, .38, .82), .0085)
    X, Y, Z = F.X, F.Y, F.Z
    w = .010 * np.sin(np.arctan2(Y - .02, X + .02) * 11 + 5 * Z) + .006 * np.sin(np.arctan2(Y, X) * 23 - 9 * Z + 1) + .005 * np.sin(Z * 38 + X * 12)
    rad = np.interp(Z, [0, .12, .35, .52, .60, .66, .72], [.390, .370, .325, .290, .215, .125, .095])
    yo = np.interp(Z, [0, .5, .8], [.0, .03, .05])
    cone = np.sqrt((X + .02) ** 2 + ((Y - yo) * 1.18) ** 2) - rad - w
    cone = smax(cone, Z - .685 - w, .02)
    inner = np.sqrt((X + .02) ** 2 + ((Y - yo) * 1.18) ** 2) - rad + .026 - w
    fold = smax(cone, -inner, .008)
    slit = np.abs(X + .02 + .012 * np.sin(Z * 16)) - np.interp(Z, [0, .15, .45, .62, .7], [.20, .17, .060, .020, .05])  # vpředu rozevřená
    fold = smax(fold, -smax(slit, Y + .02, .02), .02)
    gold = stage.bsdf("foil", (.83, .56, .16, 1), .24, metal=1.0)
    nt = gold.node_tree
    import bpy  # noqa: F401  (uzly materiálu)
    n = nt.nodes.new("ShaderNodeTexVoronoi")
    n.inputs["Scale"].default_value = 17
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = .55
    b.inputs["Distance"].default_value = .03
    nt.links.new(n.outputs["Distance"], b.inputs["Height"])
    nt.links.new(b.outputs[0], nt.nodes["Principled BSDF"].inputs["Normal"])
    F.mesh("foil", fold, gold)
    kneel(.55, .30, .50, 16, {"R": ((.235, .10, .62), (-.2, 1, -1), (-1, -.25, .05), (-.15, -.1, -1), 18), "L": ((.66, -.02, .47), (1, .3, -.4), (0, -1, -.3), (0, 0, -1), 20)},
          ((-.05, -.05, 1), (-.80, -.62, -.10)), turn=-.45)


def recovery_side():
    """Na boku čelem ke kameře, zachránce kontroluje dýchání."""
    J = body((.10, .03, .165), (-1, 0, .02), (0, -.97, .22),
             {"R": ((-.435, -.150, .085), (.9, -.7, -.1), (-1, .05, .02), (0, .5, .8), 12), "L": ((-.60, -.40, .045), (.7, -1, 0), (-1, -.1, 0), (0, 0, 1), 12)},
             {"R": ((.42, -.52, .085), (-.2, -1, .15), (.35, -.9, 0), (.6, 0, -.7)), "L": ((.93, .10, .075), (.2, -1, .1), (.35, -.92, .05), (.95, 0, -.1))},
             head=((-1, -.02, -.10), (-.16, -.95, .20)))
    J["head"] = J["head"] + V([-.01, .02, -.015])
    figure(J, VICTIM, .0105, top=VTOP, closed=True, fingers=True)
    kneel(-.28, .54, .43, 44, {"R": ((-.52, .20, .275), (-1, .2, 0), (-.05, -1, -.30), (0, -.2, -1), 20), "L": ((-.16, .135, .375), (1, .2, -.1), (.05, -1, -.35), (0, -.3, -1), 14)},
          ((-.05, -.35, .93), (-.40, -.72, -.55)))


# ---------- zotavovací poloha shora ----------
RP = [  # klíčové polohy: pánev, nahoru, vpřed, ruce, nohy, hlava, zachránce (ruce, předklon)
    dict(p=(0, 0, .118), up=(0, 1, 0), fw=(0, 0, 1), LW=(.285, -.055, .05), LH=(1, 0, .15), LD=(.05, -1, 0), LN=(-.2, 0, -1), RW=(-.285, -.055, .05), RH=(-1, 0, .15), RD=(-.05, -1, 0), RN=(.2, 0, -1),
         LA=(.115, -.855, .075), LK=(.2, 0, 1), RA=(-.115, -.855, .075), RK=(-.2, 0, 1), LT=(.4, -.3, .86), RT=(-.4, -.3, .86), hu=(0, 1, 0), hf=(0, 0, 1),
         r1=(.60, .16, .43), r2=(.60, -.06, .43), lean=16),
    dict(LW=(.52, .66, .05), LH=(.9, -.6, 0), LD=(.10, 1, 0), LN=(0, 0, 1), r1=(.56, .55, .13), r2=(.50, .37, .16), lean=52),
    dict(RW=(.055, .600, .165), RH=(-.2, -.45, 1), RD=(.45, .9, .05), RN=(-.6, .2, -.65), r1=(.13, .50, .27), r2=(.62, -.06, .40), lean=60),
    dict(RA=(-.13, -.44, .075), RK=(-.12, .15, 1), RT=(0, -1, 0), r1=(.13, .50, .27), r2=(-.06, -.12, .56), lean=58),
    dict(p=(.02, 0, .160), fw=(.93, 0, .37), RW=(.175, .600, .105), RH=(.8, -.8, .7), RD=(.15, 1, 0), RN=(-.7, .1, .7), LW=(.55, .66, .045), LH=(.9, -.6, -.2),
         RA=(.36, -.38, .12), RK=(1, .25, .55), RT=(.6, -.8, 0), LA=(.10, -.85, .075), LT=(.95, -.2, .2), hu=(.02, 1, 0), hf=(.90, .05, .42), r1=(.30, .30, .37), r2=(.49, -.04, .30), lean=44),
    dict(RA=(.50, -.42, .075), RK=(1, .30, .15), RT=(.75, -.66, 0), fw=(.98, 0, .18), hu=(-.12, 1, -.02), hf=(.94, .22, .22), r1=(.31, .73, .17), r2=(.34, .30, .37), lean=52),
]
for i_ in range(1, len(RP)):
    RP[i_] = dict(RP[i_ - 1], **RP[i_])
RP_TWEEN = 6  # snímků na jeden krok


def recovery_top(t):
    """t = 0 … 5, celá čísla jsou kroky postupu."""
    i = min(int(t), len(RP) - 2)
    u = t - i
    u = u * u * (3 - 2 * u)
    q = {k: V(RP[i][k], float) * (1 - u) + V(RP[i + 1][k], float) * u for k in RP[0]}
    J = body(q["p"], q["up"], q["fw"], {"R": (q["RW"], q["RH"], q["RD"], q["RN"], 14), "L": (q["LW"], q["LH"], q["LD"], q["LN"], 14)},
             {"R": (q["RA"], q["RK"], q["RT"], (0, -.9, -.45)), "L": (q["LA"], q["LK"], q["LT"], (0, -1, -.1))}, head=(q["hu"], q["hf"]))
    figure(J, VICTIM, .0105, top=VTOP, closed=True, fingers=True)
    # zachránce klečí vpravo, čelem k −x
    a = math.radians(float(q["lean"]))
    r1, r2 = q["r1"], q["r2"]
    y = .22 + .35 * ((r1[1] + r2[1]) / 2 - .22)
    pel = V([.80 - .04 * math.sin(a), y, .44])
    up, fwd = (-math.sin(a), 0, math.cos(a)), (-math.cos(a), 0, -math.sin(a))
    feet = {"R": ((1.05, y + .15, .075), (-1, .3, 0), (1, 0, -.4), (.4, 0, .9)), "L": ((1.05, y - .15, .075), (-1, -.3, 0), (1, 0, -.4), (.4, 0, .9))}
    J = body(pel, up, fwd, {"R": (r1, (.2, 1, .2), (-1, .05, -.35), (0, 0, -1), 20), "L": (r2, (.2, -1, .2), (-1, -.05, -.35), (0, 0, -1), 20)}, feet, head=((-.55, 0, .84), (-.80, .12 * (r1[1] - y), -.60)))
    for n, s in (("R", 1), ("L", -1)):
        J["knee" + n] = V([.60, y + s * .165, .075])
        J["ank" + n] = V([1.02, y + s * .135, .075])
        J["toe" + n], J["heel" + n] = J["ank" + n] + V([.115, 0, -.035]), J["ank" + n] + V([.02, 0, .055])
    figure(J, RESCUER, .0105, top=RTOP, vest=True, gloves=GLOVE, fingers=True)


# ---------- výbava ----------
def triangle():
    """Výstražný trojúhelník na stojánku (čelem ke kameře)."""
    F = Field((-.30, -.06, .0), (.30, .06, .56), .004)
    X, Y, Z = F.X, F.Y, F.Z

    def tri(r):  # rovnostranný, základna u země
        h = .06
        return np.maximum(-(Z - h), np.maximum(X * .866 + (Z - h - .433) * .5, -X * .866 + (Z - h - .433) * .5)) + (.0 - r)
    outer = smax(tri(-.012) - .012, -(tri(-.080)), .004)
    red = np.maximum(outer, np.abs(Y) - .007)
    F.mesh("tri", red, stage.bsdf("trir", (.62, .012, .008, 1), .28, coat=.8, emit=(1, .03, .01, 1), strength=.10))
    inner = np.maximum(smax(tri(-.080), -(tri(-.112)), .003), np.abs(Y) - .006)
    F.mesh("trii", inner, stage.bsdf("trio", (.95, .20, .02, 1), .5, emit=(1, .2, .02, 1), strength=.35))
    d = np.minimum(capsule(X, Y, Z, (-.13, -.05, .012), (.13, .05, .012), .009), capsule(X, Y, Z, (-.13, .05, .012), (.13, -.05, .012), .009))
    d = np.minimum(d, capsule(X, Y, Z, (0, 0, .012), (0, 0, .07), .010))
    F.mesh("leg", d, stage.bsdf("leg", (.10, .10, .11, 1), .4, metal=.6))


def vest():
    """Reflexní vesta jako na neviditelné figuríně."""
    F = Field((-.30, -.19, .0), (.30, .19, .78), .006)
    X, Y, Z = F.X, F.Y, F.Z
    w = .006 * np.sin(X * 34 + 3 * Z) * np.sin(Z * 11 + 1) + .004 * np.sin(X * 61 - Z * 20)
    rx = np.interp(Z, [0, .3, .5, .66, .74], [.235, .225, .225, .19, .12])
    d = (np.sqrt((X / rx) ** 2 + (Y / .128) ** 2 + 1e-9) - 1) * .13 + w
    d = smax(d, np.abs(Z - .37) - .36 - .5 * np.maximum(0, .02 - np.abs(X)), .012)
    for s in (-1, 1):
        d = cut(d, ellipsoid(X, Y, Z, (s * .285, 0, .56), (.115, .20, .155)), .012)
    d = cut(d, capsule(X, Y, Z, (0, -.16, .80), (0, -.13, .50), .085, .012), .012)
    d = cut(d, ellipsoid(X, Y, Z, (0, .05, .78), (.085, .20, .07)), .010)
    shell_ = smax(d, -(d + .020), .003)
    m = fabric("vestm", (.62, .80, .03, 1), rough=.6, bump=.15)
    F.mesh("vest", shell_, m)
    sil = stage.bsdf("refs", (.78, .80, .82, 1), .3, metal=.35, emit=(.9, .95, 1, 1), strength=.15)
    band = np.minimum(np.abs(Z - .17), np.abs(Z - .30)) - .026
    band = np.minimum(band, np.maximum(np.abs(np.abs(X) - .125) - .024, -(Z - .30)))
    F.mesh("bandv", np.maximum(shell_ - .003, band), sil)
    F.mesh("zip", np.maximum(np.maximum(shell_ - .004, np.abs(X + .004) - .005), Y), stage.bsdf("zip", (.08, .09, .05, 1), .5))


# ---------- povoz ----------
def horse():
    F = Field((-.36, .1, -.01), (.36, 2.95, 2.45), .017)
    X, Y, Z = F.X, F.Y, F.Z
    body_ = smin(ellipsoid(X, Y, Z, (0, 1.70, 1.22), (.29, .46, .33)), ellipsoid(X, Y, Z, (0, .92, 1.24), (.29, .42, .33)), .22)
    body_ = smin(body_, ellipsoid(X, Y, Z, (0, 1.30, 1.17), (.27, .55, .30)), .10)
    neck = smin(capsule(X, Y, Z, (0, 1.92, 1.33), (0, 2.22, 1.72), .215, .150), capsule(X, Y, Z, (0, 2.22, 1.72), (0, 2.42, 1.98), .145, .105), .08)
    head = smin(ellipsoid(X, Y, Z, (0, 2.50, 1.98), (.095, .15, .125)), capsule(X, Y, Z, (0, 2.56, 1.93), (0, 2.80, 1.66), .085, .058), .06)
    head = smin(head, ellipsoid(X, Y, Z, (0, 2.81, 1.655), (.058, .062, .060)), .03)
    legs = None

    def leg(pts, rs):
        d = None
        for a, b, r1, r2 in zip(pts, pts[1:], rs, rs[1:]):
            c = capsule(X, Y, Z, a, b, r1, r2)
            d = c if d is None else smin(d, c, .035)
        return d
    hoofs = None
    # přední (vykročená a opěrná), zadní
    for s, pts in ((1, [(.15, 1.86, 1.05), (.15, 2.05, .66), (.15, 1.94, .30), (.15, 1.86, .13)]), (-1, [(-.15, 1.82, 1.05), (-.15, 1.78, .60), (-.15, 1.70, .20), (-.15, 1.72, .09)]),
                   (1, [(.15, .78, 1.12), (.15, .92, .74), (.15, .60, .56), (.15, .56, .20), (.15, .62, .09)]), (-1, [(-.15, .80, 1.12), (-.15, 1.06, .76), (-.15, .84, .54), (-.15, .98, .20), (-.15, 1.06, .09)])):
        front = pts[0][1] > 1.4
        l = leg(pts, (.135, .072, .050, .050) if front else (.19, .115, .062, .048, .050))
        legs = l if legs is None else np.minimum(legs, l)
        e = V(pts[-1])
        q = smax(capsule(X, Y, Z, e + V([0, 0, .0]), e + V([0, .045, -.03]), .062, .072), -(Z - max(e[2] - .085, .0)), .01)
        hoofs = q if hoofs is None else np.minimum(hoofs, q)
    d = smin(smin(body_, neck, .16), head, .06)
    d = smin(d, legs, .09)
    coat = fabric("coat", srgb("#7d4a26"), rough=.42, bump=.06, scale=14)
    F.mesh("horse", d, coat)
    F.mesh("hoof", hoofs, stage.bsdf("hoof", (.05, .04, .035, 1), .5))
    ear = None
    for s in (-1, 1):
        e = capsule(X, Y, Z, (s * .055, 2.46, 2.07), (s * .062, 2.47, 2.20), .034, .010)
        ear = e if ear is None else np.minimum(ear, e)
    F.mesh("ears", ear, coat)
    hair = fabric("mane", srgb("#1d1410"), rough=.55, bump=.6, scale=30)
    w = .02 * np.sin(Y * 40 + Z * 24)
    mane = smin(capsule(X, Y, Z, (0, 2.44, 2.10), (0, 2.18, 1.90), .050, .055), capsule(X, Y, Z, (0, 2.18, 1.90), (0, 1.86, 1.55), .055, .050), .04) + w * .5
    mane = smin(mane, capsule(X, Y, Z, (.07, 2.22, 1.82), (.10, 2.12, 1.60), .05, .07) + w, .05)
    tail = smin(capsule(X, Y, Z, (0, .52, 1.38), (0, .36, 1.10), .055, .075), capsule(X, Y, Z, (0, .36, 1.10), (0, .34, .62), .075, .035), .04) + w * .6
    F.mesh("mane", np.minimum(mane, tail), hair)
    blk = stage.bsdf("hb", (.01, .009, .009, 1), .25)
    F.mesh("eye", np.minimum(ellipsoid(np.abs(X), Y, Z, (.088, 2.575, 1.985), (.014, .022, .018)), ellipsoid(np.abs(X), Y, Z, (.040, 2.845, 1.68), (.016, .014, .018))), blk)
    lea = stage.bsdf("leather", (.035, .018, .010, 1), .4)
    h_ = np.minimum(body_, smin(body_, neck, .16)) - .012
    st = np.maximum(h_, np.abs((Y - 1.36)) - .035)
    st = np.minimum(st, np.maximum(h_, np.abs(Z - 1.24 - .06 * (Y - 1.3)) - .03 + .2 * np.maximum(0, .5 - Y)))
    col = np.maximum(np.maximum(smin(body_, neck, .16) - .035, np.abs((Y - 1.93) * .80 + (Z - 1.40) * .60) - .050), Z * 0 - 1)
    br = np.maximum(head - .008, np.minimum(np.abs((Y - 2.70) * .66 - (Z - 1.78) * .75) - .014, np.abs((Y - 2.50) * .2 + (X * 0) + (Z - 1.98) * 0 - .0) - .012))
    F.mesh("harness", np.minimum(np.minimum(st, col), br), lea)


def wood_wheel(y, r, wood, iron, x):
    F = Field((x - .06, y - r - .03, -.01), (x + .06, y + r + .03, 2 * r + .03), .011)
    X, Y, Z = F.X - x, F.Y - y, F.Z - r
    q = np.sqrt(Y ** 2 + Z ** 2)
    rim = np.maximum(np.abs(q - r + .045) - .032, np.abs(X) - .034)
    a = np.arctan2(Z, Y)
    n = 12
    da = np.mod(a + math.pi / n, 2 * math.pi / n) - math.pi / n
    sp = np.maximum(np.sqrt((q * np.sin(da)) ** 2 + X ** 2) - .019, q - r + .06)
    hub = np.maximum(q - .085, np.abs(X) - .058)
    F.mesh("wheel", np.minimum(np.minimum(rim, sp), hub), wood)
    F.mesh("tyre", np.maximum(np.abs(q - r + .006) - .008, np.abs(X) - .036), iron)


def cart():
    from vehicles import box
    wood, dark = fabric("wood", srgb("#a56a35"), rough=.6, bump=.25, scale=12), fabric("woodd", srgb("#6b3f1c"), rough=.6, bump=.25, scale=12)
    iron = stage.bsdf("iron", (.10, .10, .11, 1), .45, metal=.7)
    for i in range(4):  # prkna bočnice
        for s in (-1, 1):
            box("pl", (s * .62, -1.25, .86 + i * .135), (.02, 1.20 + .03 * i, .060), wood, .012, .02)
        box("pf", (0, -.04 + .03 * i, .86 + i * .135), (.62, .02, .060), wood, .012, .02)
        box("pb", (0, -2.46 - .03 * i, .86 + i * .135), (.62, .02, .060), wood, .012, .02)
    box("floor", (0, -1.25, .78), (.64, 1.22, .03), dark, .012, .03)
    for y in (-.25, -1.25, -2.25):
        for s in (-1, 1):
            box("post", (s * .655, y, 1.05), (.022, .035, .30), dark, .01, .018)
    box("beam", (0, -1.25, .68), (.10, 1.15, .06), dark, .02, .03)
    for y, r in ((-.45, .42), (-2.00, .50)):
        box("axle", (0, y, r), (.72, .045, .045), dark, .02, .02)
        box("bolster", (0, y, (r + .74) / 2), (.30, .05, (.74 - r) / 2), dark, .02, .025)
        for s in (-1, 1):
            wood_wheel(y, r, dark, iron, s * .76)
    box("seat", (0, -.42, 1.50), (.55, .17, .03), dark, .02, .02)
    for s in (-1, 1):
        box("seatl", (s * .45, -.42, 1.40), (.03, .12, .09), dark, .01, .02)
    F = Field((-.45, -.35, .60), (.45, 2.2, 1.30), .013)  # oje
    d = None
    for s in (-1, 1):
        c = smin(capsule(F.X, F.Y, F.Z, (s * .40, -.30, .74), (s * .36, 1.0, 1.02), .032, .030), capsule(F.X, F.Y, F.Z, (s * .36, 1.0, 1.02), (s * .30, 1.95, 1.16), .030, .024), .02)
        d = c if d is None else np.minimum(d, c)
    F.mesh("shaft", d, dark)
    # vozka
    J = body((0, -.42, 1.62), (0, .10, 1), (0, 1, 0), {"R": ((.13, .02, 1.86), (1, -.3, -.7), (0, 1, .1), (-1, 0, 0), 60), "L": ((-.13, .02, 1.86), (-1, -.3, -.7), (0, 1, .1), (1, 0, 0), 60)},
             {"R": ((.12, .14, 1.18), (.1, 1, .6), (0, 1, -.2), (0, -.2, -1)), "L": ((-.12, .12, 1.18), (-.1, 1, .6), (0, 1, -.2), (0, -.2, -1))}, head=((0, 0, 1), (0, 1, -.05)))
    figure(J, dict(LOOKS[2], legs="#4a4338", shoe="#2b1d14"), .012, top="#5d7a4a", fingers=True)
    F = Field((-.2, .0, 1.35), (.2, 2.75, 1.95), .010)  # opratě
    d = None
    for s in (-1, 1):
        prev = None
        for t in np.linspace(0, 1, 9):
            p = V([s * (.12 + .02 * t), .08 + 2.58 * t, 1.86 - .12 * t - .22 * math.sin(math.pi * t)])
            if prev is not None:
                c = capsule(F.X, F.Y, F.Z, prev, p, .009)
                d = c if d is None else np.minimum(d, c)
            prev = p
    F.mesh("reins", d, stage.bsdf("reins", (.03, .016, .010, 1), .5))


# ---------- světlo, kamera, registrace ----------
E = math.radians(21)
SPAN, MID = (2.30, 1.56), .56  # záběr bočních scén (m) a výška středu nad zemí


def ground():
    """Neviditelná zem, na kterou dopadají stíny."""
    import bpy
    bpy.ops.mesh.primitive_plane_add(size=14)
    bpy.context.object.is_shadow_catcher = True


def light_aid():
    stage.world(.85, .52, .20)
    stage.area((-3.2, -4.6, 6.2), (3.5, 3.5), 330, (0, 0, .4))
    stage.area((4, -5, 2.6), (4, 4), 70, (0, 0, .5))


def light_aid_top():
    stage.world(.80, .52, .16)
    stage.area((-2.6, 3.4, 6), (3, 3), 300, (0, 0, 0))
    stage.area((3, -3, 5), (4, 4), 60, (0, 0, 0))


SIDE = {"aid_talk": talk, "aid_airway": airway, "aid_breath": breath, "aid_give": give_breath, "aid_bleed": bleed, "aid_press": press, "aid_awake": awake, "aid_recovery": recovery_side,
        "aid_cpr0": lambda: cpr(0), "aid_cpr1": lambda: cpr(.5), "aid_cpr2": lambda: cpr(1)}


def register(JOBS, OUT, N, light_top, light_side):
    def side(name, build):
        def run():
            stage.reset(min(N, 64))
            light_aid()
            ground()
            build()
            u = (0, math.sin(E), math.cos(E))
            stage.camera(((1, 0, 0), u), (.12, u[1] * MID, u[2] * MID), SPAN[0], SPAN[1], 330)
            stage.render(OUT + "/" + name, False)
        JOBS[name] = run
    for n_, b_ in SIDE.items():
        side(n_, b_)

    def top(k):
        def run():
            for i in range(k * 3, min((k + 1) * 3, 5 * RP_TWEEN + 1)):
                stage.reset(min(N, 56))
                light_aid_top()
                ground()
                recovery_top(i / RP_TWEEN)
                stage.camera("top", (.27, -.06, 0), 1.92, 1.92, 290)
                stage.render(OUT + "/aidtop_%02d" % i, False)
        JOBS["aidtop%d" % k] = run
    for k_ in range(11):
        top(k_)

    def gear(name, build, w, hh, view, px, cy):
        def run():
            stage.reset(min(N, 64))
            light_side() if name == "cart_side" else light_aid()
            if name != "cart_side" and name != "vest":
                ground()
            build()
            stage.camera(view, cy, w, hh, px, dist=20)
            stage.render(OUT + "/" + name, False)
        JOBS[name] = run
    c, s_ = math.cos(math.radians(9)), math.sin(math.radians(9))
    gear("triangle", triangle, .74, .66, ((1, 0, 0), (0, s_, c)), 560, (.02, 0, .26))
    gear("vest", vest, .62, .80, ((1, 0, 0), (0, s_, c)), 460, (0, 0, .37))

    def carriage():
        horse()
        cart()
    gear("cart_side", carriage, 5.7, 2.7, "right", 150, (0, .15, 1.28))
