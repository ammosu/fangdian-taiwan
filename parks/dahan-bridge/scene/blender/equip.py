# Playground equipment
from lib import *
from layout import *
import layout as L
import scoop, numpy as np

UU, NN, ZZ = V((*U, 0)), V((*N, 0)), V((0, 0, 1))
def p3(s, t=0, z=0): return V(P(s, t, z))
def rowM(s, t, face=1):   # panel plane along the deck; local x = -U when facing +N
    return basis(P(s, t, 0), -UU if face > 0 else UU, ZZ, NN * face)
def colM(s, t, face=-1):
    return basis(P(s, t, 0), NN if face > 0 else -NN, ZZ, UU * face)

def arch(w, z0, z1, zt, flat=.10, n=20, r=.02, pw=1.):
    h = w / 2; o = [(-h, z0 + r), (-h + r, z0), (h - r, z0), (h, z0 + r), (h, z1 - r), (h - r, z1)]
    xe = min(h - w * flat, h - r - .008)      # the flat part must reach past the rounded corner, or the outline folds back on itself
    for k in range(n + 1):
        x = xe - 2 * xe * k / n; c = .5 + .5 * math.cos(math.pi * abs(x) / xe); o.append((x, z1 + (zt - z1) * c ** pw))
    return o + [(-h + r, z1), (-h, z1 - r)]

def collar(xy, z, ang=0, mat='blue'):
    x, y = xy; M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(ang, 4, 'Z')
    lathe('collar', [(R_POST, -.026), (R_POST + .012, -.024), (R_POST + .016, -.012), (R_POST + .016, .012), (R_POST + .012, .024), (R_POST, .026)], mat, M, 24)
    for s in (-1, 1):
        box('lug', (.03, .034, .045), mat, M @ Matrix.Translation((s * (R_POST + .026), 0, 0)), .006, 1)
        cyl('lugbolt', M @ V((s * (R_POST + .028), -.024, 0)), M @ V((s * (R_POST + .028), .024, 0)), .007, 'steel', 8)

def posts():
    set_group('struct')
    for k, (x, y, h) in POSTS.items():
        tube('post_' + k, [(x, y, 0), (x, y, h)], R_POST, 'blue', 28)
        lathe('cap_' + k, [(R_POST + .004, -.006), (.0615, -.004), (.0625, .004), (.060, .017), (.052, .033), (.038, .045), (.02, .052), (0, .054)], 'yellow', Matrix.Translation((x, y, h)), 28)
    c = {'O1': [1.722, .527, .257], 'O2': [1.724, .521, .245], 'C1': [2.143, 1.851, 1.077, .798], 'B1': [2.261, 1.855, .974, .79], 'T1': [1.72, 1.24, .30, .20], 'S1': [1.72, 1.25, .36, .22],
         'S2': [1.25, .36, .22], 'B2': [2.20, 1.86, .97, .79], 'C2': [2.20, 2.12, 1.86, 1.05, .80], 'D1': [2.13, 1.05], 'D2': [2.13, 1.05], 'Ec': [2.13, 1.05], 'Ed': [2.13, 1.05], 'Ea': [2.13, 1.05], 'Eb': [2.13, 1.05],
         'L1': [2.26, .306], 'L2': [2.26, 1.24, .32, .20]}
    for k, zs in c.items():
        for i, z in enumerate(zs): collar(POSTS[k][:2], z, math.atan2(U[1], U[0]) + (math.pi / 2 if i % 2 else 0))

def decks():
    set_group('struct')
    a = .05
    def deck(s0, s1, z, t0=-SY + a, t1=-a, name='deck'):
        M = basis(p3((s0 + s1) / 2, (t0 + t1) / 2, z - .01), UU, NN, ZZ)
        box(name, (s1 - s0, t1 - t0, .02), 'deck', M)
        for t in (t0 + .012, t1 - .012): beam(name + '_skirt', p3(s0, t, z - .06), p3(s1, t, z - .06), .024, .12, 'black', .004)
        for s in (s0 + .012, s1 - .012): beam(name + '_skirt', p3(s, t0, z - .06), p3(s, t1, z - .06), .024, .12, 'black', .004)
    deck(a, SX + a, Z_LOW); deck(2 * SX - a, 3 * SX - .002, Z_MID)      # they butt against each other: no line of light in the shadow (v08/0061)
    deck(3 * SX + .002, 4 * SX - a, Z_HIGH); deck(5 * SX + a, 6 * SX - a, Z_HIGH)
    # step face between the two upper decks
    beam('riser', p3(3 * SX, -SY + a, 1.02), p3(3 * SX, -a, 1.02), .02, .24, 'black')
    # stairs
    s0, s1 = SX + a, 2 * SX - a
    for t in (-a - .03, -SY + a + .03):
        o = [(s0, Z_LOW + .02), (s0, Z_LOW - .17), (s0 + .16, Z_LOW - .17), (s1, Z_MID - .19), (s1, Z_MID), (s1 - .10, Z_MID)]
        M = basis(P(0, t, 0), UU, ZZ, -NN); plate('stringer', [(x, z) for x, z in o], [], .03, M, 'black', .003, 1)
    for k in range(3):
        z = Z_LOW + (Z_MID - Z_LOW) * (k + 1) / 4; s = s0 + (s1 - s0) * (k + .5) / 3.2
        box('tread', (.30, SY - .2, .02), 'deck', basis(p3(s + .1, -SY / 2, z), UU, NN, ZZ)); beam('treadnose', p3(s - .05, -SY + .07, z - .075), p3(s - .05, -.07, z - .075), .02, .17, 'black')
    plate('stairback', rrect2(-(SY - .2) / 2, 0, (SY - .2) / 2, math.hypot((s1 - s0) * SX / SX, Z_MID - Z_LOW), .002), [], .012, basis(p3(s0 + .02, -SY / 2, Z_LOW - .13), NN, (p3(s1, 0, Z_MID) - p3(s0, 0, Z_LOW)).normalized(), (p3(s1, 0, Z_MID) - p3(s0, 0, Z_LOW)).normalized().cross(NN)), 'black', .001, 1)
    for t in (0, -SY):       # hand rails
        top = [p3(2.235, t, 1.825), p3(2.09, t, 1.825), p3(1.17, t, 1.24)]; bot = [p3(2.235, t, 1.005), p3(2.10, t, .985), p3(1.17, t, .385)]
        tube('rail', rounded(top, .08), .0165, 'yellowp', 12); tube('rail', rounded(bot, .08), .0165, 'yellowp', 12)
        for k in range(10):
            s = 1.235 + k * .094; f = lambda q: (1.825 if s > 2.09 else 1.24 + (s - 1.17) * (1.825 - 1.24) / .92) if q else (.985 if s > 2.1 else .385 + (s - 1.17) * .6 / .93)
            cyl('baluster', p3(s, t, f(0)), p3(s, t, f(1)), .0125, 'yellowp', 10)

def rect(x, z, w, h, y): return [(x + a * w / 2, z + b * h / 2, y) for a, b in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0))]

def emboss(M, pts, r, mat, closed=False, squash=.6):
    P_ = [M @ V((x, y, z)) for x, y, z in pts]; return tube('emboss', P_, r, mat, 8, closed)

def panels():
    set_group('struct')
    TH = .035
    # noughts and crosses, between T1 and L2, faces -U
    M = colM(0, -.60, -1); w = .92
    op = rrect2(-.305, .40, .305, 1.035, .03)
    plate('ttt', arch(w, .215, 1.27, 1.455, .06), [op], TH + .02, M, 'yellow', .012, 3)
    for x, z, r in [(0, 1.30, .04), (-.13, 1.22, .062), (.13, 1.22, .062), (-.275, 1.18, .032), (.275, 1.18, .032), (.355, 1.16, .028), (-.36, 1.16, .028)]:
        dome('knob', M @ V((x, z, (TH + .02) / 2 - .002)), r, r * .62, 'yellow', -UU, 24)
    kp = spl2([(-.055, 1.33), (0, 1.365), (.055, 1.33), (.05, 1.27), (.028, 1.21), (.026, 1.165), (0, 1.14), (-.026, 1.165), (-.028, 1.21), (-.05, 1.27)], 5)
    emboss(M, [(x, z, .0275) for x, z in kp], .007, 'yellow', True)
    emboss(M, [(-.36 + .72 * k / 14, 1.05 + .055 * math.sin(math.pi * k / 14), .0275) for k in range(15)], .009, 'yellow')
    for sx in (-1, 1):
        emboss(M, [(sx * (.10 + .30 * k / 16), .315 + .018 * math.sin(k * .9), .0275) for k in range(17)], .008, 'yellow'); emboss(M, [(sx * (.12 + .25 * k / 16), .285 + .014 * math.sin(k * 1.1 + 1), .0275) for k in range(17)], .007, 'yellow')
    dome('knob', M @ V((0, .31, .0265)), .035, .022, 'yellow', -UU, 20)
    marks = ['X', 'X', 'X', 'X', 'O', 'X', 'O', 'X', 'X']; off = [-.05, .045, -.085, .035, .05, -.075, -.045, .06, -.085]
    for i in range(3):
        cx = -.195 + .195 * i; cyl('drumaxis', M @ V((cx, .38, 0)), M @ V((cx, 1.05, 0)), .012, 'steel', 8)
        for j in range(3):
            cz = .925 - .205 * j; r = .088
            lathe('drum', [(0, -.095), (.05, -.095), (.075, -.088), (r, -.068), (r, .068), (.075, .088), (.05, .095), (0, .095)], 'yellow', basis(M @ V((cx, cz, 0)), M.to_3x3() @ V((1, 0, 0)), M.to_3x3() @ V((0, 0, -1)), ZZ), 32)
            k = j * 3 + i; a0 = off[k] / r
            def sp(u, v): a = a0 + u / (r + .001); return M @ V((cx + math.sin(a) * (r + .001), cz + v, math.cos(a) * (r + .001)))
            if marks[k] == 'X':
                for sg in (-1, 1): tube('mark', [sp(-.032 + .064 * q / 6, sg * (-.04 + .08 * q / 6)) for q in range(7)], .0065, 'black', 6)
            else: tube('mark', [sp(.027 * math.cos(q * math.pi / 9), .042 * math.sin(q * math.pi / 9)) for q in range(18)], .0065, 'black', 6, True)
    # clock, between B1 and C1, faces +N
    M = rowM(2.836, 0, 1); z0 = 1.344
    plate('clock', arch(.90, .80, 1.875, 2.045, .02), [circle2(0, z0, .318, 64)], TH, M, 'ochre', .010, 3)
    for r, w_ in ((.334, .013), (.405, .007)): emboss(M, [(r * math.cos(2 * math.pi * k / 64), z0 + r * math.sin(2 * math.pi * k / 64), TH / 2) for k in range(64)], w_, 'ochre', True)
    for sx in (-1, 1): emboss(M, [(sx * x, z, TH / 2 - .001) for x, z in spl2([(.165, 1.845), (.20, 1.872), (.26, 1.868), (.32, 1.835), (.37, 1.785)], 5)], .007, 'ochre')
    dome('knob', M @ V((0, 1.945, TH / 2 - .002)), .048, .016, 'ochre', NN, 24)
    wave = [(.40, .965), (.383, .995), (.355, 1.008), (.333, .998), (.330, .960), (.308, .945), (.290, .968), (.262, .962), (.255, .925), (.232, .930), (.214, .905), (.182, .898), (.158, .915)]
    for sx in (-1, 1): emboss(M, [(sx * x, z, TH / 2 - .001) for x, z in wave], .0065, 'ochre')
    plate('clockglass', circle2(0, z0, .35, 48), [], .006, M, 'clear', .001, 1)
    clock_face(M, z0)
    # hood, between C1 and D1, faces +N
    M = rowM(3.957, 0, 1)
    op = [(.215, 1.10), (.215, 1.66)] + [(.215 * math.cos(math.pi * k / 16), 1.66 + .235 * math.sin(math.pi * k / 16)) for k in range(1, 16)] + [(-.215, 1.66), (-.215, 1.10)]
    top = [(.4575, 2.150), (.445, 2.166), (.40, 2.172), (.34, 2.178), (.305, 2.190), (.295, 2.225)] + [(.29 * math.cos(math.pi * k / 18), 2.232 + .108 * math.sin(math.pi * k / 18)) for k in range(1, 18)] + [(-.295, 2.225), (-.305, 2.190), (-.34, 2.178), (-.40, 2.172), (-.445, 2.166), (-.4575, 2.150)]
    plate('hoodpanel', [(-.4575, 1.02), (-.235, 1.02), (-.235, 1.66)] + [(-.235 * math.cos(math.pi * k / 16), 1.66 + .25 * math.sin(math.pi * k / 16)) for k in range(1, 16)] + [(.235, 1.66), (.235, 1.02), (.4575, 1.02)] + top, [], TH, M, 'red', .009, 3)
    rings = []
    for d, w_, h_ in [(0, .352, .588), (.05, .349, .582), (.09, .340, .566), (.118, .326, .545), (.130, .312, .522), (.128, .306, .508), (.134, .302, .496), (.158, .294, .480), (.172, .282, .458), (.174, .268, .430), (.160, .254, .392), (.125, .241, .342), (.075, .230, .292), (.03, .224, .258), (0, .222, .248)]:
        r_ = [M @ V((w_ * .955, 1.385, d * .8)), M @ V((w_ * .975, 1.48, d * .92)), M @ V((w_ * .99, 1.58, d))] + [M @ V((w_ * math.cos(math.pi * k / 28), 1.66 + h_ * math.sin(math.pi * k / 28), d)) for k in range(0, 29)] + [M @ V((-w_ * .99, 1.58, d)), M @ V((-w_ * .975, 1.48, d * .92)), M @ V((-w_ * .955, 1.385, d * .8))]
        rings.append(r_)
    loft('hood', rings, 'red', angle=75)
    for sx in (-1, 1):
        plate('hoodfoot', [(sx * x, z) for x, z in ((.222, 1.36), (.335, 1.36), (.335, 1.392), (.222, 1.392))][::sx], [], .13, M @ Matrix.Translation((0, 0, .07)), 'red', .008, 2); plate('gsmount', [(sx * x, z) for x, z in ((.205, 1.03), (.345, 1.03), (.345, 1.34), (.205, 1.34))][::sx], [], .03, M @ Matrix.Translation((0, 0, .035)), 'dkgreen', .008, 2)
    # yellow ribbed handle panels beside the hood opening (inside, at C and D)
    for s, t in [(3 * SX + .02, -.11), (3 * SX + .02, -SY + .12)]: ribbed(colM(s, t, -1), .17, 1.0, 1.98)
    # gear panel, between C2 and D2, faces -N
    M = rowM(3.965, -SY, -1); w = .865
    win = spl2([(-.115, 1.90), (0, 1.915), (.125, 1.88), (.13, 1.74), (.10, 1.66), (.125, 1.58), (.10, 1.50), (-.02, 1.49), (-.115, 1.52), (-.10, 1.62), (-.125, 1.72)], 4); win = [(x, 1.60 + (z - 1.49) * .82) for x, z in win]
    hole = [(.066 * math.cos(k * math.pi / 14), 2.037 + .033 * math.sin(k * math.pi / 14)) for k in range(28)]
    plate('gear', arch(w, 1.085, 2.155, 2.265, .17, pw=.62), [win, hole], TH, M, 'yellow', .010, 3)
    for Y in (TH / 2, -TH / 2):
        for sx in (-1, 1):      # tall recessed fields with cross grooves on both sides
            emboss(M, rect(sx * .285, 1.735, .125, .71, Y), .0065, 'yellow', True)
            for z in (1.50, 1.65, 1.80, 1.95): emboss(M, [(sx * .285 - .045, z, Y * .9), (sx * .285 + .045, z, Y * .9)], .0055, 'yellow')
        emboss(M, [(-.105, 2.105, Y), (-.07, 2.117, Y), (-.03, 2.137, Y), (.03, 2.137, Y), (.07, 2.117, Y), (.105, 2.105, Y)], .006, 'yellow')
        emboss(M, [(.108 * math.cos(k * math.pi / 14), 1.44 + .098 * math.sin(k * math.pi / 14), Y) for k in range(28)], .011, 'yellow', True)
        emboss(M, [(1.18 * x, 1.77 + 1.10 * (z - 1.77), Y) for x, z in win], .011, 'yellow', True)
    for (x, z, r, m) in [(-.050, 1.805, .058, 'gearb'), (.045, 1.705, .062, 'gearr'), (-.030, 1.705, .030, 'gearg'), (.052, 1.875, .038, 'black')]: gear(M, x, z, r, m)
    plate('gearglass', [(x * 1.02, 1.77 + (z - 1.77) * 1.02) for x, z in win], [], .004, M @ Matrix.Translation((0, 0, .012)), 'clear', .001, 1)
    # end panels of the tube bridge, at D and E
    for s, f in ((4 * SX + .03, 1), (5 * SX - .03, -1)):
        M = colM(s, -.575, f)
        plate('tubeend', arch(.93, 1.10, 2.165, 2.345, .06), [circle2(0, 1.605, .345, 48)], TH, M, 'ochre' if 0 else 'yellow', .010, 3)
        emboss(M, [(-.28 + .56 * k / 14, 2.07 + .13 * math.sin(math.pi * k / 14), TH / 2) for k in range(15)], .009, 'yellow')
    # tower end panels
    for s, t, f, m in ((6.21, 0, 1, 'red'), (6.20, -SY, -1, 'panelblue')):
        M = rowM(s, t, f)
        plate('tower', arch(.93, 1.10, 2.165, 2.36, .05), [circle2(0, 1.645, .36, 48)], TH, M, m, .010, 3)
        for q in (0, .055): emboss(M, [(-.36 + q + (.72 - 2 * q) * k / 20, 2.11 - q * .5 + (.17 - q * .3) * math.sin(math.pi * k / 20) ** 1.5, TH / 2) for k in range(21)], .010, m)
    # ribbed panels + loop at the net ramp (Ea-Eb)
    for t_, e in ((0, -1), (-SY, 1)):       # barriers of upright pipes between the post and the loop (v09/0144)
        q = lambda d, z: p3(6 * SX, t_ + e * d, z); tube('gridframe', rounded([q(.05, 2.14), q(.40, 2.14), q(.40, 1.29), q(.05, 1.29)], .05), .021, 'yellowp', 12)
        for k in range(1, 6): d = .40 - .056 * k; tube('gridbar', [q(d, 2.14), q(d, 1.29)], .021, 'yellowp', 12)
    a, b = p3(6 * SX, -.40, 0), p3(6 * SX, -SY + .40, 0)
    tube('loop', rounded([a + ZZ * 1.9, a + ZZ * 2.47, b + ZZ * 2.47, b + ZZ * 1.9], .07), .017, 'yellowp', 12)
    # green hand rails on the pod side of the middle deck (B2-C2)
    for s0, s1 in ((2 * SX + .12, 2 * SX + .32), (3 * SX - .36, 3 * SX - .13)):
        q = [p3(s0, -SY, .93), p3(s0, -SY, 1.80), p3(s1, -SY, 1.80), p3(s1, -SY, .93)]
        tube('ghandle', rounded(q, .05, closed=True), .0165, 'dkgreen', 12, True)
        for k in (1, 2): cyl('gbar', p3(s0 + (s1 - s0) * k / 3, -SY, .93), p3(s0 + (s1 - s0) * k / 3, -SY, 1.80), .010, 'dkgreen', 8)

def ribbed(M, w, z0, z1, mat='yellow'):
    plate('ribp', rrect2(-w / 2, z0, w / 2, z1, .03), [], .03, M, mat, .008, 2)
    for sz in (1, -1):
        for sx in (-1, 1): tube('rib', [M @ V((sx * w * .40, z0 + .04, sz * .013)), M @ V((sx * w * .40, z1 - .04, sz * .013))], .010, mat, 8); tube('rib', [M @ V((sx * w * .16, z0 + .06, sz * .012)), M @ V((sx * w * .16, z1 - .06, sz * .012))], .006, mat, 6)
        n = int((z1 - z0 - .14) / .030)
        for k in range(n):
            z = z0 + .08 + .030 * k; f = 1 if (k // 6) % 2 else -1; tube('rib', [M @ V((-w * .13, z - .007 * f, sz * .0135)), M @ V((w * .13, z + .007 * f, sz * .0135))], .0058, mat, 6)

def gear(M, x, z, r, mat):
    n = 10; o = []
    for k in range(n):
        for a, q in ((-.30, .82), (-.17, 1), (.17, 1), (.30, .82)): t = (k + a) * 2 * math.pi / n; o.append((x + q * r * math.cos(t), z + q * r * math.sin(t)))
    plate('gearw', o, [], .012, M, mat, .002, 1); cyl('gearhub', M @ V((x, z, -.02)), M @ V((x, z, .012)), .008, 'steel', 10)

def clock_face(M, z0):
    cols = ['d86a9a', 'e79a6a', 'c9d86a', 'e06a50', '7ab0d8', 'e8e0a0', 'd8a060', 'b8a0d0', 'e8dca0', 'd87a9a', 'e07890', 'a8d0a0']
    me = []
    for h in range(1, 13):
        a = math.pi / 2 - h * math.pi / 6; r = .256
        cu = bpy.data.curves.new('num', 'FONT'); cu.body = str(h); cu.size = .100; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .003; cu.offset = .004
        ob = bpy.data.objects.new('num', cu); bpy.context.scene.collection.objects.link(ob); dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        m = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob); m.transform(M @ Matrix.Translation((r * math.cos(a), z0 + r * math.sin(a), 0)))
        from lib import _obj
        _obj('num%d' % h, m, 'num%d' % [2, 1, 4, 3, 4, 3, 1, 2, 0, 3, 0, 0][h % 12], False)
    for ang, ln, m in ((math.radians(178), .13, 'num3'), (math.radians(-84), .165, 'num0')):
        d = (math.cos(ang), math.sin(ang)); q = (-d[1], d[0]); o = [(-.02, -.013), (ln - .05, -.013), (ln - .05, -.03), (ln, 0), (ln - .05, .03), (ln - .05, .013), (-.02, .013)]
        plate('hand', [(d[0] * a + q[0] * b, z0 + d[1] * a + q[1] * b) for a, b in o], [], .006, M @ Matrix.Translation((0, 0, .006)), m, .001, 1)

# ---------------------------------------------------------------- slides
def smooth(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)

RIM = [(.006, .012), (.022, .019), (.040, .014), (.052, .0), (.055, -.018), (.050, -.036), (.036, -.046)]       # rolled lip: (outward, onward) in metres
RIM2 = RIM + [(.030, -.062), (.028, -.088), (.012, -.098), (.0, -.100)]                                           # lip with a second moulded step
def trough(name, stations, fan, rx, mat, rim=RIM, thick=-.016, nphi=40, flute=0, ry=None):
    """open channel that ends in a rounded, closed spoon. stations = [(centre, right, up, half section [(x, y)...])], one per ring;
    fan(phi) = half section at angle phi from the front (0) to the sides (+-pi/2). Rows run from the centre line to the lip, columns all the way round."""
    M_ = len(stations[0][3]); cols = []       # each column: list of points from the centre outwards
    for c, sd, up, sec in stations: cols.append([c - sd * x + up * y for x, y in sec])
    c, sd, up, sec = stations[-1]; fw = up.cross(sd) if up.cross(sd).dot(c - stations[-2][0]) > 0 else sd.cross(up)
    for k in range(1, nphi): a = -math.pi / 2 + math.pi * k / nphi; X = fan(a); cols.append([c + sd * x * math.sin(a) + fw * x * math.cos(a) * rx + up * y for x, y in X])
    for c, sd, up, sec in stations[::-1]: cols.append([c + sd * x + up * y for x, y in sec])
    n = len(cols); rows = [[cols[q][m] for q in range(n)] for m in range(M_)]; last, prev = rows[-1], rows[-2]; fr_ = []
    for q in range(n):
        t = (last[min(n - 1, q + 1)] - last[max(0, q - 1)]).normalized(); e = last[q] - prev[q]; e = (e - t * e.dot(t)).normalized(); fr_.append((t, e))
    sgn = None; add = [[] for _ in rim]
    for q in range(n):
        t, e = fr_[q]; nu = t.cross(e)
        if sgn is None: sgn = True
        ce = cols[q][0]; nu = nu if True else -nu; fr_[q] = (t, e, nu)
    # outward = away from the inside of the channel: decided once, at the middle of the first side
    q = len(stations) - 2; c, sd, up, sec = stations[q]; flip = fr_[q][2].dot(-sd) < 0
    for q in range(n):
        t, e, nu = fr_[q]; nu = -nu if flip else nu; fl = 0
        if flute: a = (q - len(stations)) / nphi; fl = .0035 * math.cos(a * math.pi * 34) * (1 if .08 < a < .62 else 0)
        for k, (o, g) in enumerate(rim): add[k].append(last[q] + nu * (o + (fl if k > 1 else 0)) + e * g)
    ob = loft(name, rows + add, mat, thick=thick, angle=62); return ob

def green_slide():
    set_group('slides')
    import json, os; SL = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'slide.json'))); prof = [V((x, z, 0)) for x, z in SL['prof']]
    L_ = [0]
    for a, b in zip(prof, prof[1:]): L_.append(L_[-1] + (b - a).length)
    tot = L_[-1]; axis0 = p3(3.957, 0, 0); axis1 = V((5.955, 1.530, 0)); d = Matrix.Rotation(SL['turn'], 3, 'Z') @ (axis1 - axis0).normalized(); side = d.cross(ZZ); axis0 = axis0 + side * SL['shift']
    import gslide
    G = gslide.build([(p.x, p.y) for p in prof], **SL['shape']); W3 = lambda q: axis0 + d * float(q[0]) + side * float(q[1]) + ZZ * float(q[2])
    loft('gslide', [[W3(q) for q in r] for r in G['ring']], 'slidegreen', angle=80); loft('gslide', [[W3(q) for q in r] for r in G['bed']], 'slidegreen', angle=80); loft('gslide', [[W3(q) for q in r] for r in G['exit']], 'slidegreen', angle=80)
    st = []; ps = []
    for i in range(0, len(G['A']), 1):
        if G['A'][i] > 1.62: break
        st.append((V(W3((G['A'][i], 0, G['Z'][i]))), side, (d * -float(G['tg'][i, 1]) + ZZ * float(G['tg'][i, 0])), [(float(G['W'][i]), float(G['H'][i]))])); ps.append(float(G['f'][i]))
    # moulded body under the channel: skirt with cross ribs and arched panels, down to the ground at the exit (seen from the side in v07/0504)
    lo = []
    for (c, sd, up, sc), f in zip(st, ps):
        wt, h = sc[-1]; dp = .050 + .020 * smooth(f / .15); g = smooth((f - .74) / .14); z0 = max(.0, c.z - dp) * (1 - g) + .004 * g; row = []
        for x, y in ((-wt - .030, h - .035), (-wt - .034, h * .55), (-wt * .97, h * .12), (-wt * .84, None), (-wt * .5, None), (0, None), (wt * .5, None), (wt * .84, None), (wt * .97, h * .12), (wt + .034, h * .55), (wt + .030, h - .035)):
            p = c + sd * x + up * (y if y is not None else -dp)
            if y is None: p = V((p.x, p.y, min(p.z, z0 if g > 0 else p.z)))
            elif g > 0 and y < h * .5: p = p.lerp(V((p.x, p.y, .06)), g)
            row.append(p)
        lo.append(row)
    loft('gsbody', lo[2:], 'slidegreen', thick=0, angle=40)
    def side_pt(f, k, o=.004):    # point on the skirt: k = 0 under the lip, 1 at the bottom edge
        i = min(range(len(ps)), key=lambda q: abs(ps[q] - f)); r = lo[i]; j = k * 3; m = min(2, int(j)); return [r[m].lerp(r[m + 1], j - m) - side * o, r[10 - m].lerp(r[9 - m], j - m) + side * o]
    for f in (.16, .31, .46, .61, .75):
        if f > ps[-1]: break
        for q in (0, 1): tube('gsliderib', [side_pt(f + .010 * k, k, .006)[q] for k in np.linspace(.08, 1, 9)], .020, 'slidegreen', 8)
    for f0, f1 in ((.19, .28), (.34, .43), (.49, .58), (.64, .73)):
        for q in (0, 1): tube('gslidearch', [side_pt(f0 + (f1 - f0) * (.5 - .5 * math.cos(math.pi * k / 16)), 1 - .72 * math.sin(math.pi * k / 16) ** .7)[q] for k in range(17)], .008, 'slidegreen', 6)

def tslide(name, ctr, cols, leg, place, scoopm='yellow'):
    """tube slide: ctr = list of centre points; cols = [(from, to, material)] by fraction; the last part is an open scoop"""
    path = spline(ctr, 10); L_ = [0]
    for a, b in zip(path, path[1:]): L_.append(L_[-1] + (b - a).length)
    tot = L_[-1]; F = frames(path, up=(0, 0, 1)); R = .355
    def at(f):
        d = f * tot
        for i in range(len(L_) - 1):
            if L_[i + 1] >= d - 1e-9:
                k = (d - L_[i]) / max(1e-9, L_[i + 1] - L_[i]); return path[i].lerp(path[i + 1], k), F[i][0].lerp(F[i + 1][0], k).normalized()
        return path[-1], F[-1][0]
    def ring(f, r, a0, a1, n, flat=0, lift=0):
        c, t = at(f); up = (ZZ - t * ZZ.dot(t)).normalized(); sd = t.cross(up); o = []
        for k in range(n):
            a = a0 + (a1 - a0) * k / (n - 1); x = r * math.sin(a); y = -r * math.cos(a)
            o.append(c + sd * x + up * y)
        return o
    full = 2 * math.pi
    for q_, (f0, f1, m) in enumerate(cols):
        k = max(4, int((f1 - f0) * tot / .06)); rs = [ring(f0 + (f1 - f0) * i / k, R, 0, full * 47 / 48, 48) for i in range(k + 1)]
        loft(name + '_tube', rs, m, True, thick=-.012)
        for f, e in ((f0, 1), (f1, -1)):          # flanges with bolts
            if f > .999: continue
            g = f + e * .012 / tot; c, t = at(g); up = (ZZ - t * ZZ.dot(t)).normalized(); M = basis(c, t.cross(up), up, t.cross(up).cross(up))
            z = M.to_3x3() @ V((0, 0, 1)); lathe(name + '_flange', [(R - .005, -.012), (R + .052, -.012), (R + .055, -.006), (R + .055, .006), (R + .052, .012), (R - .005, .012)], 'flangeblue' if m.startswith('tube') else 'orange' if e == 1 and q_ and cols[q_ - 1][2] == 'orange' else m, M, 56)      # thick rings let no light through and look much darker than the walls
    for f0 in [c[0] for c in cols]:          # bolts and nuts: white caps on both faces of every joint
        c, t = at(f0); up = (ZZ - t * ZZ.dot(t)).normalized(); sd = t.cross(up)
        for q in range(9):
            a = q * full / 9 + .2
            for e in (-1, 1): bolt(c + (sd * math.cos(a) + up * math.sin(a)) * (R + .031) + t * e * .023, t * e, .014)
    (ox, oy), yaw, oz = place; d = V((math.sin(yaw), math.cos(yaw), 0)); s = d.cross(ZZ); W_ = lambda p: V((ox, oy, oz)) + d * float(p[0]) + s * float(p[1]) + ZZ * float(p[2]); G = scoop.build()
    sh = G['shell']; loft(name + '_scoop', [[W_(p) for p in sh[:, m]] for m in range(sh.shape[1])], scoopm, thick=0, angle=50)
    loft(name + '_mouth', [[W_(p) for p in r] for r in G['tin']], scoopm, thick=0, angle=70); loft(name + '_bell', [[W_(p) for p in r] for r in G['tshell']], scoopm, thick=0, angle=50)
    for l_ in (-.150, .150):
        q_ = [scoop.bed(a, l_ * (1 + .12 * a)) for a in np.linspace(.02, .69, 24)]; tube(name + '_mould', [W_(p) for p in q_ if p is not None], .0040, scoopm, 6)
    # moulded foot under the scoop
    q_ = lambda a, b, z, n_=.55: [W_((a * math.copysign(abs(math.cos(k * full / 28)) ** n_, math.cos(k * full / 28)) + .20, b * math.copysign(abs(math.sin(k * full / 28)) ** n_, math.sin(k * full / 28)), z)) for k in range(28)]
    loft(name + '_foot', [q_(.155, .150, -oz), q_(.160, .155, .015 - oz), q_(.200, .185, .19)], scoopm, True, True)
    # bent steel leg
    (lx, ly), top = leg; base = V((lx, ly, 0)); tp = V(top); h = V((tp.x - lx, tp.y - ly, 0))
    tube(name + '_leg', rounded([base, base + ZZ * (tp.z - .02), base + h + ZZ * (tp.z + .02)], .16, 8), .024, 'steelp', 14)

def tube_slides():
    set_group('slides')
    A = p3(6.21, .02, 1.645); tslide('rslide', [A, p3(6.21, .28, 1.62), (7.955, -.27, 1.42), (8.035, .23, 1.115), (8.127, .712, .807), (8.134, .785, .772)], [(0.0, .370, 'yellow'), (.370, .656, 'orange'), (.656, 1.0, 'yellow')], ((7.769, -.10), (8.03, .15, .718)), ((8.17, 1.185), math.radians(5.2), -.005))
    A = p3(6.20, -SY - .02, 1.640); tslide('bslide', [A, (7.62, -2.482, 1.622), (7.60, -3.08, 1.43), (7.93, -3.66, 1.03), (8.394, -4.116, .766), (8.448, -4.165, .732)], [(0.0, .124, 'yellow'), (.124, .394, 'tubelight'), (.394, .713, 'yellow'), (.713, 1.0, 'tubeblue')], ((7.636, -3.775), (7.95, -3.60, .70)), ((8.745, -4.436), math.radians(132.3), -.046))

def tube_bridge():
    set_group('struct')
    M = basis(p3(4 * SX + .05, -.575, 1.605), ZZ.cross(UU) * -1, ZZ, UU); R = .355; full = 2 * math.pi; Lb = SX - .10
    prof = [(R + .045, 0), (R + .045, .014), (R, .016)] + [(R + .006 * (math.sin(k * full / 4) > .2), .02 + (Lb - .04) * k / 16) for k in range(17)] + [(R, Lb - .016), (R + .045, Lb - .014), (R + .045, Lb)]
    ob = lathe('bridge', prof, 'dkgreen', M, 48); ob2 = ob
    # remove end caps so that one can look through
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 10], context='FACES'); bm.to_mesh(ob.data); bm.free()
    for q in range(9):
        a = q * full / 9 + .2
        for z, s in ((.016, 1), (Lb - .016, -1)): bolt(M @ V(((R + .024) * math.cos(a), (R + .024) * math.sin(a), z)), UU * s, .013)
    c = p3(4.5 * SX + .0, -.575, 0)
    n = 96; rows = []; prof = [(.236, 1.84), (.246, 1.88)] + [(.250 + .098 * math.sin(math.pi / 2 * k / 20), 1.90 + .285 * k / 20) for k in range(21)]
    for r_, z in prof:
        row = []
        for q in range(n):
            a = q * full / n; f = max(0, min(1, (z - 1.90) / .285)); u = f * 3.0 + .75 * math.sin(3 * a + .9) * (1 - .25 * f); g = u - math.floor(u); row.append(V((c.x, c.y, 0)) + V(((r_ + .016 * (g if g < .86 else (1 - g) / .14 * .86) * min(1, f * 6) * min(1, (1 - f) * 8)) * math.cos(a), (r_ + .016 * (g if g < .86 else (1 - g) / .14 * .86) * min(1, f * 6) * min(1, (1 - f) * 8)) * math.sin(a), z)))
        rows.append(row)
    loft('turret', rows, 'dkgreen', True, angle=40); lathe('turretrim', [(.335, 2.178), (.372, 2.180), (.379, 2.187), (.379, 2.200), (.372, 2.207), (.335, 2.208)], 'dkgreen', Matrix.Translation(c), 64)
    lathe('turretdome', [(.33, 2.205)] + [(.33 * math.cos(t * math.pi / 2 / 9), 2.205 + .185 * math.sin(t * math.pi / 2 / 9)) for t in range(1, 9)] + [(0, 2.39)], 'dome', Matrix.Translation(c), 40)
    for q in range(8): a = q * full / 8 + .3; bolt(c + V((.362 * math.cos(a), .362 * math.sin(a), 2.208)), (0, 0, 1), .012)
    for z_, a0, r_ in ((.36, math.pi, .070), (.36, 0, .070), (.62, math.pi, .055), (.62, 0, .055)):
        tube('bridgering', [M @ V(((R + .003) * math.cos(a0 + r_ / R * math.sin(k * full / 28) + .05), (R + .003) * math.sin(a0 + r_ / R * math.sin(k * full / 28) + .05), z_ + r_ * math.cos(k * full / 28))) for k in range(28)], .006, 'dkgreen', 6, True)

def net_ramp():
    set_group('struct')
    tl, tr = V((8.275, -2.255, 1.155)), V((8.405, -1.385, 1.155)); bl, br = V((9.262, -2.25, .245)), V((9.410, -1.40, .245)); g_ = lambda q: groundz(q.x, q.y)
    tube('rampframe', rounded([tl, bl, br, tr], .07, 6, True), .02, 'yellowp', 12, True)
    for q in (bl.lerp(br, .27), bl.lerp(br, .82)): cyl('rampfoot', V((q.x, q.y, 0)), q, .021, 'yellowp', 12)
    A = lambda u, v: (tl.lerp(bl, v)).lerp(tr.lerp(br, v), u) + ZZ * -.03 * math.sin(math.pi * u) * math.sin(math.pi * v)
    for u in (.36, .68): tube('net', [A(u, v / 14) for v in range(15)], .009, 'rope', 8)
    for v in (.12, .28, .44, .60, .76, .92):
        tube('net', [A(u / 8, v) for u in range(9)], .009, 'rope', 8)
        for u in (0, 1): cyl('clamp', A(u, v) + (tr - tl).normalized() * (-.004 if u else .004), A(.07 if u == 0 else .93, v), .016, 'steel_white', 10)
        for u in (.36, .68): dome('knot', A(u, v) - ZZ * .012, .018, .03, 'rope', (0, 0, 1), 10)
    cyl('rampbar', p3(6 * SX + .02, -SY + .1, 1.13), p3(6 * SX + .02, -.1, 1.13), .02, 'yellowp', 12)

def ladders():
    set_group('struct')
    # overhead ladder T1/S1 -> O1/O2
    A0, A1 = V((*POSTS['T1'][:2], 0)), V((*POSTS['O1'][:2], 0)); B0, B1 = V((*POSTS['S1'][:2], 0)), V((*POSTS['O2'][:2], 0))
    h_ = [(0, 0), (.058, 1.738), (.10, 1.754), (.155, 1.776), (.225, 1.805), (.29, 1.827), (.40, 1.845)]; zc = h_ + [(.5, 1.849)] + [(1 - f, z) for f, z in h_[::-1]]
    def rail(p, q, o):       # from the post level across by .31 m, then along with the arch: the shadow is a ladder .5 m wide
        e = (o - p).normalized(); I_ = .31; n_ = lambda f, w, z: p.lerp(q, f) + e * w + ZZ * z
        pts = [n_(0, .05, 1.735), n_(.004, .15, 1.735), n_(.014, .235, 1.733), n_(.032, .290, 1.733)] + [n_(f, I_, z) for f, z in zc[1:-1]] + [n_(.968, .290, 1.733), n_(.986, .235, 1.733), n_(.996, .15, 1.735), n_(1, .05, 1.735)]; return spline(pts, 5)
    ra = rail(A0, A1, B0); rb = rail(B0, B1, A0)
    tube('ohrail', ra, .0235, 'yellowp', 14); tube('ohrail', rb, .0235, 'yellowp', 14)
    def on(r, p, q, f): d = q - p; g = [(x - p).dot(d) / d.length_squared for x in r]; i = next(i for i in range(len(r) // 8, len(r)) if g[i] >= f); return r[i - 1].lerp(r[i], (f - g[i - 1]) / max(1e-6, g[i] - g[i - 1]))
    for k in range(6): f = .205 + .128 * k; cyl('ohrung', on(ra, A0, A1, f), on(rb, B0, B1, f), .014, 'yellowp', 12)      # spacing measured in v07/0529
    for z in (.524, .25): cyl('lowbar', V((*POSTS['O1'][:2], z)), V((*POSTS['O2'][:2], z)), .0165, 'yellowp', 12)
    # ladder frame L2 - L1
    a, b = V((*POSTS['L2'][:2], 0)), V((*POSTS['L1'][:2], 0)); d = (b - a).normalized(); Lg = (b - a).length
    q0, q1 = a + d * .155, b - d * .155; m = (a + b) / 2; m = a + d * 1.155
    tube('frame', rounded([q0 + ZZ * .305, q0 + ZZ * 2.26, q1 + ZZ * 2.26, q1 + ZZ * .305], .05, 6, True), .021, 'yellowp', 12, True)
    cyl('framemid', m, m + ZZ * 2.26, .021, 'yellowp', 12)
    for z in (.61,): cyl('framebar', q0 + ZZ * z, q1 + ZZ * z, .0165, 'yellowp', 12)
    for z in (.90, 1.193, 1.486): cyl('framerung', q0 + ZZ * z, m + ZZ * z, .0165, 'yellowp', 12)
    for p, q in ((a, q0), (b, q1)):
        for z in (.305, 2.26): cyl('framelink', p + ZZ * z, q + ZZ * z, .019, 'blue' if 0 else 'yellowp', 12)
    # pod bar and pods
    c2, b2 = V((*POSTS['C2'][:2], 2.20)), V((*POSTS['B2'][:2], 2.20)); cyl('podcross', b2, c2, .019, 'yellowp', 12)
    e = V((4.02, -3.95, 2.19)); cyl('podbar', V((4.31, -1.64, 2.20)), e, .021, 'yellowp', 14)
    set_group('small')
    for (x, y), m_, z in PODS:
        cyl('podpole', (x, y, 0), (x, y, 2.195), .0125, 'yellowp', 12); pod(x, y, z, 'seat' if m_ == 'orange' else m_)

def pod(x, y, z, mat):
    n = 36; full = 2 * math.pi
    def r(rad, zz, a, amp): return V((x + (rad + amp * math.cos(6 * a)) * math.cos(a), y + (rad + amp * math.cos(6 * a)) * math.sin(a), z + zz))
    prof = [(.0, -.165, 0), (.07, -.165, 0), (.098, -.158, .004), (.118, -.12, .006), (.138, -.07, .008), (.158, -.035, .010), (.176, -.022, .012), (.180, -.008, .012), (.172, .002, .012), (.140, .004, .010), (.11, -.004, .008), (.05, -.006, 0), (0, -.006, 0)]
    vs = []; fs = []
    for rad, zz, amp in prof: vs += [r(rad, zz, k * full / n, amp) for k in range(n)]
    for i in range(len(prof) - 1):
        for k in range(n): l = (k + 1) % n; fs.append((i * n + k, i * n + l, (i + 1) * n + l, (i + 1) * n + k))
    weld(mesh('pod', vs, fs, mat, grid=n)); cyl('podsleeve', (x, y, z - .01), (x, y, z + .05), .02, mat, 12)

def tripod():
    set_group('small')
    c = V((*TRI_C, 0))
    tips = [(3.803, -4.684, 3.60), (4.047, -5.106, 3.60), (4.182, -4.750, 3.655)]
    for i, (f, tp) in enumerate(zip(TRI_FEET, tips)):
        f = V((*f, 0)); tp = V(tp); o = (f - c); o.z = 0; o.normalize(); r0 = (f - c).length
        # bowed leg: upright at the bottom, leaning in above the ring
        pts = [f, c + o * (r0 * .986) + ZZ * .5, c + o * (r0 * .949) + ZZ * 1.0, c + o * (r0 * .884) + ZZ * 1.5, c + o * (r0 * .781) + ZZ * 2.0, c + o * (r0 * .647) + ZZ * 2.5, c + o * (r0 * .493) + ZZ * 3.0, tp]
        q = spline(pts, 6); k = int(len(q) * .940); tube('trileg', q[:k + 1], .045, 'green', 20)
        end = q[k]; d = (q[-1] - end); n = 14
        pr = []
        for j in range(n + 1): u = j / n; pr.append((end + d * u, .056 + .007 * (j % 2) - .014 * smooth((u - .80) / .20)))
        tube('tritip', [p for p, _ in pr], [r for _, r in pr], 'yellow', 20); dome('tritipcap', q[-1], .044, .045, 'yellow', d)
    R = .945; full = 2 * math.pi; zr = 2.15
    ring = [c + V((R * math.cos(k * full / 60), R * math.sin(k * full / 60), zr)) for k in range(60)]; tube('triring', ring, .021, 'green', 12, True)
    for f in TRI_FEET:
        o = (V((*f, 0)) - c).normalized(); a = math.atan2(o.y, o.x)
        for sg in (-1, 1):
            q = c + V((R * math.cos(a + sg * .10), R * math.sin(a + sg * .10), zr)); t = V((-math.sin(a + sg * .1), math.cos(a + sg * .1), 0))
            cyl('triflange', q - t * .012, q + t * .012, .04, 'green', 16)
    # three stacked rings on ropes
    for z, m in ((.33, 'seat'), (.80, 'yellow'), (1.28, 'seat')):
        Rm, rm = .405, .078; vs = []; fs = []; nu, nv = 120, 40; af = [math.atan2(f[1] - c.y, f[0] - c.x) for f in TRI_FEET]
        for i in range(nu):      # moulded seat: three grooves run around the outside and stop at the smooth lugs that hold the ropes
            a = i * full / nu; da = min(abs((a - q + math.pi) % full - math.pi) for q in af); lug = smooth((.36 - da) / .09); lob = 1 + .09 * lug
            for j in range(nv):
                b = j * full / nv; bb = (b + math.pi) % full - math.pi; ou = smooth((1.75 - abs(bb)) / .3); g = 1 - .115 * (.5 - .5 * math.cos(bb * 5.2 + math.pi)) ** 1.6 * ou * (1 - lug)
                vs.append(c + V(((Rm + rm * g * math.cos(b) * lob) * math.cos(a), (Rm + rm * g * math.cos(b) * lob) * math.sin(a), z + rm * .85 * g * math.sin(b) * lob)))
        for i in range(nu):
            for j in range(nv): i2, j2 = (i + 1) % nu, (j + 1) % nv; fs.append((i * nv + j, i2 * nv + j, i2 * nv + j2, i * nv + j2))
        mesh('ringseat', vs, fs, m, grid=nv)
        for f in TRI_FEET:
            o = (V((*f, 0)) - c); r0 = o.length; o.normalize(); zz = z
            inner = c + o * .50 + ZZ * z; k = c + o * (.50 + (r0 - .5) * .42) + ZZ * (z + .13); leg = c + o * (r0 * (.97 if z < 1 else .90)) + ZZ * (z + .12 + (.06 if z > 1 else 0))
            tube('triRope', [inner, k], .010, 'rope', 8); tube('triRope', [k, leg], .010, 'rope', 8); cyl('triclamp', inner - o * .02, inner + o * .05, .017, 'black', 10); cyl('triclamp', leg - o * .10, leg, .014, 'steel_white', 10); dome('triknot', k - ZZ * .02, .022, .04, 'steel_white', (0, 0, 1), 10)
    for f, tp in zip(TRI_FEET, tips):
        o = (V((*f, 0)) - c); r0 = o.length; o.normalize(); k = [c + o * (.50 + (r0 - .5) * .42) + ZZ * (z + .13) for z in (.33, .80, 1.28)]
        tube('triRope', [k[0], k[1], k[2], c + o * (r0 * .478) + ZZ * 2.95], .010, 'rope', 8); cyl('triclamp', c + o * (r0 * .493) + ZZ * 2.86, c + o * (r0 * .488) + ZZ * 2.98, .014, 'steel_white', 10)

# ---------------------------------------------------------------- swings and small items
def swings():
    set_group('small')
    for (A1, A2) in (SWING_A, SWING_B):
        c1, c2 = V((*A1[2], SWING_TOP)), V((*A2[2], SWING_TOP)); ax = (c2 - c1).normalized(); sd = ZZ.cross(ax); g = .075
        for A, c in ((A1, c1), (A2, c2)):
            for f, s in ((A[0], None), (A[1], None)):
                f = V((*f, 0)); s = 1 if (f - c).dot(sd) > 0 else -1; tp = c + sd * s * g; h = tp - f; h.z = 0
                q = spline([f, f + h * .06 + ZZ * .45, f + h * .20 + ZZ * .95, f + h * .47 + ZZ * 1.5, f + h * .78 + ZZ * 1.93, tp], 7); tube('swingleg', q, .043, 'blue', 18)
                dome('swingcap', tp, .043, .012, 'blue', tp - q[-2], 18)
            box('swingplate', (.10, .20, .26), 'blue', basis(c - ZZ * .13 + ax * (.03 if A is A1 else -.03), ax, sd, ZZ), .01)
        for s in (-1, 1): cyl('swingbeam', c1 + sd * s * .045 - ZZ * .10, c2 + sd * s * .045 - ZZ * .10, .038, 'blue', 18)
        m = (c1 + c2) / 2; zc = .45; R = .485; full = 2 * math.pi
        ring = [V((m.x + R * math.cos(k * full / 48), m.y + R * math.sin(k * full / 48), zc)) for k in range(48)]; tube('nest', ring, .045, 'rubber', 14, True)
        hp = []
        for sx in (-1, 1):
            h = m + ax * sx * .42 - ZZ * .14; box('hanger', (.07, .14, .10), 'steel', basis(h + ZZ * .01, ax, sd, ZZ), .01)
            for sy in (-1, 1):
                a = math.atan2(ax.y, ax.x) + (0 if sx > 0 else math.pi) + sy * .62; e = V((m.x + R * math.cos(a), m.y + R * math.sin(a), zc + .04)); k = h.lerp(e, .52) - ZZ * .05
                st = h - ZZ * .05 + sd * sy * .04
                chain(st, k); tube('swingrope', [k, e], .011, 'roper', 8)
        for k in range(-6, 7):       # woven net
            y = k * .068; hw = math.sqrt(max(0, (R - .02) ** 2 - y * y))
            for q in (0, 1):
                f = (lambda x, y, q=q: V((m.x + (x if q else y), m.y + (y if q else x), zc - .07 * max(0, 1 - (x * x + y * y) / R ** 2))))
                tube('nestnet', [f(-hw + 2 * hw * j / 10, y) for j in range(11)], .007, 'roper' if abs(k) < 6 else 'rope', 6)

def chain(a, b):
    d = (b - a); n = int(d.length / .034); t = d.normalized(); x = t.orthogonal().normalized(); y = t.cross(x)
    for i in range(n):
        c = a + d * ((i + .5) / n); w = x if i % 2 else y
        tube('chain', [c + t * (.022 * math.cos(q * math.pi / 5)) + w * (.010 * math.sin(q * math.pi / 5)) for q in range(10)], .0032, 'steel', 5, True)

def Q_(a, b): return (U[0] * a + N[0] * b, U[1] * a + N[1] * b)
def bench(x, y, ang, L_=1.45, legs='iron'):
    set_group('small')
    M = Matrix.Translation((x, y, groundz(x, y))) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((1, 1, .92, 1))     # sitter looks to local -y
    for k, (yy, z, tilt) in enumerate([(-.205, .398, 8), (-.120, .410, 3), (-.035, .412, 0), (.050, .412, -2), (.130, .418, -6)]):
        box('slat', (L_, .074, .03), 'wood', M @ Matrix.Translation((0, yy, z)) @ Matrix.Rotation(math.radians(tilt), 4, 'X'), .006)
    for k, (yy, z) in enumerate([(.188, .505), (.210, .592), (.232, .679), (.258, .766)]):
        box('slat', (L_, .03, .077), 'wood', M @ Matrix.Translation((0, yy, z)) @ Matrix.Rotation(math.radians(-16), 4, 'X'), .006)
    for sx in (-1, 0, 1):
        X = sx * (L_ / 2 - .05)
        if sx:
            T_ = lambda pts: [M @ V((X, a, b)) for a, b in pts]
            tube('benchleg', spline(T_([(-.30, .0), (-.255, .075), (-.17, .155), (-.06, .200), (.06, .200), (.17, .155), (.255, .075), (.30, .0)]), 5), .020, legs, 8)       # cast iron arch
            for a_, b_ in (((-.09, .195), (-.20, .385)), ((.09, .195), (.17, .40))): tube('benchleg', spline(T_([a_, ((a_[0] + b_[0]) / 2, .28), b_]), 4), .018, legs, 8)
            tube('benchleg', spline(T_([(-.225, .385), (0, .392), (.17, .40), (.205, .56), (.262, .80)]), 5), .017, legs, 8)
            tube('bencharm', spline(T_([(.20, .60), (.05, .64), (-.12, .63), (-.21, .57), (-.19, .50), (-.13, .50), (-.13, .55)]), 5), .014, legs, 8); tube('bencharm', T_([(-.20, .40), (-.20, .55)]), .013, legs, 8)
        else:
            T_ = lambda pts: [M @ V((X, a, b)) for a, b in pts]
            tube('bencharm', spline(T_([(.20, .60), (.05, .62), (-.10, .60), (-.15, .53), (-.09, .49)]), 5), .013, 'iron', 8)

def boards():
    set_group('small')
    def board(a, b, top, z0, z1, mat, tex=None):
        a, b = V((*a, 0)), V((*b, 0)); d = (b - a).normalized(); nn = ZZ.cross(d)
        for p in (a, b): cyl('boardpost', p, p + ZZ * top, .035, 'blue', 18, .006)
        w = (b - a).length - .07; M = basis((a + b) / 2 + ZZ * (z0 + z1) / 2, d, ZZ, d.cross(ZZ))
        box('board', (w, z1 - z0, .012), 'boardedge', M, 0)
        v = [M @ V((sx * w / 2, sy * (z1 - z0) / 2, .0065)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        mesh('boardface', v, [(0, 1, 2, 3)], mat, False, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        for z in (z0, z1): beam('boardrail', a + ZZ * z, b + ZZ * z, .03, .03, 'blue', .004)
    board((-3.73, 5.28), (-3.12, 5.18), 1.52, .72, 1.42, 'boardo')
    board((2.46, 4.98), (3.43, 4.88), 1.55, .815, 1.40, 'boardw')
    board((-16.13, .235), (-15.905, 1.215), 1.55, .875, 1.405, 'boardw3')

def flower():
    """spinning bowl on a post that leans 11 degrees away from the first camera (fitted to rim and post in v07/0001, 0017 and v10/0072, 0081, 0103)"""
    set_group('small')
    nz = V((-.175, .111, 1)).normalized(); nx = V((0, 1, 0)).cross(nz).normalized(); M = basis(V((-1.427, 1.666, 0)), nx, nz.cross(nx), nz)
    A = lambda z: M @ V((0, 0, z)); cyl('flowerpost', A(-.02), A(.205), .052, 'postdark', 22); cyl('flowercollar', A(.175), A(.214), .057, 'postdark', 24)
    lathe('flowerfoot', [(.074, -.01), (.072, .010), (.060, .030), (.050, .034)], 'steelp', Matrix.Translation((-1.427, 1.666, 0)), 24)
    n = 96; vs = []; fs = []; full = 2 * math.pi
    # (radius, height, ripple in radius, ripple in height)
    prof = [(0, 0.243, 0, 0), (0.066, 0.244, 0, 0), (0.105, 0.252, 0, 0), (0.14, 0.278, 0, 0), (0.16835, 0.325, 0.0006, 0), (0.1887, 0.375, 0.0012, 0.00085), (0.2044, 0.425, 0.0024, 0.0034), (0.2131, 0.458, 0.0036, 0.0068), (0.22515, 0.47, 0.0054, 0.00935), (0.2402, 0.474, 0.0072, 0.01105), (0.2472, 0.48, 0.0072, 0.01105), (0.2422, 0.487, 0.0072, 0.01105), (0.22585, 0.487, 0.0066, 0.0102), (0.21115, 0.478, 0.0054, 0.0085), (0.20145, 0.46, 0.0042, 0.00595), (0.19175, 0.428, 0.003, 0.00255), (0.17705, 0.372, 0.0018, 0), (0.15035, 0.315, 0.0006, 0), (0.1, 0.272, 0, 0), (0.05, 0.258, 0, 0), (0, 0.255, 0, 0)]
    for rad, z, ar, az in prof:
        rad *= 1.045; z = .458 + (z - .48) * 1.045
        for k in range(n): a = k * full / n; w = math.cos(6 * (a - .715)) + .35 * math.cos(3 * a + .4); r = rad + ar * w; vs.append(M @ V((r * math.cos(a), r * math.sin(a), z + az * w * .8)))
    for i in range(len(prof) - 1):
        for k in range(n): l = (k + 1) % n; fs.append((i * n + k, i * n + l, (i + 1) * n + l, (i + 1) * n + k))
    weld(mesh('flower', vs, fs, 'cupred', angle=70, grid=n))

import json, os
TOYS = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'toys.json')))
def barrel(x, y, h, r=.082, mat='rubber'):
    """black ribbed rubber spring"""
    prof = [(0, 0), (r * 1.06, 0), (r * 1.06, .012)]; n = max(4, int(h / .036))
    for k in range(n):
        z0 = .012 + (h - .024) * k / n; dz = (h - .024) / n
        for q in range(5): prof.append((r * (.90 + .10 * math.sin(math.pi * (q + .5) / 5)), z0 + dz * (q + .5) / 5))
    prof += [(r * 1.04, h - .012), (r * 1.04, h), (0, h)]
    lathe('barrel', prof, mat, Matrix.Translation((x, y, 0)), 28)

def spinner():
    set_group('small')
    x, y = TOYS['spinner']['c']; M = Matrix.Translation((x, y, 0))
    lathe('spindisc', [(0, .37), (.330, .37), (.341, .376), (.341, .412), (.333, .420), (0, .420)], 'brown', M, 64)
    lathe('spinrim', [(.335, .362), (.350, .364), (.354, .376), (.350, .400), (.336, .402)], 'yellow', M, 64); lathe('spinrim2', [(.315, .328), (.338, .328), (.347, .338), (.345, .363), (.315, .363)], 'skyblue', M, 64)
    for k in range(3): a = k * 2.0944 + .977; barrel(x + .17 * math.cos(a), y + .17 * math.sin(a), .36, .076)
    ps = [V((*p, .415)) for p in TOYS['spinner']['poles']]; m = (ps[0] + ps[1]) / 2; d = (ps[1] - ps[0]).normalized(); top = m + ZZ * .815
    tube('spinpole', rounded([ps[0], ps[0].lerp(top, .72) - d * .055 + ZZ * .02, top - d * .05 + ZZ * .0, top + d * .05, ps[1].lerp(top, .72) + d * .055 + ZZ * .02, ps[1]], [0, .25, .045, .045, .25, 0], 8), .0195, 'steel', 16)
    q = m + ZZ * .43; cyl('spinbar', q - d * .26, q + d * .16, .012, 'steel', 12)
    for p in ps:
        lathe('spinfoot', [(.045, .419), (.045, .425), (.022, .427), (.020, .439)], 'steel', Matrix.Translation((p.x, p.y, 0)), 20)
        for k in range(3): a = k * 2.0944; dome('bolt', (p.x + .036 * math.cos(a), p.y + .036 * math.sin(a), .425), .008, .007, 'tubelight', (0, 0, 1), 8)

def seatplate(M, pts, mat, t=.022): return plate('seatplate', pts, [], t, M, mat, .008, 2)
def toy(T, colours):
    bx, by = T['base']; d = V((*T['dir'], 0)).normalized(); side = ZZ.cross(d); M = basis((bx, by, 0), d, ZZ, d.cross(ZZ)); return M, d, side
def capbolt(M, x, z, off, mat='steel_white', r=.016):
    for s in (-1, 1): c = M @ V((x, z, s * off)); dome('capbolt', c, r, r * .75, mat, (M.to_3x3() @ V((0, 0, s))), 14)
def ubar(M, a, b, half, ext=.05, r=.0125):
    """white handle: a bar through the plate, bent down on both sides"""
    for s in (-1, 1): tube('whitebar', rounded([M @ V((a[0], a[1], s * half)), M @ V((a[0], a[1], s * (half + ext))), M @ V((b[0], b[1], s * (half + ext))), M @ V((b[0], b[1], s * half))], .02, 5), r, 'white', 12)
def rockers():
    set_group('small')
    D = TOYS['dog']; M, d, side = toy(D, None); bx, by = D['base']; barrel(bx, by, .30, .084)
    plate('dog', spl2(D['front'], 4), [], .045, M, 'dogblue', .012, 3); plate('dogtail', spl2(D['tail'], 4), [], .045, M, 'dogblue', .012, 3)
    for s in (-1, 1):
        O = M @ Matrix.Translation((0, 0, s * .038)); plate('dogear', spl2(D['ear'], 4), [], .025, O, 'yellow', .008, 2); plate('dogside', D['cf'], [], .025, O, 'yellow', .007, 2); plate('dogside', D['cr'], [], .025, O, 'yellow', .007, 2)
        dome('eye', M @ V((*D['eye'], s * .0215)), .024, .006, 'black', M.to_3x3() @ V((0, 0, s)), 18); dome('eyew', M @ V((D['eye'][0] + .008, D['eye'][1] + .008, s * .025)), .009, .006, 'white', M.to_3x3() @ V((0, 0, s)), 12)
    ubar(M, D['handle'][0], D['handle'][1], .05, .05)
    cyl('peg', M @ V((*D['peg'], -.15)), M @ V((*D['peg'], .15)), .014, 'white', 12); capbolt(M, *D['nosebolt'], .022, r=.018)
    for p in ((.10, .305), (.20, .275), (-.21, .33), (-.27, .325), (-.02, .315)): capbolt(M, *p, .05)
    x0, x1 = D['seat'][0][0], D['seat'][1][0]; z = .345; c = (x0 + x1) / 2; L_ = x1 - x0
    S_ = basis(M @ V((c, z, 0)), d, side, ZZ); seatplate(S_, spl2([(-.5 * L_, .05), (-.42 * L_, .115), (-.2 * L_, .13), (0, .105), (.2 * L_, .10), (.42 * L_, .075), (.5 * L_, .03), (.5 * L_, -.03), (.42 * L_, -.075), (.2 * L_, -.10), (0, -.105), (-.2 * L_, -.13), (-.42 * L_, -.115), (-.5 * L_, -.05)], 3), 'redl')
    D = TOYS['squirrel']; M, d, side = toy(D, None); bx, by = D['base']; barrel(bx, by, .33, .080)
    plate('sqbody', spl2(D['body'], 4), [], .045, M, 'yellow', .012, 3); plate('sqtail', spl2(D['tail'], 4), [], .045, M, 'yellow', .012, 3)
    for s in (-1, 1):
        O = M @ Matrix.Translation((0, 0, s * .038)); plate('sqside', D['side'], [], .025, O, 'tubeblue', .007, 2); O = M @ Matrix.Translation((0, 0, s * .052)); plate('sqconn', D['cr'], [], .02, O, 'red', .006, 2); plate('sqconn', D['cf'], [], .02, O, 'red', .006, 2)
        dome('eye', M @ V((*D['eye'], s * .0215)), .018, .006, 'black', M.to_3x3() @ V((0, 0, s)), 16)
    ubar(M, D['handle'][0], D['handle'][1], .022, .06)
    cyl('peg', M @ V((*D['peg'], -.14)), M @ V((*D['peg'], .14)), .014, 'white', 12)
    x0, x1 = D['seat'][0][0], D['seat'][1][0]; c = (x0 + x1) / 2; L_ = x1 - x0; S_ = basis(M @ V((c, .392, 0)), d, side, ZZ)
    seatplate(S_, spl2([(-.5 * L_, .04), (-.40 * L_, .11), (-.15 * L_, .125), (.1 * L_, .105), (.35 * L_, .10), (.5 * L_, .05), (.5 * L_, -.05), (.35 * L_, -.10), (.1 * L_, -.105), (-.15 * L_, -.125), (-.40 * L_, -.11), (-.5 * L_, -.04)], 3), 'cyan')
    for p in ((D['cr'][0][0] + .03, .355), (D['cr'][0][0] + .07, .355), (D['cf'][0][0] + .04, .385), (D['cf'][0][0] + .09, .315), (.0, .35)): capbolt(M, *p, .062)

def seesaw():
    set_group('small')
    c = V((-3.81, -4.93, 0)); d = V((.989, -.151, 0)).normalized(); s = ZZ.cross(d); M = basis(c, d, ZZ, d.cross(ZZ))
    for z in (-.085, .085):      # blue centre beam with its forked foot
        O = M @ Matrix.Translation((0, 0, z)); plate('ssbeam', [(-.66, .29), (-.66, .435), (.66, .435), (.66, .29), (.17, .29), (.13, .22), (.085, .02), (.085, 0), (-.085, 0), (-.085, .02), (-.13, .22), (-.17, .29)], [], .028, O, 'blue', .006, 2)
    box('sstop', (1.30, .165, .02), 'blue', M @ Matrix.Translation((0, .425, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), .004); box('ssmid', (.18, .15, .02), 'blue', M @ Matrix.Translation((0, .03, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), .004)
    S_ = basis(c + ZZ * .452, d, s, ZZ); seatplate(S_, [(-.30, -.09), (-.27, -.135), (.27, -.135), (.30, -.09), (.30, .09), (.27, .135), (-.27, .135), (-.30, .09)], 'yellow', .024)
    for x in (-.29, .29): p = c + d * x; barrel(p.x, p.y, .29, .088)
    for p in ((-.40, .33), (.40, .33), (-.22, .37), (.22, .37)): capbolt(M, *p, .10, r=.02)
    prof = [(.47, .205), (.98, .212), (1.40, .282), (1.425, .42), (1.14, .42), (1.128, .69), (1.112, .728), (1.07, .748), (1.03, .73), (1.012, .69), (.95, .42), (.722, .42), (.708, .69), (.692, .728), (.65, .748), (.61, .73), (.592, .69), (.49, .33)]
    for sg in (-1, 1):
        E = basis(c, d * sg, ZZ, (d * sg).cross(ZZ))
        for z in (-.125, .125): plate('ssside', prof, [], .024, E @ Matrix.Translation((0, 0, z)), 'yellow', .008, 2)
        for x0, x1 in ((.725, .955), (1.145, 1.47)):
            seatplate(basis(E @ V(((x0 + x1) / 2, .435, 0)), d * sg, ZZ.cross(d * sg), ZZ), [(-(x1 - x0) / 2, -.10), (-(x1 - x0) / 2, .10), (-(x1 - x0) / 2 + .10, .155), ((x1 - x0) / 2 - .03, .155), ((x1 - x0) / 2, .13), ((x1 - x0) / 2, -.13), ((x1 - x0) / 2 - .03, -.155), (-(x1 - x0) / 2 + .10, -.155)], 'redl')
        for x in (.65, 1.07):
            cyl('whitebar', E @ V((x, .708, -.15)), E @ V((x, .708, .15)), .0135, 'white', 12); ubar(E, (x, .708), (x - .03, .565), .137, .052, .0135)
        for x in (.535, .925):
            for q in (-1, 1): a = E @ V((x, .245, q * .13)); n = (E.to_3x3() @ V((0, 0, q))); tube('peg', [a, a + n * .02, a + n * .10, a + n * .105], [.032, .030, .021, .016], 'white', 14)
        for p in ((.60, .50), (.74, .37), (1.02, .50), (1.20, .35)): capbolt(E, *p, .136, r=.018)
        box('ssend', (.03, .225, .13), 'tubedark', E @ Matrix.Translation((1.36, .35, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), .004)

def build():
    posts(); decks(); panels(); green_slide(); tube_slides(); tube_bridge(); net_ramp(); ladders(); tripod(); swings(); boards(); flower(); spinner(); rockers(); seesaw()
    
    for x, y in (Q_(.05, -9.7), Q_(-3.85, -9.7), Q_(-10.3, -9.6), Q_(27.0, -11.3), Q_(23.1, -11.3)): bench(x, y, math.pi - .144)
    for x, y in (Q_(-4.28, 8.12), Q_(-.29, 8.15), Q_(5.13, 8.14), Q_(8.97, 8.1)): bench(x, y, -.144)
