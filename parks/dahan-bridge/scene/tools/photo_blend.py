# blender -b .work/bake/joined.blend --python tools/photo_blend.py : multiplies the surfaces with the footage correction (tools/refine.py) -> out/park_p28_photo.blend
import bpy, os, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); D = ROOT + '/.work/bake/'; K = 7.0
import sys; sys.path.insert(0, ROOT + '/blender'); import mats
ALIAS = eval(open(ROOT + '/blender/materials.py').read().split('ALIAS = ')[1].split('\n')[0]); lin = lambda h: [(lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]
for m in bpy.data.materials:       # plain colours as they stand in blender/mats.py now, also when they changed after the bake
    n = m.name.split('.')[0]; n = ALIAS.get(n, n)
    if n not in mats.M or not m.node_tree or n.startswith('glow'): continue
    for q in m.node_tree.nodes:
        if q.type == 'BSDF_PRINCIPLED' and not q.inputs['Base Color'].links: q.inputs['Base Color'].default_value = (*lin(mats.M[n][0]), 1)
        if q.type == 'BSDF_TRANSLUCENT': q.inputs[0].default_value = (*[x ** .45 for x in lin(mats.M[n][0])], 1)
for g in ('ground', 'site'):
    r = np.load(D + f'rho_{g}.npy').astype(np.float32); h, w = r.shape[:2]
    if w > 2048: r = r[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3)); h, w = r.shape[:2]
    im = bpy.data.images.new('photo_' + g, w, h, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color'; px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(r[::-1] / K, 0, 1) ** .5; im.pixels.foreach_set(px.ravel()); im.pack()
    o = bpy.data.objects['G_' + g]
    for i, s in enumerate(o.material_slots):
        if s.material.name.startswith('glow'): continue
        m = s.material = s.material.copy(); nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        N, L = nt.nodes.new, nt.links.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'lm'; t = N('ShaderNodeTexImage'); t.image = im; L(uv.outputs[0], t.inputs[0]); sq = N('ShaderNodeVectorMath'); sq.operation = 'MULTIPLY'; L(t.outputs[0], sq.inputs[0]); L(t.outputs[0], sq.inputs[1]); sc = N('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs[3].default_value = K; L(sq.outputs[0], sc.inputs[0]); mu = N('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; L(sc.outputs[0], mu.inputs[0]); c = b.inputs['Base Color']
        if c.links: L(c.links[0].from_socket, mu.inputs[1])
        else: mu.inputs[1].default_value = c.default_value[:3]
        mn = N('ShaderNodeVectorMath'); mn.operation = 'MINIMUM'; mn.inputs[1].default_value = (.95, .95, .95); L(mu.outputs[0], mn.inputs[0]); L(mn.outputs[0], c)
for m in bpy.data.materials:       # visible lamp glass glows again (bake.py had switched it off); it does not light the scene
    if m.name.startswith('glow') and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                import sys; sys.path.insert(0, ROOT + '/blender'); import mats
                n.inputs['Emission Strength'].default_value = mats.M[m.name.split('.')[0]][3]['s']; nt = m.node_tree; lp = nt.nodes.new('ShaderNodeLightPath'); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = n.inputs['Emission Strength'].default_value; nt.links.new(lp.outputs['Is Camera Ray'], mu.inputs[0]); nt.links.new(mu.outputs[0], n.inputs['Emission Strength'])
o = bpy.data.objects.get('G_far')
if o: o.hide_render = False; o.visible_diffuse = False; o.visible_shadow = False
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=ROOT + '/out/park_p28_photo.blend', compress=True); print('saved photo blend')
