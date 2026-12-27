"""Trace a local reflection probe against the model, not the source videos.
Usage: python probe.py <scratch-directory>
"""
from pathlib import Path
import json
import sys

import cv2
import numpy as np
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

from bake import ASSETS, load


def load_surfaces(directory):
    materials = json.loads((ASSETS / "scene.json").read_text())["mats"]
    surfaces, textures = [], {}
    world = EmbreeScene()
    model = load(directory, probe=True)
    with (directory / "probe.bin").open("rb") as data:
        for name, (p, normals, faces) in model.items():
            uv = np.fromfile(data, dtype="<f4", count=len(p) * 2).reshape(-1, 2)
            color = np.fromfile(data, dtype="<f4", count=len(p))
            mat = materials[name.split("/")[-1]]
            tex = mat.get("tex", {})
            file = tex.get("f")
            if file and file not in textures:
                textures[file] = cv2.imread(str(ASSETS / file), cv2.IMREAD_UNCHANGED)
            tint = np.array(list(bytes.fromhex(mat["color"][1:]))[::-1], dtype="float32")
            uv /= tex.get("repeat", 1)
            surfaces.append((faces, uv, color, tint, textures.get(file)))
            TriangleMesh(world, p, faces)
    return world, model, surfaces


def trace(directory, width=768):
    world, model, surfaces = load_surfaces(directory)
    height = width // 2
    v, u = np.mgrid[:height, :width].reshape(2, -1).astype("float32")
    yaw = ((u + .5) / width - .5) * (2 * np.pi)
    pitch = (.5 - (v + .5) / height) * np.pi
    rays = np.column_stack([np.cos(yaw) * np.cos(pitch), -np.sin(yaw) * np.cos(pitch), np.sin(pitch)])
    sky = cv2.imread(str(ASSETS / "daylight.webp"))
    image = cv2.resize(sky, (width, height), interpolation=cv2.INTER_AREA).reshape(-1, 3).astype("float32")
    origins = np.full_like(rays, [5.5, 3.36, 2.04])
    sun = np.array([.324, -.46, .829])
    remaining = np.arange(len(rays))
    # Follow rays through the holes in nets, canopies and leaf sprays.
    for _ in range(8):
        hit = world.run(origins[remaining], rays[remaining], output=True)
        again = []
        for key in np.unique(hit["geomID"]):
            if key < 0:
                continue
            i = np.where(hit["geomID"] == key)[0]
            pixels = remaining[i]
            faces, uv, color, tint, texture = surfaces[key]
            triangle = faces[hit["primID"][i]]
            x, y = hit["u"][i], hit["v"][i]
            w = np.column_stack([1 - x - y, x, y])
            albedo = tint * np.sqrt(np.maximum(.01, (color[triangle] * w).sum(axis=1)))[:, None]
            if texture is not None:
                st = (uv[triangle] * w[:, :, None]).sum(axis=1)
                tx = (st[:, 0] * texture.shape[1]).astype(int) % texture.shape[1]
                ty = ((1 - st[:, 1]) * texture.shape[0]).astype(int) % texture.shape[0]
                sample = texture[ty, tx]
                if texture.shape[2] == 4:
                    again.extend(i[sample[:, 3] < 96])
                albedo *= sample[:, :3] / 255
            n = hit["Ng"][i]
            n /= np.maximum(1e-6, np.linalg.norm(n, axis=1))[:, None]
            n[(n * rays[pixels]).sum(axis=1) > 0] *= -1
            diffuse = .65 + .09 * n[:, 2] + .24 * np.maximum(n @ sun, 0)
            image[pixels] = albedo * diffuse[:, None]
        if not again:
            break
        remaining = remaining[again]
        image[remaining] = sky[0, 0]
        origins[remaining] += rays[remaining] * (hit["tfar"][again, None] + .002)
    image = cv2.GaussianBlur(image.reshape(height, width, 3), (0, 0), 1.24)
    cv2.imwrite(str(ASSETS / "reflection.webp"), np.clip(image, 0, 255).astype("uint8"),
                [cv2.IMWRITE_WEBP_QUALITY, 86])


if __name__ == "__main__":
    trace(Path(sys.argv[1]).resolve())
