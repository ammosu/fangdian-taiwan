"""Synthetic surface textures (numpy only; no photographs).
python tools/textures.py  ->  assets/tex/perf.webp, assets/grains.webp"""
from pathlib import Path
import cv2
import numpy as np
A = Path(__file__).resolve().parents[1] / "assets"
rng = np.random.default_rng(1112)

def noise(n, sigma):
    a = rng.normal(size=(n, n)).astype("float32")
    f = np.fft.rfft2(a) * np.exp(-2 * (np.pi * sigma) ** 2 * (np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2))
    a = np.fft.irfft2(f, s=(n, n)); return a / a.std()

def perforated(n=256, k=2):
    """k x k round holes per tile; colour stays white, holes in alpha."""
    s = 4; m = n * s; y, x = np.mgrid[0:m, 0:m]; q = m / k
    d = np.hypot((x + .5) % q - q / 2, (y + .5) % q - q / 2) / q
    a = cv2.resize(((d > .235) * 255).astype("uint8"), (n, n), interpolation=cv2.INTER_AREA)
    rim = cv2.resize(((1 - .28 * np.clip(1 - np.abs(d - .26) / .04, 0, 1)) * 255).astype("uint8"), (n, n), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(A / "tex/perf.webp"), np.dstack([rim, rim, rim, a]), [cv2.IMWRITE_WEBP_QUALITY, 90])

def pebbles(n, count, r0, r1):
    """Overlapping rounded stones: shade in 0..1, tileable."""
    out = np.full((n, n), .16, "float32")
    for i in range(count):
        r = rng.uniform(r0, r1); x, y = rng.uniform(0, n, 2); e = rng.uniform(.6, 1); t = rng.uniform(0, np.pi); g = rng.uniform(.42, 1) ** .8
        R = int(r + 2); yy, xx = np.mgrid[-R:R + 1, -R:R + 1]; u = xx * np.cos(t) + yy * np.sin(t); v = (-xx * np.sin(t) + yy * np.cos(t)) / e
        d2 = (u * u + v * v) / (r * r); m = d2 < 1; z = np.sqrt(np.clip(1 - d2, 0, 1)); s = g * (.52 + .48 * z) + .1 * (u - v) / r * m
        ix = (xx + int(x)) % n; iy = (yy + int(y)) % n; out[iy[m], ix[m]] = s[m]
    return out

def grains(n=1024):
    # R: rubber granules, G: gravel, B: grass and paving grain. One tile covers 1.6 m.
    rub = .5 + .07 * noise(n, .8) + .05 * noise(n, 2.4) + .03 * noise(n, 14)
    spots = noise(n, 1.1); rub += .22 * (spots > 2.5) - .16 * (spots < -2.55)
    gr = pebbles(n, 60000, 2.0, 5.2); gr = .5 + gr - gr.mean()
    blades = sum(cv2.filter2D(noise(n, .7), -1, k) for k in (np.eye(9, dtype="float32") / 4, np.fliplr(np.eye(9)).astype("float32") / 4, np.ones((9, 1), "float32") / 4))
    gs = .5 + .10 * blades / blades.std() + .07 * noise(n, 10)
    cv2.imwrite(str(A / "grains.webp"), (np.clip(np.dstack([gs, gr, rub]), 0, 1) * 255).astype("uint8"), [cv2.IMWRITE_WEBP_QUALITY, 62])
def leaves(n=768):
    """A flat spray of small banyan leaves on forking twigs."""
    k = 2; im = np.zeros((n * k, n * k, 3), "uint8"); mask = np.zeros((n * k, n * k), "uint8"); S = n * k
    def leaf(p, a, L):
        w = L * rng.uniform(.2, .26); t = np.linspace(0, 1, 9); half = w * np.sin(np.pi * t ** .85) ** .9; c, s = np.cos(a), np.sin(a)
        side = lambda q: np.stack([p[0] + t * L * c - q * half * s, p[1] + t * L * s + q * half * c], 1); up, dn = side(1), side(-1); mid = side(0)
        g = rng.uniform(.62, 1.06) * np.array([.60, .85, .72]); g = g * (1 + rng.uniform(-.1, .1, 3))
        for q, z in ((up, 1.1), (dn, .86)): cv2.fillPoly(im, [np.int32(np.r_[mid, q[::-1]])], tuple(float(v) for v in np.clip(g * z * 235, 0, 255)), cv2.LINE_AA)
        poly = [np.int32(np.r_[up, dn[::-1]])]; cv2.fillPoly(mask, poly, 255, cv2.LINE_AA)
    def twig(p, a, L, order):
        q = p + L * np.array([np.cos(a), np.sin(a)]); cv2.line(im, tuple(np.int32(p)), tuple(np.int32(q)), (62, 84, 98), 5 - order, cv2.LINE_AA); cv2.line(mask, tuple(np.int32(p)), tuple(np.int32(q)), 255, 5 - order, cv2.LINE_AA)
        if order < 2:
            for t in np.linspace(.3, 1, 4): twig(p + (q - p) * t, a + rng.uniform(-.95, .95), L * rng.uniform(.42, .6), order + 1)
        for t in np.linspace(.15, 1, 7 if order else 4): leaf(p + (q - p) * t, a + rng.choice([-1, 1]) * rng.uniform(.3, 1.1), S * rng.uniform(.026, .042))
    for _ in range(34):
        r, a = S * .36 * np.sqrt(rng.uniform()), rng.uniform(0, 2 * np.pi); twig(S / 2 + r * np.array([np.cos(a), np.sin(a)]), a + rng.uniform(-1.6, 1.6), S * rng.uniform(.07, .12), 1)
    solid = mask > 128; im[~solid] = im[solid].mean(0)  # no dark fringe in the smaller mip levels
    out = cv2.resize(np.dstack([im, mask]), (n, n), interpolation=cv2.INTER_AREA); cv2.imwrite(str(A / "tex/leaves.webp"), out, [cv2.IMWRITE_WEBP_QUALITY, 80])
def dents(n=1024, metres=5.):
    """Trodden gravel seen under a low lamp from the north: footprints and scuffs."""
    h = np.zeros((n, n), "float32"); k = n / metres
    for i in range(2600):
        L = rng.uniform(.03, .085) * k; e = rng.uniform(.45, .9); t = rng.uniform(0, np.pi); x, y = rng.uniform(0, n, 2); R = int(L * 2.4); yy, xx = np.mgrid[-R:R + 1, -R:R + 1]
        u = xx * np.cos(t) + yy * np.sin(t) + .3 * L * np.sin(yy / L * 1.7 + i); v = (-xx * np.sin(t) + yy * np.cos(t)) / e; d = np.hypot(u, v) / L
        ix = (xx + int(x)) % n; iy = (yy + int(y)) % n; h[iy, ix] -= np.exp(-d ** 2.6) * L * rng.uniform(.1, .3)
    h += noise(n, 9) * .8 + noise(n, 4) * .28 + noise(n, 1.8) * .09
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    s = .5 + .42 * np.clip(-(gy * .9 + gx * .35) * 1.5 + .06, -1, 1)
    cv2.imwrite(str(A / "dents.webp"), (np.clip(np.dstack([s] * 3), 0, 1) * 255).astype("uint8"), [cv2.IMWRITE_WEBP_QUALITY, 60])
if __name__ == "__main__": perforated(); grains(); leaves(); dents()
