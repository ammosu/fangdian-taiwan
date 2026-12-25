# Ground, viaduct, walls, lamps and the distant surroundings
from lib import *
from layout import *
from mathutils.geometry import delaunay_2d_cdt
UU, NN, ZZ = V((*U, 0)), V((*N, 0)), V((0, 0, 1))
def Q(a, b, z=0):
    """point from along-road a and across b, measured from the origin"""
    return V((U[0] * a + N[0] * b, U[1] * a + N[1] * b, z))
def inside(p, poly):
    c = False; j = len(poly) - 1
    for i in range(len(poly)):
        if (poly[i][1] > p[1]) != (poly[j][1] > p[1]) and p[0] < (poly[j][0] - poly[i][0]) * (p[1] - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]: c = not c
        j = i
    return c

KERB_S, KERB_N, WALL_S, WALL_N = -10.05, 8.6, -12.0, 12.65      # across-road positions

def ground():
    set_group('ground')
    play = spl2(PLAY, 6); oval = spl2(OVAL, 6); blue = [(-2.6, -9)] + spl2(BLUE_W, 6, False) + [(14, 0), (14, -10)]; yel = spl2(YEL_E, 6); sun = circle2(SUN[0], SUN[1], SUN[2], 72)
    def band(b0, b1):       # long edges in short pieces: no slivers across the light map
        a = [-45 + 90 * i / 112 for i in range(113)]; return [tuple(Q(x, b0))[:2] for x in a] + [tuple(Q(x, b1))[:2] for x in a[::-1]]
    kerb = band(KERB_S, KERB_N); out = band(WALL_S, WALL_N)
    line = []       # dark joint between the oval / grey field and the brick
    vs = []; es = []
    def add(poly, closed=True):
        o = len(vs); vs.extend(V(p) for p in poly); n = len(poly); es.extend((o + i, o + (i + 1) % n) for i in range(n if closed else n - 1))
    for p in (play, oval, yel, sun, kerb, out): add(p)
    add(blue[1:-2], False)
    vs.extend(V((x * .8, y * .8)) for x in range(-32, 33) for y in range(-20, 19))       # inner points: the paving follows the measured slope
    # joint line: offset of the border by 6 cm, from the oval's north-east round its east side to the south-west
    jl = [p for p in oval if p[0] > -8.1 and p[1] < 3.6]; jl.sort(key=lambda p: -p[1]); ext = [p for p in play if -8.2 < p[0] < -3.5 and p[1] < -4.3]; ext.sort(key=lambda p: p[0] - p[1] * 0 ); 
    vv, ee, ff, _, _, _ = delaunay_2d_cdt(vs, es, [], 0, 1e-5)
    regs = {}
    for f in ff:
        c = sum((vv[i] for i in f), V((0, 0))) / len(f)
        m = 'g_yel' if inside(c, sun) else 'g_yel' if inside(c, yel) else 'g_oval' if inside(c, oval) else ('g_blue' if inside(c, blue) else 'g_grey') if inside(c, play) else 'g_brick' if inside(c, kerb) else 'g_pave' if inside(c, out) else None
        if m: regs.setdefault(m, []).append(f)
    for m, fs in regs.items():
        ids = sorted({i for f in fs for i in f}); mp = {i: k for k, i in enumerate(ids)}
        z = 0
        v = [(vv[i].x, vv[i].y, z) for i in ids]; fo = []
        for f in fs:
            a, b, c = (vv[i] for i in f[:3]); fo.append(tuple(mp[i] for i in (f if (b - a).cross(c - a) > 0 else f[::-1])))
        ob = mesh('ground_' + m, v, fo, m, False, uvs=[(p[0] * U[0] + p[1] * U[1], p[0] * N[0] + p[1] * N[1]) for p in v])
        me = ob.data
        if me.polygons[0].normal.z < 0: me.flip_normals()
    # joint strips
    def strip(pts, w, mat='g_line', z=.0025):
        P_ = [V((p[0], p[1], z)) for p in pts]; L_, R_ = [], []
        for i, p in enumerate(P_):
            t = (P_[min(i + 1, len(P_) - 1)] - P_[max(i - 1, 0)]).normalized(); s = V((-t.y, t.x, 0)); L_.append(p + s * w / 2); R_.append(p - s * w / 2)
        n = len(P_); ob = mesh('joint', L_ + R_, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], mat, False, uvs=[(p.x, p.y) for p in L_ + R_])
        if ob.data.polygons[0].normal.z < 0: ob.data.flip_normals()
    i0 = min(range(len(oval)), key=lambda i: math.hypot(oval[i][0] + 7.35, oval[i][1] - 3.5)); i1 = min(range(len(oval)), key=lambda i: math.hypot(oval[i][0] + 8.1, oval[i][1] + 4.3))
    n = len(oval); k = (i0 - i1) % n; strip([oval[(i1 + q) % n] for q in range(k + 1)], .075) if k < n / 2 else strip([oval[(i0 + q) % n] for q in range((i1 - i0) % n + 1)], .075)
    j0 = min(range(len(play)), key=lambda i: math.hypot(play[i][0] + 8.05, play[i][1] + 4.4)); j1 = min(range(len(play)), key=lambda i: math.hypot(play[i][0] - 7.5, play[i][1] + 7.85))
    n = len(play); a, b = (j1, j0) if (j0 - j1) % n < (j1 - j0) % n else (j0, j1); strip([play[(a + q) % n] for q in range((b - a) % n + 1)], .035)
    j0 = min(range(len(play)), key=lambda i: math.hypot(play[i][0] + .5, play[i][1] - 4.45)); j1 = min(range(len(play)), key=lambda i: math.hypot(play[i][0] - 11.6, play[i][1] - 2.7)); strip([play[(j0 + q) % n] for q in range((j1 - j0) % n + 1)], .03)
    # drain covers in the brick band
    for x, y in ((-2.05, -7.35), (.58, -7.52), (1.42, -7.55), (12.06, -1.76)): box('drain', (.32, .20, .012), 'iron', basis((x, y, .002), UU, NN, ZZ), 0)
    # low kerbs
    for b in (KERB_S, KERB_N):      # a pale strip of concrete, almost flush; short pieces so that it follows the ground
        v = []; f = []; n = 112
        for i in range(n + 1): a = -45 + 90 * i / n; v += [Q(a, b - .03, -.03), Q(a, b - .026, .012), Q(a, b + .026, .012), Q(a, b + .03, -.03)]
        for i in range(n): k = 4 * i; f += [(k + j, k + 4 + j, k + 5 + j, k + 1 + j) for j in range(3)]
        mesh('kerb', v, f, 'conc', False)

def column(a, b, w=2.5, d=1.9, h=3.55, mat='pier'):
    """viaduct column with a haunch; a = along-road position of its west face"""
    c = Q(a, b); o = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
    M = basis(Q(a + d / 2, b, h / 2), UU, NN, ZZ); box('column', (d, w, h), mat, M, .03, 2)

def bent(a, cols, lo, hi, d=1.9, zs=4.0, zt=6.3):
    """pier: columns + cap beam with sloping haunches, as one outline in the across-height plane"""
    o = [(lo, zt), (lo, zs + .3)]
    top = 3.55
    for b in cols: column(a, b, d=d)
    pts = [(lo, zt), (lo, 4.6)]
    for b in cols: pts += [(b - 1.95, zs), (b - 1.25, top), (b + 1.25, top), (b + 1.95, zs)]
    pts += [(hi, 4.6), (hi, zt)]
    M = basis(Q(a + d / 2, 0, 0), NN, ZZ, UU)
    plate('cap', pts, [], d, M, 'concd', .03, 1)

W_A = -18.8; E_A = 14.78       # along-road position of the two piers' inner faces
COLS_W = (-9.0, -.52, 7.94); COLS_E = (-8.6, .20, 9.31)
GIRDERS = (8.82, 4.53, .24, -4.03, -8.37, -12.66); Z_G = 6.42       # across-road positions and underside: girder edges triangulated between v07 and v08 (6.45), equal spacing, and the shadows of the floodlight fixed below (6.4)
def viaduct():
    set_group('site')
    bent(W_A - 1.9, COLS_W, -13.0, 11.6, zs=4.0, zt=6.27)
    bent(E_A, COLS_E, -13.0, 11.6, zs=3.95, zt=6.27)
    for b in GIRDERS:
        o = [(-.65, 0), (.65, 0), (.65, .20), (.20, .42), (.17, .60), (.17, 1.55), (.45, 1.80), (.45, 1.95), (-.45, 1.95), (-.45, 1.80), (-.17, 1.55), (-.17, .60), (-.20, .42), (-.65, .20)]
        for a0, a1 in ((-52, W_A - 1.05), (W_A - .95, E_A + .92), (E_A + 1.0, 50)):
            r = [[Q(a, b + x, Z_G + z) for x, z in o] for a in (a0, a1)]; ob = loft('girder', r, 'concd', True, True, angle=20)
        for a in (W_A - .5, W_A - 1.4, E_A + .5, E_A + 1.4): box('bearing', (.5, .7, .2), 'conc', basis(Q(a, b, Z_G - .08), UU, NN, ZZ), .01)
    gs = sorted(GIRDERS)
    for a in (-34.8, -27.6, -20.4, -13.2, -5.98, 1.22, 8.44, 15.65, 22.9, 30.1, 37.3):
        for b0, b1 in zip(gs, gs[1:]): box('diaphragm', (.25, b1 - b0 - .3, 1.72), 'concd', basis(Q(a, (b0 + b1) / 2, Z_G + 1.16), UU, NN, ZZ), .02, 1)
    box('slab', (104, 24.4, .28), 'concd', basis(Q(-1, -1.35, Z_G + 2.09), UU, NN, ZZ))
    for b, s in ((10.85, 1), (-13.55, -1)): beam('fascia', Q(-52, b, Z_G + 2.35), Q(50, b, Z_G + 2.35), .25, 1.3, 'conc', .02)

RAMP = [(-13.43, 12.17, 1.359), (-9.59, 12.01, 1.295), (-7.24, 11.85, 1.104), (-3.83, 11.63, 0.826), (0.01, 11.42, 0.592), (3.52, 11.27, 0.32)]      # (a, b, wall top)
FENCE_S = ((-18.7, -10.45), (-14.75, -11.95))
def hedge(name, a, b, z0, z1, w, n=0):
    """clipped hedge: lumpy box"""
    import random
    rnd = random.Random(7); a, b = V(a), V(b); L_ = (b - a).length; d = (b - a) / L_; s = ZZ.cross(d); nx = max(2, int(L_ / .13)); prof = [(-.5, 0), (-.52, .35), (-.5, .75), (-.38, .97), (-.1, 1.02), (.2, 1.0), (.42, .95), (.5, .7), (.52, .3), (.5, 0)]
    rings = [[a + d * (L_ * i / nx) + s * (w * (u + rnd.uniform(-.05, .05))) + ZZ * (z0 + (z1 - z0) * (v + rnd.uniform(-.09, .07) * (v > .1))) for u, v in prof] for i in range(nx + 1)]
    return loft(name, rings, 'hedge', angle=80)
def walls():
    set_group('site')
    # south retaining wall, along the street; turns north behind the outdoor gym
    beam('wall_s', Q(-14.7, WALL_S - .15, .72), Q(20, WALL_S - .15, .72), .3, 1.46, 'wall', .02); beam('wall_s', Q(20, WALL_S - .15, .58), Q(30.9, WALL_S - .15, .52), .3, 1.24, 'wall', .02); beam('coping', Q(-14.7, WALL_S - .13, 1.305), Q(20, WALL_S - .13, 1.305), .36, .295, 'wall', .015); hedge('hedge_s', Q(-14.7, WALL_S - .72, 0), Q(19.5, WALL_S - .72, 0), 1.25, 1.67, .75)
    beam('wall_s', Q(30.9, WALL_S, .54), Q(31.8, -1.5, .60), .3, 1.24, 'wall', .02)
    beam('wall_n', Q(1.5, 12.65, .62), Q(47, 12.65, .62), .3, 1.25, 'wall', .02); hedge('hedge_n', Q(1.5, 13.2, 0), Q(47, 13.2, 0), 1.1, 1.58, .9)
    # ramp: sloping wall with a picket fence
    v = []; f = []
    for a, b, h in RAMP: v += [Q(a, b, -.05), Q(a, b, h), Q(a, b + .25, h), Q(a, b + .25, -.05)]
    for i in range(len(RAMP) - 1): k = 4 * i; f += [(k, k + 4, k + 5, k + 1), (k + 1, k + 5, k + 6, k + 2), (k + 2, k + 6, k + 7, k + 3)]
    f += [(0, 1, 2, 3)]; mesh('wall_r', v, f, 'wallr', False)
    def at(a):
        for p, q in zip(RAMP, RAMP[1:]):
            if a <= q[0]: t = (a - p[0]) / (q[0] - p[0]); return Q(a, p[1] + (q[1] - p[1]) * t + .125, p[2] + (q[2] - p[2]) * t)
        return Q(RAMP[-1][0], RAMP[-1][1] + .125, RAMP[-1][2])
    a = RAMP[0][0] + .05; vs = []; fs = []; H = .98
    while a < RAMP[-1][0]:
        p = at(a); big = .021; k = len(vs)
        for x, y in ((-big, -.012), (big, -.012), (big, .012), (-big, .012)):
            for z in (.04, H): vs.append(p + UU * x + NN * y + ZZ * z)
        for i in range(4): j = (i + 1) % 4; fs.append((k + 2 * i, k + 2 * j, k + 2 * j + 1, k + 2 * i + 1))
        fs.append((k + 1, k + 3, k + 5, k + 7)); a += .118
    mesh('picket', vs, fs, 'picket', False)
    for z in (H - .34, H - .012): 
        for p, q in zip(RAMP, RAMP[1:]): beam('picketrail', at(p[0] + .001) + ZZ * z, at(q[0]) + ZZ * z, .022, .03, 'picket')
    # printed panels between the west columns and in the south-west corner
    def panel(p, q, m, z0=.20, z1=2.03, posts_=(0, .5, 1)):
        p, q = V(p), V(q); d = (q - p).normalized(); nrm = ZZ.cross(d); ob = mesh('fence', [p + ZZ * z0, q + ZZ * z0, q + ZZ * z1, p + ZZ * z1], [(0, 1, 2, 3)], m, False, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        for z in (z0, z1): beam('fenceframe', p + ZZ * z, q + ZZ * z, .05, .075, 'white', .005)
        for t in posts_: c = p.lerp(q, t); box('fenceframe', (.075, .05, z1 - .06), 'white', basis(c + ZZ * (z1 / 2 + .03), d, nrm, ZZ), .005)
    A = W_A - .02
    panel(Q(A, -7.95), Q(A, -1.78), 'fence1'); panel(Q(A, .84), Q(A, 6.75), 'fence2'); panel(Q(A, 9.25), Q(A, 13.0), 'fence3', posts_=(0, 1)); panel(Q(*FENCE_S[1]), Q(*FENCE_S[0]), 'fence4')
    # white plastic cone against the middle column
    c = Q(W_A + .16, -.02); lathe('cone', [(.10, 0), (.10, .03), (.085, .05), (.085, .55), (.07, .70), (.03, .90), (.012, 1.05), (0, 1.06)], 'white', Matrix.Translation(c), 20)
    # P28 plate on the east pier
    M = basis(Q(E_A - .006, -.08, 0) + V((0, 0, 2.245)), NN * -1, ZZ, UU * -1); x0 = Q(E_A - .012, 0)
    c1, c2 = V((14.70, -1.61, 0)), V((14.63, -2.10, 0)); b1, b2 = c1.dot(NN), c2.dot(NN); v = [Q(E_A - .012, b, z) for b, z in ((b1, 2.115), (b2, 2.115), (b2, 2.375), (b1, 2.375))]
    mesh('p28', v, [(0, 1, 2, 3)], 'sign28', False, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)]); 
    # steel service door and pipes on the second east pier
    box('door', (.38, 1.10, 3.62), 'door', basis(Q(E_A - .20, 9.73, 1.80), UU, NN, ZZ), .008); box('door', (.30, .20, 3.62), 'door', basis(Q(E_A - .15, 10.39, 1.80), UU, NN, ZZ), .008)
    for k in range(6):
        b1 = 10.80 - k * .205; b0 = 11.72 - k * .235; tube('pipe', rounded([Q(E_A + .7, b0 + .55, 8.0), Q(E_A - .09, b0, 7.35), Q(E_A - .09, b1 + .24, 6.45 - k * .03), Q(E_A - .09, b1, 5.35), Q(E_A - .09, b1 - .03, 3.5)], .5, 8), .062, 'pipe', 12)
    # tall street light south of the wall
    p = V((-6.6, -15.7, 0)); cyl('poleS', p, p + ZZ * 3.9, .045, 'steelp', 12); dome('poleSlamp', p + ZZ * 3.86, .17, .22, 'glow_cold', (0, 0, 1), 16)
    # outdoor gym seen past the east pier
    for (x, y), h in (((22.4, -10.2), 2.5), ((20.5, -8.9), 2.38), ((19.1, -8.45), 1.82)): cyl('gympost', (x, y, 0), (x, y, h), .055, 'blue', 16); dome('gymcap', (x, y, h), .06, .06, 'yellow')
    cyl('gymbar', (22.4, -10.2, 2.15), (20.5, -8.9, 2.15), .022, 'yellowp', 10); cyl('gymbar', (20.5, -8.9, 1.72), (19.1, -8.45, 1.72), .022, 'yellowp', 10)
    for x, y in ((20.6, -11.0), (19.9, -11.15)): cyl('gympost', (x, y, 0), (x, y, .95), .06, 'dkgreen', 14); cyl('gympost', (x + .16, y - .02, 0), (x + .16, y - .02, .9), .035, 'white', 12)
    for x, y, X_, Y_ in ((20.6, -11.0, 20.95, -10.55), (19.9, -11.15, 20.42, -11.0)): tube('gymarm', rounded([(x, y, .9), (x + (X_ - x) * .25, y + (Y_ - y) * .25, 1.02), (X_, Y_, 1.2)], .06), .022, 'dkgreen', 10)
    tube('gymarm', rounded([(20.95, -10.55, 1.2), (20.42, -11.0, 1.2)], .02), .022, 'dkgreen', 10)
    x, y = 21.6, -8.92; cyl('gympost', (x, y, 0), (x, y, 1.02), .035, 'dkgreen', 12); tube('gymarm', [(x + .10, y + .12, 1.0), (x - .10, y - .12, 1.0)], .016, 'dkgreen', 8)
    for k in (-1, 1): tube('gymarm', rounded([(x, y, .30), (x - .06 + k * .07, y - .10 + k * .08, .62), (x - .06 + k * .07, y - .10 + k * .08, .12), (x - .2 + k * .07, y - .28 + k * .08, .06)], .05), .018, 'white', 8)

def street_lamp(x, y, h=3.1, mat='glow_blue'):
    set_group('site')
    beam('lampplinth', (x - .24, y + .034, .01), (x + .24, y - .034, .01), .36, .06, 'concd', .01)
    lathe('lampbase', [(.12, .10), (.12, .12), (.095, .16), (.09, .55), (.07, .62), (.048, .75), (.044, 1.2)] + ([] if 'east' in mat else [(.040, h - .18), (.055, h - .15), (.055, h - .09), (.12, h - .085)]), 'black', Matrix.Translation((x, y, 0)), 20)
    if 'east' in mat: lathe('lampbase', [(.040, 1.2), (.040, h - .18), (.055, h - .15), (.055, h - .09), (.12, h - .085)], 'steelp', Matrix.Translation((x, y, 0)), 20); [lathe('lampbase', [(.050, z), (.052, z + .01), (.052, z + .035), (.050, z + .045)], 'white', Matrix.Translation((x, y, 0)), 20) for z in (.94, 1.18)]
    # lantern: glass wide at the top, dark roof (v10/0113, v10/0151, v07/0273)
    T_ = Matrix.Translation((x, y, 0)); lathe('lamphead', [(.128, h - .09), (.138, h - .085), (.186, h + .055)], mat, T_, 24); lathe('lamphead', [(.188, h + .066), (.150, h + .10), (.075, h + .145), (.03, h + .175), (0, h + .18)], 'black', T_, 24)
    lathe('lampcap', [(.186, h + .054), (.198, h + .056), (.198, h + .066), (.186, h + .068), (.140, h + .092), (.07, h + .134), (0, h + .15)], 'black', T_, 24)

STREET = [(-7.3, 8.65, 'glow_blue'), (-17.4, 10.6, 'glow_blue'), (1.98, 8.39, 'glow_blue'), (20.7, 5.5, 'glow_blue'), (-19.3, -8.0, 'glow_blue'), (-.25, -9.35, 'glow_warm'), (-9.75, -9.0, 'glow_warm'), (16.8, -10.45, 'glow_warm'), (11.45, 6.97, 'glow_east')]
def lamps():
    for x, y, m in STREET: street_lamp(x, y, mat=m)
    set_group('site')
    for x, y, z in LAMPS:
        box('flood', (.36, .22, .10), 'black', basis((x, y, z + .06), UU, NN, ZZ), .02); box('floodglass', (.30, .17, .012), 'glow_flood', basis((x, y, z), UU, NN, ZZ)); cyl('floodstem', (x, y, z + .1), (x, y, z + .7), .02, 'black', 8)

def distance():
    """photographic distance on a closed wall (see tools/backdrop.py)"""
    import ring
    set_group('far'); p = ring.path(); L_ = ring.lengths(p); tot = L_[-1]; n = len(p); h = min(range(n), key=lambda i: abs(L_[i] - tot / 2))
    # split exactly at half length
    f = (tot / 2 - L_[h]) / (L_[h + 1] - L_[h]) if L_[h] <= tot / 2 else (tot / 2 - L_[h - 1]) / (L_[h] - L_[h - 1]); i = h if L_[h] <= tot / 2 else h - 1; mid = tuple(p[i][k] + (p[(i + 1) % n][k] - p[i][k]) * f for k in (0, 1))
    a = [(q, L_[k]) for k, q in enumerate(p[:i + 1])] + [(mid, tot / 2)]; b = [(mid, tot / 2)] + [(p[k % n], L_[k]) for k in range(i + 1, n + 1)]
    for q, ps in enumerate((a, b)):
        v = [Q(*c, ring.Z0) for c, _ in ps] + [Q(*c, ring.Z1) for c, _ in ps]; m = len(ps); uv = [((l - q * tot / 2) / (tot / 2), z) for z in (0, 1) for _, l in ps]
        ob = mesh('ring', v, [(k + 1, k, m + k, m + k + 1) for k in range(m - 1)], 'backdrop%d' % q, True, uvs=uv); ob.visible_diffuse = False; ob.visible_shadow = False
        if ob.data.polygons[0].normal.dot(Q(0, 0, 5) - ob.data.vertices[0].co) < 0: ob.data.flip_normals()
def build():
    ground(); viaduct(); walls(); lamps(); distance()
