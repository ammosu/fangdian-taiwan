"""Bake and pack the night lighting.
python tools/light.py work_dir --blender path/to/blender [--samples 512]   full bake
python tools/light.py work_dir                                              rebalance the lamps only"""
import argparse, json, struct, subprocess
from pathlib import Path
import cv2
import numpy as np
SCENE = Path(__file__).resolve().parents[1]; A = SCENE / "assets"
a = argparse.ArgumentParser(); a.add_argument("work", type=Path); a.add_argument("--blender"); a.add_argument("--samples", default="512"); a = a.parse_args(); a.work.mkdir(parents=True, exist_ok=True); work = a.work.resolve()
if a.blender:
    subprocess.run(["node", str(SCENE / "tools/export.mjs"), str(work / "park.bin")], check=True)
    raw = (work / "park.bin").read_bytes(); x0, y0, x1, y1 = json.loads(raw[4:4 + struct.unpack("<I", raw[:4])[0]])["extent"]
    k = 30; im = np.zeros((int((y1 - y0) * k), int((x1 - x0) * k), 3), "uint8"); im[:] = (58, 122, 95)  # rough floor colours for bounce light
    for s in json.loads((SCENE.parent / "plan.json").read_text("utf8"))["surfaces"][:5]:
        c = s["color"]; cv2.fillPoly(im, [np.int32([[(x - x0) * k, (y1 - y) * k] for x, y in s["points"]])], tuple(int(c[i:i + 2], 16) for i in (5, 3, 1)))
    cv2.imwrite(str(work / "floor.png"), im)
    subprocess.run([a.blender, "-b", "--factory-startup", "--python", str(SCENE / "tools/bake.py"), "--", str(work), str(A), a.samples], check=True)
mix = json.loads((SCENE / "tools/lamps.json").read_text("utf8")); z = np.load(work / "baked.npz")
total = lambda o: sum(z[o + "/" + g].astype("f4") * np.float32(w) for g, w in mix["groups"].items())
peak = mix["peak"]; code = lambda v: (np.sqrt(np.clip(v / peak, 0, 1)) * 255 + .5).astype("uint8")
def clear_seams(v, faces):
    """Vertices hidden inside a rail or a flange are black and would smear
    across the visible surface. Lift those far darker than their neighbours."""
    e = np.unique(np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), 1), axis=0); a, b = np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]]
    for _ in range(6):
        l = v.mean(1); better = l[b] > 1.6 * l[a] + .01; w = np.bincount(a[better], minlength=len(v)).astype("f4"); m = np.stack([np.bincount(a[better], v[b[better], c], len(v)) for c in range(3)], 1) / np.maximum(w, 1)[:, None]
        deg = np.bincount(a, minlength=len(v)); fix = w >= np.maximum(1, .34 * deg); v = np.where(fix[:, None], .3 * v + .7 * m * .92, v)
    return v
records, blobs, at = {}, [], 0
for o in ("solid", "printed"):
    v = total(o); v = code(clear_seams(v, z["faces"]) if o == "solid" else v); i = 0
    for name, n in json.loads(str(z[o + "_parts"])): records[name] = [at, n]; blobs.append(v[i:i + n].tobytes()); i += n; at += 3 * n
head = json.dumps({"peak": peak, "records": records}, separators=(",", ":")).encode(); (A / "light.bin").write_bytes(struct.pack("<I", len(head)) + head + b"".join(blobs))
g = np.sqrt(np.clip(total("ground") / peak, 0, 1)); g = cv2.bilateralFilter(g.astype("f4"), 7, .03, 2.2)
cv2.imwrite(str(A / "ground-light.webp"), (g[:, :, ::-1] * 255 + .5).astype("uint8"), [cv2.IMWRITE_WEBP_QUALITY, 84])
print("peak", peak, "clipped", float((total("solid").max(1) > peak).mean()), "bytes", (A / "light.bin").stat().st_size, (A / "ground-light.webp").stat().st_size)
