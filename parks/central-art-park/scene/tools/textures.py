"""Generate tiled materials and the colour map from the public plan. No photographs."""
from pathlib import Path
import json
import sys
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets" / "tex"
DEST.mkdir(parents=True, exist_ok=True)
PLAN = json.loads((ROOT.parent / "plan.json").read_text(encoding="utf-8"))
RNG = np.random.default_rng(51332)


def save(name, x, quality=86):
    if x.ndim == 2:
        x = np.repeat(x[:, :, None], 3, axis=-1)
    a = np.clip(x, 0, 255).astype("uint8")
    a = cv2.cvtColor(a, cv2.COLOR_RGB2BGR if a.shape[2] == 3 else cv2.COLOR_RGBA2BGRA)
    target = (DEST.parent if name in ("aggregate", "surfaces", "daylight") else DEST) / (name + ".webp")
    assert cv2.imwrite(str(target), a, [cv2.IMWRITE_WEBP_QUALITY, quality])


def noise(n, x=1, y=None):
    """Continuous at the wrap seam, useful for both fibres and stipple."""
    w, h = max(2, round(n / x)), max(2, round(n / (x if y is None else y)))
    v = RNG.standard_normal((h, w), dtype="float32")
    if w == h == n:
        return v
    grid = np.arange(n, dtype="float32") / n
    return cv2.remap(v, np.tile(grid * w, (n, 1)), np.tile(grid[:, None] * h, (1, n)),
                     cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)


def tiles(n=512):
    save("grain", 224 + 25 * noise(n) + 7 * noise(n, 6) + 5 * noise(n, 31))
    chips = 230 + 12 * noise(n) + 4 * noise(n, 31) + 4 * noise(n, 88)
    for _ in range(9500):
        p = tuple(RNG.integers(0, n, 2))
        cv2.circle(chips, p, int(RNG.integers(1, 3)), float(RNG.choice([160, 194, 247, 274])))
    save("stone", chips)
    v = noise(n, 143, 5) * 8 + noise(n, 46, 1.5) * 12 + noise(n, 11, 1) * 13
    save("wood", 211 + v + noise(n, 40) * 7 + noise(n) * 5)
    save("brushed", 237 + noise(n, 1, 173) * 4 + noise(n) * 2 + noise(n, 23, 92) * 3)
    x, y = np.mgrid[:n, :n].astype("float32")
    for name, spacing, radius in [("mesh", 16, 5.2), ("net", 64, 26), ("weave", 8, 2.2)]:
        a = np.full((n, n, 4), 255, "uint8")
        xx, yy = x % spacing - spacing / 2, y % spacing - spacing / 2
        r = np.maximum(np.abs(xx), np.abs(yy)) if name == "net" else np.hypot(xx, yy)
        a[:, :, 3] = np.clip(255 * (r - radius + .5), 0, 255)
        val = 231 + RNG.standard_normal((n, n)) * 7 + np.sin(x * np.pi / 3.2) * 8
        a[:, :, :3] = np.clip(val, 0, 255)[:, :, None]
        save(name, a, 93)
    mosaic = np.full((n, n, 3), 155, "uint8")
    colors = [(245, 249, 233), (58, 114, 127), (122, 66, 53), (96, 125, 79), (252, 184, 66)]
    for i in range(0, n, 32):
        for j in range(0, n, 32):
            mosaic[i:i+30, j:j+30] = colors[RNG.integers(0, len(colors))]
    save("mosaic", mosaic)


def smooth(points):
    p = np.asarray(points)
    a, c, d = np.roll(p, 1, axis=0), np.roll(p, -1, axis=0), np.roll(p, -2, axis=0)
    q = []
    for t in np.arange(0, 1, .05):
        q.append(p + .5 * ((c-a) * t + (2*a - 5*p + 4*c - d) * t**2 + (3*p - 3*c + d - a) * t**3))
    return np.stack(q, axis=1).reshape(-1, 2)


def ground(n):
    mask = np.zeros((n, n), "uint8")
    colors = ["#718b4e"]
    names = ["grass"]
    for s in PLAN["surfaces"]:
        if s.get("overlay"):
            continue
        polygon = smooth(s["points"])
        pixels = np.round((.5 - polygon[:, ::-1] / 36) * n)
        cv2.fillPoly(mask, [pixels.astype("int32")], len(colors))
        names.append(s["material"])
        colors.append(s["color"])
    # Loose material spills in a narrow band around the slide run-outs and
    # across the grass strips at the two ends of the zipline bed.
    chips = names.index("woodchips")
    grains = np.isin(mask, [i for i, name in enumerate(names) if name == "gravel"])
    lawn = np.isin(mask, [i for i, name in enumerate(names) if name == "zipGrass"])
    edge = cv2.distanceTransform((mask != chips).astype("uint8"), cv2.DIST_L2, 5) * (72 / n)
    scatter = RNG.random(mask.shape, dtype="float32")
    mask[(edge < .47) & (scatter < .81 * np.exp(-edge * 8.5))] = chips
    edge = cv2.distanceTransform((~grains).astype("uint8"), cv2.DIST_L2, 5) * (72 / n)
    mask[lawn & (edge < .48) & (scatter < .9 * np.exp(-edge * 4.8))] = names.index("gravel")
    lookup = np.array([list(bytes.fromhex(c[1:])) for c in colors], "float32")
    weights = np.zeros((n, n, 3), "uint8")
    for i, name in enumerate(names):
        if name in ("grass", "turf", "zipGrass", "woodchips", "gravel"):
            k = 1 if name == "woodchips" else 2 if name == "gravel" else 0
            weights[:, :, k][mask == i] = 255
    save("surfaces", cv2.GaussianBlur(weights, (3, 3), .54), 98)
    img = lookup[mask]
    big = 5.2 * noise(n, n / 21) + 3.2 * noise(n, n / 5.5) + 3.3 * noise(n, n / 74)
    flecks = noise(n)
    medium = noise(n, 2.4)
    for i, name in enumerate(names):
        land = mask == i
        grain = 5
        change = 1
        if name in ("grass", "turf", "zipGrass"):
            grain, change = (6, .82) if name == "zipGrass" else (9, 1.65)
        if name == "woodchips":
            grain, change = 12, 1.36
        if name == "gravel":
            grain, change = 10, .66
        if name in ("path", "rubberSand", "rubberGold"):
            grain, change = 4, .66
        img[land] += (change * big[land] + grain * (flecks[land] + .37 * medium[land]))[:, None]
    # Darker grit along the joins in the softer rubber and turf surfaces.
    soft = np.isin(mask, [i for i, name in enumerate(names) if name in ("rubberGold", "rubberSand", "soft")])
    yy, xx = np.indices(mask.shape, dtype="float32") * (72 / n) - 36
    seams = ((np.abs((.962 * xx - .274 * yy + .55) % 3.05 - 1.525) < 21 / n) |
             (np.abs((.962 * yy + .274 * xx + .36) % 6.1 - 3.05) < 21 / n))
    img[soft & seams] *= .804
    save("ground", img, 75)


if __name__ == "__main__":
    tiles()
    ground(int(sys.argv[1]) if len(sys.argv) > 1 else 2048)
