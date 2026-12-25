# Fits the power and colour of every lamp group, and albedo corrections per material, to the footage.
# Needs one unit-power render per lamp group and a material id render of each view (.work/groups.sh)  ->  data/light_fit.json
import numpy as np, json, os, sys, cv2
from scipy.optimize import least_squares
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, ROOT + '/tools'); sys.path.insert(0, ROOT + '/.work')
from tone import params
from rectify import PEOPLE
D = ROOT + '/.work/fit/'; T = params(); s = T['shoulder']
G = ['flood0', 'flood1', 'flood2', 'blue', 'blueW', 'east', 'warm', 'cold', 'omni', 'sideS', 'sideN', 'sky']; names = json.load(open(D + 'id/names.json'))
def unsat(d):      # the footage before the saturation step of the tone curve
    y = np.where(d <= .04045, d / 12.92, ((d + .055) / 1.055) ** 2.4); l = (y * [.2126, .7152, .0722]).sum(-1, keepdims=True); y = np.clip(l + (y - l) / T['sat'], 0, 1); return np.where(y <= .0031308, y * 12.92, 1.055 * np.maximum(y, 1e-9) ** (1 / 2.4) - .055)
SKIP = ('glow', 'fence', 'board', 'sign28', 'plate28', 'dome', 'clear', 'num', 'dark', 'steel', 'chrome', 'door', 'Dots')
views = sorted(f[:-4] for f in os.listdir(D + 'id') if f.endswith('.npy')); rng = np.random.default_rng(3); rows = []
for vi, v in enumerate(views):
    i = np.load(D + f'id/{v}.npy').astype(np.float32); m = (np.round(i[..., 0] * 16) + 16 * np.round(i[..., 1] * 16)).astype(int) - 1; h, w = m.shape
    t = cv2.resize(cv2.imread(ROOT + f'/.work/ref/{v}.png'), (w, h), interpolation=cv2.INTER_AREA)[..., ::-1] / 255.; L = np.stack([np.load(D + f'{g}/{v}.npy').astype(np.float32) for g in G], -1)
    ok = m >= 0
    for d in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (-1, -1), (0, 2), (2, 0), (0, -2), (-2, 0)): ok &= np.roll(m, d, (0, 1)) == m
    ok[:2] = ok[-6:] = False; ok[:, :2] = ok[:, -2:] = False; ok &= t.max(-1) < .985
    for x0, y0, x1, y1 in PEOPLE.get(v.replace('_', '/'), []): ok[int(y0 * h / 1920):int(y1 * h / 1920) + 1, int(x0 * w / 1080):int(x1 * w / 1080) + 1] = False
    for k, n in enumerate(names):
        q = np.argwhere(ok & (m == k))
        if not len(q) or n.startswith(SKIP): continue
        n_ = min(len(q), int(25 + 9 * len(q) ** .5)); q = q[rng.choice(len(q), n_, False)]; rows.append((np.full(n_, vi), np.full(n_, k), t[q[:, 0], q[:, 1]], L[q[:, 0], q[:, 1]], np.full(n_, (len(q) / n_) ** .35)))
vi, mi, tg, L, wt = (np.concatenate([r[k] for r in rows]) for k in range(5)); tg = unsat(tg); wt = np.sqrt(wt / wt.mean()); used = np.unique(mi); mm = np.searchsorted(used, mi); print(len(vi), 'samples', len(views), 'views', len(used), 'materials')
nG, nM, nV = len(G), len(used), len(views)
GM = float(sys.argv[sys.argv.index('--toe') + 1]) if '--toe' in sys.argv else T.get('toe', 1.0)
def disp(x):
    x = x * T['exposure']; y = np.where(x < s, x, 1 - (1 - s) * np.exp(-(np.maximum(x, s) - s) / (1 - s))); dy = np.where(x < s, 1, np.exp(-(np.maximum(x, s) - s) / (1 - s))) * T['exposure']
    y = np.maximum(y, 1e-5); dy = dy * GM * y ** (GM - 1); y = y ** GM; return np.where(y <= .0031308, y * 12.92, 1.055 * y ** (1 / 2.4) - .055), np.where(y <= .0031308, 12.92, 1.055 / 2.4 * y ** (1 / 2.4 - 1)) * dy
res = []; SM = float(sys.argv[sys.argv.index('--albedo') + 1]) if '--albedo' in sys.argv else .35
CP = dict(flood0=(1, .87, .74), flood1=(1, .87, .74), flood2=(1, .87, .74), blue=(.1, .35, 1), blueW=(.1, .35, 1), east=(1, .95, .85), warm=(1, .85, .55), cold=(.8, 1, .85), omni=(1, .87, .74), sideS=(1, .85, .75), sideN=(1, .8, .75), sky=(.8, .85, 1)); CS = dict(blue=.6, blueW=.6, east=.3); first = {}      # expected lamp colours, tied to the green fit
for c in (1, 0, 2):
    l = L[:, c]; p0 = np.r_[np.log(np.full(nG, 1.) * [1.5, 1.5, 1.5, .4, 1, .4, .4, 1, .5, 1, 1, .10]), np.zeros(nM), np.zeros(nV), np.log(.0015)]; prior = np.r_[p0[:nG], np.zeros(nM + nV), np.log(.0015)]; sg = np.r_[np.full(nG - 1, 1.6), .25, np.full(nM, SM), np.full(nV, .08), .02]
    for q_, k_ in enumerate(used):
        if names[k_] in ('conc', 'concd', 'wall', 'wallr', 'pier'): sg[nG + q_] = .12      # concrete stays concrete: its blue is lamp light
    if c != 1: prior[:nG] = first[1] + np.log([CP[g][c] / CP[g][1] for g in G]); sg[:nG] = [CS.get(g, .22) for g in G]; p0[:nG] = prior[:nG]
    P = np.sqrt(len(vi)) * .012 / sg / np.sqrt(3)
    def f(p, jac=False):
        w = np.exp(p[:nG]); a = np.exp(p[nG:nG + nM])[mm] * np.exp(p[nG + nM:nG + nM + nV])[vi]; b = l * w; e = a * b.sum(1); hz = np.exp(p[-1]); y, dy = disp(e + hz)
        if not jac: return np.r_[(y - tg[:, c]) * wt, P * (p - prior)]
        J = np.zeros((len(vi) + len(p), len(p))); r = np.arange(len(vi)); k = dy * wt; J[:len(vi), :nG] = (k * a)[:, None] * b; J[r, nG + mm] = k * e; J[r, nG + nM + vi] = k * e; J[r, len(p) - 1] = k * hz; J[len(vi):] = np.diag(P); return J
    o = least_squares(f, p0, lambda p: f(p, True), loss='soft_l1', f_scale=.06, x_scale='jac', max_nfev=60); first[c] = o.x[:nG]; res.append(o.x); r = f(o.x)[:len(vi)] / wt; TOT = globals().get('TOT', 0) + o.cost; print('RGB'[c], 'cost %.1f' % o.cost, 'median abs err %.3f' % np.median(abs(r)), 'mean %.3f' % abs(r).mean())
R = np.array([res[1], res[0], res[2]]).T; w = np.exp(R[:nG]) * 100; al = np.exp(R[nG:nG + nM]); vg = np.exp(R[nG + nM:-1]); hz = np.exp(R[-1])
for g, x in zip(G, w): print('%-7s' % g, x.round(1), 'peak %.1f' % x.max())
print('haze', hz.round(5))
for k, x in zip(used, al): print('%-10s' % names[k], x.round(2), int((mi == k).sum()))
print('view gain', {v: x.round(2).tolist() for v, x in zip(views, vg)})
pw = {}
for g, x in zip(G, w):
    m = x.max(); pw[g] = [float(m if g != 'sky' else m * .001), (x / m).round(4).tolist()]
json.dump(dict(power=pw, haze=hz.tolist(), albedo={names[k]: x.round(3).tolist() for k, x in zip(used, al)}), open(ROOT + '/data/light_fit.json' if '--write' in sys.argv else ROOT + '/.work/light_fit.json', 'w'), indent=1)
