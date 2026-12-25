# blender -b --python tools/denoise_lm.py -- [--groups a,b] : cleans the baked light maps with Intel Open Image Denoise (Blender compositor) and repairs island borders
# .work/bake/lm_*.npy is replaced, the untouched bake stays in raw_*.npy
import bpy, sys, os, time, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); D = ROOT + '/.work/bake/'; A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; t0 = time.time()
groups = A[A.index('--groups') + 1].split(',') if '--groups' in A else ['struct', 'slides', 'small', 'ground', 'site']
sc = bpy.context.scene; r = sc.render
for g in groups:
    p = D + f'lm_{g}.npy'; raw = D + f'raw_{g}.npy'
    if not os.path.exists(raw) or os.path.getmtime(p) > os.path.getmtime(raw) + 1: a = np.load(p); np.save(raw, a)
    else: a = np.load(raw)
    a = a.astype(np.float32); h, w = a.shape[:2]; al = a[..., 3].copy(); e = np.clip(a[..., :3], 0, 30)
    im = bpy.data.images.new('in', w, h, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; px = np.ones((h, w, 4), np.float32); px[..., :3] = e[::-1]; im.pixels.foreach_set(px.ravel()); im.update()
    nt = bpy.data.node_groups.new('dn', 'CompositorNodeTree'); nt.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); i = nt.nodes.new('CompositorNodeImage'); i.image = im; d = nt.nodes.new('CompositorNodeDenoise'); o = nt.nodes.new('NodeGroupOutput'); nt.links.new(i.outputs[0], d.inputs[0]); nt.links.new(d.outputs[0], o.inputs[0]); sc.compositing_node_group = nt
    for s in d.inputs:
        if s.name == 'HDR': s.default_value = True
    r.use_compositing = True; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.filepath = D + f'dn_{g}.exr'; sc.view_settings.view_transform = 'Raw' if 'Raw' in [x.identifier for x in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else sc.view_settings.view_transform
    if not sc.camera: c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c
    bpy.ops.render.render(write_still=True); q = bpy.data.images.load(D + f'dn_{g}.exr'); q.colorspace_settings.name = 'Non-Color'; b = np.empty(w * h * 4, np.float32); q.pixels.foreach_get(b); b = b.reshape(h, w, 4)[::-1, :, :3]
    print(g, 'mean', e.mean(), b.mean(), 'noise', np.abs(e - b).mean(), 'max', b.max(), '%.1f s' % (time.time() - t0), flush=True)
    out = np.concatenate([np.maximum(b, 0), al[..., None]], 2).astype(np.float16); np.save(p, out); os.utime(raw); os.remove(D + f'dn_{g}.exr'); bpy.data.images.remove(im); bpy.data.images.remove(q); bpy.data.node_groups.remove(nt)
