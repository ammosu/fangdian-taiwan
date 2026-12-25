# python tools/free_views.py cycles|photo|web [--views f01_southwest,...] [--scale 100] [--spp 128] : views the videos never show (data/free_views.json) -> out/free/<kind>/*.jpg and _sheet.jpg
import os, sys, subprocess, json, cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, ROOT + '/tools')
from tone import tone, glare
from compare import B, opt
kind = sys.argv[1]; V = json.load(open(ROOT + '/data/free_views.json')); names = opt('views', ','.join(V)).split(','); scale = opt('scale', '60'); tmp = ROOT + '/.work/free_' + kind; out = ROOT + '/' + opt('dir', 'out/free/' + kind); os.makedirs(tmp, exist_ok=True); os.makedirs(out, exist_ok=True); cams = ROOT + '/.work/free_cams.json'; json.dump({k: V[k] for k in names}, open(cams, 'w'))
if '--norender' not in sys.argv:
    if kind == 'web': subprocess.run(['node', ROOT + '/tools/webviews.mjs', '--free', cams, '--out', tmp, '--scale', scale], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    else:
        r = subprocess.run([B, '--factory-startup', '-b', ROOT + ('/out/park_p28_photo.blend' if kind == 'photo' else '/out/dahan_bridge.blend'), '--python-exit-code', '3', '--python', ROOT + '/blender/render.py', '--', '--views', ','.join(names), '--cams', cams, '--out', tmp, '--scale', scale, '--spp', opt('spp', '96')], capture_output=True, text=True, errors='replace')
        if r.returncode: print(r.stdout[-3000:], r.stderr[-2000:]); sys.exit(1)
tiles = []
for n in names:
    if kind == 'web': im = cv2.imread(f'{tmp}/{n}.png')
    else: x = np.load(f'{tmp}/{n}.npy').astype(np.float32); im = (tone(glare(x, f=x.shape[0] / 2 / np.tan(np.radians(V[n].get('fov', 60)) / 2)))[..., ::-1] * 255).round().astype(np.uint8)
    cv2.imwrite(f'{out}/{n}.jpg', im, [1, 92]); tiles.append(cv2.resize(im, (800, 450), interpolation=cv2.INTER_AREA))
while len(tiles) % 3: tiles.append(np.zeros_like(tiles[0]))
cv2.imwrite(f'{out}/_sheet.jpg', np.vstack([np.hstack(tiles[i:i + 3]) for i in range(0, len(tiles), 3)]), [1, 90]); print(out)
