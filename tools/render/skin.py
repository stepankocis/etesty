"""Materiál karoserie: lak + okna, světla, spáry a plasty promítnuté z boku / shora / zepředu / zezadu (masky kreslíme v SVG)."""
import os
import subprocess
import tempfile

import bpy

import stage

# Kategorie se kreslí čistými barvami do dvou obrázků (kanál = kategorie).
CAT = {"glass": (0, "#ff0000"), "black": (0, "#00ff00"), "gap": (0, "#0000ff"),
       "head": (1, "#ff0000"), "tail": (1, "#00ff00"), "silver": (1, "#0000ff"),
       "white": (2, "#ff0000"), "red": (2, "#00ff00"), "amber": (2, "#0000ff")}
PX = 420  # pixelů masky na metr
TMP = tempfile.mkdtemp(prefix="skin-")


def P(cat, pts, close=True):
    return (cat, "M" + " L".join("%.4f %.4f" % (p[0], p[1]) for p in pts) + (" Z" if close else ""), None)


def D(cat, d):
    """Plocha zadaná SVG cestou (souřadnice v metrech, osa nahoru)."""
    return (cat, d, None)


def LINE(cat, d, w=0.007):
    return (cat, d, w)


def _svg(items, lo, hi, layer):
    w, h = hi[0] - lo[0], hi[1] - lo[1]
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %.4f %.4f"><rect width="100%%" height="100%%" fill="#000"/><g transform="translate(%.4f %.4f) scale(1 -1)">' % (w * PX, h * PX, w, h, -lo[0], hi[1])]
    for cat, d, sw in items:
        ly, col = CAT[cat] if cat in CAT else (None, None)
        if ly != layer:
            col = "#000"  # pozdější kategorie vymaže dřívější i v ostatních vrstvách
        if sw:
            out.append('<path d="%s" fill="none" stroke="%s" stroke-width="%.4f" stroke-linejoin="round" stroke-linecap="round"/>' % (d, col, sw))
        else:
            out.append('<path d="%s" fill="%s"/>' % (d, col))
    out.append("</g></svg>")
    return "".join(out)


class Skin:
    """masks: {"side": prvky v (y, z), "top": (|x|, y), "front": (|x|, z), "rear": (|x|, z)}; lo/hi = rozsah modelu v metrech."""

    def __init__(self, name, masks, lo, hi, lamps_on=False, paint_mat=None, signed_x=False, end_y=1.62):
        self.name, self.lo, self.hi = name, lo, hi
        x0 = lo[0] if signed_x else 0
        ranges = {"side": ((lo[1], lo[2]), (hi[1], hi[2])), "top": ((x0, lo[1]), (hi[0], hi[1])),
                  "front": ((x0, lo[2]), (hi[0], hi[2])), "rear": ((x0, lo[2]), (hi[0], hi[2]))}
        m = paint_mat or stage.paint(name)
        nt = m.node_tree
        N, link = nt.nodes, nt.links.new

        def math(op, a, b=None, clamp=False):
            n = N.new("ShaderNodeMath")
            n.operation = op
            n.use_clamp = clamp
            for i, v in enumerate((a, b)):
                if v is None:
                    continue
                if isinstance(v, (int, float)):
                    n.inputs[i].default_value = v
                else:
                    link(v, n.inputs[i])
            return n.outputs[0]

        tc = N.new("ShaderNodeTexCoord")
        sp = N.new("ShaderNodeSeparateXYZ")
        link(tc.outputs["Object"], sp.inputs[0])
        px = sp.outputs["X"] if signed_x else math("ABSOLUTE", sp.outputs["X"])
        py, pz = sp.outputs["Y"], sp.outputs["Z"]
        sn = N.new("ShaderNodeSeparateXYZ")
        link(tc.outputs["Normal"], sn.inputs[0])
        nx, ny, nz = math("ABSOLUTE", sn.outputs["X"]), sn.outputs["Y"], math("MAXIMUM", sn.outputs["Z"], 0.0)
        any_ = math("ABSOLUTE", ny)
        # u nárazníků patří zaoblený roh k čelu/zádi, aby se světla nerozřízla na hraně průmětů
        corner = math("GREATER_THAN", math("ABSOLUTE", py), end_y)
        bias = math("ADD", 0.95, math("MULTIPLY", corner, 2.2))
        is_side = math("MULTIPLY", math("GREATER_THAN", nx, math("MULTIPLY", any_, bias)), math("GREATER_THAN", nx, math("MULTIPLY", nz, 0.80)))
        rest = math("SUBTRACT", 1.0, is_side)
        is_top = math("MULTIPLY", rest, math("GREATER_THAN", nz, any_))
        fr = math("MULTIPLY", rest, math("SUBTRACT", 1.0, is_top))
        is_front = math("MULTIPLY", fr, math("GREATER_THAN", ny, 0.0))
        is_rear = math("SUBTRACT", fr, is_front)
        sel = {"side": (is_side, py, pz), "top": (is_top, px, py), "front": (is_front, px, pz), "rear": (is_rear, px, pz)}
        layers = [None, None, None]
        for proj, items in masks.items():
            f, u, v = sel[proj]
            (l0, l1), (h0, h1) = ranges[proj]
            cb = N.new("ShaderNodeCombineXYZ")
            link(math("DIVIDE", math("SUBTRACT", u, l0), h0 - l0), cb.inputs[0])
            link(math("DIVIDE", math("SUBTRACT", v, l1), h1 - l1), cb.inputs[1])
            for ly in range(3):
                if not any(CAT.get(it[0], (None,))[0] == ly for it in items):
                    continue
                base = os.path.join(TMP, "%s-%s-%d" % (name, proj, ly))
                with open(base + ".svg", "w") as fh:
                    fh.write(_svg(items, (l0, l1), (h0, h1), ly))
                subprocess.run(["rsvg-convert", "--unlimited", "-o", base + ".png", base + ".svg"], check=True)
                img = bpy.data.images.load(base + ".png")
                img.colorspace_settings.name = "Non-Color"
                t = N.new("ShaderNodeTexImage")
                t.image = img
                t.extension = "EXTEND"
                link(cb.outputs[0], t.inputs["Vector"])
                s = N.new("ShaderNodeVectorMath")
                s.operation = "SCALE"
                link(t.outputs["Color"], s.inputs[0])
                link(f, s.inputs["Scale"])
                if layers[ly] is None:
                    layers[ly] = s.outputs[0]
                else:
                    a = N.new("ShaderNodeVectorMath")
                    a.operation = "ADD"
                    link(layers[ly], a.inputs[0])
                    link(s.outputs[0], a.inputs[1])
                    layers[ly] = a.outputs[0]

        # Jediný Principled BSDF: barvu a vlastnosti povrchu míchají masky (rychlejší než devět vrstvených shaderů).
        base = N["Principled BSDF"]
        rgb = N.new("ShaderNodeRGB")
        rgb.name = "paintcol"
        rgb.outputs[0].default_value = (1, 1, 1, 1)
        #        barva                      drsnost kov  lak  spec  svícení
        props = {
            "glass": ((0.008, 0.013, 0.019, 1), 0.05, 0.0, 0.15, 0.6, 0.0),
            "black": ((0.018, 0.019, 0.021, 1), 0.50, 0.0, 0.0, 0.4, 0.0),
            "gap": ((0.004, 0.004, 0.005, 1), 0.80, 0.0, 0.0, 0.1, 0.0),
            "head": ((0.72, 0.76, 0.80, 1), 0.12, 0.35, 1.0, 0.5, 1.0 if lamps_on else 0.10),
            "tail": (stage.RED_LAMP, 0.12, 0.0, 1.0, 0.5, 0.05),
            "silver": ((0.62, 0.64, 0.67, 1), 0.28, 0.9, 0.0, 0.5, 0.0),
            "white": ((0.86, 0.87, 0.88, 1), 0.40, 0.0, 0.5, 0.5, 0.0),
            "red": ((0.62, 0.02, 0.015, 1), 0.40, 0.0, 0.5, 0.5, 0.0),
            "amber": (stage.AMBER, 0.15, 0.0, 1.0, 0.5, 0.0),
        }
        chan = {"#ff0000": 0, "#00ff00": 1, "#0000ff": 2}
        col = rgb.outputs[0]
        seps = {}
        for cat, (ly, c) in CAT.items():
            if layers[ly] is None or not any(it[0] == cat for its in masks.values() for it in its):
                continue
            if ly not in seps:
                seps[ly] = N.new("ShaderNodeSeparateXYZ")
                link(layers[ly], seps[ly].inputs[0])
            mx = N.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            link(seps[ly].outputs[chan[c]], mx.inputs["Factor"])
            link(col, mx.inputs[6])
            mx.inputs[7].default_value = props[cat][0]
            col = mx.outputs[2]
        link(col, base.inputs["Base Color"])
        by_layer = {}
        for cat, (ly, c) in CAT.items():
            by_layer.setdefault(ly, [None] * 3)[chan[c]] = props[cat]

        def scalar(i, socket):
            """základ·(1 − Σ masek) + Σ maska·hodnota"""
            b0 = base.inputs[socket].default_value
            acc = b0
            for ly, trio in by_layer.items():
                if layers[ly] is None:
                    continue
                dn = N.new("ShaderNodeVectorMath")
                dn.operation = "DOT_PRODUCT"
                link(layers[ly], dn.inputs[0])
                dn.inputs[1].default_value = [p[i] - b0 for p in trio]
                acc = math("ADD", dn.outputs["Value"], acc)
            if not isinstance(acc, (int, float)):
                link(acc, base.inputs[socket])

        scalar(1, "Roughness")
        scalar(2, "Metallic")
        scalar(3, "Coat Weight")
        scalar(4, "Specular IOR Level")
        base.inputs["Emission Color"].default_value = (1, 0.97, 0.92, 1)
        base.inputs["Emission Strength"].default_value = 0.0
        scalar(5, "Emission Strength")
        self.mat = m
