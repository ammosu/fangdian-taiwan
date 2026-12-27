"""Fine-scale ground detail packed into RGB. One channel per surface type."""
import math
import numpy as np
import cv2
from textures import save, noise

rng = np.random.default_rng(2154)


def unit(a, contrast):
    a = (a - a.mean()) / a.std()
    return np.clip(128 + contrast * a, 14, 249)


def looped(n, image):
    # Blend alternate crops near the tile seams without stretching the aggregate.
    length = image.shape[0] - n
    a = image.astype("float32")
    f = np.linspace(0, 1, length)
    a[:length] = f[:, None] * a[:length] + (1 - f[:, None]) * a[n:]
    a[:, :length] = f * a[:, :length] + (1 - f) * a[:, n:]
    return a[:n, :n]


def gravel(n=768):
    m = n + 64
    surface = np.full((m, m), 57., dtype="float32")
    for j in range(17500):
        x, y = rng.integers(0, m, 2)
        if j < 10000:
            w, h = rng.integers(4, 9, 2)
        else:
            w, h = rng.integers(1, 5, 2)
        v = int(rng.choice([71, 92, 128, 138, 157, 179, 204, 208]))
        a = int(rng.integers(0, 180))
        cv2.ellipse(surface, (x+1, y+1), (w + 1, h + 1), a, 0, 360, max(21, v * .41), -1)
        cv2.ellipse(surface, (x, y), (w, h), a, 0, 360, v, -1)
        cv2.ellipse(surface, (x-1, y-1), (max(1, w-2), max(1, h-2)), a, 0, 360, v * 1.13, -1)
    return unit(looped(n, surface) + noise(n) * 12, 56)


def chips(n=768):
    m = n + 64
    surface = np.full((m, m), 52., dtype="float32")
    for _ in range(20400):
        x, y = rng.integers(0, m, 2)
        a = rng.random() * 2 * math.pi
        dx, dy = int(math.cos(a) * rng.uniform(5, 20)), int(math.sin(a) * rng.uniform(5, 20))
        w = int(rng.integers(2, 8))
        v = rng.uniform(62, 212)
        cv2.line(surface, (x, y + 2), (x + dx, y + dy + 2), v * .42, w + 1)
        cv2.line(surface, (x, y), (x + dx, y + dy), v, w)
        cv2.line(surface, (x, y - 1), (x + dx, y + dy - 1), v * 1.15, 1)
    return unit(looped(n, surface) + noise(n) * 9, 49)


def lawn(n=768):
    m = n + 64
    surface = 93 + rng.standard_normal((m, m), dtype="float32") * 14
    for _ in range(58800):
        x, y = rng.integers(0, m, 2)
        a = rng.uniform(-1.51, 1.51) + math.sin(x * .061)
        d = rng.uniform(3, 21)
        dx, dy = int(math.sin(a) * d), -int(math.cos(a) * d)
        v = rng.uniform(69, 197)
        cv2.line(surface, (x, y), (x + dx, y + dy), v, 2)
        cv2.line(surface, (x + dx // 2, y + dy // 2), (x + dx, y + dy), v * 1.21, 1)
    return unit(looped(n, surface) + noise(n, 4, 9) * 13, 38)


if __name__ == "__main__":
    save("aggregate", np.stack([lawn(), chips(), gravel()], axis=2), 94)
