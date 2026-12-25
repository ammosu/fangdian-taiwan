# Colour of every material: footage against render, over the comparison views.  python tools/matcheck.py [--apply 1.0]
import sys, os, json, subprocess, re; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path[:0] = [ROOT + '/tools', ROOT + '/.work', ROOT + '/blender']
import numpy as np, cv2, tone as TN, mats
from compare import VIEWS, B
from rectify import PEOPLE
D = ROOT + '/.work/matid'
def main():
    if '--reuse' not in sys.argv: subprocess.run([B, '--factory-startup', '-b', ROOT + '/out/dahan_bridge.blend', '--python-exit-code', '3', '--python', ROOT + '/blender/render.py', '--', '--views', ','.join(VIEWS), '--out', D, '--scale', '40', '--matid'], capture_output=True, check=True)
    names = json.load(open(D + '/names.json')); G = json.load(open(ROOT + '/data/frame_exposure.json')) if os.path.exists(ROOT + '/data/frame_exposure.json') else {}; acc = {}
    for v in VIEWS:
        k = v.replace('/', '_'); i = np.load(f'{D}/{k}.npy').astype(np.float32); m = (np.round(i[..., 0] * 16) + 16 * np.round(i[..., 1] * 16)).astype(int) - 1; h, w = m.shape; r = np.load(ROOT + f'/.work/cmp_cycles/{k}.npy').astype(np.float32); t = cv2.resize(cv2.imread(ROOT + f'/.work/ref/{k}.png'), (w, h), interpolation=cv2.INTER_AREA)[..., ::-1] / 255.; ok = m >= 0
        for d in ((0, 2), (2, 0), (0, -2), (-2, 0), (2, 2), (-2, -2), (0, 5), (5, 0), (0, -5), (-5, 0)): ok &= np.roll(m, d, (0, 1)) == m
        ok &= t.max(-1) < .97; r[..., 0]; s = TN.tone(r); ok &= s.max(-1) < .97
        for x0, y0, x1, y1 in PEOPLE.get(v, []): ok[int(y0 * h / 1920):int(y1 * h / 1920) + 1, int(x0 * w / 1080):int(x1 * w / 1080) + 1] = False
        f = TN.untone(t); g = 1.0
        gm = ok & np.isin(m, [names.index(n) for n in names if n.startswith('g_')]); g = np.median(f[gm].mean(-1) / np.maximum(r[gm].mean(-1), 1e-4)) if gm.sum() > 500 else 1
        for q in np.unique(m[ok]):
            z = ok & (m == q)
            if z.sum() > 40: acc.setdefault(names[q], []).append((z.sum(), np.median(np.log(np.maximum(f[z] / g, 1e-4) / np.maximum(r[z], 1e-4)), 0), np.median(t[z], 0), np.median(s[z], 0)))
    P = open(ROOT + '/blender/mats.py').read(); lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4; enc = lambda c: c * 12.92 if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055; ap = float(sys.argv[sys.argv.index('--apply') + 1]) if '--apply' in sys.argv else 0; only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
    for n in sorted(acc):
        a = acc[n]; w = np.array([x[0] for x in a], float) ** .5; e = np.exp((w[:, None] * np.array([x[1] for x in a])).sum(0) / w.sum()); f = lambda j: ((w[:, None] * np.array([x[j] for x in a])).sum(0) / w.sum() * 255).round().astype(int)
        r = re.search(r'\b%s=\(\'([0-9a-f]{6})\'' % n, P); new = ''
        if r and ap and (not only or n in only): h = r.group(1); new = ''.join('%02x' % round(enc(min(.85, max(.003, lin(int(h[i:i + 2], 16) / 255) * e[j] ** ap))) * 255) for j, i in enumerate((0, 2, 4))); P = P[:r.start(1)] + new + P[r.end(1):]
        print('%-11s ratio %-20s footage %-15s render %-15s views %2d  %s' % (n, e.round(2), f(2), f(3), len(a), (r.group(1) + ' -> ' + new) if new else ''))
    if ap: open(ROOT + '/blender/mats.py', 'w').write(P)
main()
