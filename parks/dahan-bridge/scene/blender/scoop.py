# The open end piece of a tube slide, as grids of points in local metres: a = along, from the plane of the mouth; l = sideways; z = height.
# Measured on the side view v07/0488 and the three-quarter views v08/0206 and v09/0144; both slides use the same moulding.
import math
import numpy as np
def itp(x, X, Y):     # smooth monotone interpolation
    X, Y = np.array(X, float), np.array(Y, float); x = np.clip(x, X[0], X[-1]); d = np.diff(Y) / np.diff(X); m = np.r_[d[0], [0 if d[i] * d[i + 1] <= 0 else 2 * d[i] * d[i + 1] / (d[i] + d[i + 1]) for i in range(len(d) - 1)], d[-1]]
    i = np.clip(np.searchsorted(X, x) - 1, 0, len(d) - 1); h = X[i + 1] - X[i]; t = (x - X[i]) / h; return (2 * t ** 3 - 3 * t ** 2 + 1) * Y[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (3 * t ** 2 - 2 * t ** 3) * Y[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1]
P = dict(bell=-.475, zc=.812, tilt=.45, r=.352, fan=.40, tip=.735, top=1.150)
ZB = ([-.475, -.30, -.10, .15, .40, .75], [.488, .365, .268, .222, .200, .195])       # bed, inside
W = ([-.475, -.2, 0, .2, .40], [.362, .366, .366, .376, .396])                          # half width, inside
ZE = ([0, .05, .12, .23, .40], [.665, .640, .612, .578, .520])                         # edge of the channel
ZF = ([0, .35, .8, 1.2, math.pi / 2], [.262, .290, .400, .478, .520])                   # edge around the tip, by angle from the front
def sec(a, th, off=0.):
    """point of the tunnel surface at station a and angle th (0 = bed, pi = roof)"""
    e = itp(a, [-.475, -.25, 0, .4], [1, .93, .80, .72]); zb = itp(a, *ZB) - off; zt = P['top'] + off + itp(a, [-.475, -.2, 0], [-.004, 0, .006]); w = itp(a, *W) + off; zm, h = (zb + zt) / 2, (zt - zb) / 2
    s, c = math.sin(th), math.cos(th); l = w * math.copysign(abs(s) ** e, s); z = zm - h * math.copysign(abs(c) ** e, c); k = max(0., -a / .475); return np.array([a + P['tilt'] * k * (z - P['zc']), l, z])
def edge_th(a):
    ze = itp(a, *ZE); lo, hi = 0.2, math.pi - .05
    for _ in range(40): m = (lo + hi) / 2; lo, hi = (m, hi) if sec(a, m)[2] < ze else (lo, m)
    return lo
def bed(a, l):
    "point on the bed of the channel or the tip"
    if a <= P['fan']:
        t = min(np.linspace(0, 1.4, 300), key=lambda q: abs(sec(a, q)[1] - abs(l))); p = sec(a, t); return np.array([a, l, p[2]])
    f, w = P['fan'], sec(P['fan'], edge_th(P['fan']))[1]; x = (a - f) / (P['tip'] - f) * w; r = math.hypot(x, l)
    if r > w * .93: return None
    t = min(np.linspace(0, 1.4, 300), key=lambda q: abs(sec(f, q)[1] - r)); zb = sec(f, 0)[2]; ze = sec(f, edge_th(f))[2]; ph = abs(math.atan2(l, x)); return np.array([a, l, zb + (sec(f, t)[2] - zb) * (itp(ph, *ZF) - zb) / (ze - zb) - .006 * math.cos(ph) * r / w])
def lip_path(n1=26, n2=14):
    """(a, th) from the middle of the roof down the mouth and out along the channel"""
    tc = edge_th(0.); pts = [(0., math.pi + (tc + .10 - math.pi) * k / n1) for k in range(n1)] + [(P['fan'] * (k + .6) / (n2 + .6), None) for k in range(n2 + 1)]; pts = [(a, edge_th(a) if t is None else t) for a, t in pts]
    for _ in range(5): pts = [pts[0]] + [tuple((np.array(pts[i - 1]) + 2 * np.array(pts[i]) + np.array(pts[i + 1])) / 4) for i in range(1, len(pts) - 1)] + [pts[-1]]
    def lean(a, t): u = min(1, max(0, (math.pi - t) / (math.pi - tc))); return a + (itp(u, [0, .2, .55, .85, 1], [.028, -.025, -.112, -.085, -.035]) if a < .02 else -.035 * max(0, 1 - a / .12))
    pts = [(lean(a, t), t) for a, t in pts]
    for _ in range(3): pts = [pts[0]] + [tuple((np.array(pts[i - 1]) + 2 * np.array(pts[i]) + np.array(pts[i + 1])) / 4) for i in range(1, len(pts) - 1)] + [pts[-1]]
    return pts
def rim_profile(q=1.):
    return [(.002, .010), (.012, .021), (.026, .024), (.038, .016), (.045, .0), (.048, -.022), (.047, -.048 * q - .004), (.040, -.066 * q - .006), (.0385, -.074 * q - .006), (.043, -.086 * q - .006), (.046, -.110 * q - .006), (.043, -.140 * q - .006), (.034, -.162 * q - .006), (.028, -.180 * q - .006)]
def build(nt=26, nphi=38):
    """returns dict of grids: rows[m][q] of the channel with its rim, the tunnel behind it inside and outside"""
    lip = lip_path(); cols = []; info = []; n = len(lip); a0 = -.20
    def path(j, t):      # column j: from the bed to the lip
        a_l, t_l = lip[j]; u = j / (n - 1); ab = a0 + (P['fan'] - a0) * (u ** 1.15); f = t ** (1 + 2.2 * (1 - u)); return ab + (a_l - ab) * f, t_l * t
    ts = [k / (nt - 1) for k in range(nt)]
    for j in range(n): cols.append([sec(*path(j, t)) for t in ts])
    L = len(cols); e90 = cols[-1]; zb = e90[0][2]; ze = e90[-1][2]; w = e90[-1][1]
    fan = []
    for k in range(1, nphi):
        ph = math.pi / 2 - math.pi * k / nphi; s = (itp(abs(ph), *ZF) - zb) / (ze - zb); c = []
        for m in range(nt):
            x, z = e90[m][1], e90[m][2]; r = x * (1 + .0 * math.cos(ph)); c.append(np.array([P['fan'] + r / w * (P['tip'] - P['fan']) * math.cos(ph), r * math.sin(ph), zb + (z - zb) * s - .006 * math.cos(ph) * (x / w)]))
        fan.append(c)
    mir = lambda c: [p * [1, -1, 1] for p in c]; C = [c for c in cols] + fan + [mir(c) for c in cols[::-1]]; Q = len(C); last = np.array([c[-1] for c in C]); prev = np.array([c[-2] for c in C]); rim = []
    for q in range(Q):
        t = last[(q + 1) % Q] - last[q - 1] if 0 < q < Q - 1 else np.array([0, 1., 0]) * (last[1][1] - last[-2][1]); t /= np.linalg.norm(t); e = last[q] - prev[q]
        j = min(q, Q - 1 - q); k = min(1., max(0., (last[q][2] - .72) / .10)) if j < n else 0.; e = e - t * (e @ t); e /= max(1e-9, np.linalg.norm(e)); g = np.array([1., 0, 0]); g = g - t * (g @ t); g /= np.linalg.norm(g); e = e * (1 - k) + g * k; e /= np.linalg.norm(e); nu = np.cross(t, e); ctr = np.array([last[q][0], 0, .7 if last[q][0] < .1 else last[q][2] + .3]); nu = nu if nu @ (last[q] - ctr) > 0 else -nu; h = last[q][2] - (.195 if last[q][0] > 0 else -1); qf = min(1., max(.28, (h - .02) / .24)); rim.append([last[q] + nu * o + e * g for o, g in rim_profile(qf)])
    # smooth the rim directions along the lip
    rim = np.array(rim); off = rim - last[:, None]
    for _ in range(4): off[1:-1] = (off[:-2] + 2 * off[1:-1] + off[2:]) / 4
    rim = last[:, None] + off
    OFF = rim_profile()[-1][0]; no = 16; half = []; full_ = []          # outer skin: from the end of the rim back to under the bed
    def solve(p, a, th):
        for _ in range(12):
            f = sec(a, th, OFF) - p; J = np.stack([(sec(a + 1e-4, th, OFF) - sec(a - 1e-4, th, OFF)) / 2e-4, (sec(a, th + 1e-4, OFF) - sec(a, th - 1e-4, OFF)) / 2e-4], 1); d = np.linalg.lstsq(J, -f, rcond=None)[0]; a += float(np.clip(d[0], -.1, .1)); th = float(np.clip(th + np.clip(d[1], -.3, .3), .02, math.pi))
        return a, th
    st = [solve(rim[j][-1], *lip[j]) for j in range(n)]; st[0] = (lip[0][0] - .186, math.pi)
    def opath(j, t): a_s, t_s = st[j]; u = j / (n - 1); ab = a0 + (P['fan'] - a0) * (u ** 1.15); return ab + (a_s - ab) * t ** 1.4, t_s * t
    to_ = [1 - k / (no - 1) for k in range(no)]; oc = [[sec(*opath(j, t), OFF) for t in to_] for j in range(n)]; e9 = oc[-1]; zbo = e9[-1][2]; wo = P['fan'] and max(p[1] for p in e9); ofan = []
    for k in range(1, nphi):
        ph = math.pi / 2 - math.pi * k / nphi; r1 = rim[n - 1 + k][-1]; c = []; l1 = math.hypot((r1[0] - P['fan']) / (P['tip'] + OFF - P['fan']), r1[1] / wo); z0 = e9[0][2]
        for q_ in e9: x = q_[1] / e9[0][1]; c.append(np.array([P['fan'] + x * (r1[0] - P['fan']), x * r1[1], zbo + (q_[2] - zbo) * max(.05, (r1[2] - zbo) / max(1e-3, z0 - zbo))]))
        ofan.append(c)
    O = np.array(oc + ofan + [mir(c) for c in oc[::-1]]); shell = np.concatenate([np.array(C), rim, O[:, 1:]], 1)
    tun = []; full = [path(0, t) for t in ts]; full = full + [(a, -t) for a, t in full[::-1][1:]]; ofull = [opath(0, t) for t in to_[::-1]]; ofull = ofull + [(a, -t) for a, t in ofull[::-1][1:]]; F9 = np.linspace(0, 1, 9)
    ti = np.array([[sec(P['bell'] + (a - P['bell']) * f, th) for a, th in full] for f in F9]); g = lambda f: OFF + .040 * (1 - f) ** 1.2
    to = [[sec(P['bell'], th, .010) for a, th in ofull], [sec(P['bell'] - .006, th, .045) for a, th in ofull], [sec(P['bell'] - .003, th, .060) for a, th in ofull]] + [[sec(P['bell'] + (a - P['bell']) * f, th, g(f)) for a, th in ofull] for f in np.linspace(.03, 1, 9)]
    ti = np.concatenate([(ti[0].mean(0) + (ti[0] - ti[0].mean(0)) * .90)[None], ti], 0)      # a collar behind the end of the tube: no gap to look through
    return dict(inner=np.array(C), rim=rim, outer=O, shell=shell, tin=ti, tout=np.array(to)[2:], tshell=np.array(to), lip=last)
