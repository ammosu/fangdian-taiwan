"""Pack procedural WebGL textures into ordinary GLB-compatible PNG and JPEG.
Called by export.mjs. Only writes to the supplied scratch directory.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

ASSETS = Path(__file__).resolve().parents[1] / "assets"
MANIFEST = json.loads((ASSETS / "scene.json").read_text(encoding="utf-8"))


def ground(path, size):
    # Compose the packed grass, wood chip and gravel shader into one albedo
    # map. Use rows to avoid several full-size floating point intermediates.
    rgb = cv2.imread(str(path))
    weights = cv2.imread(str(ASSETS / "surfaces.webp"))
    grains = cv2.imread(str(ASSETS / "aggregate.webp"))
    shadow = cv2.imread(str(ASSETS / "ground-ao.webp"), cv2.IMREAD_GRAYSCALE)
    tile = max(16, round(size / 36))
    grains = cv2.resize(grains, (tile, tile), interpolation=cv2.INTER_AREA)
    # Images are decoded BGR, the reverse of shader channel order.
    strength = np.array(MANIFEST["aggregate"]["strength"][::-1], dtype="float32")
    slab = MANIFEST["aggregate"]["slab"]
    canvas = np.empty((size, size, 3), dtype="uint8")
    coords = (np.arange(size, dtype="float32") + .5) / size
    for start in range(0, size, 96):
        x, y = np.meshgrid(coords, coords[start:start + 96])

        def sample(data, repeat=1):
            return cv2.remap(data, x * (data.shape[1] * repeat) - .5,
                             y * (data.shape[0] * repeat) - .5, cv2.INTER_LINEAR,
                             borderMode=cv2.BORDER_WRAP).astype("float32") / 255

        albedo = sample(rgb)
        w = sample(weights)
        g = sample(grains, 36) - .5
        detail = (w * g * strength).sum(axis=2)
        detail += np.maximum(0, 1 - w.sum(axis=2)) * g.sum(axis=2) * slab
        light = np.maximum(.21, 1 + detail) * (.31 + .69 * sample(shadow))
        linear = np.where(albedo <= .04045, albedo / 12.92, ((albedo + .055) / 1.055)**2.4)
        linear *= light[:, :, None]
        srgb = np.where(linear <= .0031308, 12.92 * linear, 1.055 * linear**(1 / 2.4) - .055)
        canvas[start:start + 96] = np.clip(srgb * 255 + .5, 0, 255).astype("uint8")
    return canvas


def prepare(scratch, size):
    scratch.mkdir(parents=True, exist_ok=True)
    source = MANIFEST["mats"]
    files = {}
    for material in source.values():
        texture = material.get("tex", {}).get("f")
        if not texture or texture in files:
            continue
        path = ASSETS / texture
        image = ground(path, size) if path.stem == "ground" else cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
        if image.shape[2] == 4:
            out = scratch / (path.stem + ".png")
            ok = cv2.imwrite(str(out), image, [cv2.IMWRITE_PNG_COMPRESSION, 6])
        else:
            out = scratch / (path.stem + ".jpg")
            ok = cv2.imwrite(str(out), image, [cv2.IMWRITE_JPEG_QUALITY, 92])
        if not ok:
            raise OSError(out)
        files[texture] = out.name
    (scratch / "portable.json").write_text(json.dumps(files))


if __name__ == "__main__":
    prepare(Path(sys.argv[1]).resolve(), int(sys.argv[2]))
