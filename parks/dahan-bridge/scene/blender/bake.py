# blender -b out/dahan_bridge.blend --python blender/bake.py -- [--groups ground,struct,...] [--spp 256] [--size 4096] [--geo]
# joins the scene per lightmap group, unwraps, bakes diffuse light (no colour), writes .work/bake/*.npy and the web geometry
import bpy, sys, os, json, math, time
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/.work/bake'; os.makedirs(OUT, exist_ok=True)
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = {A[i][2:]: (A[i + 1] if i + 1 < len(A) and not A[i + 1].startswith('--') else '1') for i in range(len(A)) if A[i].startswith('--')}
SIZE = int(opt.get('size', 4096)); GROUND = (-20.0, -13.2, 16.5, 13.4)
SIZES = dict(ground=(SIZE, int(SIZE * 26.6 / 36.5) // 4 * 4), struct=(SIZE, SIZE), slides=(SIZE // 2, SIZE // 2), small=(SIZE, SIZE), site=(SIZE, SIZE))
NOBAKE = {'glow_flood', 'glow_blue', 'glow_warm', 'glow_east', 'backdrop'}
W = dict(chain=.35, nestnet=.35, swingrope=.4, bolt=.4, net=.5, clamp=.4, knot=.4, spring=.5, baluster=.8, girder=.16, girderfoot=.12, slab=.05, wall_n=.15, wall_s=.5, coping=.5, hedge_n=.1, hedge_s=.2, cap=.35, column=.5, kerb=.6, lampbase=.4, diaphragm=.1, fascia=.03, wall_r=.5, picket=.25, picketrail=.2, fence=.8, fenceframe=.4, poleS=.15, poleSlamp=.2, gympost=.3, gymbar=.2, gymarm=.3, gymcap=.3, pipe=.3, door=.4, bearing=.15, lamphead=.2, lampcap=.3, flood=.3)
LONG = ('coping', 'girder', 'slab', 'fascia', 'wall_s', 'wall_n', 'hedge_s', 'hedge_n', 'cap', 'wall_r', 'picket', 'kerb')      # cut into pieces so that their light map islands pack
t0 = time.time(); sc = bpy.context.scene; vl = bpy.context.view_layer
def log(*a): print('[%5.1f]' % (time.time() - t0), *a, flush=True)
def area(co, li, uv):
    a = co[li]; A3 = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum(); d1 = uv[:, 1] - uv[:, 0]; d2 = uv[:, 2] - uv[:, 0]; return A3, np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum()
import bmesh
from mathutils import Vector
for m in bpy.data.materials:       # lamps shine through the lamp objects only
    if m.name.startswith('glow') and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value = 0
UU, NN = Vector((.9898, -.1424, 0)), Vector((.1424, .9898, 0))
for o in list(sc.objects):
    if o.type != 'MESH' or o.name.split('.')[0] not in LONG: continue
    M = o.matrix_world; bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(M)
    for ax in (UU, NN):
        d = [v.co.dot(ax) for v in bm.verts]; a, b = min(d), max(d); n = int((b - a) // 6.5)
        for i in range(1, n + 1):
            r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=ax * (a + (b - a) * i / (n + 1)), plane_no=ax, dist=1e-4); bmesh.ops.split_edges(bm, edges=[e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bm.transform(M.inverted()); bm.to_mesh(o.data); bm.free()
groups = {}
for o in list(sc.objects):
    if o.type == 'MESH' and o.get('grp'): groups.setdefault(o['grp'], []).append(o)
want = opt.get('groups', ','.join(groups)).split(',')
joined = {}
for g, obs in groups.items():
    # unwrap objects without strip UVs
    need = [o for o in obs if 'lm' not in o.data.uv_layers] if g != 'far' else []
    if g == 'far':
        for o in obs: o.data.uv_layers.new(name='lm')
    if g == 'ground':
        x0, y0, x1, y1 = GROUND
        for o in obs:
            l = o.data.uv_layers.get('lm') or o.data.uv_layers.new(name='lm'); M = o.matrix_world
            for lp in o.data.loops: p = M @ o.data.vertices[lp.vertex_index].co; l.data[lp.index].uv = (min(1, max(0, (p.x - x0) / (x1 - x0))), min(1, max(0, (p.y - y0) / (y1 - y0))))
    elif need:
        for o in need: l = o.data.uv_layers.new(name='lm'); o.data.uv_layers.active = l
        bpy.ops.object.select_all(action='DESELECT')
        for o in need: o.select_set(True)
        vl.objects.active = need[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for o in obs:
        me = o.data
        if 'UVMap' not in me.uv_layers: me.uv_layers.new(name='UVMap', do_init=False)
        me.uv_layers['lm'].active = True
        if g not in ('ground', 'far'):
            n = len(me.loops); uv = np.empty(n * 2, np.float32); L = me.uv_layers['lm']; L.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); me.calc_loop_triangles(); m = len(me.loop_triangles)
            t = np.empty(m * 3, np.int32); me.loop_triangles.foreach_get('loops', t); v = np.empty(m * 3, np.int32); me.loop_triangles.foreach_get('vertices', v); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
            a3, a2 = area(co, v.reshape(-1, 3), uv[t.reshape(-1, 3)]); k = math.sqrt(max(a3, 1e-9) / max(a2, 1e-12)) * W.get(o.name.split('.')[0], 1.0) * float(o.get('lmw', 1)); L.data.foreach_set('uv', (uv * k).ravel())
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    vl.objects.active = obs[0]; bpy.ops.object.join(); j = vl.objects.active; j.name = 'G_' + g; joined[g] = j; j.data.uv_layers['lm'].active = True
    if g not in ('ground', 'far') and (g in want):
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='ADD', margin=.0009 * 4096 / SIZES[g][0], shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    log('unwrapped', g, len(j.data.polygons), 'faces')
# ---------------------------------------------------------------- geometry for the page
def export(g, ob):
    me = ob.data; me.calc_loop_triangles(); m = len(me.loop_triangles); nl = len(me.loops)
    get = lambda c, a, n, t: (lambda b: (c.foreach_get(a, b), b)[1])(np.empty(n, t))
    tl = get(me.loop_triangles, 'loops', m * 3, np.int32).reshape(-1, 3); mi = get(me.loop_triangles, 'material_index', m, np.int32); vi = get(me.loops, 'vertex_index', nl, np.int32); co = get(me.vertices, 'co', len(me.vertices) * 3, np.float32).reshape(-1, 3)[vi]
    M = np.array(ob.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]; no = get(me.corner_normals, 'vector', nl * 3, np.float32).reshape(-1, 3) @ M[:3, :3].T
    u0 = get(me.uv_layers['UVMap'].data, 'uv', nl * 2, np.float32).reshape(-1, 2); u1 = get(me.uv_layers['lm'].data, 'uv', nl * 2, np.float32).reshape(-1, 2)
    out = {}
    for k, s in enumerate(me.materials):
        t = tl[mi == k]
        if len(t): out.setdefault(s.name.split('.')[0], []).append(t)
    parts = []
    for name, ts in out.items():
        ls = np.concatenate(ts).ravel(); d = np.c_[np.round(co[ls], 4), np.round(no[ls], 2), np.round(u0[ls], 5), np.round(u1[ls], 6)]; u, idx, inv = np.unique(d, axis=0, return_index=True, return_inverse=True)
        s = ls[idx]; parts.append((name, co[s].astype(np.float32), no[s].astype(np.float32), u0[s].astype(np.float32), u1[s].astype(np.float32), inv.astype(np.uint32).ravel()))
    np.savez(OUT + f'/geo_{g}.npz', names=[p[0] for p in parts], **{f'{a}{i}': p[k] for i, p in enumerate(parts) for k, a in ((1, 'p'), (2, 'n'), (3, 'u'), (4, 'l'), (5, 'i'))})
    log('exported', g, sum(len(p[5]) // 3 for p in parts), 'triangles', sum(len(p[1]) for p in parts), 'vertices')
for g in want: export(g, joined[g])
if 'far' in joined: joined['far'].hide_render = True; want = [g for g in want if g != 'far']
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=OUT + '/joined.blend', copy=True, compress=True)
if 'geo' in opt: sys.exit(0)
# ---------------------------------------------------------------- bake
sc.render.engine = 'CYCLES'; cy = sc.cycles; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'HIP'; pr.get_devices()
for d in pr.devices: d.use = '9070' in d.name
cy.device = 'GPU'; cy.samples = int(opt.get('spp', 256)); cy.use_adaptive_sampling = False; cy.max_bounces = 6; cy.sample_clamp_indirect = 4; cy.caustics_reflective = False; cy.caustics_refractive = False; sc.render.use_persistent_data = True; sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'
for g in want:
    w, h = SIZES[g]; im = bpy.data.images.new('lm_' + g, w, h, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'
    for s in joined[g].data.materials:
        nt = s.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = im; nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); joined[g].select_set(True); vl.objects.active = joined[g]
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='lm', use_clear=True, margin=6)
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); np.save(OUT + f'/lm_{g}.npy', a.reshape(h, w, 4)[::-1].astype(np.float16)); log('baked', g, w, h)
