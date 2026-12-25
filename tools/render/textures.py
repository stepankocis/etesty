"""Bezešvé textury povrchů (numpy). Každá funkce vrací pole RGB 0–1; velikost dlaždice v jednotkách grafiky je v TEX."""
import numpy as np
from PIL import Image, ImageDraw


def noise(n, beta, seed, lo=0, hi=None):
    """Periodický šum se spektrem 1/f^beta, normovaný na průměr 0 a směrodatnou odchylku 1."""
    rng = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None, :]) * n
    amp = np.where(f > 0, 1 / np.maximum(f, 1) ** beta, 0) * (f >= lo)
    if hi:
        amp = amp * (f <= hi)
    a = np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, n))) * amp).real
    return (a - a.mean()) / a.std()


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def wrap_draw(n, fn):
    """Kreslí s přesahem přes okraje, aby dlaždice navazovala."""
    im = Image.new("RGBA", (n * 3, n * 3), (0, 0, 0, 0))
    fn(ImageDraw.Draw(im), n)
    big = np.asarray(im, float) / 255
    out = np.zeros((n, n, 4))
    for y in range(3):
        for x in range(3):
            t = big[y * n:(y + 1) * n, x * n:(x + 1) * n]
            a = t[..., 3:4]
            out[..., :3] = out[..., :3] * (1 - a) + t[..., :3] * a
            out[..., 3:4] = np.maximum(out[..., 3:4], a)
    return out


def grass(n=448):
    base = rgb("#8fae6c")
    patch = noise(n, 1.0, 1, 2, 16) * .020 + noise(n, 1.0, 2, 8, 60) * .030
    img = base[None, None] * (1 + patch[..., None])
    img[..., 0] *= 1 + noise(n, 1.0, 5, 2, 12) * .018  # místy víc do žluta
    rng = np.random.default_rng(4)

    def blades(d, n):
        for _ in range(9500):
            x, y = rng.uniform(n * .98, n * 2.02, 2)
            a = rng.normal(-1.57, .75)
            L = rng.uniform(4, 10) * n / 512
            t = rng.uniform(.70, 1.32)
            c = np.clip(base * t * np.array([rng.uniform(.9, 1.15), 1, rng.uniform(.8, 1.1)]), 0, 1)
            d.line([x, y, x + L * np.cos(a), y + L * np.sin(a)], fill=tuple(int(v * 255) for v in c) + (150,), width=1)
    b = wrap_draw(n, blades)
    a = b[..., 3:4] * .62
    return np.clip(img * (1 - a) + b[..., :3] * a, 0, 1)


def asphalt(n=384):
    base = rgb("#64676c")
    v = noise(n, .8, 11, 2, 12) * .011 + noise(n, .5, 12, 20) * .035
    img = base[None, None] * (1 + v[..., None])
    grain = noise(n, 0.15, 13, 50)
    img += np.clip(grain - 1.5, 0, 2)[..., None] * .085 * np.array([1, .99, .96])
    img -= np.clip(-grain - 1.5, 0, 2)[..., None] * .075
    return np.clip(img, 0, 1)


def paving(n=320, cols=8, rows=16):
    """Betonová dlažba na vazbu: řada = 1/16 dlaždice."""
    rng = np.random.default_rng(21)
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.floor(y * rows).astype(int)
    xs = x * cols + (r % 2) * .5
    c = np.floor(xs).astype(int) % cols
    tone = rng.normal(1, .032, (rows, cols))
    warm = rng.normal(0, .008, (rows, cols))
    base = rgb("#c9c5bb")
    img = base[None, None] * tone[r, c][..., None]
    img[..., 0] += warm[r, c]
    img[..., 2] -= warm[r, c]
    fx, fy = (xs % 1) / cols * n, (y * rows % 1) / rows * n
    w, h = n / cols, n / rows
    edge = np.minimum(np.minimum(fx, w - fx), np.minimum(fy, h - fy))
    joint = np.clip(1 - edge / 1.25, 0, 1)
    img *= 1 - joint[..., None] * .33
    lite = np.clip(1 - np.abs(np.minimum(fx, fy) - 2.2) / 1.2, 0, 1) * (edge > 1)
    img += lite[..., None] * .035
    img *= 1 + (noise(n, .3, 22, 16) * .02 + noise(n, 1.5, 23, 1, 8) * .015)[..., None]
    return np.clip(img, 0, 1)


def roof(n=192, cols=8, rows=6):
    """Pálené tašky; řady vodorovně, spád dolů."""
    rng = np.random.default_rng(31)
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.floor(y * rows).astype(int)
    xs = x * cols + (r % 2) * .5
    c = np.floor(xs).astype(int) % cols
    fx, fy = xs % 1, y * rows % 1
    base = rgb("#a95a45")
    tone = rng.normal(1, .055, (rows, cols))[r, c]
    wave = .86 + .24 * np.sin(np.pi * np.clip(fx, 0, 1)) ** .8   # oblý profil tašky
    lap = np.where(fy > .86, 1 - (fy - .86) / .14 * .52, 1) * np.where(fy < .10, .80 + fy * 2.0, 1)
    img = base[None, None] * (tone * wave * lap)[..., None]
    img *= np.where((fx < .05) | (fx > .95), .74, 1)[..., None]
    img *= 1 + (noise(n, .7, 32, 6) * .04)[..., None]
    return np.clip(img, 0, 1)


def gravel(n=224, base="#b9b6ae", contrast=.12, seed=41):
    img = rgb(base)[None, None] * np.ones((n, n, 1))
    g = noise(n, .25, seed, 22, 70)
    img = img * (1 + np.tanh(g)[..., None] * contrast)
    img *= 1 + (noise(n, 1.6, seed + 1, 1, 8) * .025)[..., None]
    return np.clip(img, 0, 1)


def ballast(n=256):
    """Štěrkové lože: Voroného kameny."""
    rng = np.random.default_rng(51)
    m = 620
    pts = rng.uniform(0, n, (m, 2))
    y, x = np.mgrid[0:n, 0:n]
    d1 = np.full((n, n), 1e9)
    d2 = np.full((n, n), 1e9)
    idx = np.zeros((n, n), int)
    for i, (px, py) in enumerate(pts):
        dx, dy = np.abs(x - px), np.abs(y - py)
        d = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy))
        c = d < d1
        d2 = np.where(c, d1, np.minimum(d2, d))
        idx = np.where(c, i, idx)
        d1 = np.where(c, d, d1)
    tone = rng.normal(1, .17, m)[idx]
    a = rng.uniform(0, 6.28, m)[idx]
    px, py = pts[idx, 0], pts[idx, 1]
    dx, dy = (x - px + n / 2) % n - n / 2, (y - py + n / 2) % n - n / 2
    facet = 1 + (dx * np.cos(a) * .4 - dx * .6 - dy * .9) / 9 * .22
    img = rgb("#8d8880")[None, None] * (tone * facet)[..., None]
    img *= np.clip((d2 - d1) / 2.2, .28, 1)[..., None]
    return np.clip(img, 0, 1)


TEX = {  # jméno: (funkce, velikost dlaždice v jednotkách, kvalita)
    "tx_grass": (grass, 96, 46), "tx_asphalt": (asphalt, 84, 48), "tx_walk": (paving, 48, 52),
    "tx_roof": (roof, 30, 55), "tx_gravel": (gravel, 60, 45), "tx_ballast": (ballast, 60, 48),
}
