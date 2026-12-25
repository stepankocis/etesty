"""Skládání renderů: z průchodů s černým a bílým lakem vznikne průhledná vrstva, pod kterou stačí položit plochu v barvě vozidla."""
import numpy as np
from PIL import Image


def load(path):
    im = Image.open(path)
    a = np.asarray(im.convert("RGBA"), np.float64) / 255.0
    return a


def overlay(p0, p1, gain=1.0, toe=0.11):
    """Vrátí RGBA vrstvu (float, nepřednásobenou): výsledek = barva·(1−a) + rgb·a."""
    r0, r1 = load(p0), load(p1)
    A = r1[..., 3:4]
    # Odlesk oblohy lak vybledne; „pata“ křivky ubere nejslabší odlesky a nechá barvu sytou.
    s = np.clip(r0[..., :3] - toe, 0, None) / (1 - toe) * A
    d = np.clip((r1[..., :3] - r0[..., :3]).mean(axis=2, keepdims=True), 0, None) * A * gain
    d = np.minimum(d, A)
    a = np.maximum(A - d, s.max(axis=2, keepdims=True))
    rgb = np.where(a > 1e-4, s / np.maximum(a, 1e-4), 0)
    paint = np.clip(d / np.maximum(A, 1e-4), 0, 1)[..., 0]
    return np.concatenate([np.clip(rgb, 0, 1), np.clip(a, 0, 1)], axis=2), A[..., 0], paint


def tint(ov, cover, color):
    """Náhled s danou barvou (0–1)."""
    c = np.array(color)[None, None, :] * cover[..., None]
    a = ov[..., 3:4]
    rgb = ov[..., :3] * a + c * (1 - a) * 1.0
    # mimo obrys vozidla nic: krytí = cover
    return np.concatenate([np.where(cover[..., None] > 0, rgb / np.maximum(cover[..., None], 1e-4), 0), cover[..., None]], axis=2)


def hexc(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def over(bg, rgba):
    a = rgba[..., 3:4]
    return bg * (1 - a) + rgba[..., :3] * a


def to_img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA" if a.shape[2] == 4 else "RGB")
