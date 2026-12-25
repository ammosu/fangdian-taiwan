# Closed path that carries the photographic distance (road coordinates a,b in metres)
import math
A0, A1, B0, B1, RC = -40.0, 40.0, -27.0, 24.0, 13.0; Z0, Z1 = -1.0, 27.0
def path(step=.5):
    p = []
    def line(a, b):
        n = max(1, round(math.dist(a, b) / step)); p.extend((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n))
    def arc(c, t0, t1):
        n = max(1, round(abs(t1 - t0) * RC / step)); p.extend((c[0] + RC * math.cos(t0 + (t1 - t0) * i / n), c[1] + RC * math.sin(t0 + (t1 - t0) * i / n)) for i in range(n))
    h = math.pi / 2     # start at the south-west end of the south side, run east, counter-clockwise
    line((A0 + RC, B0), (A1 - RC, B0)); arc((A1 - RC, B0 + RC), -h, 0); line((A1, B0 + RC), (A1, B1 - RC)); arc((A1 - RC, B1 - RC), 0, h); line((A1 - RC, B1), (A0 + RC, B1)); arc((A0 + RC, B1 - RC), h, 2 * h); line((A0, B1 - RC), (A0, B0 + RC)); arc((A0 + RC, B0 + RC), 2 * h, 3 * h)
    return p
def lengths(p):
    L = [0.0]
    for i in range(len(p)): L.append(L[-1] + math.dist(p[i], p[(i + 1) % len(p)]))
    return L
