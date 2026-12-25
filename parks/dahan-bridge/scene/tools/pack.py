# python tools/pack.py  : .work/bake -> assets/scene.bin + scene.json + lm_*.webp (page data)
import numpy as np, json, os, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); D = ROOT + '/.work/bake/'; O = ROOT + '/assets/'
sys.path.insert(0, ROOT + '/blender')
import mats, layout
GROUPS = ['ground', 'struct', 'slides', 'small', 'site', 'far']; LMAX = dict(ground=2.0, struct=3.0, slides=3.0, small=3.0, site=3.0); GAMMA = 2.4
MATT = eval(open(ROOT + '/blender/materials.py').read().split('MATT = ')[1].split('\n')[0]); PLASTIC = eval(open(ROOT + '/blender/materials.py').read().split('PLASTIC = ')[1].split('\n')[0])
ALIAS = eval(open(ROOT + '/blender/materials.py').read().split('ALIAS = ')[1].split('\n')[0])
TEX = json.load(open(ROOT + '/data/textures.json')) if os.path.exists(ROOT + '/data/textures.json') else {}
PW = json.load(open(ROOT + '/data/light_fit.json'))['power']        # an area light of P watts has the intensity P / 4 along its axis
blob = bytearray(); parts = []; used = set()
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for g in GROUPS:
    z = np.load(D + f'geo_{g}.npz')
    for i, name in enumerate(z['names']):
        name = str(name); p, n, u, l, ix = (z[f'{k}{i}'] for k in 'pnuli'); lo = p.min(0); sz = np.maximum(p.max(0) - lo, 1e-6); used.add(name)
        e = dict(g=g, m=name, n=len(p), t=len(ix), lo=lo.round(5).tolist(), sz=sz.round(5).tolist())
        q = np.zeros((len(p), 4), np.uint16); q[:, :3] = np.round((p - lo) / sz * 65535); e['p'] = put(q)
        nn = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); q = np.zeros((len(p), 4), np.int8); q[:, :3] = np.round(nn * 127); e['nr'] = put(q)
        e['l'] = put(np.round(np.clip(l, 0, 1) * 65535).astype(np.uint16))
        if name in TEX or ALIAS.get(name) in TEX: e['u'] = put(u.astype(np.float32))
        e['w'] = 2 if len(p) < 65536 else 4; e['i'] = put(ix.astype(np.uint16 if e['w'] == 2 else np.uint32)); parts.append(e)
open(O + 'scene.bin', 'wb').write(blob)
M = {}
for name in sorted(used):
    c = mats.M[ALIAS.get(name, name)]; d = dict(c=c[0], r=c[1], m=c[2]); ex = c[3] if len(c) > 3 else {}
    if 'alpha' in ex and name not in ALIAS: d['a'] = ex['alpha']
    if 'emit' in ex: d['e'] = [x * ex['s'] for x in ex['emit']]
    if name.startswith('g_') or name in MATT: d['s'] = .3      # their light maps come from the footage, which already holds the sheen
    if ALIAS.get(name, name) in PLASTIC: d['s'] = 1.2 if name.endswith('_t') else 2      # F0 .08 instead of .04, as in blender/materials.py
    t = TEX.get(name) or TEX.get(ALIAS.get(name)); 
    if t: d['tex'] = t
    M[name] = d
json.dump(dict(parts=parts, mats=M, lmax=LMAX, gamma=GAMMA, lamps=layout.LAMPS, lampI=[[round(PW[f'flood{i}'][0] / 4 * c, 2) for c in PW[f'flood{i}'][1]] for i in range(3)]), open(O + 'scene.json', 'w'), separators=(',', ':'))
if '--geo' not in sys.argv:
    for g in GROUPS[:-1]:
        fin = D + f'fin_{g}.npy'; a = np.load(fin if os.path.exists(fin) and os.path.getmtime(fin) > os.path.getmtime(D + f'lm_{g}.npy') else D + f'lm_{g}.npy').astype(np.float32); m = a[..., 3] > 0; rgb = np.clip(a[..., :3] / LMAX[g], 0, 1) ** (1 / GAMMA)
        rgb = (rgb * 255 + np.random.default_rng(1).random(rgb.shape[:2] + (1,)) - .5).round().clip(0, 255).astype(np.uint8); Image.fromarray(rgb).save(O + f'lm_{g}.webp', quality=int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 98, method=4)
import glob
print('triangles', sum(p['t'] for p in parts) // 3, 'parts', len(parts), {os.path.basename(f): round(os.path.getsize(f) / 1e6, 2) for f in sorted(glob.glob(O + '*'))})
