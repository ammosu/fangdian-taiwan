import bpy, os, json, lib
from mats import M as TABLE
def lin(h):
    o = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255; o.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return o
MATT = ('conc', 'concd', 'pier', 'wall', 'wallr', 'hedge')
PLASTIC = ('yellow', 'orange', 'slidegreen', 'dkgreen', 'tubeblue', 'tubelight', 'tubedark', 'skyblue', 'slideyellow', 'slideblue', 'slidenavy', 'slideorange')
ALIAS = {'yellow_t': 'slideyellow', 'orange_t': 'slideorange', 'tubeblue_t': 'slidenavy', 'tubelight_t': 'slideblue', 'tubedark_t': 'tubedark', 'deck': 'blackp', 'gearb': 'tubelight', 'gearg': 'green', 'gearr': 'redl', 'boardedge': 'white', 'boardw3': 'boardw', 'fence1': 'billboard', 'fence2': 'billboard', 'fence3': 'dark', 'fence4': 'billboard', 'num0': 'npink', 'num1': 'ngreen', 'num2': 'nblue', 'num3': 'ncream', 'num4': 'nsalmon'}
def textured(m, b, t, root):
    nt = m.node_tree; N = nt.nodes.new; L = nt.links.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; out = uv.outputs[0]
    if t.get('rep'): mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / t['rep'],) * 3; L(out, mp.inputs[0]); out = mp.outputs[0]
    def img(f, non=False):
        i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(root + '/assets/' + f, check_existing=True); L(out, i.inputs[0]); i.extension = 'REPEAT' if t.get('rep') else 'EXTEND'
        if non: i.image.colorspace_settings.name = 'Non-Color'
        return i
    i = img(t['f']); c = i.outputs[0]; g = t.get('gain', 1)
    if t.get('unlit'):
        nt.nodes.remove(b); e = N('ShaderNodeEmission'); e.inputs[1].default_value = g; L(c, e.inputs[0]); o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); s = e.outputs[0]
        if t.get('alpha'): tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); L(i.outputs[1], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(s, mx.inputs[2]); s = mx.outputs[0]
        L(s, o.inputs[0]); return
    if g != 1: v = N('ShaderNodeVectorMath'); v.operation = 'SCALE'; v.inputs[3].default_value = g; L(c, v.inputs[0]); c = v.outputs[0]
    L(c, b.inputs['Base Color'])
    if t.get('n'): k = N('ShaderNodeNormalMap'); k.uv_map = 'UVMap'; k.inputs[0].default_value = t.get('ns', 1); L(img(t['n'], True).outputs[0], k.inputs[1]); L(k.outputs[0], b.inputs['Normal'])
def make(root):
    p = root + '/data/textures.json'; TEX = json.load(open(p)) if os.path.exists(p) else {}
    for name in list(TABLE) + list(ALIAS):
        c = TABLE[ALIAS.get(name, name)]; ex = c[3] if len(c) > 3 else {}
        if name in ALIAS: ex = {k: v for k, v in ex.items() if k != 'alpha'}
        m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        rgb = lin(c[0]); b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = c[1]; b.inputs['Metallic'].default_value = c[2]
        if name.startswith('g_') or name in MATT: b.inputs['Specular IOR Level'].default_value = .15      # their light is corrected from the footage, which already holds the sheen
        if ALIAS.get(name, name) in PLASTIC: b.inputs['Specular IOR Level'].default_value = .6 if name.endswith('_t') else 1.0      # waxed moulded plastic: stronger highlights than plain dielectric
        if 'alpha' in ex: b.inputs['Alpha'].default_value = ex['alpha']
        if 'emit' in ex: b.inputs['Emission Color'].default_value = (*ex['emit'], 1); b.inputs['Emission Strength'].default_value = ex['s']
        t = TEX.get(name) or TEX.get(ALIAS.get(name))
        if t and os.path.exists(root + '/assets/' + t['f']): textured(m, b, t, root)
        if name.endswith('_t'):       # moulded sheet plastic lets some light through: the inside of the tube slides glows
            nt = m.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (*[x ** .45 for x in rgb], 1); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .18 if 'navy' in ALIAS[name] else .55
            nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
        lib.MATS[name] = m
