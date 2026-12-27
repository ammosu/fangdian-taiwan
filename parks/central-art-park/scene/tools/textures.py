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
    save("grain", 224 + 25 * noise(n) + 7 * noise(n, 6) + 5 * noise(n, 31), 68)
    chips = 230 + 12 * noise(n) + 4 * noise(n, 31) + 4 * noise(n, 88)
    for _ in range(9500):
        p = tuple(RNG.integers(0, n, 2))
        cv2.circle(chips, p, int(RNG.integers(1, 3)), float(RNG.choice([160, 194, 247, 274])))
    save("stone", chips, 74)
    v = noise(n, 143, 5) * 8 + noise(n, 46, 1.5) * 12 + noise(n, 11, 1) * 13
    save("wood", 211 + v + noise(n, 40) * 7 + noise(n) * 5, 76)
    save("brushed", 237 + noise(n, 1, 173) * 4 + noise(n) * 2 + noise(n, 23, 92) * 3, 76)
    x, y = np.mgrid[:n, :n].astype("float32")
    for name, spacing, radius in [("mesh", 16, 5.2), ("net", 64, 26), ("weave", 8, 2.2)]:
        a = np.full((n, n, 4), 255, "uint8")
        xx, yy = x % spacing - spacing / 2, y % spacing - spacing / 2
        r = np.maximum(np.abs(xx), np.abs(yy)) if name == "net" else np.hypot(xx, yy)
        a[:, :, 3] = np.clip(255 * (r - radius + .5), 0, 255)
        val = 231 + RNG.standard_normal((n, n)) * 7 + np.sin(x * np.pi / 3.2) * 8
        a[:, :, :3] = np.clip(val, 0, 255)[:, :, None]
        # The cut-outs are carried by lossless alpha. Extra RGB quality
        # here adds download weight without sharpening the silhouettes.
        save(name, a, 60)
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
    # The plan is intentionally high contrast. The walk-through uses the
    # muted, worn surfaces of the park, with an olive grass bank and red
    # bark chips much lighter than the dark timber posts.
    palette = {"rubberGold": "#9e865c", "rubberSand": "#c6aa85",
               "turf": "#81924c", "woodchips": "#906a52"}
    for s in PLAN["surfaces"]:
        if s.get("overlay"):
            continue
        polygon = smooth(s["points"])
        pixels = np.round((.5 - polygon[:, ::-1] / 36) * n)
        cv2.fillPoly(mask, [pixels.astype("int32")], len(colors))
        names.append(s["material"])
        colors.append(palette.get(s["material"], s["color"]))
    # Loose material spills in a narrow band around the slide run-outs and
    # across the grass strips at the two ends of the zipline bed.
    chips = names.index("woodchips")
    grains = np.isin(mask, [i for i, name in enumerate(names) if name == "gravel"])
    lawn = np.isin(mask, [i for i, name in enumerate(names) if name == "zipGrass"])
    edge = cv2.distanceTransform((mask != chips).astype("uint8"), cv2.DIST_L2, 5) * (72 / n)
    scatter = RNG.random(mask.shape, dtype="float32")
    rim = noise(n, n / 174)
    loose = .84 * np.exp(-edge * 7.3 + rim * .58)
    mask[(edge < .61) & (edge > 0) & (scatter < loose)] = chips
    edge = cv2.distanceTransform((~grains).astype("uint8"), cv2.DIST_L2, 5) * (72 / n)
    mask[lawn & (edge < .48) & (scatter < .9 * np.exp(-edge * 4.8))] = names.index("gravel")
    lookup = np.array([list(bytes.fromhex(c[1:])) for c in colors], "float32")
    for i, name in enumerate(names):
        if name == "gravel":
            lookup[i] = .78 * (.24 * lookup[i] + .76 * lookup[i].mean())
        if name == "zipGrass":
            lookup[i] *= [.69, .75, .82]
        if name == "soft":
            lookup[i] *= [.91, .9, .85]
    weights = np.zeros((n, n, 3), "uint8")
    for i, name in enumerate(names):
        if name in ("grass", "turf", "zipGrass", "woodchips", "gravel"):
            k = 1 if name == "woodchips" else 2 if name == "gravel" else 0
            weights[:, :, k][mask == i] = 255
    # Only the material blend varies here. Edge flecks remain in the full
    # resolution colour map and the tiled aggregate carries fine detail.
    blend = cv2.GaussianBlur(weights, (3, 3), .54)
    if n > 1024:
        blend = cv2.resize(blend, (1024, 1024), interpolation=cv2.INTER_AREA)
    save("surfaces", blend, 98)
    img = lookup[mask]
    big = 5.2 * noise(n, n / 21) + 3.2 * noise(n, n / 5.5) + 3.3 * noise(n, n / 74)
    flecks = noise(n)
    medium = noise(n, 2.4)
    for i, name in enumerate(names):
        land = mask == i
        grain = 5
        change = 1
        if name in ("grass", "turf", "zipGrass"):
            grain, change = (7, .95) if name == "zipGrass" else (12, 2.14)
        if name == "woodchips":
            grain, change = 17, 1.82
        if name == "gravel":
            grain, change = 10, .66
        if name in ("path", "rubberSand", "rubberGold"):
            grain, change = 5, .73
        img[land] += (change * big[land] + grain * (flecks[land] + .37 * medium[land]))[:, None]
    yy, xx = np.indices(mask.shape, dtype="float32") * (72 / n) - 36
    # The hillside between the curving path and the climbing cage dries
    # out in the open. It is lighter and yellower than the tree belt.
    grass = np.isin(mask, [i for i, name in enumerate(names) if name in ("grass", "turf")])
    bank = np.clip(1.43 - ((xx + 3.1) / 4.5)**2 - ((yy + 18.2) / 5.82)**2, 0, 1)
    img[grass] += bank[grass, None] * [44, 31, 5]
    # Bare soil shows along the steps, near the trees and at the edges
    # of the lawn. Vary both hue and brightness, independent of lighting.
    dist = cv2.distanceTransform(grass.astype("uint8"), cv2.DIST_L2, 5) * (72 / n)
    patch = noise(n, n / 68) + .55 * rim + .28 * medium
    wear = .92 * np.exp(-dist * 3.6)
    for x, y, w, h, amount in [
            (-6.51, 5.87, 1.43, 1.52, 1.19), (-5.84, 6.07, .44, .48, .71),
            (-2.65, 13, .94, .96, 1.17), (-5.69, 16.22, .62, .75, .8),
            (11.54, 19.78, 1.1, .96, .96), (5.03, -14.21, .74, .65, .88),
            (5.8, 13.63, 2.54, .73, .58), (2.07, 10.77, .75, .82, .76)]:
        zone = (np.abs(xx - x) < 3 * w) & (np.abs(yy + y) < 3 * h)
        rad = ((xx[zone] - x) / w)**2 + ((yy[zone] + y) / h)**2
        wear[zone] += amount * np.exp(-rad)
    dry = np.clip(wear[grass] + patch[grass] * .35 - .32, 0, 1)[:, None]
    earth = [156, 131, 99] + (big[grass] * 2.7 + flecks[grass] * 29 + medium[grass] * 13)[:, None]
    img[grass] += dry * (earth - img[grass])
    # The compacted strip below the slides catches fewer pale flakes.
    bed = mask == chips
    img[bed] += (rim[bed] * 4 + medium[bed] * 5)[:, None] * [1.12, 1, .76]
    for x in (3.87, 9.76):
        track = np.maximum(0, 1 - ((xx[bed] - x) / .72)**2 - ((yy[bed] + 1.11) / 1.62)**2)
        img[bed] *= 1 - .168 * track[:, None]
    # Darker grit along the joins in the softer rubber and turf surfaces.
    soft = np.isin(mask, [i for i, name in enumerate(names) if name in ("rubberGold", "rubberSand", "soft")])
    seams = np.minimum(np.abs((.962 * xx - .274 * yy + .55) % 3.05 - 1.525),
                       np.abs((.962 * yy + .274 * xx + .36) % 6.1 - 3.05))
    img[soft] *= 1 - .163 * np.clip(1 - seams[soft] * n / 55, 0, 1)[:, None]
    # A few windblown leaves. Keep them off the boardwalk and sand.
    litter = (grass | soft | lawn) & (scatter > .994) & (patch > -.48)
    for y, x in zip(*np.where(litter)):
        a = RNG.uniform(0, np.pi)
        length = RNG.uniform(.021, .072) * n / 72
        q = (round(x + np.cos(a) * length), round(y + np.sin(a) * length))
        color = tuple(RNG.uniform(.57, 1.57) * np.array([116., 88., 52.]))
        cv2.line(img, (x, y), q, color)
    # Beyond the path edge only large colour changes are visible. Leave
    # the fine detail there to the repeating aggregate map.
    outside = np.maximum(np.abs(xx) - 24, np.abs(yy) - 31)
    mix = np.clip(outside * .34, 0, 1)[:, :, None]
    img += mix * (cv2.GaussianBlur(img, (0, 0), n / 512) - img)
    save("ground", img, 72)


if __name__ == "__main__":
    tiles()
    ground(int(sys.argv[1]) if len(sys.argv) > 1 else 2048)
