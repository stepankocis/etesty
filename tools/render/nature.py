"""Stromy a keře: koruna z listových shluků (pohled shora i z boku)."""
import math

import bpy
import numpy as np

import stage


def leaf_mat(base, var):
    m = stage.bsdf("leaf", (0.1, 0.2, 0.05, 1), 0.6, spec=0.25)
    nt = m.node_tree
    at = nt.nodes.new("ShaderNodeVertexColor")
    at.layer_name = "Col"
    nt.links.new(at.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    nt.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.0
    return m


def leaves(name, centers, normals, size, colors, rng):
    """Jeden mesh ze čtyřúhelníkových shluků listů."""
    n = len(centers)
    t = rng.normal(size=(n, 3))
    t -= (t * normals).sum(1, keepdims=True) * normals
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(normals, t)
    s = size * rng.uniform(.6, 1.35, (n, 1))
    # list ve tvaru kosočtverce ohnutého podél žilky
    v = np.stack([centers + t * s, centers + b * s * .55 - normals * s * .18, centers - t * s, centers - b * s * .55 - normals * s * .18], 1).reshape(-1, 3)
    f = np.arange(n * 4).reshape(n, 4)
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], f.tolist())
    col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    c = np.ones((n * 4, 4), np.float32)
    c[:, :3] = np.repeat(colors, 4, 0)
    col.data.foreach_set("color", c.ravel())
    me.materials.append(leaf_mat(None, None))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def core(lobes, col):
    m = stage.bsdf("core", col, .9, spec=.1)
    for c, r in lobes:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r * .86, location=c)
        bpy.context.object.data.materials.append(m)


def broadleaf(seed, r=1.0, hue=(0.10, 0.205, 0.035), n=15000, nl=11):
    rng = np.random.default_rng(seed)
    lobes = [((0, 0, 1.55 * r), r * .62)]
    for i in range(nl):
        a = 2 * math.pi * i / nl + rng.uniform(-.25, .25)
        d = r * rng.uniform(.42, .66)
        lobes.append(((d * math.cos(a), d * math.sin(a), r * rng.uniform(.75, 1.45)), r * rng.uniform(.27, .42)))
    for i in range(6):
        a = rng.uniform(0, 6.28)
        d = r * rng.uniform(.1, .4)
        lobes.append(((d * math.cos(a), d * math.sin(a), r * rng.uniform(1.6, 1.95)), r * rng.uniform(.22, .34)))
    w = np.array([l[1] ** 2 for l in lobes])
    idx = rng.choice(len(lobes), n, p=w / w.sum())
    nrm = rng.normal(size=(n, 3))
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    cen = np.array([lobes[i][0] for i in idx]) + nrm * np.array([lobes[i][1] for i in idx])[:, None] * rng.uniform(.88, 1.08, (n, 1))
    tilt = nrm + rng.normal(scale=.45, size=(n, 3))
    tilt /= np.linalg.norm(tilt, axis=1, keepdims=True)
    lobe_tone = rng.uniform(.74, 1.26, len(lobes))
    col = np.array(hue)[None] * lobe_tone[idx][:, None] * rng.uniform(.8, 2.1, (n, 1))
    col[:, 0] *= rng.uniform(.8, 1.35, n)
    core(lobes, tuple(x * .28 for x in hue) + (1,))
    leaves("leaves", cen, tilt, r * .058, col, rng)


def conifer(seed, r=1.0, hue=(0.035, 0.105, 0.045)):
    rng = np.random.default_rng(seed)
    C, Nn, K = [], [], []
    layers = 13
    for L in range(layers):
        k = L / (layers - 1)
        rad, z = r * (1 - k) ** .85 + .05, .3 + 2.6 * r * k
        m = int(15 - 8 * k)
        for i in range(m):
            a = 2 * math.pi * (i + (L % 2) * .5) / m + rng.uniform(-.1, .1)
            for q in np.linspace(.12, 1, max(4, int(30 * rad))):
                for sd in (-1, 1):
                    for _ in range(3):
                        off = (1 - q) * .22 * rad + .02
                        p = V3(a, q * rad, z - .22 * rad * q, sd * rng.uniform(0, off + .05 * r))
                        C.append(p)
                        Nn.append((rng.normal(scale=.35), rng.normal(scale=.35), 1))
                        K.append(rng.uniform(.6, 1.35) * (.75 + .5 * q))
    C, Nn, K = np.array(C), np.array(Nn), np.array(K)
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=r * .75, depth=2.5 * r, location=(0, 0, .2 + 1.2 * r))
    bpy.context.object.data.materials.append(stage.bsdf("core", (.006, .016, .008, 1), .9, spec=.05))
    leaves("needles", C, Nn, r * .05, np.array(hue)[None] * K[:, None] * 1.7, rng)


def V3(a, d, z, side):
    return (d * math.cos(a) - side * math.sin(a), d * math.sin(a) + side * math.cos(a), z)


def trunk(h, r=.085):
    m = stage.bsdf("bark", (.10, .065, .04, 1), .9, spec=.1)
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r * 1.3, radius2=r * .7, depth=h, location=(0, 0, h / 2))
    bpy.context.object.data.materials.append(m)


def light_nat():
    """Slunce vlevo nahoře – stejně padají stíny domů i vozidel."""
    stage.world(.62, .42, .10)
    stage.sun((.55, -.62, -1.0), 2.7, 9)


def register(JOBS, OUT, N, light_top, light_side):
    def top(name, build, r=1.18):
        def run():
            stage.reset(N)
            light_nat()
            build()
            stage.camera("top", (0, 0, 0), 2 * r, 2 * r, 110)
            stage.render(OUT + "/" + name, False)
        JOBS[name] = run
    top("tree0", lambda: broadleaf(3))
    top("tree1", lambda: broadleaf(11, hue=(0.13, 0.215, 0.03), nl=9))
    top("tree2", lambda: broadleaf(24, hue=(0.075, 0.18, 0.045), nl=13))
    top("tree3", lambda: conifer(5))

    def side(name, build, w, h):
        def run():
            stage.reset(N)
            stage.world(.75, .5, .16)
            stage.sun((.6, .75, -.9), 2.4, 9)
            build()
            stage.camera("rear", (0, 0, h / 2), w, h, 90)
            stage.render(OUT + "/" + name, False)
        JOBS[name] = run

    def t0():
        trunk(1.3)
        broadleaf(7, hue=(0.10, 0.205, 0.035))
        up(.55)

    def t1():
        trunk(1.2)
        broadleaf(19, hue=(0.13, 0.215, 0.03), nl=8)
        up(.45)

    def up(dz):
        for ob in bpy.context.scene.collection.objects:
            if ob.type == "MESH" and ob.data.materials and not ob.data.materials[0].name.startswith("bark"):
                ob.location.z += dz
    side("treeside0", t0, 2.5, 3.1)
    side("treeside1", t1, 2.5, 3.0)
    side("treeside2", lambda: (trunk(.6), conifer(8, .8)), 2.0, 2.6)
