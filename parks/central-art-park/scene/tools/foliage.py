"""Procedural leaf sprays and bark, in metres when applied to the geometry."""
import math
import cv2
import numpy as np

from textures import save, noise


def leaflet(img, p, angle, length, tint, rng, shrub):
    """Render a curled blade in its local coordinates, with a midrib."""
    c, s = math.cos(angle), math.sin(angle)
    w = length * rng.uniform(*((.225, .353) if shrub else (.161, .282)))
    curve = rng.uniform(-.31, .31)
    n = img.shape[0]
    end = p + length * np.array([c, s])
    x0, y0 = np.maximum(0, np.floor(np.minimum(p, end) - 1.4 * w)).astype(int)
    x1, y1 = np.minimum(n, np.ceil(np.maximum(p, end) + 1.4 * w)).astype(int)
    if x1 <= x0 or y1 <= y0:
        return
    x = np.arange(x0, x1, dtype="float32")[None, :] + .5 - p[0]
    y = np.arange(y0, y1, dtype="float32")[:, None] + .5 - p[1]
    u = (x * c + y * s) / length
    t = np.clip(u, 0, 1)
    v = (x * s - y * c) / w - curve * (4 * t * (1 - t))
    profile = np.sin(t * np.pi) ** rng.uniform(.6, .85) * (.84 + .27 * t)
    margin = np.minimum((profile - np.abs(v)) * w, length * np.minimum(u, 1 - u))
    alpha = np.clip(margin + .5, 0, 1)[:, :, None]
    # Alternate warm sunlight and cooler reflected sky across the fold.
    b = np.sign(v) * rng.uniform(-.174, .172)
    gloss = np.exp(-24 * (v - curve - .087) ** 2 - 5 * (t - .57) ** 2)
    fade = .68 + .32 * np.sin(np.pi * t * .74) + b - .061 * np.abs(v)
    vein = np.maximum(0, 1 - 1.43 * np.abs(v) * w) * (.35 + .69 * (1 - t))
    light = gloss * rng.uniform(.11, .38) + .19 * vein
    pigment = tint * fade[:, :, None] + light[:, :, None] * np.array([187, 196, 164])
    region = img[y0:y1, x0:x1]
    region[:, :, :3] += (pigment - region[:, :, :3]) * alpha
    region[:, :, 3:] += (255 - region[:, :, 3:]) * alpha


def spray(name, seed, shrub=False):
    rng = np.random.default_rng(seed)
    n = 512 if shrub else 768
    img = np.zeros((n, n, 4), "float32")
    base = np.array([.482, .568]) * n
    count = 11 if shrub else 26

    def stem(a, b, tint, width):
        cv2.line(img, tuple(np.int32(a)), tuple(np.int32(b)), (*tint, 255), width)

    def shoot(start, end, tint, number):
        direction = end - start
        angle = math.atan2(direction[1], direction[0])
        stem(start, end, [88, 96, 57], 2 if shrub else 1)
        size = rng.uniform(.135, .185) if shrub else rng.uniform(.054, .087)
        for j in range(number):
            u = .11 + .853 * (j + rng.uniform(.04, .43)) / number
            a = angle + (-1) ** j * rng.uniform(.54, 1.35)
            p = start + direction * u
            tip = rng.uniform(.57, 1.21) * (1 - .21 * u)
            blade = tint * (rng.uniform(.59, 1.14) + .17 * u)
            leaflet(img, p, a, n * size * tip, blade, rng, shrub)
        leaflet(img, end, angle + rng.uniform(-.39, .33), n * size * .81, tint, rng, shrub)

    for i in range(count):
        a = i * 2.39996 + rng.uniform(-.29, .29)
        r = rng.uniform(.19, .354 if shrub else .411) * n
        elbow = base + np.array([math.cos(a), math.sin(a)]) * r * rng.uniform(.29, .54)
        tip = n * .5 + np.array([math.cos(a), math.sin(a)]) * r
        stem(base, elbow, [82, 76, 52], 3 if shrub else 2)
        new = max(0, math.sin(-a)) * rng.uniform(.14, .86)
        c = np.array([119, 146, 79] if shrub else [113, 146, 90], "float32")
        tint = (c + new * np.array([52, 42, 9])) * rng.uniform(.74, 1.16)
        tint *= .74 + .39 * i / count
        if not shrub:
            for side in [-1, 1]:
                d = a + side * rng.uniform(.52, 1.11)
                end = elbow + n * rng.uniform(.098, .173) * np.array([math.cos(d), math.sin(d)])
                shoot(elbow, end, tint * .86, 5)
        shoot(elbow, tip, tint, 8 if shrub else 10)

    # A bleed under transparent edges keeps the smallest mips from turning
    # charcoal at a grazing angle. Use the same sprays for the hedge core.
    img = np.clip(img, 0, 255).astype("uint8")
    alpha = img[:, :, 3]
    for c in range(3):
        grown = cv2.dilate(img[:, :, c], np.ones((9, 9), "uint8"))
        img[:, :, c][alpha < 60] = grown[alpha < 60]
    img[:, :, 3] = cv2.GaussianBlur(alpha, (3, 3), .44)
    save(name, img, 85)
    if shrub:
        hedge_tile(img)


def hedge_tile(img):
    n = 768
    rng = np.random.default_rng(113)
    tile = np.full((n, n, 3), [19, 31, 18], "float32")
    for j in range(205):
        side = int(rng.uniform(139, 231))
        p = cv2.resize(img, (side, side), interpolation=cv2.INTER_AREA)
        p = np.rot90(p, rng.integers(0, 4))
        ii, jj = rng.integers(0, n, size=2)
        idx = np.ix_(np.arange(ii, ii + side) % n, np.arange(jj, jj + side) % n)
        alpha = p[:, :, 3:] / 255.
        light = rng.uniform(.4, .97) * (.78 + .42 * j / 205)
        tile[idx] = tile[idx] * (1 - alpha) + p[:, :, :3] * light * alpha
    save("hedge", tile, 84)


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
