# python tools/lm_borders.py : texels on the border of a light map island are half outside the surface and come out too dark (visible as dark seams).
# They are replaced by their inner neighbours, and the margins are grown again.  Works on the raw bake in place, before tools/denoise_lm.py
import numpy as np, cv2, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); D = ROOT + '/.work/bake/'; t0 = time.time()
def coverage(g, h, w):
    z = np.load(D + f'geo_{g}.npz'); m = np.zeros((h, w), np.uint8)
    for k in range(len(z['names'])):
        t = np.round((z[f'l{k}'][z[f'i{k}'].reshape(-1, 3)] * [w, -h] + [-.5, h - .5]) * 16).astype(np.int32)
        for q in t: cv2.fillConvexPoly(m, q, 1, cv2.LINE_8, 4)
    return m
def spread(im, m, n):
    m = m.astype(np.float32); im = im * m[..., None]
    for _ in range(n):
        b = cv2.blur(m, (3, 3)); hole = (m == 0) & (b > 1e-6); im[hole] = (cv2.blur(im, (3, 3)) / np.maximum(b, 1e-6)[..., None])[hole]; m[hole] = 1
    return im, m > 0
def seams(g):
    """sheets that dive under one another: the hidden strip is black and bleeds into the visible edge. After the denoiser: narrow dark strips take the light beside them"""
    p = D + f'lm_{g}.npy'; a = np.load(p).astype(np.float32); h, w = a.shape[:2]; m = coverage(g, h, w); l = cv2.medianBlur(a[..., :3].mean(-1).astype(np.float32), 5); K = lambda k: np.ones((2 * k + 1, 2 * k + 1), np.uint8)
    hi = cv2.dilate(l * (m > 0), K(3)); dark = ((a[..., :3].mean(-1) < .30 * hi) & (m > 0)).astype(np.uint8); wide = cv2.dilate(cv2.erode(dark, K(2)), K(3)); n, lab, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8); big = (st[:, cv2.CC_STAT_AREA] > 12)[lab] & (lab > 0)
    nar = (dark > 0) & (wide == 0) & big; f, got = spread(a[..., :3].copy(), (m > 0) & (dark == 0), 4); f = cv2.blur(f, (3, 3)); a[..., :3][nar & got] = f[nar & got]; np.save(p, a.astype(np.float16)); print(g, 'seam texels', int(nar.sum()), '%.0f s' % (time.time() - t0), flush=True)
def stitch(g, px=3, reach=.02):
    """both sides of a cut in the layout get the same light: texels near an island border take the median of the inner texels around them in space"""
    from scipy.spatial import cKDTree
    import refine
    p = D + f'lm_{g}.npy'; a = np.load(p).astype(np.float32); h, w = a.shape[:2]; P, N, _, M, _ = refine.raster(g, h, w); m = coverage(g, h, w) & (M >= 0).astype(np.uint8)
    d = cv2.distanceTransform(np.pad(m, 1), cv2.DIST_L2, 3)[1:-1, 1:-1]; core = np.nonzero((d > px).ravel())[0]; edge = np.nonzero(((d > 0) & (d <= px)).ravel())[0]; ft = lambda i: np.c_[P.reshape(-1, 3)[i], N.reshape(-1, 3)[i] * .02]; V = a[..., :3].reshape(-1, 3)
    dd, t = cKDTree(ft(core)).query(ft(edge), k=16, workers=-1, distance_upper_bound=reach); n = (dd < 9).sum(1); ok = n >= 6; t = t[ok]; c = np.where(t < len(core), core[np.minimum(t, len(core) - 1)], -1); v = np.where((c >= 0)[..., None], V[np.maximum(c, 0)], np.nan); l = np.nanmean(v, 2); v[l < .35 * np.nanmax(l, 1, keepdims=True)] = np.nan      # what lies hidden under the next sheet is black and does not count
    V[edge[ok]] = np.nanmedian(v, 1)
    f, got = spread(a[..., :3].copy(), m > 0, 5); a[..., :3] = np.where((m > 0)[..., None], a[..., :3], np.where(got[..., None], f, a[..., :3])); np.save(p, a.astype(np.float16)); print(g, 'stitched', int(ok.sum()), 'of', len(edge), '%.0f s' % (time.time() - t0), flush=True)
if __name__ == '__main__' and '--seams' in sys.argv: seams('slides'); stitch('slides'); seams('slides'); seams('struct')
elif __name__ == '__main__':
    for g in (sys.argv[1].split(',') if len(sys.argv) > 1 else ['struct', 'slides', 'small', 'site']):
        p = D + f'lm_{g}.npy'; a = np.load(p).astype(np.float32); h, w = a.shape[:2]; m = coverage(g, h, w); core = cv2.erode(m, np.ones((3, 3), np.uint8)); im, ok = spread(a[..., :3].copy(), core, 5)
        thin = (m > 0) & (cv2.dilate(core, np.ones((5, 5), np.uint8)) == 0); im2, ok2 = spread(a[..., :3].copy(), m, 4); out = np.where(ok[..., None], im, im2); out[thin] = a[..., :3][thin]
        a[..., :3] = out; a[..., 3] = (ok | ok2); np.save(p, a.astype(np.float16)); print(g, 'covered', round(float(m.mean()), 3), 'core', round(float(core.mean()), 3), 'thin', int(thin.sum()), '%.0f s' % (time.time() - t0), flush=True)
