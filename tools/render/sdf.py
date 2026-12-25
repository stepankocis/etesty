"""Tvary z funkcí vzdálenosti (SDF) -> síť v Blenderu. Jednotky: metry, y = vpřed, x = vpravo, z = nahoru."""
import math
import os

import bpy
import numpy as np
import openvdb


# ---------- kombinace ----------
def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def cut(a, b, k=0.0):
    """a bez b"""
    return smax(a, -b, k)


# ---------- 2D ----------
def spline(pts, n=14, closed=True):
    """Catmull-Rom přes body -> hustý mnohoúhelník. Bod (u, v, 0) = ostrý roh."""
    P = [np.array(p[:2], float) for p in pts]
    sharp = [len(p) > 2 for p in pts]
    out = []
    m = len(P)
    for i in range(m if closed else m - 1):
        p1, p2 = P[i], P[(i + 1) % m]
        p0 = p1 if sharp[i] else P[(i - 1) % m] if closed or i > 0 else p1
        p3 = p2 if sharp[(i + 1) % m] else P[(i + 2) % m] if closed or i + 2 < m else p2
        for j in range(n):
            t = j / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    if not closed:
        out.append(P[-1])
    return np.array(out)


def poly(pts, U, V):
    """Vzdálenost k mnohoúhelníku (záporná uvnitř). U, V = pole stejného (broadcast) tvaru."""
    U, V = np.broadcast_arrays(np.asarray(U, np.float32), np.asarray(V, np.float32))
    d2 = np.full(U.shape, 1e9, np.float32)
    inside = np.zeros(U.shape, bool)
    n = len(pts)
    for i in range(n):
        ax, ay = pts[i]
        bx, by = pts[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        L = ex * ex + ey * ey
        if L < 1e-14:
            continue
        wx, wy = U - ax, V - ay
        t = np.clip((wx * ex + wy * ey) / L, 0, 1)
        d2 = np.minimum(d2, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c = (ay > V) != (by > V)
        if ey != 0:
            inside ^= c & (U < ex * (V - ay) / ey + ax)
    d = np.sqrt(d2)
    return np.where(inside, -d, d)


def poly_lut(pts, U, V, lo, hi, step=0.004):
    """Totéž přes předpočítanou mřížku – pro 3D pole je to mnohem rychlejší."""
    nu, nv = int((hi[0] - lo[0]) / step) + 2, int((hi[1] - lo[1]) / step) + 2
    gu, gv = lo[0] + np.arange(nu) * step, lo[1] + np.arange(nv) * step
    tab = poly(pts, gu[:, None], gv[None, :])
    fu = np.clip((U - lo[0]) / step, 0, nu - 1.001)
    fv = np.clip((V - lo[1]) / step, 0, nv - 1.001)
    fu, fv = np.broadcast_arrays(fu, fv)
    iu, iv = fu.astype(np.int32), fv.astype(np.int32)
    du, dv = (fu - iu).astype(np.float32), (fv - iv).astype(np.float32)
    return (tab[iu, iv] * (1 - du) * (1 - dv) + tab[iu + 1, iv] * du * (1 - dv)
            + tab[iu, iv + 1] * (1 - du) * dv + tab[iu + 1, iv + 1] * du * dv)


def mirror_half(pts):
    """Půlka obrysu (x >= 0, od horního konce ke spodnímu) -> celý symetrický obrys."""
    left = [(-p[0],) + tuple(p[1:]) for p in reversed(pts) if abs(p[0]) > 1e-6]
    return list(pts) + left


# ---------- 3D tělesa ----------
def ellipsoid(X, Y, Z, c, r):
    k0 = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2)
    k1 = np.sqrt(((X - c[0]) / r[0] ** 2) ** 2 + ((Y - c[1]) / r[1] ** 2) ** 2 + ((Z - c[2]) / r[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def rbox(X, Y, Z, c, half, r):
    qx = np.abs(X - c[0]) - half[0] + r
    qy = np.abs(Y - c[1]) - half[1] + r
    qz = np.abs(Z - c[2]) - half[2] + r
    out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
    return out + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r


def capsule(X, Y, Z, a, b, ra, rb=None):
    """Zaoblený kužel mezi body a, b."""
    rb = ra if rb is None else rb
    ax, ay, az = a
    ex, ey, ez = b[0] - ax, b[1] - ay, b[2] - az
    L = ex * ex + ey * ey + ez * ez
    t = np.clip(((X - ax) * ex + (Y - ay) * ey + (Z - az) * ez) / max(L, 1e-9), 0, 1)
    return np.sqrt((X - ax - ex * t) ** 2 + (Y - ay - ey * t) ** 2 + (Z - az - ez * t) ** 2) - (ra + (rb - ra) * t)


def cylinder_x(X, Y, Z, y, z, r):
    return np.sqrt((Y - y) ** 2 + (Z - z) ** 2) - r + 0 * X


class Field:
    """Pravidelná mřížka s krokem h (m)."""

    def __init__(self, lo, hi, h):
        h *= 1.7 if os.environ.get("RENDER_FAST") else 1
        self.lo, self.h = lo, h
        n = [int(math.ceil((hi[i] - lo[i]) / h)) + 1 for i in range(3)]
        ax = [(lo[i] + np.arange(n[i]) * h).astype(np.float32) for i in range(3)]
        self.X, self.Y, self.Z = ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]
        self.shape = tuple(n)

    def mesh(self, name, d, mat=None, smooth=True):
        d = np.broadcast_to(d, self.shape).astype(np.float32)
        d = np.clip(d, -4 * self.h, 4 * self.h)
        grid = openvdb.FloatGrid(4 * self.h)
        grid.copyFromArray(d, tolerance=0.0)
        pts, quads = grid.convertToQuads(isovalue=0.0)
        pts = pts * self.h + np.array(self.lo)
        me = bpy.data.meshes.new(name)
        me.from_pydata(pts.tolist(), [], quads[:, ::-1].tolist())
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if smooth:
            me.shade_smooth()
        if mat:
            me.materials.append(mat)
        return ob
