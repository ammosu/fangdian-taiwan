# blender -b --factory-startup --python blender/build.py   -> out/dahan_bridge.blend
import bpy, sys, os, math, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import lib, mats, layout
import materials
materials.make(ROOT)
import equip, around
equip.build(); around.build()
TEX = json.load(open(ROOT + '/data/textures.json')) if os.path.exists(ROOT + '/data/textures.json') else {}
import math
from mathutils import Vector
def boxmap(o):
    """metre-scaled box projection for tiled materials"""
    me = o.data; l = me.uv_layers.new(name='UVMap'); M = o.matrix_world; R = M.to_3x3(); vs = [M @ v.co for v in me.vertices]
    wood = o['mat'] == 'wood'; ex = [max(v[i] for v in vs) - min(v[i] for v in vs) for i in (0, 1)]
    from layout import U, N
    for p in me.polygons:
        n = R @ p.normal; a = abs(n.x * U[0] + n.y * U[1]); b = abs(n.x * N[0] + n.y * N[1])
        for i in p.loop_indices:
            v = vs[me.loops[i].vertex_index]; s = v.x * U[0] + v.y * U[1]; t = v.x * N[0] + v.y * N[1]
            if wood: l.data[i].uv = ((s if ex[0] > ex[1] else t) + hash(o.name) % 97 * .13, (t if ex[0] > ex[1] else s) + v.z)
            else: l.data[i].uv = (s, t) if abs(n.z) > max(a, b) else (t, v.z) if a > b else (s, v.z)
for o in lib.OBJS:
    t = TEX.get(o['mat']) or TEX.get(materials.ALIAS.get(o['mat'])); 
    if t and t.get('rep') and 'UVMap' not in o.data.uv_layers: boxmap(o)
for o in lib.OBJS:         # everything that stands on the ground follows its measured height; the shift fades out at .7 m
    if o['grp'] == 'far': continue
    M = o.matrix_world.copy(); I = M.inverted(); seen = o.data.users > 1
    if seen: o.data = o.data.copy()
    for v in o.data.vertices:
        p = M @ v.co
        if p.z < .7 and not o.name.startswith(('bench', 'slat')): v.co = I @ Vector((p.x, p.y, p.z + layout.groundz(p.x, p.y) * min(1, (.7 - p.z) / .7)))
for o in lib.OBJS:
    if o['grp'] == 'slides' and o['mat'] + '_t' in lib.MATS and not o.name.startswith(('gs', 'green', 'bolt')) and '_flange' not in o.name and '_foot' not in o.name: o['mat'] += '_t'; [setattr(s, 'material', lib.MATS[o['mat']]) for s in o.material_slots]
for o in lib.OBJS:
    if o['mat'].startswith('glow'): o.visible_diffuse = False; o.visible_glossy = False; o.visible_shadow = False; o['grp'] = 'far'      # the light itself comes from the lamp objects
# open sheets whose front faces away from the visitors: turn them round (the page draws front faces only)
import random
dg = bpy.context.evaluated_depsgraph_get(); rnd = random.Random(2); hits = {}
for ox, oy, oz in ((.1, 0, 1.5), (5.2, 3.8, 1.5), (9.5, -7.5, 1.5), (-1.1, -7.3, 1.4), (-14, -3, 1.6), (-8, 4, 1.6), (3, 4, 1.6), (12, 1, 1.6), (6, -6, 1.6), (2, -4, 1.6), (7.3, 3, 1.6), (3, 2, 2.6), (7, -3, 2.6)):
    for _ in range(9000):
        z = rnd.uniform(-.8, .8); a = rnd.uniform(0, 6.2832); s = (1 - z * z) ** .5; d = Vector((s * math.cos(a), s * math.sin(a), z)); h, p, n, i, ob, M = bpy.context.scene.ray_cast(dg, (ox, oy, oz), d)
        if h: c = hits.setdefault(ob.name, [0, 0]); c[0] += 1; c[1] += n.dot(d) > 0
for k, (n, b) in hits.items():
    if n > 3 and b > .6 * n: bpy.data.objects[k].data.flip_normals(); print('turned', k, b, n)
import lights
lights.make()
tot = {}
for o in lib.OBJS: tot[o['grp']] = tot.get(o['grp'], 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print('objects', len(lib.OBJS), 'triangles', tot)
os.makedirs(ROOT + '/out', exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=__import__('os').environ.get('PARK_OUT') or ROOT + '/out/dahan_bridge.blend', compress=True)
