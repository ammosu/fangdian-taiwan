# blender -b out/dahan_bridge.blend --python blender/render.py -- --views v07/0001,... --out dir [--spp 64] [--scale 50] [--cams file.json] [--groups]
import bpy, sys, os, json, math
import numpy as np, OpenImageIO as oiio
from mathutils import Matrix, Vector
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = sys.argv[sys.argv.index('--') + 1:]
opt = {A[i][2:]: (A[i + 1] if i + 1 < len(A) and not A[i + 1].startswith('--') else '1') for i in range(len(A)) if A[i].startswith('--')}
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'HIP'; pr.get_devices()
for d in pr.devices: d.use = '9070' in d.name
cy.device = 'GPU'; cy.samples = int(opt.get('spp', 64)); cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_use_gpu = True
cy.max_bounces = 8; cy.transparent_max_bounces = 16; cy.sample_clamp_indirect = 8; cy.caustics_reflective = False; cy.caustics_refractive = False
r = sc.render; r.use_persistent_data = True; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.image_settings.exr_codec = 'DWAA'
os.makedirs(opt['out'], exist_ok=True)
if 'only' in opt:       # one light group at unit power: for tools/fit_light.py
    for o in list(sc.objects):
        if o.type == 'LIGHT':
            if o.name.split('.')[0] == opt['only']: o.data.energy = 100; o.data.color = (1, 1, 1)
            else: bpy.data.objects.remove(o)
    b = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = .1 if opt['only'] == 'sky' else 0
    for m in bpy.data.materials:
        for n in (m.node_tree.nodes if m.node_tree else ()):
            if n.type == 'BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value = 0
if 'matid' in opt:      # material index as flat colour
    for i, m in enumerate(sorted(bpy.data.materials, key=lambda m: m.name)):
        m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (((i + 1) % 16) / 16, ((i + 1) // 16) / 16, 0, 1); u = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], u.inputs[0])
    bpy.context.scene.world = None; cy.use_denoising = False; cy.samples = 1; cy.use_adaptive_sampling = False; r.filter_size = .01
    json.dump(sorted(m.name for m in bpy.data.materials), open(opt['out'] + '/names.json', 'w'))
if 'pos' in opt:        # world position per pixel, for tools/refine.py
    m = bpy.data.materials.new('POS'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); g = nt.nodes.new('ShaderNodeNewGeometry'); a = nt.nodes.new('ShaderNodeVectorMath'); a.inputs[1].default_value = (200, 200, 200); u = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(g.outputs['Position'], a.inputs[0]); nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], u.inputs[0])
    for o in list(sc.objects):
        if o.type == 'MESH':
            if o.get('grp') == 'far': bpy.data.objects.remove(o)
            else: o.data.materials.clear(); o.data.materials.append(m)
        elif o.type == 'LIGHT': bpy.data.objects.remove(o)
    sc.world = None; cy.use_denoising = False; cy.samples = 1; cy.use_adaptive_sampling = False; r.filter_size = .01; r.image_settings.color_depth = '32'; r.image_settings.exr_codec = 'ZIP'
db = json.load(open(ROOT + '/data/cameras.json')); s = float(opt.get('scale', 50)) / 100
extra = json.load(open(opt['cams'])) if 'cams' in opt else {}
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_start = .02; cam.clip_end = 500
os.makedirs(opt['out'], exist_ok=True); names = (list(db['frames']) if opt['views'] == 'all' else opt['views'].split(',')) if 'views' in opt else list(extra); os.makedirs(opt['out'], exist_ok=True)
for n in names:
    if n in extra:
        e = extra[n]; p = Vector(e['pos']); f = (Vector(e['look']) - p).normalized(); co.matrix_world = Matrix.Translation(p) @ f.to_track_quat('-Z', 'Y').to_matrix().to_4x4()
        W, H = e.get('size', (1600, 900)); r.resolution_x, r.resolution_y = int(W * s), int(H * s); cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; cam.lens = 12 / math.tan(math.radians(e.get('fov', 60)) / 2)
    else:
        e = db['frames'][n]; R = Matrix(e['R']).transposed().to_4x4(); R.translation = Vector(e['C']); co.matrix_world = R @ Matrix.Diagonal((1, -1, -1, 1))
        r.resolution_x, r.resolution_y = int(1080 * s), int(1920 * s); cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.lens = db['f'] / 1080 * 36
    r.filepath = opt['out'] + '/' + n.replace('/', '_') + '.exr'; bpy.ops.render.render(write_still=True); f = r.filepath; i = oiio.ImageInput.open(f); a = i.read_image('float')[..., :3]; i.close(); np.save(f[:-4] + '.npy', a.astype(np.float32 if 'pos' in opt else np.float16)); os.remove(f); print('rendered', n, flush=True)
