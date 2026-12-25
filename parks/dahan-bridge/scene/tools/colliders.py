# python tools/colliders.py : walk obstacles from the measured layout -> data/colliders.json
import sys, os, json, math
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, ROOT + '/blender')
from layout import *
C = []; S = []        # circles [x,y,r], capsules [x1,y1,x2,y2,r]
for x, y, h in POSTS.values(): C.append([x, y, .06])
def cap(a, b, r): S.append([*a, *b, r])
mid = lambda s: P(s, -SY / 2)
cap(mid(.50), mid(5.6 * SX), .55)                      # decks, stairs and bridge are not walkable underneath
cap(P(3.957, .1), (5.78, 1.62), .30); cap((7.86, -.8), (8.22, 2.0), .42); cap((7.7, -2.3), (7.62, -3.3), .42); cap((7.62, -3.3), (9.1, -4.75), .42)
cap((8.45, -1.72), (9.12, -1.66), .5); cap(POSTS['L2'][:2], POSTS['L1'][:2], .03); cap(POSTS['O1'][:2], POSTS['O2'][:2], .03); cap(POSTS['T1'][:2], POSTS['L2'][:2], .05)
for (x, y), _, _ in PODS: C.append([x, y, .17])
for x, y in TRI_FEET: cap((x, y), (x + (TRI_C[0] - x) * .55, y + (TRI_C[1] - y) * .55), .06)
C.append([*TRI_C, .5])
for sw in (SWING_A, SWING_B):
    for f0, f1, t in sw: [cap(f, (f[0] + (t[0] - f[0]) * .85, f[1] + (t[1] - f[1]) * .85), .05) for f in (f0, f1)]
    a, b = sw[0][2], sw[1][2]; C.append([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .53])
cap((-5.0, -4.78), (-2.55, -5.1), .16); C += [[-1.41, 1.638, .2], [-2.2, -2.97, .3], [-1.95, -.62, .3], [-3.88, 2.62, .45], [7.77, -.10, .04], [7.636, -3.775, .04]]
cap((-3.73, 5.28), (-3.12, 5.18), .05); cap((2.46, 4.98), (3.43, 4.88), .05); cap((-16.25, -.3), (-15.9, 1.25), .05)
def Q(a, b): return (U[0] * a + N[0] * b, U[1] * a + N[1] * b)
_e = open(ROOT + '/blender/equip.py', encoding='utf8').read(); _r = open(ROOT + '/blender/around.py', encoding='utf8').read()       # benches, lamps and the ramp wall where the model has them
import re
for a, b in re.findall(r'Q_\((-?[\d.]+), (-?[\d.]+)\)', _e[_e.index('for x, y in (Q_('):]): x, y = Q(float(a), float(b)); cap((x - .6 * math.cos(-.144), y - .6 * math.sin(-.144)), (x + .6 * math.cos(-.144), y + .6 * math.sin(-.144)), .28)
_w = eval(_r.split('RAMP = ')[1].split('      #')[0])
for p, q in zip(_w, _w[1:]): cap(Q(p[0], p[1] + .1), Q(q[0], q[1] + .1), .12)
for x, y, _ in eval(_r.split('STREET = ')[1].split('\n')[0]): C.append([x, y, .18])        # street lamps
for x, y in ((22.4, -10.2), (20.5, -8.9), (19.1, -8.45), (20.6, -11.0), (19.9, -11.15)): C.append([x, y, .1])          # outdoor gym

B = []        # convex boxes in road coordinates: [a0, a1, b0, b1]
for b in (-9.0, -.52, 7.94): B.append([-20.7, -18.8, b - 1.25, b + 1.25])
for b in (-8.6, .20, 9.31): B.append([14.78, 16.7, b - 1.25, b + 1.25])
_l = math.hypot(*U); UN = [U[0] / _l, U[1] / _l]; NN = [-UN[1], UN[0]]      # exactly orthonormal, else the walker drifts
json.dump(dict(U=UN, N=NN, circles=[[round(v, 3) for v in c] for c in C], capsules=[[round(v, 3) for v in s] for s in S], boxes=B, bounds=[-18.7, 24.0, -11.9, 12.0]), open(ROOT + '/data/colliders.json', 'w'))
print(len(C), len(S), len(B))
