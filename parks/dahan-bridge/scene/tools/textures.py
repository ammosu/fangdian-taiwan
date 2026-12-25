# Surface textures: rubber granules, stamped paving, concrete, hedge.  python tools/textures.py  -> assets/tex/*.webp, data/textures.json
import numpy as np, cv2, json, os, sys
from scipy.spatial import cKDTree
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); O = ROOT + '/assets/tex/'; os.makedirs(O, exist_ok=True); sys.path.insert(0, ROOT + '/blender')
import mats
lin = lambda c: np.where(np.asarray(c, float) <= .04045, np.asarray(c, float) / 12.92, ((np.asarray(c, float) + .055) / 1.055) ** 2.4); enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
hexl = lambda h: lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def save(name, rgb, q=88): cv2.imwrite(O + name + '.webp', (np.clip(rgb, 0, 1) * 255).round().astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])
def noise(n, f, rng, oct=4, p=.5):
    """tileable value noise, about zero, unit-ish variance"""
    o = np.zeros((n, n)); a = 1
    for k in range(oct):
        m = min(n, int(f * 2 ** k)); g = rng.standard_normal((m, m)); g = np.pad(g, 3, mode='wrap'); s = n / m; y = (np.arange(n) + .5) / s + 2.5; M = cv2.remap(g.astype(np.float32), *np.meshgrid(y.astype(np.float32), y.astype(np.float32)), cv2.INTER_CUBIC); o += a * M; a *= p
    return (o - o.mean()) / o.std()
def normal(h, scale):
    """height in metres, scale = metres per pixel"""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * scale); dy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * scale); n = np.stack([-dx, -dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def cells(n, size, cell, rng, jit=.9, aspect=1.0):
    """tileable jittered cells: index map, distance to centre, distance to border (pixels)"""
    m = int(round(size / cell)); mx = int(round(m / aspect)); gy, gx = np.mgrid[0:m, 0:mx]; p = np.stack([(gx + .5 + jit * (rng.random((m, mx)) - .5)) / mx, (gy + .5 + jit * (rng.random((m, mx)) - .5)) / m], -1).reshape(-1, 2) * n; k = len(p)
    q = np.concatenate([p + [a * n, b * n] for a in (-1, 0, 1) for b in (-1, 0, 1)]); idx = np.tile(np.arange(k), 9); keep = ((q > -n * .1) & (q < n * 1.1)).all(1); q = q[keep]; idx = idx[keep]
    yy, xx = np.mgrid[0:n, 0:n]; d, i = cKDTree(q).query(np.stack([xx + .5, yy + .5], -1).reshape(-1, 2), k=2, workers=-1); return idx[i[:, 0]].reshape(n, n), d[:, 0].reshape(n, n), ((d[:, 1] - d[:, 0]) / 2).reshape(n, n), k
TEX = {}
def epdm(name, pal, seed, n=1024, size=1.25, cell=.0043, dark=.42, amp=.16, ns=.7):
    """pal: list of (weight, sRGB hex); result is scaled so that its mean equals the fitted albedo"""
    rng = np.random.default_rng(seed); ix, d0, db, k = cells(n, size, cell, rng); w = np.array([p[0] for p in pal], float); c = np.array([hexl(p[1]) for p in pal]); pick = rng.choice(len(pal), k, p=w / w.sum())
    # neighbours tend to share a colour: gives the slight clustering seen in the footage
    col = c[pick] * np.exp(rng.normal(0, amp, (k, 1))); rgb = col[ix]; e = np.clip(db / 1.1, 0, 1); sh = 1 - dark * (1 - e) ** 1.5; rgb = rgb * sh[..., None] * np.exp(.05 * noise(n, 5, rng, 3))[..., None]
    t = hexl(mats.M[name][0]); rgb = rgb * (t / rgb.reshape(-1, 3).mean(0)); save(name, enc(rgb), 90); h = np.minimum(db, 2.2) / 2.2 * .0011 + rng.random(k)[ix] * .0006; save(name + '_n', normal(cv2.GaussianBlur(h, (3, 3), .7), size / n), 88); TEX[name] = dict(f=f'tex/{name}.webp', n=f'tex/{name}_n.webp', rep=size, ns=ns)
def brick():
    rng = np.random.default_rng(5); n = 1024; size = 1.6; rows = 16; g = np.zeros((n, n)); tone_ = np.zeros((n, n)); ph = n / rows; yy, xx = np.mgrid[0:n, 0:n].astype(float)
    wob = noise(n, 14, rng, 3) * 2.2; wob2 = noise(n, 14, rng, 3) * 2.2; y = yy + wob; x = xx + wob2; r = np.floor(y / ph).astype(int) % rows; fy = (y / ph) % 1; cnt = 12; off = rng.random(rows); wid = rng.uniform(.75, 1.25, (rows, cnt)); cum = np.concatenate([np.zeros((rows, 1)), np.cumsum(wid, 1)], 1); cum /= cum[:, -1:]
    u = ((x / n) + off[r]) % 1; best = np.full((n, n), 9.); idc = np.zeros((n, n), int)
    for c in range(cnt):
        a, b = cum[r, c], cum[r, c + 1]; ins = (u >= a) & (u < b); d = np.minimum(u - a, b - u) * n; best = np.where(ins, d, best); idc = np.where(ins, c, idc)
    e = np.minimum(best, np.minimum(fy, 1 - fy) * ph); h = 1 - np.exp(-np.maximum(e - 1.2, 0) / 4.5); st = rng.standard_normal((rows, cnt))[r, idc]; rough = noise(n, 40, rng, 4)
    height = .0042 * h + .0009 * rough * h + .0010 * st * h; t = hexl(mats.M['g_brick'][0]); rgb = np.ones((n, n, 3)) * np.exp(.10 * st + .10 * noise(n, 6, rng, 5) + .05 * rough)[..., None] * (.72 + .28 * h)[..., None]; rgb *= 1 + np.array([-.02, .03, .05]) * noise(n, 4, rng, 4)[..., None]
    rgb = rgb * t / rgb.reshape(-1, 3).mean(0); save('g_brick', enc(rgb), 88); save('g_brick_n', normal(cv2.GaussianBlur(height, (0, 0), 1.0), size / n), 90); TEX['g_brick'] = dict(f='tex/g_brick.webp', n='tex/g_brick_n.webp', rep=size, ns=1.0)
def pave():
    rng = np.random.default_rng(6); n = 1024; size = 2.4; a = np.exp(.16 * noise(n, 4, rng, 6, .6) + .10 * rng.standard_normal((n, n))); rgb = a[..., None] * hexl(mats.M['g_pave'][0]); rgb *= hexl(mats.M['g_pave'][0]) / rgb.reshape(-1, 3).mean(0); save('g_pave', enc(rgb), 80); TEX['g_pave'] = dict(f='tex/g_pave.webp', rep=size)
def concrete(name, seed, size=3.0, amp=.13, pores=1500, streak=.10):
    """form-cast concrete: cloudy tone, pores, faint vertical streaks"""
    rng = np.random.default_rng(seed); n = 1024; a = amp * noise(n, 3, rng, 7, .62) + .035 * rng.standard_normal((n, n)); s = noise(n, 24, rng, 3); s = cv2.blur(np.vstack([s] * 3), (1, 301))[n:2 * n]; a += streak * (s / s.std()) * .5
    im = np.zeros((n, n), np.float32)
    for x, y, r in zip(rng.integers(0, n, pores), rng.integers(0, n, pores), rng.exponential(.9, pores) + .5): cv2.circle(im, (int(x), int(y)), int(max(1, r)), float(rng.uniform(.2, .8)), -1, cv2.LINE_AA)
    rgb = np.exp(a - .45 * cv2.GaussianBlur(im, (3, 3), .6))[..., None] * (1 + np.array([.025, 0, -.035]) * noise(n, 3, rng, 4)[..., None]); t = hexl(mats.M[name][0]); rgb *= t / rgb.reshape(-1, 3).mean(0); save(name, enc(rgb), 84); TEX[name] = dict(f=f'tex/{name}.webp', rep=size)
def hedge():
    rng = np.random.default_rng(9); n = 1024; size = 1.1; im = np.zeros((n, n, 3), np.float32); t = hexl(mats.M['hedge'][0])
    for k in range(15000):
        z = k / 15000; x, y = rng.integers(0, n, 2); a = rng.uniform(0, 360); l = rng.uniform(9, 20); c = t * (.12 + 1.9 * z ** 1.6) * np.exp(rng.normal(0, .28)) * np.array([rng.uniform(.8, 1.35), 1, rng.uniform(.6, 1.1)])
        for dx in (-n, 0, n):
            for dy in (-n, 0, n):
                if -30 < x + dx < n + 30 and -30 < y + dy < n + 30: cv2.ellipse(im, (int(x + dx), int(y + dy)), (int(l), int(l * .42)), a, 0, 360, tuple(float(v) for v in c), -1, cv2.LINE_AA)
    im *= t / im.reshape(-1, 3).mean(0); save('hedge', enc(np.clip(im, 0, 1)), 84); TEX['hedge'] = dict(f='tex/hedge.webp', rep=size)
def wood():
    rng = np.random.default_rng(11); n = 512; g = noise(n, 5, rng, 5); g = cv2.blur(np.hstack([g] * 3), (161, 1))[:, n:2 * n]; r = noise(n, 60, rng, 3); r = cv2.blur(np.hstack([r] * 3), (91, 1))[:, n:2 * n]; a = np.exp(.16 * g / g.std() + .10 * r / r.std())[..., None]; t = hexl(mats.M['wood'][0]); rgb = a * t; rgb *= t / rgb.reshape(-1, 3).mean(0); save('wood', enc(rgb), 86); TEX['wood'] = dict(f='tex/wood.webp', rep=.5)
if __name__ == '__main__':
    epdm('g_grey', [(.30, 'cbb088'), (.20, '7c7284'), (.20, '9a8c80'), (.12, 'b5a596'), (.10, '6b5f5c'), (.08, '8a7a8c')], 1, dark=.34, amp=.11, ns=.55); epdm('g_blue', [(.62, '7fc0cf'), (.18, '92c8d2'), (.12, '6cacc0'), (.05, 'a9c8c0'), (.03, '6f9ca4')], 2, dark=.24, amp=.07, ns=.40); epdm('g_yel', [(.66, 'f0bd1c'), (.2, 'f3c738'), (.14, 'e2aa16')], 3, dark=.26, amp=.08, ns=.40); epdm('g_oval', [(.66, 'e0ab3a'), (.2, 'e7b74e'), (.14, 'd39a30')], 4, dark=.26, amp=.08, ns=.40)
    brick(); pave(); concrete('conc', 21); concrete('pier', 25, amp=.09, streak=.12); concrete('concd', 22, amp=.16, streak=.16); concrete('wall', 23, amp=.18, streak=.25); concrete('wallr', 24, amp=.10); hedge(); wood()
    
    for extra in ('pictures', 'backdrop'):
        if os.path.exists(ROOT + f'/data/{extra}.json'): TEX.update(json.load(open(ROOT + f'/data/{extra}.json')))
    json.dump(TEX, open(ROOT + '/data/textures.json', 'w'), indent=1); print({f: round(os.path.getsize(O + f) / 1e6, 2) for f in sorted(os.listdir(O))})
