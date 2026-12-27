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
# Project the view onto a horizontal cloud deck. A small height bias
# keeps the sample footprint finite at the horizon. The periodic noise
# is sampled in world space, so the sides and the zenith meet cleanly.
up = np.maximum(elevation, 0)
radius = .39 * n * np.cos(altitude) / (.25 + 1.32 * up)
u = n * .5 + np.cos(a) * radius
v = n * .5 + np.sin(a) * radius
layer = np.zeros_like(x)
for i, w in enumerate([1, .59, .34, .19, .102, .052]):
    light = noise(n, 227 / 2**i, 164 / 2**i)
    layer += cv2.remap(light, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) * w

def blend(a, b, t):
    return np.array(a) + (np.array(b) - np.array(a)) * np.clip(t[:, :, None], 0, 1)

cloud = blend((232, 232, 234), (167, 190, 208), up ** .64)
cloud += np.clip(layer[:, :, None] * 10.1, -17, 24) * np.minimum(1, up[:, :, None] * 3.04)
# The brighter patch follows the diffused sun used for the shadow map.
sun = .56 * np.cos(altitude) * np.cos(a - 4.096) + .829 * up
cloud += 29 * np.maximum(sun[:, :, None], 0) ** 9
ground = blend((178, 182, 161), (111, 97, 81), -elevation * 1.3)
save("daylight", np.where((elevation >= 0)[:, :, None], cloud, ground), 91)
