"""Scéna pro rendery: materiály, světlo, kamera a dva průchody laku (černý/bílý), z nichž se skládá přebarvitelný obrázek."""
import math
import os

import bpy

FAST = bool(os.environ.get("RENDER_FAST"))  # rychlý náhled: poloviční rozlišení, hrubší síť
RED_LAMP, AMBER = (0.42, 0.006, 0.004, 1), (0.9, 0.28, 0.01, 1)


def reset(samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 10 if FAST else samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "16"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    return sc


def bsdf(name, color=(0.8, 0.8, 0.8, 1), rough=0.5, metal=0.0, spec=0.5, coat=0.0, coat_rough=0.03, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    if emit:
        b.inputs["Emission Color"].default_value = emit
        b.inputs["Emission Strength"].default_value = strength
    return m


def paint(name="paint"):
    """Lak vozidla. Základní barvu přepíná render() mezi černou a bílou."""
    m = bsdf(name, (1, 1, 1, 1), rough=0.45, spec=0.25, coat=0.7, coat_rough=0.10)
    m["is_paint"] = True
    return m


def glass(name="glass"):
    return bsdf(name, (0.012, 0.018, 0.026, 1), rough=0.05, spec=0.75, coat=0.4)


def world(zenith=1.0, horizon=0.55, ground=0.10, tint=(0.90, 0.95, 1.0), spot=0.0):
    """Obloha: jasný zenit, tmavší obzor a tmavá zem – dává laku přirozené přechody."""
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mp = nt.nodes.new("ShaderNodeMapRange")
    mp.inputs["From Min"].default_value = -1
    mp.inputs["From Max"].default_value = 1
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (ground,) * 3 + (1,)
    e[1].position, e[1].color = 1.0, (zenith * tint[0], zenith * tint[1], zenith * tint[2], 1)
    for pos, v in ((0.485, ground), (0.52, horizon), (0.72, (horizon + zenith) * 0.42)):
        n = ramp.color_ramp.elements.new(pos)
        n.color = (v * tint[0], v * tint[1], v * tint[2], 1)
    if spot:  # měkký jasný střed oblohy: hladký odlesk na střeše
        n = ramp.color_ramp.elements.new(0.955)
        n.color = (zenith * tint[0], zenith * tint[1], zenith * tint[2], 1)
        ramp.color_ramp.elements[-1].color = (spot, spot, spot, 1)
        ramp.color_ramp.interpolation = "EASE"
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], mp.inputs["Value"])
    nt.links.new(mp.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    return bg


def area(loc, size, power, target=(0, 0, 0), color=(1, 1, 1), glossy=True):
    from mathutils import Vector
    li = bpy.data.lights.new("area", "AREA")
    li.shape = "RECTANGLE"
    li.size, li.size_y = size
    li.energy = power
    li.color = color
    ob = bpy.data.objects.new("area", li)
    ob.visible_glossy = glossy  # False = světlo jen nasvítí, v laku se nezrcadlí jako obdélník
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def sun(direction, power=2.0, angle=6):
    from mathutils import Vector
    li = bpy.data.lights.new("sun", "SUN")
    li.energy = power
    li.angle = math.radians(angle)
    ob = bpy.data.objects.new("sun", li)
    ob.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def camera(view, center, span_w, span_h, px, dist=30, persp=None):
    """Ortografická kamera. view: top | right (předek vpravo) | front | rear. span = šířka/výška záběru v metrech, px = pixelů na metr."""
    from mathutils import Matrix, Vector
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("cam")
    ob = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(ob)
    sc.camera = ob
    c = Vector(center)
    axes = {  # (doprava v obraze, nahoru v obraze)
        "top": (Vector((1, 0, 0)), Vector((0, 1, 0))),
        "right": (Vector((0, 1, 0)), Vector((0, 0, 1))),
        "front": (Vector((-1, 0, 0)), Vector((0, 0, 1))),
        "rear": (Vector((1, 0, 0)), Vector((0, 0, 1))),
    }
    if isinstance(view, str):
        r, u = axes[view]
    else:
        r, u = Vector(view[0]).normalized(), Vector(view[1]).normalized()
    f = r.cross(u)  # osa kamery +z (od scény ke kameře)
    ob.matrix_world = Matrix.Translation(c + f * dist) @ Matrix((r, u, f)).transposed().to_4x4()
    if persp:
        cam.type = "PERSP"
        cam.sensor_fit = "HORIZONTAL" if span_w >= span_h else "VERTICAL"
        cam.angle = 2 * math.atan(max(span_w, span_h) / 2 / dist)
    else:
        cam.type = "ORTHO"
        cam.ortho_scale = max(span_w, span_h)
    cam.clip_end = dist * 4
    sc.render.resolution_x = round(span_w * px)
    sc.render.resolution_y = round(span_h * px)
    sc.render.resolution_percentage = 50 if FAST else 100
    return ob


def set_paint(v):
    for m in bpy.data.materials:
        if m.get("is_paint"):
            rgb = m.node_tree.nodes.get("paintcol")
            if rgb:
                rgb.outputs[0].default_value = (v, v, v, 1)
            else:
                m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (v, v, v, 1)


def render(path, tint=True):
    """tint: uloží path.0.png (černý lak = odlesky) a path.1.png (bílý lak); jinak jen path.png."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc = bpy.context.scene
    for v in ((0.0, 1.0) if tint else (None,)):
        if v is not None:
            set_paint(v)
        sc.render.filepath = path + (".%d.png" % int(v) if v is not None else ".png")
        bpy.ops.render.render(write_still=True)
