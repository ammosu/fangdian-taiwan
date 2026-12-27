"""Procedural leaf sprays and bark, in metres when applied to the geometry."""
import math
import cv2
import numpy as np

from textures import save, noise


def spray(name, seed, shrub=False):
    rng = np.random.default_rng(seed)
    n = 768
    img = np.zeros((n, n, 4), np.uint8)
    def line(a, b, c, thickness):
        cv2.line(img, tuple(np.int32(a)), tuple(np.int32(b)), c, thickness, cv2.LINE_AA)
    def leaflet(center, angle, length, value):
        v = np.array([math.cos(angle), math.sin(angle)]) * length
        w = np.array([v[1], -v[0]]) * (rng.uniform(.105, .182) if shrub else rng.uniform(.18, .284))
        h = rng.uniform(.42, .61)
        base = center - v * h
        tip = base + v
        c = np.array([152, 193, 92] if shrub else [141, 183, 109]) * value
        c += [rng.uniform(-13, 16), 0, rng.uniform(-12, 14)]
        f = [base, base + .18 * v + .76 * w, center + w, base + .81 * v + .59 * w, tip]
        b = [base, base + .22 * v - .73 * w, center - w, base + .82 * v - .55 * w, tip]
        for polygon, strength in [(f, 1.00), (b, .79)]:
            color = tuple(np.clip(c * strength, 0, 255).tolist()) + (255,)
            cv2.fillConvexPoly(img, np.int32(polygon), color, cv2.LINE_AA)
        line(base, tip, tuple(np.minimum(c * 1.05, 255)) + (255,), 1)
    count = 13 if shrub else 44
    for i in range(count):
        a = i * 2.39996 + rng.uniform(-.28, .28)
        r = rng.uniform(.21, .43) * n
        base = np.array([.466, .544]) * n
        tip = n * .5 + np.array([math.cos(a), math.sin(a)]) * r
        elbow = .61 * tip + .39 * base + rng.normal(0, .046 * n, 2)
        brightness = rng.uniform(.6, 1.) * (.72 + .26 * i / count)
        line(base, elbow, (84, 73, 48, 255), 3 if shrub else 2)
        line(elbow, tip, (97, 93, 54, 255), 2)
        for j in range(16 if shrub else 19):
            t = j / 18
            p = (1 - t) ** 2 * base + 2 * t * (1 - t) * elbow + t * t * tip
            d = a + (-1) ** j * rng.uniform(.5, 1.32)
            size = n * rng.uniform(.085, .162) * (.92 if shrub else .53)
            center = p + .46 * size * np.array([math.cos(d), math.sin(d)])
            leaflet(center, d, size, brightness * rng.uniform(.74, 1.31))
    alpha = img[:, :, 3]
    # Preserve leaf colours under transparent texels to minimise dark mip rims.
    for c in range(3):
        grown = cv2.dilate(img[:, :, c], np.ones((11, 11), "uint8"))
        img[:, :, c][alpha < 60] = grown[alpha < 60]
    img[:, :, 3] = cv2.GaussianBlur(alpha, (3, 3), .52)
    save(name, img, 86)
    if shrub:
        rng = np.random.default_rng(113)
        tile = np.full((n, n, 3), [28, 47, 28], "float32")
        for _ in range(167):
            side = int(rng.uniform(152, 252))
            p = cv2.resize(img, (side, side), interpolation=cv2.INTER_AREA)
            p = np.rot90(p, rng.integers(0, 4))
            ii, jj = rng.integers(0, n, size=2)
            a = np.arange(ii, ii + side) % n
            b = np.arange(jj, jj + side) % n
            idx = np.ix_(a, b)
            alpha = p[:, :, 3:] / 255.
            tile[idx] = tile[idx] * (1 - alpha) + p[:, :, :3] * rng.uniform(.47, 1.24) * alpha
        save("hedge", tile, 87)


def bark(n=512):
    rough = noise(n, 5, 78) * 28 + noise(n, 1, 23) * 19 + noise(n, 35, 92) * 11
    ridges = noise(n, 6, 68)
    x, y = np.meshgrid(np.arange(n, dtype="float32"), np.arange(n, dtype="float32"))
    sidestep = noise(n, 61, 73) * 5 + noise(n, 25, 21) * 2 + noise(n, 3, 3) * .54
    val = cv2.remap(rough - 34 * (ridges < -.7), x + sidestep, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
    specks = noise(n, 6, 10) * 22 + noise(n, 2, 3) * 14
    save("bark", 196 + val * .73 + specks + noise(n) * 21, 87)


if __name__ == "__main__":
    spray("leaves", 190)
    spray("shrub", 471, True)
    bark()
