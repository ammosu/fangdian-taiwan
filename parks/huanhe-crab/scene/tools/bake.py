"""Blender side of tools/light.py: one Cycles bake per group of lamps.
blender -b --factory-startup --python bake.py -- work_dir assets_dir samples"""
import bpy, json, struct, sys, time, math
from pathlib import Path
import numpy as np
from mathutils import Vector
work, assets, samples = Path(sys.argv[-3]), Path(sys.argv[-2]), int(sys.argv[-1])
raw = (work / "park.bin").read_bytes(); n = struct.unpack("<I", raw[:4])[0]; info = json.loads(raw[4:4 + n]); base = 4 + n
get = lambda e, t: np.frombuffer(raw, t, e[1], base + e[0])
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene; scene.render.engine = "CYCLES"; prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("HIP", "OPTIX", "CUDA", "ONEAPI", "METAL"):
    try: prefs.compute_device_type = kind
    except TypeError: continue
    prefs.get_devices(); cards = [d for d in prefs.devices if d.type == kind]
    if cards:
        best = next((d for d in cards if "9070" in d.name), cards[0])
        for d in prefs.devices: d.use = d == best
        scene.cycles.device = "GPU"; print("device", kind); break
linear = lambda h: [((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92 for v in bytes.fromhex(h[1:])]
def material(name, m):
    mat = bpy.data.materials.new(name); mat.use_nodes = True; t = mat.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial"); d = t.nodes.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (*linear(m["color"]), 1)
    end = d.outputs[0]
    if name == "ground":
        i = t.nodes.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(str(work / "floor.png")); u = t.nodes.new("ShaderNodeUVMap"); u.uv_map = "plan"; t.links.new(u.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], d.inputs[0])
        target = t.nodes.new("ShaderNodeTexImage"); target.image = bpy.data.images["bake"]; t.nodes.active = target; v = t.nodes.new("ShaderNodeUVMap"); v.uv_map = "plan"; t.links.new(v.outputs[0], target.inputs[0])
    if m.get("cutoff"):  # coverage as a plain fraction: samples at card corners would otherwise fall in the holes
        clear = t.nodes.new("ShaderNodeBsdfTransparent"); x = t.nodes.new("ShaderNodeMixShader"); x.inputs[0].default_value = .83 if name == "roof" else .5; t.links.new(clear.outputs[0], x.inputs[1])
        if name in ("leaves", "shrub"):  # some light passes through thin leaves
            tr = t.nodes.new("ShaderNodeBsdfTranslucent"); tr.inputs[0].default_value = (*linear(m["color"]), 1); y = t.nodes.new("ShaderNodeMixShader"); y.inputs[0].default_value = .35; t.links.new(d.outputs[0], y.inputs[1]); t.links.new(tr.outputs[0], y.inputs[2]); end = y.outputs[0]
        t.links.new(end, x.inputs[2]); end = x.outputs[0]
    t.links.new(end, out.inputs[0]); return mat
x0, y0, x1, y1 = info["extent"]; W = 2048; H = round(W * (y1 - y0) / (x1 - x0))
bpy.data.images.new("bake", W, H, float_buffer=True, alpha=False)
mats = {k: material(k, m) for k, m in info["mats"].items() if "glow" not in m}
def build(name, parts):
    P, N, U, F, M, off, slots = [], [], [], [], [], 0, []
    for p in parts:
        pos = get(p["position"], "f4").reshape(-1, 3); f = get(p["index"], "u4").reshape(-1, 3)
        if p["material"] not in slots: slots.append(p["material"])
        P.append(pos); N.append(get(p["normal"], "f4").reshape(-1, 3)); U.append(get(p["uv"], "f4").reshape(-1, 2) / info["mats"][p["material"]].get("tex", {}).get("repeat", 1)); F.append(f + off); M.append(np.full(len(f), slots.index(p["material"]))); off += len(pos)
    P, N, U, F, M = map(np.concatenate, (P, N, U, F, M)); mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(P)); mesh.vertices.foreach_set("co", P.ravel()); mesh.loops.add(F.size); mesh.loops.foreach_set("vertex_index", F.ravel().astype("i4")); mesh.polygons.add(len(F)); mesh.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype="i4"))
    for s in slots: mesh.materials.append(mats[s])
    mesh.polygons.foreach_set("material_index", M.astype("i4")); mesh.update(calc_edges=True)
    uv = mesh.uv_layers.new(name="plan"); uv.data.foreach_set("uv", U[F.ravel()].astype("f4").ravel())
    mesh.normals_split_custom_set_from_vertices(N.tolist()); o = bpy.data.objects.new(name, mesh); scene.collection.objects.link(o); print(name, len(P), len(mesh.polygons), len(F)); return o
baked = [p for p in info["parts"] if p["material"] != "ground" and "glow" not in info["mats"][p["material"]] and p["material"] not in ("decal", "lampHead")]
hidden = [p for p in info["parts"] if p["material"] in ("decal", "lampHead")]
solid = build("solid", baked); ground = build("ground", [p for p in info["parts"] if p["material"] == "ground"]); print_ = build("printed", hidden)
for a in ("visible_diffuse", "visible_shadow", "visible_glossy", "visible_transmission"): setattr(print_, a, False)
# Lamps, one group each.
groups = {}
def lamp(group, kind, p, energy, color=(1, 1, 1), aim=None, size=.3):
    l = bpy.data.lights.new(group, kind); l.energy = energy; l.color = color
    if kind == "AREA": l.shape = "RECTANGLE"; l.size = .75; l.size_y = .3
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new(group, l); o.location = p; scene.collection.objects.link(o)
    if aim: o.rotation_euler = (Vector(aim) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    groups.setdefault(group, []).append(o)
for l in info["floodlights"]:
    p = Vector((*l["at"], l["h"] + .05)); d = Vector((0 - p.x, -7 - p.y, 0)).normalized(); q = p + d * .35
    lamp(l["id"], "AREA", q, 1000, (.93, .97, 1), q + d + Vector((0, 0, -.62))); lamp(l["id"], "POINT", p + d * .3, 300, (.93, .97, 1), size=.16)
for x, y in info["lanterns"]: lamp("lanterns", "POINT", (x, y, 3.08), 100, (1, .56, .22), size=.14)
world = bpy.data.worlds.new("sky"); scene.world = world; world.use_nodes = True; bg = next(k for k in world.node_tree.nodes if k.type == "BACKGROUND"); bg.inputs[0].default_value = (.95, .82, 1, 1)
groups["sky"] = []
scene.cycles.samples = samples; scene.cycles.max_bounces = 5; scene.cycles.diffuse_bounces = 4; scene.cycles.transparent_max_bounces = 24; scene.cycles.use_denoising = False
b = scene.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 3
result = {}
for g in groups:
    t = time.time(); bg.inputs[1].default_value = 1 if g == "sky" else 0
    for k, objs in groups.items():
        for o in objs: o.hide_render = k != g
    for o, target in ((solid, "VERTEX_COLORS"), (print_, "VERTEX_COLORS"), (ground, "IMAGE_TEXTURES")):
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        if target == "VERTEX_COLORS":
            a = o.data.color_attributes.new("lit", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = a
        bpy.ops.object.bake(type="DIFFUSE", target=target)
        if target == "VERTEX_COLORS":
            a = o.data.color_attributes["lit"]; v = np.empty(len(a.data) * 4, "f4"); a.data.foreach_get("color", v); result[o.name + "/" + g] = v.reshape(-1, 4)[:, :3].astype("f2"); o.data.color_attributes.remove(a)
        else:
            v = np.empty(W * H * 4, "f4"); bpy.data.images["bake"].pixels.foreach_get(v); result["ground/" + g] = v.reshape(H, W, 4)[::-1, :, :3].astype("f2")
    print("group", g, round(time.time() - t, 1), "s", flush=True)
lp = np.empty(len(solid.data.loops), "i4"); solid.data.loops.foreach_get("vertex_index", lp)
np.savez(work / "baked.npz", faces=lp.reshape(-1, 3), solid_parts=json.dumps([[p["name"] + "/" + p["material"], p["position"][1] // 3] for p in baked]), printed_parts=json.dumps([[p["name"] + "/" + p["material"], p["position"][1] // 3] for p in hidden]), **result)
