"""Small-scale finishes for the sand beds, wash wall and curved seating."""
import cv2
import numpy as np

from textures import noise, save

rng = np.random.default_rng(946)
n = 768
v, u = np.mgrid[:n, :n].astype("float32") / n
# Sand has sharp, isolated dark grains amongst faint broader variations.
grit = 224 + 18 * noise(n) + 9 * noise(n, 6) + 5 * noise(n, 78)
for _ in range(1240):
    x, y = rng.integers(0, n, 2)
    size = rng.uniform(.51, 2.87)
    cv2.ellipse(grit, (x, y), (round(size), round(size * .54)), rng.integers(0, 179).item(),
                0, 360, rng.uniform(74, 184), -1)
save("sand", grit, 91)

# Small square tiles on the wash wall follow two coloured wave bands.
phase = np.floor(54 * u) / 54 * np.pi * 2
t = np.floor(v * 54) / 54 + .082 * np.sin(phase * 2) + .046 * np.cos(phase)
base = np.array([228, 211, 179])
aqua = np.array([171, 190, 194])
ivory = np.array([238, 229, 205])
tiles = np.where((t > .63)[:, :, None], ivory, np.where((t > .36)[:, :, None], aqua, base))
tiles = tiles.astype("float32")
tiles += cv2.resize(rng.standard_normal((54, 54)), (n, n), interpolation=cv2.INTER_NEAREST)[:, :, None] * 9
tiles[(v * 54 % 1 < .072) | (u * 54 % 1 < .072)] *= .72
save("porcelain", tiles, 94)

# Repeating field of uneven round pieces, recessed grout and bevel highlights.
tile = np.full((n, n, 3), [221, 195, 155], "float32")
for y in range(32):
    for x in range(28):
        cx = (x + .5 * (y % 2)) / 28 * n + rng.uniform(-1.67, 1.67)
        cy = y / 32 * n + rng.uniform(-1.41, 1.41)
        radius = rng.uniform(10, 13.6)
        color = np.array([150, 88, 58]) * rng.uniform(.73, 1.37)
        color[0] += rng.uniform(-8, 13)
        for dx in (0, n, -n):
            for dy in (0, n, -n):
                p = (round(cx + dx), round(cy + dy))
                if min(p) < -15 or max(p) >= n + 15:
                    continue
                for a, r, val in ((0, 1.02, .55), (-1, .94, 1.19), (1, .83, 1.0)):
                    cv2.circle(tile, (p[0], p[1] + a), round(radius * r), tuple(color * val), -1)
save("round-tile", tile + 6 * noise(n)[:, :, None], 90)

# Light square pavers with dark joints on the railway-themed path.
paver = 231 + 8 * noise(n) + 4 * noise(n, 5)
paver += cv2.resize(rng.standard_normal((11, 11)), (n, n), interpolation=cv2.INTER_NEAREST) * 9
paver[(v * 11 % 1 < .045) | (u * 11 % 1 < .045)] *= .726
save("pavers", paver, 89)
