"""Bake diffuse occlusion locally, using only the generated meshes.
Usage: python bake.py <scratch-directory> [ground resolution] [ray count]
Requires Node, numpy, OpenCV and embreex. No photographs or network access.
"""
from pathlib import Path
import json
import math
import struct
import subprocess
import sys
import time
import cv2
import numpy as np
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
G = "Ground/ground"
LEAVES = {"leaves", "lime", "shrub"}
RNG = np.random.default_rng(1881)


def load(scratch, probe=False):
    command = ["node", str(ROOT / "tools" / "geometry.mjs"), str(scratch)]
    subprocess.run(command + (["--probe"] if probe else []), check=True)
    result = {}
    with (scratch / "model.bin").open("rb") as src:
        for m in json.loads((scratch / "meshes.json").read_text()):
            pos = np.fromfile(src, dtype="<f4", count=m["n"] * 3).reshape(-1, 3)
            normals = np.fromfile(src, dtype="<f4", count=m["n"] * 3).reshape(-1, 3)
            faces = np.fromfile(src, dtype="<i4", count=m["i"]).reshape(-1, 3)
            result[m["name"]] = (pos, normals, faces)
    return result


def scene(meshes, ground):
    world = EmbreeScene()
    for name, (pos, normals, indices) in meshes.items():
        material = name.split("/")[-1]
        if name == G and not ground:
            continue
        # Porous leaves and safety netting transmit some of the skylight.
        if material in LEAVES:
            indices = indices[RNG.random(len(indices)) < .102]
        elif material == "net":
            indices = indices[RNG.random(len(indices)) < .28]
        TriangleMesh(world, pos, indices)
    return world


def shade(world, p, n, rays, eps=.007):
    """Cosine-weighted hemisphere integrated with a low-discrepancy spiral."""
    origins = np.ascontiguousarray(p + eps * n, dtype="float32")
    normals = np.ascontiguousarray(n)
    a = np.full_like(normals, [1, 0, 0])
    a[np.abs(n[:, 0]) > .8] = [0, 1, 0]
    X = np.cross(normals, a)
    X /= np.maximum(1e-6, np.linalg.norm(X, axis=1))[:, None]
    Y = np.cross(normals, X)
    rotation = RNG.random(len(p), dtype="float32") * (2 * np.pi)
    total = np.zeros(len(p), dtype="float32")
    reach = 12
    for i in range(rays):
        t = (i + .5) / rays
        az = i * 2.399963 + rotation
        r, z = math.sqrt(t), math.sqrt(1 - t)
        v = X * (r * np.cos(az))[:, None] + Y * (r * np.sin(az))[:, None] + normals * z
        d = world.run(origins, v, dists=np.full(len(p), reach, dtype="float32"), query="DISTANCE")
        total += np.maximum(0, (1 - d / reach)) / (1 + .51 * d)
    return np.clip(1 - .89 * total / rays, .113, 1)


def vertex_shadows(meshes, rays):
    # Skip the ground (baked at higher spatial resolution, below). Each other
    # part has its own range so a changed vertex count can never shift a neighbour.
    world = scene(meshes, True)
    output = bytearray()
    records = {}
    for name, (p, n, faces) in meshes.items():
        if name == G:
            continue
        count = rays if name.split("/")[-1] not in LEAVES else max(8, rays // 4)
        shade_values = shade(world, p, n, count)
        records[name] = [len(output), len(p)]
        output.extend(np.round(shade_values * 255).astype("uint8").tobytes())
    header = json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode()
    (ASSETS / "shade.bin").write_bytes(struct.pack("<I", len(header)) + header + output)


def ground_samples(mesh, size):
    """Sample the actual indexed surface, including coalesced flat areas."""
    xyz, normals, faces = mesh
    terrain = EmbreeScene()
    TriangleMesh(terrain, xyz, faces)
    extent = np.max(xyz[:, 0])
    height = np.max(xyz[:, 2]) + 1
    coords = ((np.arange(size, dtype="float32") + .5) * (2 / size) - 1) * extent
    # Cast at texel centres with the upper edge corresponding to +Y. A
    # missing sample indicates a crack in the terrain, not an AO fallback.
    for j in range(0, size, 96):
        x, y = np.meshgrid(coords, coords[::-1][j:j+96])
        p = np.stack([x, y, np.full_like(x, height)], axis=2).reshape(-1, 3)
        hit = terrain.run(p, np.full_like(p, [0, 0, -1]), output=True)
        if np.any(hit["primID"] < 0):
            raise ValueError(f"Ground does not cover all texels at row {j}")
        p[:, 2] -= hit["tfar"]
        u, v = hit["u"], hit["v"]
        weights = np.stack([1 - u - v, u, v], axis=1)
        normal = np.einsum("ijk,ij->ik", normals[faces[hit["primID"]]], weights)
        normal /= np.linalg.norm(normal, axis=1, keepdims=True)
        yield j, p, normal


def ground_shadows(meshes, size, rays):
    world = scene(meshes, False)
    data = np.empty((size, size), dtype="float32")
    for j, p, normal in ground_samples(meshes[G], size):
        data[j:j+96] = shade(world, p, normal, rays, .004).reshape(-1, size)
        if j % 480 == 0:
            print("ground", j, "/", size, flush=True)
    soft = cv2.GaussianBlur(data, (0, 0), 1.27)
    light = np.clip(.45 * data + .55 * soft, 0, 1)
    cv2.imwrite(str(ASSETS / "ground-ao.webp"), np.round(light * 255).astype("uint8"), [cv2.IMWRITE_WEBP_QUALITY, 92])


if __name__ == "__main__":
    scratch = Path(sys.argv[1]).resolve()
    resolution = int(sys.argv[2]) if len(sys.argv) > 2 else 1536
    rays = int(sys.argv[3]) if len(sys.argv) > 3 else 80
    t0 = time.monotonic()
    m = load(scratch)
    print("meshes", len(m), "rays", rays, flush=True)
    vertex_shadows(m, rays)
    print("vertices", time.monotonic() - t0, flush=True)
    ground_shadows(m, resolution, rays)
    print("seconds", time.monotonic() - t0, flush=True)
