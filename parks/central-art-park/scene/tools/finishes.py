"""Small-scale finishes for the sand beds, wash wall and curved seating."""
import cv2
import numpy as np

from textures import PLAN, noise, save, smooth

rng = np.random.default_rng(946)
n = 768
v, u = np.mgrid[:n, :n].astype("float32") / n
# Sand has sharp, isolated dark grains amongst faint broader variations.
grit = 222 + 23 * noise(n) + 13 * noise(n, 6) + 14 * noise(n, 78)
for _ in range(1240):
    x, y = rng.integers(0, n, 2)
    size = rng.uniform(.51, 2.77)
    cv2.ellipse(grit, (x, y), (round(size), round(size * .54)), rng.integers(0, 179).item(),
                0, 360, rng.uniform(86, 176), -1)
save("sand", grit, 73)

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
save("porcelain", tiles, 83)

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
save("round-tile", tile + 6 * noise(n)[:, :, None], 82)

# Light square pavers with dark joints on the railway-themed path.
paver = 231 + 8 * noise(n) + 4 * noise(n, 5)
paver += cv2.resize(rng.standard_normal((11, 11)), (n, n), interpolation=cv2.INTER_NEAREST) * 9
paver[(v * 11 % 1 < .045) | (u * 11 % 1 < .045)] *= .726
save("pavers", paver, 68)

# One small sheet for the distant windows. The frames, sill shadows,
# lowered blinds and reflections vary independently of the wall tint.
S = 48
y, x = np.mgrid[:S, :S].astype("float32") / S
windows = np.empty((S * 8, S * 8, 3), "float32")
for i in range(8):
    for j in range(8):
        value = rng.uniform(176, 239) + y * 13 - 51 * np.exp(-y * 14)
        value += 21 * np.sin(3 * x + y * 4 + rng.random() * 6)
        glass = value[:, :, None] * np.array([.94, .99, 1.04])
        if rng.random() < .47:
            stop = rng.integers(6, 45)
            glass[:stop] = np.array([249, 237, 211]) * (1 - (y[:stop, :, None] * 13 % 1) * .16)
        glass[:, 23:25] *= .63
        glass[:, 0:2] *= .37
        glass[:, -2:] *= .73
        glass[[0, 1, 11, 45]] *= .42
        glass[46:48] = [255, 252, 239]
        windows[i*S:(i+1)*S, j*S:(j+1)*S] = glass
save("glazing", windows, 85)

# The slide is unwrapped from the inside of the mouth, across the shallow
# channel, around the quarter-round fold and down the front face. The
# polished strip gradually narrows and breaks up at the end of the run.
u = np.arange(384, dtype="float32")[None, :] / 384.
v = 1 - np.arange(768, dtype="float32")[:, None] / 768.
def streak(x, y):
    return noise(768, x, y)[:, :384]

coarse = streak(15, 74)
swirl = streak(3, 37)
fine = streak(1, 16)
metal = 243 + streak(1, 1) * 8 + coarse * 5 + swirl * 6 + fine * 4
strip = np.abs(u - .5) + swirl * .009 + .014 * coarse
spread = .206 - .068 * np.sin(v * 4.6) ** 2
rub = np.clip((spread - strip) * 28, 0, 1)
metal -= rub * np.interp(v, [0, .23, .41, .59, .72, .81, .834], [105, 96, 53, 22, 46, 24, 0])
metal += 21 * np.exp(-((v - .817) / .01) ** 2)
metal -= np.clip((v - .94) * 18, 0, 1) * (24 + 17 * coarse)
warm = np.clip((strip - .14) * 5, 0, 1)
stain = np.exp(-((u - .152) / .037) ** 2) + .74 * np.exp(-((u - .779) / .034) ** 2)
rust = stain * np.clip(1.16 + .44 * swirl + .47 * fine, 0, 2) * np.clip((v - .823) * 38, 0, 1)
out = metal[:, :, None] + warm[:, :, None] * [5, .5, -9] + rub[:, :, None] * [-13, -5, 3]
save("runout", out - rust[:, :, None] * [17, 32, 43], 78)

# Reuse the site's own schematic for the inclined wooden panels. There
# are no copied placards, guessed instructions or street names.
panel = np.full((256, 384, 3), [246, 242, 221], "uint8")
chart = np.full_like(panel, [157, 180, 113])
for patch in PLAN["surfaces"]:
    points = smooth(patch["points"]) * [10, -10] + [192, 128]
    rgb = tuple(bytes.fromhex(patch["color"][1:]))
    cv2.fillPoly(chart, [np.rint(points).astype("int32")], rgb, cv2.LINE_AA)
for x, y in PLAN["posts"]:
    cv2.circle(chart, (round(192 + 10 * x), round(128 - 10 * y)), 2, (28, 92, 133), -1, cv2.LINE_AA)
panel[13:243, 32:352] = chart[13:243, 32:352]
cv2.rectangle(panel, (31, 12), (352, 243), (73, 103, 119), 2)
cv2.line(panel, (11, 14), (11, 240), (80, 134, 158), 6)
for y, color in [(17, (70, 115, 140)), (41, (228, 181, 72)), (65, (121, 153, 102))]:
    cv2.circle(panel, (368, y), 5, color, -1, cv2.LINE_AA)
save("plan", panel, 93)

# Streaked concrete and a few exposed pieces of aggregate. Keep the broad
# mottling seamless on curbs and on the longer walls under the viaduct.
N = 384
cast = 223 + 9 * noise(N, 55) + 7 * noise(N, 9, 42) + 12 * noise(N)
cast -= 26 * np.clip(noise(N, 22) + noise(N, 5, 31) * .47 - .88, 0, 1)
for _ in range(492):
    p = tuple(rng.integers(0, N, 2))
    cv2.ellipse(cast, p, (int(rng.integers(1, 4)), 1), int(rng.integers(0, 180)), 0, 360,
                rng.uniform(133, 198), -1)
cast = cv2.GaussianBlur(cast, (3, 3), .48)
save("cast", cast, 78)

# The seating has grey worn edges along the grain and patches where the
# varnish has been rubbed away. The boardwalk keeps its lighter finish.
fibre = noise(N, 85, 2) * 19 + noise(N, 26, 1) * 12
grain = 181 + fibre + noise(N) * 11 + noise(N, 50) * 12
wear = np.clip(noise(N, 29, 9) + .62 * noise(N, 9, 4) + fibre * .016 - .74, 0, 1)
timber = grain[:, :, None] + wear[:, :, None] * [47, 62, 86]
save("timber", timber, 82)
