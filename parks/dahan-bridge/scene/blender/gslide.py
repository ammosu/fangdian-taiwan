# The green slide as numpy grids in local metres (a = along the slide on plan, l = sideways, z up).
# One ring profile runs down one side, round the front and up the other; the ribbed bed fills it, its ribs fanning out at the exit.
import numpy as np, math
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(min(1., max(0., x)))
#            distance inside the edge, height as part of the wall height
FLANK = [(1.25, -.045), (1.0, 0), (.74, .022), (.54, .09), (.41, .22), (.32, .42), (.25, .64), (.17, .83), (.08, .95), (0, 1.0), (-.012, 1.012), (-.036, 1.01), (-.052, .96), (-.0605, .87), (-.060, .76), (-.052, .68)]
#            the front edge: rolls straight down to the ground (metres)
FRONT = [(.100, -.003), (.085, 0), (.072, .0005), (.060, 0), (.049, -.0015), (.039, -.004), (.029, -.008), (.019, -.014), (.010, -.022), (.003, -.032), (-.003, -.043), (-.007, -.055), (-.009, -.068), (-.008, -.080), (-.004, -.092), (.004, -.102)]
PITCH = .036; BANDS = (.18, .42, .66); PS = math.radians(52)
def groove(ph, w=.17): return np.exp(-((ph - np.round(ph)) / w) ** 2)
def build(prof, R=.325, RA=.44, nphi=72, nc=113, HK=.42, H0=.225, FS=.62, FL=.36, LOW=.0, LIFT=0.):
    prof = np.array(prof, float); prof = prof[prof[:, 0] <= 1.775]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; tot = s[-1]
    q = np.unique(np.round(np.r_[np.linspace(0, tot, 64)] , 5)); q = np.array([v for v in q if min(abs(v - b * tot) for b in BANDS) > .034]); q = np.sort(np.r_[q, np.concatenate([b * tot + np.linspace(-.032, .032, 17) for b in BANDS])]); A, Z = np.interp(q, s, prof[:, 0]), np.interp(q, s, prof[:, 1]); f = q / tot; n = len(q)
    zb = lambda a: np.interp(a, np.r_[A, 1.90, 2.05, 2.21, 2.3], np.r_[Z, .134 + LIFT, .124 + LIFT, .119 + LIFT, .117 + LIFT])
    fl = np.array([sm((v - FS) / FL) for v in f]); W = .205 + (R - .205) * fl; H = H0 * (1 - HK * fl) * np.array([.4 + .6 * sm(v / .10) for v in f]); DW = .38 * W; tg = np.stack([np.gradient(A), np.gradient(Z)], 1); tg /= np.linalg.norm(tg, axis=1)[:, None]
    st = []         # (edge point a, l, base z, inward a, l, up a, z, wall height, inner width, flank weight, ground weight, rib phase)
    for i in range(n): st.append((A[i], W[i], Z[i], 0, -1, -tg[i, 1], tg[i, 0], H[i], DW[i], 1., sm((A[i] - 1.38) / .16), 9.))
    w0 = 1 - .38
    for k in range(1, nphi):
        ph = math.pi / 2 - math.pi * k / nphi; g = sm((abs(ph) - math.radians(14)) / math.radians(62)); c, s_ = math.cos(ph), math.sin(ph); m_ = math.hypot(c / RA, s_ / R); st.append((A[-1] + RA * c, R * s_, None, -c / RA / m_, -s_ / R / m_, 0, 1, H[-1], DW[-1], g, 1., ph / PS * w0 * .205 / PITCH))
    for i in range(n)[::-1]: a = list(st[i]); a[1] = -a[1]; a[4] = 1; st.append(tuple(a))
    ring = []
    for a, l, z, ia, il, ua, uz, h, dw, g, gw, ph in st:
        row = []; fluting = (1 - g) * (groove(ph, .2) if abs(ph) < 8 else 0)
        for j, ((d1, y1), (d2, y2)) in enumerate(zip(FLANK, FRONT)):
            d1 = d1 * dw if d1 > 0 else d1; y1 = y1 * h; d = d2 + (d1 - d2) * g; y = y2 + (y1 - y2) * g; k = sm((j - 2) / 5); d += .0065 * fluting * k; y -= .0045 * fluting * k; pa, pl = a + ia * d, l + il * d; base = float(zb(min(pa, 2.21))) if z is None else z; row.append((pa + ua * y, pl, base + uz * y))
        pa, pl, pz = row[-1]
        for t, d in ((.35, .004), (.70, .010), (.93, .022), (1.0, .040)): row.append((pa + ia * d, pl + il * d, pz + ((LOW if gw > 0 else pz) - pz) * t * gw - .012 * t * (1 - gw)))
        ring.append(row)
    ring = np.array(ring); c = np.linspace(-1, 1, nc); iE = int(np.argmin(abs(A - 1.50))); bed = []
    for i in range(iE + 1):
        w = W[i] - DW[i]; b = min((abs(q[i] - v * tot), v) for v in BANDS); on = sm((b[0] - .020) / .010); x = c * w; y = -.0055 * groove(x / PITCH) * on * np.array([sm((1 - abs(v)) / .08) for v in c])
        if b[0] < .034: e = q[i] - b[1] * tot; y = y + .0055 * (math.exp(-((e - .011) / .0045) ** 2) + math.exp(-((e + .011) / .0045) ** 2))
        bed.append(np.stack([A[i] - tg[i, 1] * y, x, Z[i] + tg[i, 0] * y], 1))
    inner = ring[:, 1]; m0, m1 = iE, len(ring) - 1 - iE; mid = inner[m0:m1 + 1]; k = [i for i in range(len(st)) if n <= i < n + nphi - 1]; phs = np.array([math.pi / 2 - math.pi * (i - n + 1) / nphi for i in k]); a0 = k[int(np.argmin(abs(phs - PS)))]; a1 = k[int(np.argmin(abs(phs + PS)))]
    def res(P, m): P = np.array(P)[:, :2]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, L[-1], m); return np.stack([np.interp(t, L, P[:, j]) for j in (0, 1)], 1)
    nt = 40; Lf = res(inner[m1:a1 - 1:-1], nt); Rt = res(inner[m0:a0 + 1], nt); Bo = res(inner[a0:a1 + 1][::-1], nc); To = np.stack([np.full(nc, A[iE]), c * (W[iE] - DW[iE])], 1); u = (c + 1) / 2; x0 = c * (W[iE] - DW[iE]); patch = []
    for j in range(nt):
        t = j / (nt - 1); P = (1 - t) * To + t * Bo + (1 - u)[:, None] * Lf[j] + u[:, None] * Rt[j] - ((1 - t) * ((1 - u)[:, None] * To[0] + u[:, None] * To[-1]) + t * ((1 - u)[:, None] * Bo[0] + u[:, None] * Bo[-1])); wd = np.linalg.norm(np.gradient(P, axis=0), axis=1) / max(1e-9, np.linalg.norm(To[1] - To[0])); z = zb(P[:, 0]) - .0050 * groove(x0 / PITCH) * (1 - .35 * t) * sm((1 - t) / .10) * np.array([sm((1 - abs(v)) / .08) for v in c]); patch.append(np.c_[P, z])
    return dict(ring=ring, bed=np.array(bed), exit=np.array(patch), A=A, Z=Z, W=W, H=H, f=f, tg=tg)
if __name__ == '__main__':
    import matplotlib; matplotlib.use('Agg')
