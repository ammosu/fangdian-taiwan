# Compares the baked light of the ground and the surroundings with the footage, texel by texel, and corrects it:
# stains, water marks, pools of lamp light. Works in linear light; one scalar exposure per frame is solved first.
# python tools/refine.py [--groups ground,site]   needs .work/bake, .work/pos (render.py --pos), .work/ref
import sys, os, json, time; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path[:0] = [ROOT + '/tools', ROOT + '/.work', ROOT + '/blender']
import numpy as np, cv2
from scipy.spatial import cKDTree
import mats, tone as TN
from meas import N, R, T, F, C
from rectify import PEOPLE
D = ROOT + '/.work/bake/'; TEX = json.load(open(ROOT + '/data/textures.json')); ALIAS = eval(open(ROOT + '/blender/materials.py').read().split('ALIAS = ')[1].split('\n')[0]); t0 = time.time()
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); log = lambda *a: print('[%5.1f]' % (time.time() - t0), *a, flush=True)
def raster(g, h, w):
    """per texel: position, normal, albedo, material number"""
    z = np.load(D + f'geo_{g}.npz'); P = np.zeros((h, w, 3), np.float32); Nn = np.zeros((h, w, 3), np.float32); A = np.zeros((h, w, 3), np.float32); M = np.full((h, w), -1, np.int16); names = [str(n) for n in z['names']]
    for k, name in enumerate(names):
        p, n, u, l, ix = (z[f'{q}{k}'] for q in 'pnuli'); t = ix.reshape(-1, 3); c = mats.M[ALIAS.get(name, name)]; tx = TEX.get(name) or TEX.get(ALIAS.get(name)); pic = None
        if 'emit' in (c[3] if len(c) > 3 else {}): continue
        a = lin(np.array([int(c[0][i:i + 2], 16) / 255 for i in (0, 2, 4)]))
        if tx and name.startswith(('fence', 'board')) and not tx.get('rep') and not tx.get('unlit'): pic = lin(cv2.imread(ROOT + '/assets/' + tx['f'])[..., ::-1] / 255.).astype(np.float32)
        L = l[t] * [w, h]; L[..., 1] = h - L[..., 1]          # texel coordinates, row 0 at the top
        for q in range(len(t)):
            x = L[q]; x0, y0 = np.floor(x.min(0) - .5).astype(int).clip(0); x1, y1 = np.ceil(x.max(0) + .5).astype(int); x1 = min(x1, w - 1); y1 = min(y1, h - 1)
            if x1 < x0 or y1 < y0: continue
            e1, e2 = x[1] - x[0], x[2] - x[0]; de = e1[0] * e2[1] - e1[1] * e2[0]
            if abs(de) < 1e-9: continue
            xx, yy = np.meshgrid(np.arange(x0, x1 + 1) + .5 - x[0, 0], np.arange(y0, y1 + 1) + .5 - x[0, 1]); b1 = (xx * e2[1] - yy * e2[0]) / de; b2 = (yy * e1[0] - xx * e1[1]) / de; b0 = 1 - b1 - b2; m = (b0 > -.02) & (b1 > -.02) & (b2 > -.02)
            if not m.any(): continue
            B = np.stack([b0[m], b1[m], b2[m]], 1); yi, xi = np.nonzero(m); yi += y0; xi += x0; P[yi, xi] = B @ p[t[q]]; Nn[yi, xi] = B @ n[t[q]]; M[yi, xi] = k
            if pic is None: A[yi, xi] = a
            else: uv = np.clip(B @ u[t[q]], 0, 1); A[yi, xi] = pic[((1 - uv[:, 1]) * (pic.shape[0] - 1)).astype(int), (uv[:, 0] * (pic.shape[1] - 1)).astype(int)]
    return P, Nn, A, M, names
SITE_OK = ('conc', 'concd', 'pier', 'wall', 'wallr', 'hedge', 'door', 'g_pave', 'fence1', 'fence2', 'fence3', 'fence4'); PICS = ('fence1', 'fence2', 'fence3', 'fence4')      # thin things (poles, pipes, pickets) are never exactly where the footage has them: not corrected
HIDE = [(-10.4, -.25, 1.0)]      # the hanging nest swing stood elsewhere at the time: its picture on the ground
import layout as LY
STREET = eval(open(ROOT + '/blender/around.py', encoding='utf8').read().split('STREET = ')[1].split('\n')[0])
def veil(k, pos):
    """light that the lens scatters around every lamp in or just outside the picture (same formula as tone.glare): not part of the surfaces behind it"""
    g = TN.params()['glare']; v, u = np.mgrid[0:960, 0:540] * 2. + .5; o = np.zeros((960, 540, 3), np.float32)
    for x, y, z, m, area, flat in [(x, y, z, 'glow_flood', .051, True) for x, y, z in LY.LAMPS] + [(x, y, 3.08, m, .06, False) for x, y, m in STREET]:
        X = np.array([x, y, z]); q = R[k] @ X + T[k]
        if q[2] < .6: continue
        px, py = F * q[0] / q[2] + 539.5, F * q[1] / q[2] + 959.5; d = np.linalg.norm(X - C[k])
        if not (-400 < px < 1480 and -400 < py < 2320): continue
        if 0 <= px < 1080 and 0 <= py < 1920 and np.linalg.norm(pos[int(py) // 2, int(px) // 2] - C[k]) < d - .5: continue        # something in front
        e = mats.M[m][3]; rad = np.array(e['emit']) * e['s']; a = area * (abs(X[2] - C[k][2]) / d if flat else 1) * (F / q[2]) ** 2; r2 = (u - px) ** 2 + (v - py) ** 2
        for j in range(6): s = 5 * 2 ** j; s2 = s * s + a / 6.28; o += (g[j] * rad * min(a / (2 * np.pi * s2), 1)).astype(np.float32) * np.exp(-r2 / (2 * s2)).astype(np.float32)[..., None]
    return o
def frames():
    out = []
    for k in range(len(N)):
        nm = N[k][:-4]; q = cv2.imread(ROOT + '/.work/ref/' + nm.replace('/', '_') + '.png')[..., ::-1]; bad = (q.max(2) > 251).astype(np.uint8); bad = cv2.dilate(bad, np.ones((9, 9), np.uint8)); L = TN.untone(q / 255.).astype(np.float32); pos = np.load(ROOT + '/.work/pos/' + nm.replace('/', '_') + '.npy') - 200
        v_ = .7 * cv2.resize(veil(k, pos), (1080, 1920), interpolation=cv2.INTER_LINEAR); bad |= (v_.mean(2) > .4 * L.mean(2)).astype(np.uint8); L = np.maximum(L - v_, L * .15)
        dist = np.linalg.norm(pos - C[k], axis=2); big = cv2.dilate(dist.astype(np.float32), np.ones((13, 13))); sm = cv2.erode(dist.astype(np.float32), np.ones((13, 13))); edge = (dist - sm > .12 + .06 * dist)            # something nearer within ~12 px
        for x0, y0, x1, y1 in PEOPLE.get(nm, []): bad[max(0, y0 - 10):y1 + 90, max(0, x0 - 30):x1 + 30] = 1
        soft = np.clip(cv2.distanceTransform((~edge & (cv2.resize(bad, (540, 960), interpolation=cv2.INTER_AREA) == 0)).astype(np.uint8), cv2.DIST_L2, 3) / 28, .02, 1)      # fade out towards everything that hides the surface: no hard borders between frames
        out.append(dict(soft=soft.astype(np.float32), L=[L] + [cv2.GaussianBlur(L, (0, 0), s_) for s_ in (1.6, 3.2, 6.4)], bad=bad, pos=pos, edge=edge, clip=nm[:3]))
    return out
def remap(im_, x, y):
    n = len(x); c = (n + 999) // 1000; a = np.zeros(c * 1000, np.float32); b = a.copy(); a[:n] = x; b[:n] = y; return cv2.remap(im_, a.reshape(c, 1000), b.reshape(c, 1000), cv2.INTER_LINEAR).reshape(-1, 3)[:n]
def sample(fr, k, X, foot):
    """linear colour seen at the points X in frame k and a weight; foot = wanted footprint in metres"""
    q = X @ R[k].T + T[k]; z = q[:, 2]; ok = z > .4; zz = np.maximum(z, .4); x = F * q[:, 0] / zz + 539.5; y = F * q[:, 1] / zz + 959.5; ok &= (x > 4) & (x < 1075) & (y > 4) & (y < 1880); o = np.nonzero(ok)[0]
    if not len(o): return o, None, None
    x, y, z = x[o], y[o], z[o]; f = fr[k]; xi, yi = (x / 2).astype(int), (y / 2).astype(int); d = np.linalg.norm(f['pos'][yi, xi] - X[o], axis=1); v = (d < .05 + .012 * z) & ~f['edge'][yi, xi] & (f['bad'][y.astype(int), x.astype(int)] == 0); o, x, y, z = o[v], x[v], y[v], z[v]
    if not len(o): return o, None, None
    lev = np.clip(np.round(np.log2(np.maximum(F * foot / z / 1.6, .4)) + 1), 0, 3).astype(int); c = np.zeros((len(o), 3), np.float32)
    for l in range(4):
        m = lev == l
        if m.any(): c[m] = remap(f['L'][l], x[m], y[m])
    return o, c, np.minimum(np.minimum(x, 1079 - x) / 240, 1) * np.minimum(np.minimum(y, 1884 - y) / 90, 1) / z * f['soft'][(y / 2).astype(int), (x / 2).astype(int)]
def run(groups, foot=dict(ground=.022, site=.03)):
    fr = frames(); log('frames'); G = {}
    for g in groups:
        E = np.load(D + f'lm_{g}.npy').astype(np.float32); h, w = E.shape[:2]; P, Nn, A, M, names = raster(g, h, w); keep = (M >= 0) & (E[..., 3] > 0); ii = np.nonzero(keep.ravel())[0]; bd = np.ones((h, w), np.uint8)
        for ax, st in ((0, 1), (1, 1)): df = (M != np.roll(M, st, ax)) & (M >= 0) & (np.roll(M, st, ax) >= 0); bd[df] = 0
        rim = np.clip((cv2.distanceTransform(bd, cv2.DIST_L2, 3) * (36.5 / w) - .03) / .07, 0, 1).ravel()[ii] if g == 'ground' else np.ones(len(ii))       # next to a colour change a few centimetres of misfit would paint the wrong colour
        G[g] = dict(rim=rim.astype(np.float32), E=E, h=h, w=w, ii=ii, P=P.reshape(-1, 3)[ii], N=Nn.reshape(-1, 3)[ii], A=np.maximum(A.reshape(-1, 3)[ii], .02), M=M.ravel()[ii], names=names, e=np.maximum(E[..., :3].reshape(-1, 3)[ii], 1e-4)); log(g, len(ii), 'texels')
    # exposure of every frame against the model
    rng = np.random.default_rng(0); num = [[] for _ in N]
    for g, d in G.items():
        s = rng.choice(len(d['ii']), min(250000, len(d['ii'])), False); X, mo = d['P'][s], (d['A'] * d['e'])[s]
        for k in range(len(N)):
            o, c, _ = sample(fr, k, X, .05)
            if c is not None: num[k].append(np.log(np.maximum(c.mean(1), 1e-4) / np.maximum(mo[o].mean(1), 1e-4)))
    gain = np.array([np.exp(np.median(np.concatenate(v))) if len(v) and sum(map(len, v)) > 300 else np.nan for v in num]); cl = np.array([n[:3] for n in N])
    for c in np.unique(cl): m = cl == c; gain[m & np.isnan(gain)] = np.nanmedian(gain[m])
    # colour balance of every frame: agree with the consensus of all frames
    bal = np.ones((len(N), 3)); smp = []
    for g, d in G.items():
        s = rng.choice(len(d['ii']), min(250000, len(d['ii'])), False); s = s[np.isin(np.array(d['names'])[d['M'][s]], SITE_OK + ('g_blue', 'g_grey', 'g_brick', 'g_oval', 'g_yel'))]; X = d['P'][s]; hs = []
        for k in range(len(N)): o, c, w_ = sample(fr, k, X, .06); q = X[o] @ R[k].T + T[k]; hs.append((o, c, w_, None if c is None else F * q[:, 1] / q[:, 2] + 959.5))
        smp.append((len(s), hs))
    for it in range(6):
        rr = [[] for _ in N]
        for n_, hs in smp:
            S = np.zeros((n_, 3)); W_ = np.zeros(n_)
            for k, (o, c, w_, y_) in enumerate(hs):
                if c is not None: S[o] += np.log(np.maximum(c / (gain[k] * bal[k]), 1e-4)) * w_[:, None]; W_[o] += w_
            S /= np.maximum(W_, 1e-9)[:, None]
            for k, (o, c, w_, y_) in enumerate(hs):
                if c is not None: j = w_ < W_[o] * .8; rr[k].append((np.log(np.maximum(c / (gain[k] * bal[k]), 1e-4)) - S[o])[j])
        for k in range(len(N)):
            q = np.concatenate(rr[k]) if rr[k] else np.zeros((0, 3))
            if len(q) > 400: u = np.median(q, 0); bal[k] *= np.exp(np.clip(u, -.3, .3) * .8)
        bal /= np.exp(np.log(bal).mean(0))
    log('balance', np.abs(np.log(bal)).max(0).round(3), 'typical', np.abs(np.log(bal)).mean(0).round(3)); full = gain[:, None] * bal
    # haze that a lamp outside the picture puts over the upper part of a frame: an additive offset per frame at three heights, from dark surfaces seen by several frames
    KN = np.array([60., 560., 1200.]); add = np.zeros((len(N), 3, 3))
    for it in range(8):
        rr = [[[] for _ in KN] for _ in N]
        for n_, hs in smp:
            S = np.zeros((n_, 3)); W_ = np.zeros(n_); co = []
            for k, (o, c, w_, y_) in enumerate(hs):
                if c is None: co.append(None); continue
                v = c / full[k] - np.stack([np.interp(y_, KN, add[k, :, q]) for q in range(3)], 1); co.append(v); S[o] += v * w_[:, None]; W_[o] += w_
            S /= np.maximum(W_, 1e-9)[:, None]
            for k, (o, c, w_, y_) in enumerate(hs):
                if c is None: continue
                j = (w_ < W_[o] * .8) & (S[o].mean(1) < .05); near = np.abs(y_[:, None] - KN[None]).argmin(1)
                for b in range(3): rr[k][b].append((co[k] - S[o])[j & (near == b)])
        for k in range(len(N)):
            for b in range(3):
                q = np.concatenate(rr[k][b]) if rr[k][b] else np.zeros((0, 3)); add[k, b] += .7 * np.median(q, 0) * min(1, len(q) / 1500) if len(q) > 60 else 0
        add -= np.percentile(add, 25, 0, keepdims=True); add = np.clip(add, -.004, .03)
    log('haze per clip (top, middle, low)', {str(c): add[cl == c].mean((0, 2)).round(4).tolist() for c in np.unique(cl)}); del smp
    log('exposure', {str(c): gain[cl == c].round(2).tolist() for c in np.unique(cl)}); json.dump({n[:-4]: round(float(v), 4) for n, v in zip(N, gain)}, open(ROOT + '/data/frame_exposure.json', 'w'))
    for g, d in G.items():
        n = len(d['ii']); obs = np.zeros((n, 3), np.float32); conf = np.zeros(n, np.float32); mid = np.zeros(n, np.float32); tot = np.zeros(n, np.float32); keepers = []
        for a in range(0, n, 300000):
            X = d['P'][a:a + 300000]; m = len(X); hit = []
            for k in range(len(N)):
                o, c, wt = sample(fr, k, X, foot[g])
                if c is None: continue
                view = C[k] - X[o]; cs = np.abs((view * d['N'][a:a + m][o]).sum(1)) / np.linalg.norm(view, axis=1); 
                if g == 'site': q_ = X[o] @ R[k].T + T[k]; y_ = F * q_[:, 1] / q_[:, 2] + 959.5; v = c / full[k]; c = np.maximum(v - np.stack([np.interp(y_, KN, add[k, :, q]) for q in range(3)], 1), v * .2) * full[k]
                hit.append((o.astype(np.int32), (c / full[k]).astype(np.float32), (wt * np.clip(cs * 4, 0, 1)).astype(np.float32)))
            keepers.append((a, m, hit))
            if not hit: continue
            l = np.full((len(hit), m), 99, np.float32); W = np.zeros((len(hit), m), np.float32)
            for q, (o, c, w_) in enumerate(hit): l[q, o] = np.log(np.maximum(c.mean(1), 1e-5)); W[q, o] = w_
            l[W <= 0] = 99; o = np.argsort(l, 0); cs = np.take_along_axis(W, o, 0).cumsum(0); tot[a:a + m] = cs[-1]; pick = np.take_along_axis(o, (cs >= cs[-1][None] * .5).argmax(0)[None], 0)[0]; mid[a:a + m] = np.take_along_axis(l, pick[None], 0)[0]
        # which of the frames is right must not change from texel to texel: smooth the median over the map
        ma = np.zeros(d['h'] * d['w'], np.float32); wa = ma.copy(); v_ = tot > 0; ma[d['ii'][v_]] = mid[v_]; wa[d['ii'][v_]] = 1; ma = ma.reshape(d['h'], d['w']); wa = wa.reshape(d['h'], d['w']); f0 = cv2.blur(ma, (9, 9)) / np.maximum(cv2.blur(wa, (9, 9)), 1e-6); ma = np.where(wa > 0, ma, f0); ma = cv2.medianBlur(cv2.medianBlur(ma, 5), 5); mid = ma.ravel()[d['ii']]
        for a, m, hit in keepers:
            S = np.zeros((m, 3), np.float32); T_ = np.zeros(m, np.float32)
            for o, c, w_ in hit: q = np.exp(-((np.log(np.maximum(c.mean(1), 1e-5)) - mid[a:a + m][o]) / dict(ground=.3, site=.7)[g]) ** 2) * w_ + 1e-6 * w_; S[o] += c * q[:, None]; T_[o] += q
            obs[a:a + m] = S / np.maximum(T_, 1e-12)[:, None]; conf[a:a + m] = np.clip(tot[a:a + m] * 8, 0, 1) * np.clip(T_ / np.maximum(tot[a:a + m], 1e-9) * 6, 0, 1)
        del keepers
        ob = np.zeros((d['h'] * d['w'], 4), np.float32); ob[d['ii'], :3] = obs / d['e']; ob[d['ii'], 3] = conf; np.save(D + f'obs_{g}.npy', ob.reshape(d['h'], d['w'], 4).astype(np.float16))
        r0 = np.maximum(obs / d['A'], 1e-6); lr0 = np.log(np.maximum(r0 / d['e'], 1e-3)); cr = lr0 - lr0.mean(1, keepdims=True); H, Wd = d['h'], d['w']; nm = np.array(d['names'])[d['M']]
        if g == 'ground':        # the map is a plan of the site
            conf *= np.prod([np.clip((np.hypot(d['P'][:, 0] - x, d['P'][:, 1] - y) - q) / .3, 0, 1) for x, y, q in HIDE], 0) * d['rim'] * np.exp(-(np.abs(cr).max(1) / .6) ** 4); px = 36.5 / Wd; fin_r = np.zeros((n, 3), np.float32)
            big = np.zeros((H * Wd, 7), np.float32); le = np.zeros(H * Wd, np.float32); le[d['ii']] = np.log(np.maximum(d['e'].mean(1), 2e-3)); on = np.zeros(H * Wd, np.float32); on[d['ii']] = 1; b_ = lambda im_, s_: cv2.GaussianBlur(im_, (0, 0), s_ / px)
            o1 = np.maximum(b_(on.reshape(H, Wd), .05), 1e-4); m1 = b_(le.reshape(H, Wd), .05) / o1; var = np.sqrt(np.maximum(b_((le ** 2).reshape(H, Wd), .05) / o1 - m1 ** 2, 0)).ravel()[d['ii']]; flat = np.exp(-(var / .10) ** 2)      # 1 away from the shadow edges of the model
            for m_ in np.unique(d['M']):
                j = np.nonzero(d['M'] == m_)[0]; c2 = conf.copy()
                for pas in (0, 1):
                    # quotient of two blurred pictures: small misfits of a shadow edge cancel, the model keeps its sharp shadows
                    big[:] = 0; big[d['ii'][j], :3] = r0[j] * c2[j, None]; big[d['ii'][j], 3:6] = d['e'][j] * c2[j, None]; big[d['ii'][j], 6] = c2[j]; B_ = big.reshape(H, Wd, 7); acc = np.zeros((len(j), 3), np.float32); left = np.ones(len(j), np.float32)
                    for sg, q in ((.09, 1), (.30, 4), (1.1, 8), (3.0, 16)):
                        t = []
                        for a, b in ((0, 4), (4, 7)):
                            u = B_[..., a:b]
                            if q > 1: u = cv2.resize(u, (Wd // q, H // q), interpolation=cv2.INTER_AREA)
                            u = cv2.GaussianBlur(u, (0, 0), sg / px / q); t.append(cv2.resize(u, (Wd, H), interpolation=cv2.INTER_LINEAR) if q > 1 else u)
                        t = np.dstack(t).reshape(-1, 7)[d['ii'][j]]
                        cov = np.clip(t[:, 6] / .35, 0, 1) if q < 16 else np.ones(len(j), np.float32); v = np.log(np.clip((t[:, :3] + 2e-4) / (t[:, 3:6] + 2e-4), .05, 5)); u = left * cov; acc += v * u[:, None]; left -= u
                    dv = lr0[j] - acc; dc = np.abs(dv - dv.mean(1, keepdims=True)).max(1)
                    if pas == 0: c2[j] *= np.exp(-(dc / .22) ** 4)
                det = np.clip(dv.mean(1), -.6, .35) * c2[j] * flat[j] * np.exp(-(dc / .22) ** 4); fin_r[j] = np.exp(acc + det[:, None])
            r = fin_r; log(g, 'seen', round(float((conf > .05).mean()), 3)); fill = r; conf_ = conf; conf = np.ones(n, np.float32)
        else:
            dl = np.min([np.linalg.norm(d['P'] - np.array(l), axis=1) for l in LY.LAMPS], 0); conf *= np.clip((dl - 1.1) / 1.2, 0, 1)      # around the floodlights the lens veil is stronger than the surface
            okm = np.isin(nm, SITE_OK); conf[~okm] = 0; conf *= np.exp(-(np.abs(cr).max(1) / 1.2) ** 4); r = np.clip(r0 / d['e'], .12, 7); r[conf <= .02] = 1; fill = np.ones((n, 3), np.float32); ft = lambda i: np.c_[d['P'][i], d['N'][i] * .6]
            for m_ in np.unique(d['M'][okm]):       # plain concrete: a wide smooth field of the correction that also covers what no frame saw, plus the detail of what was seen
                j = np.nonzero(d['M'] == m_)[0]; sd = j[conf[j] > .05]
                if d['names'][m_] in PICS or len(sd) < 50: continue
                key = lambda i, s_: np.c_[np.floor(d['P'][i] / s_), np.round(d['N'][i] * 1.0)].astype(np.int64) @ np.array([1, 4096, 4096 ** 2, 7 ** 12 % 1000003 * 4096 ** 3 % 2 ** 50, 11 * 2 ** 50, 13 * 2 ** 53])
                def cells(i, s_, val=None, wt=None):
                    _, inv = np.unique(key(i, s_), return_inverse=True); nn = inv.max() + 1; w0 = np.ones(len(i)) if wt is None else wt; sw = np.bincount(inv, w0, nn); av = lambda x: np.stack([np.bincount(inv, w0 * x[:, q], nn) for q in range(x.shape[1])], 1) / np.maximum(sw, 1e-9)[:, None]
                    return av(np.c_[d['P'][i], d['N'][i] * .5]), sw, inv, (None if val is None else av(val))
                lr = np.log(np.clip(r[sd], .2, 5)); cp, cw, _, cv_ = cells(sd, .2, lr, conf[sd]); md = np.median(lr, 0); tp, _, ti, _ = cells(j, .12); cw = np.minimum(cw, np.percentile(cw, 75))
                dd, t_ = cKDTree(cp).query(tp, k=min(500, len(cp)), workers=-1); w_ = cw[t_] * (np.exp(-dd ** 2 / .32) + .04 * np.exp(-dd ** 2 / 2.) + .002 * np.exp(-dd ** 2 / 18.)); w0 = np.median(cw) * .004; vt = ((cv_[t_] * w_[..., None]).sum(1) + md * w0) / (w_.sum(1) + w0)[:, None]
                dd, t_ = cKDTree(tp).query(np.c_[d['P'][j], d['N'][j] * .5].astype(np.float32), k=6, workers=-1); w_ = 1 / (dd + .02) ** 2; v = (vt[t_] * w_[..., None]).sum(1) / w_.sum(1)[:, None]
                q = lr0[j] - v; qm = q.mean(1, keepdims=True); conf[j] *= np.exp(-(np.abs(q - qm).max(1) / .4) ** 4); tint = np.log(np.array([.92, 1.04, 1.12])) if d['names'][m_] == 'concd' else 0
                up = (d['P'][j][:, 2:3] > 6.3) & (d['names'][m_] == 'concd'); rr_ = np.clip(v + np.where(up, np.clip(qm, -.3, .25), np.clip(qm, -.9, .7) * .85), -2.1, 1.95) + tint; ff_ = np.clip(v, -2.1, 1.95) + tint
                if up.any():       # soot-stained girders: one hue as in the footage, not the green and red cast of single frames and of the bounced light
                    la = np.log(d['A'][j] * d['e'][j]); hue = np.log(TN.untone(np.array([80, 64.5, 57]) / 255.)); hue = hue - hue.mean()
                    for f_ in (rr_, ff_): c_ = la + f_; f_ += np.where(up, .75 * (hue - (c_ - c_.mean(1, keepdims=True))), 0)
                r[j] = np.exp(rr_); fill[j] = np.exp(ff_)
                conf[j] = np.minimum(conf[j] * .97, .97); log(d['names'][m_], len(j), 'seen cells', len(cp), 'median', np.exp(md).round(2))
            for pas in (0, 1):
                for m_ in np.unique(d['M'][okm]):
                    if d['names'][m_] not in PICS: continue
                    j = np.nonzero(d['M'] == m_)[0]; sd = j[conf[j] > .3]; pic = d['names'][m_] in PICS
                    if len(sd) < 50: continue
                    sd = rng.choice(sd, min(len(sd), 40000), False); un = j if pic or pas == 0 else j[conf[j] < .98]
                    if pas == 0 and len(un) > 400000: sub = rng.choice(un, 400000, False)
                    else: sub = un
                    dd, t_ = cKDTree(ft(sd)).query(ft(sub), k=300 if pic else 48, workers=-1); w_ = 1 / (dd + (1. if pic else .3 if pas == 0 else .06)) ** 2; v = (np.log(np.clip(r[sd], .25, 5))[t_] * w_[..., None]).sum(1) / (w_.sum(1) + (.5 if not pic else 0))[:, None]
                    if pas == 0 and len(un) > len(sub):       # the neighbourhood is smooth: worked out on a sample, taken over by all others
                        tt = cKDTree(ft(sub)).query(ft(un), k=3, workers=-1)[1]; v = v[tt].mean(1); sub = un
                    if pas == 0:      # colour far from the neighbourhood: a lens reflection or something in front
                        q = lr0[sub] - v; qm = q.mean(1, keepdims=True); conf[sub] *= np.exp(-(np.abs(q - qm).max(1) / .4) ** 4)
                        if not pic: r[sub] = np.exp(np.clip(v + qm + (q - qm) * .25, -2.1, 1.95))      # concrete: brightness texel by texel, colour only from the wider neighbourhood
                    else: lu = v.mean(1, keepdims=True); fill[sub] = np.exp((lu * .85 + (v - lu) * .6) * np.exp(-dd[:, :1] / 5))
                    if pic and pas == 1: conf[sub] = 0
            log(g, 'seen', round(float((conf > .05).mean()), 3)); conf_ = conf
        k = conf[:, None]; e2 = d['e'] * np.exp(np.log(r) * k + np.log(fill) * (1 - k)); out = d['E'].copy(); f = out.reshape(-1, 4); f[d['ii'], :3] = e2; rho = np.ones((d['h'] * d['w'], 3), np.float32); rho[d['ii']] = np.clip(e2 / d['e'], .1, 8); msk = np.zeros(d['h'] * d['w'], np.uint8); msk[d['ii']] = 1; msk = msk.reshape(d['h'], d['w'])
        # spread into the texels around the islands
        im = out[..., :3]; rh = rho.reshape(d['h'], d['w'], 3); m = msk.astype(np.float32)
        for _ in range(5):
            b = cv2.blur(m, (3, 3)); hole = (m == 0) & (b > 0); im[hole] = (cv2.blur(im * m[..., None], (3, 3)) / np.maximum(b, 1e-6)[..., None])[hole]; rh[hole] = (cv2.blur(rh * m[..., None], (3, 3)) / np.maximum(b, 1e-6)[..., None])[hole]; m[hole] = 1
        np.save(D + f'fin_{g}.npy', out.astype(np.float16)); np.save(D + f'rho_{g}.npy', rh.astype(np.float16)); log('wrote', g, 'median correction', np.median(r[conf_ > .3], 0).round(3))
if __name__ == '__main__': run((sys.argv[sys.argv.index('--groups') + 1] if '--groups' in sys.argv else 'ground,site').split(','))
