"""Procedural overcast sky and low-frequency environment for the slide finish."""
import cv2
import numpy as np
from textures import save, noise

n = 1536
# A horizontally periodic cloud layer covering the upper hemisphere.
y, x = np.mgrid[:n // 2, :n].astype("float32")
altitude = (.5 - y / (n // 2)) * np.pi
a = x / n * 2 * np.pi
elevation = np.sin(altitude)
layer = np.zeros_like(x)
for i, w in enumerate([1, .62, .37, .24, .14, .081]):
    light = noise(n, 236 / 2**i, 129 / 2**i)
    u = (n * .5 + np.cos(a) * np.cos(altitude) * .48 * n)
    v = (n * .5 + np.sin(a) * np.cos(altitude) * .48 * n)
    layer += cv2.remap(light, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) * w

def blend(a, b, t):
    return np.array(a) + (np.array(b) - np.array(a)) * np.clip(t[:, :, None], 0, 1)

cloud = blend((235, 237, 235), (148, 180, 201), np.power(np.maximum(elevation, 0), .65))
cloud += np.clip(layer[:, :, None] * 14.3, -26, 37) * np.power(np.maximum(elevation[:, :, None], 0), .48)
cloud += 22 * np.cos(a[:, :, None] - 3.61) ** 8 * np.maximum(elevation[:, :, None], 0)
ground = blend((178, 182, 161), (111, 97, 81), -elevation * 1.3)
save("daylight", np.where((elevation >= 0)[:, :, None], cloud, ground), 91)
