# The distance: footage projected on a closed wall around the site, holes filled, billboard pictures and lettering replaced.
# python tools/backdrop.py [--reuse]  -> assets/tex/backdrop0|1.webp, data/backdrop.json   (needs local frames and class masks in .work)
import sys, os, json; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); os.chdir(ROOT + '/.work'); sys.path[:0] = [ROOT + '/.work', ROOT + '/blender', ROOT + '/tools']
from rectify import *
import ring
from tone import params
STREET = [(a[0], a[1]) for a in eval(open(ROOT + '/blender/around.py', encoding='utf8').read().split('STREET = ')[1].split('\n')[0])]
P_ = np.array(ring.path()); L_ = np.array(ring.lengths(list(map(tuple, P_)))); tot = L_[-1]; PPM = 34; W = int(tot * PPM) // 2 * 2; H = int((ring.Z1 - ring.Z0) * PPM); s = (np.arange(W) + .5) / PPM; i = np.clip(np.searchsorted(L_, s) - 1, 0, len(P_) - 1); t = (s - L_[i]) / (L_[i + 1] - L_[i]); A = P_[i] * (1 - t)[:, None] + P_[(i + 1) % len(P_)] * t[:, None]
z = ring.Z1 - (np.arange(H) + .5) / PPM; G = np.zeros((H, W, 3)); G[..., 0] = (.9898 * A[:, 0] + .1424 * A[:, 1])[None]; G[..., 1] = (-.1424 * A[:, 0] + .9898 * A[:, 1])[None]; G[..., 2] = z[:, None]
def lampmask(k, m):
    for x, y in STREET:
        c = np.array([x, y, 3.05]) @ R[k].T + T[k]
        if c[2] > .5: u, v = F * c[0] / c[2] + 539.5, F * c[1] / c[2] + 959.5; r = max(26, F * .42 / c[2]); cv2.circle(m, (int(u), int(v)), int(r), 1, -1) if -500 < u < 1600 and -500 < v < 2500 else None
    return m
def unveiled(k):
    """frame without the light its lens scatters around the lamps (the renderer adds that again)"""
    import refine as Rf, tone as TN
    pos = np.load('pos/' + N[k][:-4].replace('/', '_') + '.npy') - 200; v = .7 * cv2.resize(Rf.veil(k, pos), (1080, 1920), interpolation=cv2.INTER_LINEAR); d = im(N[k]).astype(np.float32); L = TN.untone(d[..., ::-1] / 255.); q = np.maximum(L - v, L * .25)
    return np.where(v.max(2, keepdims=True) > .0008, TN.tone(q)[..., ::-1] * 255, d).astype(np.float32)
def clip(c):
    S, Q = [], []
    for k in [k for k in range(len(N)) if N[k].startswith(c)]:
        q = (G @ R[k].T + T[k]).astype(np.float32); zz = q[..., 2]; ok = zz > .5; x = np.where(ok, F * q[..., 0] / np.maximum(zz, .5) + 539.5, -1e4).astype(np.float32); y = np.where(ok, F * q[..., 1] / np.maximum(zz, .5) + 959.5, -1e4).astype(np.float32); m = (x > 0) & (x < 1079) & (y > 0) & (y < 1919)
        if not m.any(): continue
        e = lampmask(k, excl(k, 'rgb', 13).copy()); w = np.clip(np.minimum(x, 1079 - x) / 150, 0, 1) * np.clip(np.minimum(y, 1919 - y) / 40, 0, 1) * (1 - cv2.remap(e, x, y, cv2.INTER_LINEAR, borderValue=1)); w[~m] = 0; S.append(cv2.remap(unveiled(k), x, y, cv2.INTER_CUBIC)); Q.append(w)
    s_, w = np.stack(S), np.stack(Q)
    for it in range(3):
        m = (s_ * w[..., None]).sum(0) / np.maximum(w.sum(0), 1e-6)[..., None]
        for j in range(len(s_)):
            q = (w[j] > .05) & (w.sum(0) > w[j] * 1.3)
            if q.sum() > 200: s_[j] *= np.clip(np.median(m[q].mean(1)) / max(np.median(s_[j][q].mean(1)), 1), .7, 1.4)
    T_ = w.sum(0); l = s_.mean(3); o = np.argsort(l, 0); cs = np.take_along_axis(w, o, 0).cumsum(0); pick = np.take_along_axis(o, (cs >= T_[None] * .5).argmax(0)[None], 0)[0]; med = np.take_along_axis(l, pick[None], 0)[0]; n = np.exp(-((l - med) / 12) ** 2) * w ** 2 + 1e-9 * w
    return (s_ * n[..., None]).sum(0) / np.maximum(n.sum(0), 1e-12)[..., None], np.clip(T_ * 3, 0, 1)
if '--reuse' in sys.argv: O = {c: (lambda a: (a[..., :3].astype(np.float32), a[..., 3].astype(np.float32) / 255))(cv2.imread(f'bd_{c}.png', -1)) for c in ('v07', 'v08', 'v09', 'v10')}
else:
    O = {c: clip(c) for c in ('v07', 'v08', 'v09', 'v10')}
    for c in O: cv2.imwrite(f'bd_{c}.png', np.dstack([np.clip(O[c][0], 0, 255), O[c][1] * 255]).astype(np.uint8))
# side of the ring for every column
side = np.where(A[:, 1] < -15, 'S', np.where(A[:, 1] > 13, 'N', np.where(A[:, 0] > 0, 'E', 'W'))); pr = dict(S=('v07', 'v08', 'v09'), E=('v08', 'v07', 'v09', 'v10'), N=('v10', 'v07', 'v09'), M=('v07', 'v10'), W=('v10', 'v07', 'v09'))
side = np.where((side == 'N') & (np.arange(W) < 5150), 'M', side)       # north-east: the first clip stood closest and saw it clearly
hs = cv2.cvtColor
def clean(c):
    """drop leftovers of yellow / green / blue equipment at the mask borders"""
    b, g, r = cv2.split(c[0]); mx = c[0].max(2); mn = c[0].min(2); sat = (mx - mn) / np.maximum(mx, 1); m = ((sat > .72) & (mx > 95) & (r > b * 2.5) & (g > b * 1.8)) | ((sat > .55) & (g > r * 1.35) & (g > b * 1.35) & (mx > 70)); m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); nb = cv2.dilate((c[1] < .02).astype(np.uint8), np.ones((31, 31), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros(n, np.uint8)
    for q in range(1, n): keep[q] = nb[lab == q].mean() > .35
    return c[0], c[1] * (1 - cv2.dilate(keep[lab], np.ones((9, 9), np.uint8)))
def pushpull(img, a):
    p = [(img, a)]
    while min(p[-1][1].shape) > 2: c, w = p[-1]; p.append((cv2.resize(c, (max(1, c.shape[1] // 2), max(1, c.shape[0] // 2)), interpolation=cv2.INTER_AREA), cv2.resize(w, (max(1, c.shape[1] // 2), max(1, c.shape[0] // 2)), interpolation=cv2.INTER_AREA)))
    f = p[-1][0] / np.maximum(p[-1][1], 1e-6)[..., None]
    for c, w in p[-2::-1]: f = cv2.resize(f, (w.shape[1], w.shape[0]), interpolation=cv2.INTER_LINEAR); f = f * (1 - np.clip(w, 0, 1))[..., None] + c
    return f
def fillsmall(c, r=26):
    """close narrow gaps (posts, lamp heads) from their own surroundings"""
    a = (c[1] > .3).astype(np.uint8); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)); cl = cv2.morphologyEx(cv2.copyMakeBorder(a, 80, 80, 80, 80, cv2.BORDER_CONSTANT), cv2.MORPH_CLOSE, k)[80:-80, 80:-80]; h = ((cl > 0) & (a == 0)).astype(np.uint8)
    a_ = cv2.erode(a, np.ones((7, 7), np.uint8)).astype(np.float32); h = ((cl > 0) & (a_ == 0)).astype(np.uint8); f = pushpull(np.clip(c[0], 0, 255) * a_[..., None], a_); return np.where(h[..., None] > 0, f, c[0]), np.where(h > 0, 1, c[1]).astype(np.float32)
O = {c: clean(O[c]) for c in O}
out = np.zeros((H, W, 3), np.float32); al = np.zeros((H, W), np.float32)
for n in range(3, -1, -1):
    for sd, cl in pr.items():
        if n < len(cl): c = O[cl[n]]; a = cv2.erode(c[1], np.ones((9, 9), np.uint8)); a = cv2.GaussianBlur(a, (0, 0), 3) * (c[1] > 0) * (side == sd)[None]; out = out * (1 - a[..., None]) + c[0] * a[..., None]; al = al * (1 - a) + a
for x0, x1, src, y0, y1 in ((3955, 4395, 4820, 748, 842), (4675, 4818, 4822, 738, 842)):      # behind the ladder and the posts: night lights from the stretch beside it
    n_ = x1 - x0; w_ = np.ones((y1 - y0, n_), np.float32); w_[:12] = np.linspace(0, 1, 12)[:, None]; q_ = 1 - al[y0:y1, x0:x1]; q_ = q_ * w_; out[y0:y1, x0:x1] += out[y0:y1, src:src + n_] * q_[..., None]; al[y0:y1, x0:x1] += al[y0:y1, src:src + n_] * q_
out, al = fillsmall((out / np.maximum(al, 1e-3)[..., None], al), 62); out = out * al[..., None]
np.savez_compressed('bd_raw.npz', out=out.astype(np.float32), al=al)
cv2.imwrite('sheets/bdraw.jpg', cv2.resize(np.vstack([np.where(al[..., None] > .02, out, 0)[250:, :W // 2], np.where(al[..., None] > .02, out, 0)[250:, W // 2:]]), None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))

for x0, x1, y0, y1 in json.load(open(ROOT + '/data/backdrop_drop.json')): g_ = np.zeros((H, W), np.float32); g_[y0:y1, x0:x1] = 1; g_ = 1 - np.clip(cv2.GaussianBlur(g_, (0, 0), 7) * 1.25 - .05, 0, 1); out *= g_[..., None]; al *= g_
# ---------------------------------------------------------------- remaining gaps: copies of neighbouring stretches, then smooth fill
def clone(x0, x1, src, mirror=False, y0=560, y1=930):
    n = x1 - x0; c = out[y0:y1, src:src + n].copy(); ca = al[y0:y1, src:src + n].copy()
    if mirror: c = c[:, ::-1]; ca = ca[:, ::-1]
    d = out[y0:y1, x0:x1]; da = al[y0:y1, x0:x1]; k = (1 - da)[..., None]; out[y0:y1, x0:x1] = d + c * k; al[y0:y1, x0:x1] = da + ca * (1 - da)
for a_ in json.load(open(ROOT + '/data/backdrop_clones.json')): clone(*a_)
full = pushpull(out, al)
# upwards: mirror the last rows seen, fading into the night sky
sky = np.array([34, 27, 25], np.float32)       # BGR, from the open sky in v08
cov = (al > .5); cov[:300] = False; _t = np.where(cov.any(0), cov.argmax(0), 640); _t = cv2.dilate(cv2.erode(_t[None].astype(np.float32), np.ones((1, 261))), np.ones((1, 201)))[0]; top = np.minimum(cv2.blur(_t[None], (81, 1))[0] + 12, 700).astype(int)      # first row the footage reaches
yy = np.arange(H)[:, None]; d = top[None] - yy; PER = 128; col = np.arange(W)[None].repeat(H, 0); r0 = np.mod(-d, PER); top_ = top + 26
PER = 66; r0 = np.mod(-d, PER); g1 = full[np.clip(top_[None] + r0, 0, H - 1), col]; tall = np.zeros(W, np.float32)
for x0, x1, h_ in json.load(open(ROOT + '/data/backdrop_towers.json')): tall[x0:x1] = h_
tall = cv2.blur(tall[None], (9, 1))[0]; k = np.clip((tall[None] - d) / 14, 0, 1)[..., None] * np.clip(1.05 - d / 520, .35, 1)[..., None]; flat = full[np.clip(top_[None], 0, H - 1), col]; flat = np.repeat(cv2.blur(flat[:1].astype(np.float32), (161, 1)), H, 0); k0 = np.clip(1 - d / 90, 0, 1)[..., None] ** 1.5; up = g1 * k + (flat * k0 + sky * (1 - k0)) * (1 - k); S_ = (side == 'S') | (side == 'E'); m = (d > 0) & S_[None]; full = np.where(m[..., None], up, full)
bl = cv2.GaussianBlur(np.clip((d > -12) & (d < 14) & S_[None], 0, 1).astype(np.float32), (0, 0), 5)[..., None]; full = full * (1 - bl) + cv2.GaussianBlur(full, (0, 0), 6) * bl
# downwards, behind walls and hedges: dark
bot = H - 1 - np.where((al > .5).any(0), (al > .5)[::-1].argmax(0), 100); bot = cv2.blur(cv2.erode(cv2.dilate(bot[None].astype(np.float32), np.ones((1, 401))), np.ones((1, 301))), (61, 1))[0]; k = np.clip((yy - bot[None]) / 60, 0, 1)[..., None]; full = full * (1 - .75 * k)
# no person's picture and no lettering in the scene
def picture(x0, y0, x1, y1, seed):
    h, w = y1 - y0, x1 - x0; v, u = np.mgrid[0:h, 0:w] / np.array([h, w]).reshape(2, 1, 1); rng = np.random.default_rng(seed); c = np.zeros((h, w, 3), np.float32) + np.array([168, 178, 190]) - 34 * v[..., None]
    for q in range(7): a = rng.uniform(0, 3.1); cx, cy = rng.uniform(.1, .9), rng.uniform(.2, .9); p = ((u - cx) * w / h * np.cos(a) + (v - cy) * np.sin(a)) / .42; r = (-(u - cx) * w / h * np.sin(a) + (v - cy) * np.cos(a)) / .16; e = np.clip(1.2 - p * p - r * r, 0, 1)[..., None]; c = c * (1 - .55 * e) + np.array([120 + 30 * (q % 2), 140 + 14 * (q % 3), 176]) * .55 * e
    g = cv2.GaussianBlur(np.pad(np.ones((h - 6, w - 6), np.float32), 3), (0, 0), 2)[..., None]; lum = np.median(full[y0:y1, x0:x1].mean(2)) / np.median(c.mean(2)); full[y0:y1, x0:x1] = full[y0:y1, x0:x1] * (1 - g) + cv2.GaussianBlur(c, (0, 0), 3) * np.clip(lum, .5, 1.2) * g
def smear(x0, y0, x1, y1, s_=9):
    g = np.zeros((H, W), np.float32); g[y0:y1, x0:x1] = 1; g = cv2.GaussianBlur(g, (0, 0), 3)[..., None]; f = np.sort(full[y0:y1, x0:x1], 1); full[:] = full * (1 - g) + cv2.GaussianBlur(cv2.medianBlur(np.clip(full, 0, 255).astype(np.uint8), 21).astype(np.float32), (0, 0), s_) * g
def bridge(x0, y0, x1, y1):
    """lens ghosts: the rows between the two sides, brightness from the picture kept a little"""
    a = full[y0:y1, x0 - 8:x0].mean(1, keepdims=True); b = full[y0:y1, x1:x1 + 8].mean(1, keepdims=True); t = (np.arange(x1 - x0) / (x1 - x0))[None, :, None]; full[y0:y1, x0:x1] = a * (1 - t) + b * t
for r_ in json.load(open(ROOT + '/data/backdrop_replace.json')): dict(picture=picture, smear=smear, bridge=bridge)[r_[0]](*r_[1:])
import tone as TN
lin_ = TN.untone(np.clip(full, 0, 255)[..., ::-1] / 255.); GAIN = .6; e = np.clip(lin_ / GAIN, 0, 1); e = np.where(e <= .0031308, e * 12.92, 1.055 * np.maximum(e, 1e-9) ** (1 / 2.4) - .055) * 255; e = (e + np.random.default_rng(1).random(e.shape[:2] + (1,)) - .5).round().clip(0, 255).astype(np.uint8)
os.makedirs(ROOT + '/assets/tex', exist_ok=True)
for q in (0, 1): cv2.imwrite(ROOT + f'/assets/tex/backdrop{q}.webp', e[:, q * W // 2:(q + 1) * W // 2, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])
json.dump({f'backdrop{q}': dict(f=f'tex/backdrop{q}.webp', unlit=1, gain=GAIN) for q in (0, 1)}, open(ROOT + '/data/backdrop.json', 'w'), indent=1)
v = np.clip(full, 0, 255).astype(np.uint8); cv2.imwrite('sheets/bdfull.jpg', cv2.resize(np.vstack([v[:, :W // 2], v[:, W // 2:]]), None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA)); cv2.imwrite('sheets/bdfull.png', v)
