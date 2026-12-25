# Small modelling kit used by build.py. Everything is generated; units are metres, z up.
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix

V = Vector
MATS = {}
OBJS = []
GROUP = 'play'          # lightmap group for newly made objects

def set_group(g):
    global GROUP
    GROUP = g

def _obj(name, me, mat, smooth=True, angle=40):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.clear(); me.materials.append(MATS[mat])
    ob['grp'] = GROUP; ob['mat'] = mat or ''
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
    OBJS.append(ob)
    return ob

def grid_uv(me, verts, n, rowlen=None):
    """lightmap UVs in metres for a rows x n vertex grid (tubes, lathes, lofts): one strip per part, caps apart"""
    P_ = np.array([tuple(v) for v in verts]).reshape(-1, n, 3); rows = len(P_)
    dv = np.linalg.norm(np.diff(P_, axis=0, append=P_[:1]), axis=2).mean(1); du = np.linalg.norm(np.diff(P_, axis=1, append=P_[:, :1]), axis=2).mean(0)
    cu = np.r_[0, np.cumsum(du)]; cv = np.r_[0, np.cumsum(dv)]; l = me.uv_layers.new(name='lm'); c0 = P_.mean((0, 1)); cap = 0
    for f in me.polygons:
        vi = [me.loops[i].vertex_index for i in f.loop_indices]
        if len(vi) > 4 or (len(vi) == n and len({v // n for v in vi}) == 1):
            nn = f.normal; x = nn.orthogonal().normalized(); y = nn.cross(x); cap += 1
            for i, v in zip(f.loop_indices, vi): p = me.vertices[v].co - f.center; l.data[i].uv = (p.dot(x) + 50 * cap, p.dot(y) - 50)
            continue
        r_ = [v // n for v in vi]; k_ = [v % n for v in vi]
        if max(k_) - min(k_) > 1: k_ = [n if k == 0 else k for k in k_]
        if max(r_) - min(r_) > 1: r_ = [rows if r == 0 else r for r in r_]
        for i, r, k in zip(f.loop_indices, r_, k_): l.data[i].uv = (cu[k], cv[r])

def mesh(name, verts, faces, mat, smooth=True, angle=40, uvs=None, grid=0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    if grid: grid_uv(me, verts, grid)
    if uvs is not None:
        l = me.uv_layers.new(name='UVMap')
        for lp in me.loops: l.data[lp.index].uv = uvs[lp.vertex_index]
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return _obj(name, me, mat, smooth, angle)

# ---------------------------------------------------------------- paths
def rounded(pts, r, n=6, closed=False):
    """polyline with corners replaced by quadratic arcs of size r (scalar or per point)"""
    P = [V(p) for p in pts]; out = []
    m = len(P)
    for i, p in enumerate(P):
        if not closed and i in (0, m - 1): out.append(p); continue
        a = P[i - 1]; b = P[(i + 1) % m]; rr = r[i] if hasattr(r, '__len__') else r
        da = (a - p); db = (b - p); ra = min(rr, da.length * .49); rb = min(rr, db.length * .49)
        if rr <= 1e-6: out.append(p); continue
        s = p + da.normalized() * ra; e = p + db.normalized() * rb
        for k in range(n + 1):
            t = k / n; out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e)
    return out

def spline(pts, n=8, closed=False):
    """centripetal Catmull-Rom through the points"""
    P = [V(p) for p in pts]; out = []
    if closed: Q = [P[-1]] + P + [P[0], P[1]]
    else: Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1:i + 3]
        t0 = 0; t1 = t0 + max((p1 - p0).length, 1e-6) ** .5; t2 = t1 + max((p2 - p1).length, 1e-6) ** .5; t3 = t2 + max((p3 - p2).length, 1e-6) ** .5
        for k in range(n):
            t = t1 + (t2 - t1) * k / n
            a1 = p0 * ((t1 - t) / (t1 - t0)) + p1 * ((t - t0) / (t1 - t0)); a2 = p1 * ((t2 - t) / (t2 - t1)) + p2 * ((t - t1) / (t2 - t1)); a3 = p2 * ((t3 - t) / (t3 - t2)) + p3 * ((t - t2) / (t3 - t2))
            b1 = a1 * ((t2 - t) / (t2 - t0)) + a2 * ((t - t0) / (t2 - t0)); b2 = a2 * ((t3 - t) / (t3 - t1)) + a3 * ((t - t1) / (t3 - t1))
            out.append(b1 * ((t2 - t) / (t2 - t1)) + b2 * ((t - t1) / (t2 - t1)))
    if not closed: out.append(P[-1])
    return out

def frames(path, closed=False, up=None):
    """tangent, normal, binormal per point; up fixes the normal to the upward side"""
    P = [V(p) for p in path]; n = len(P); T = []
    for i in range(n):
        a = P[i - 1] if (i > 0 or closed) else P[0]; b = P[(i + 1) % n] if (i < n - 1 or closed) else P[-1]
        T.append((b - a).normalized())
    F = []
    if up is not None:
        u = V(up)
        for t in T:
            nn = (u - t * u.dot(t)).normalized(); F.append((t, nn, t.cross(nn)))
        return F
    ref = V((0, 0, 1)) if abs(T[0].z) < .9 else V((1, 0, 0))
    nn = (ref - T[0] * ref.dot(T[0])).normalized()
    for i, t in enumerate(T):
        if i:
            ax = T[i - 1].cross(t)
            if ax.length > 1e-7: nn = Matrix.Rotation(T[i - 1].angle(t), 3, ax.normalized()) @ nn
            nn = (nn - t * nn.dot(t)).normalized()
        F.append((t, nn, t.cross(nn)))
    if closed:    # spread the twist
        tw = math.atan2(F[-1][1].cross(F[0][1]).dot(T[0]), F[-1][1].dot(F[0][1]))
        G = []
        for i, (t, nn, b) in enumerate(F):
            m = Matrix.Rotation(tw * i / n, 3, t) @ nn; G.append((t, m, t.cross(m)))
        F = G
    return F

def tube(name, path, r, mat, seg=12, closed=False, caps=True, squash=1.0, up=None):
    P = [V(p) for p in path]; F = frames(P, closed, up); vs = []; fs = []; n = len(P); R = r if hasattr(r, '__len__') else [r] * n
    for i, p in enumerate(P):
        for k in range(seg):
            a = 2 * math.pi * k / seg; vs.append(p + F[i][1] * (math.cos(a) * R[i] * squash) + F[i][2] * (math.sin(a) * R[i]))
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(seg):
            l = (k + 1) % seg; fs.append((i * seg + k, i * seg + l, j * seg + l, j * seg + k))
    if caps and not closed: fs.append(tuple(range(seg))); fs.append(tuple((n - 1) * seg + k for k in range(seg)))
    return mesh(name, vs, fs, mat, grid=seg)

def cyl(name, a, b, r, mat, seg=20, bevel=0.0):
    a, b = V(a), V(b)
    if bevel:
        d = (b - a).normalized(); L = (b - a).length
        return tube(name, [a, a + d * bevel, b - d * bevel, b], [r - bevel, r, r, r - bevel], mat, seg)
    return tube(name, [a, b], r, mat, seg)

def lathe(name, prof, mat, M=None, seg=32, a0=0, a1=2 * math.pi, angle=40):
    """profile [(radius, height)...] around local z"""
    full = abs(a1 - a0 - 2 * math.pi) < 1e-6; ns = seg if full else seg + 1; vs = []; fs = []; M = M or Matrix()
    for r, z in prof:
        for k in range(ns):
            a = a0 + (a1 - a0) * k / seg; vs.append(M @ V((r * math.cos(a), r * math.sin(a), z)))
    for i in range(len(prof) - 1):
        for k in range(seg):
            l = (k + 1) % ns; fs.append((i * ns + k, i * ns + l, (i + 1) * ns + l, (i + 1) * ns + k))
    if full:
        if prof[0][0] > 1e-5: fs.append(tuple(range(ns)))
        if prof[-1][0] > 1e-5: fs.append(tuple((len(prof) - 1) * ns + k for k in range(ns)))
    ob = mesh(name, vs, fs, mat, angle=angle, grid=ns)
    if prof[0][0] <= 1e-5 or prof[-1][0] <= 1e-5: weld(ob)
    return ob

def weld(ob, d=1e-5):
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); ob.data.update(); return ob

def loft(name, rings, mat, closed=False, cap=False, thick=0, angle=50, flip=False):
    n = len(rings[0]); vs = [v for r in rings for v in r]; fs = []
    for i in range(len(rings) - 1):
        for k in range(n if closed else n - 1):
            l = (k + 1) % n; f = (i * n + k, i * n + l, (i + 1) * n + l, (i + 1) * n + k); fs.append(f[::-1] if flip else f)
    if cap: fs.append(tuple(range(n))); fs.append(tuple((len(rings) - 1) * n + k for k in range(n)))
    ob = mesh(name, vs, fs, mat, angle=angle, grid=n)
    if thick:       # open rims are hidden under rolled lips and flanges
        nf = len(ob.data.polygons); m = ob.modifiers.new('s', 'SOLIDIFY'); m.thickness = abs(thick); m.offset = 1 if thick > 0 else -1; m.use_rim = False; apply(ob)
        l = ob.data.uv_layers['lm']
        for f in ob.data.polygons[nf:]:
            for i in f.loop_indices: l.data[i].uv.x += 200
        ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=math.radians(angle))
    return ob

def apply(ob):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); old = ob.data; ob.modifiers.clear(); ob.data = me; bpy.data.meshes.remove(old); return ob

def box(name, size, mat, M=None, bevel=0.0, seg=2):
    """axis box centred on origin of M"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*size, 1)), verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.6, affect='EDGES')
    if M is not None: bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _obj(name, me, mat, bool(bevel), 35)

def beam(name, a, b, w, h, mat, bevel=0.0, up=(0, 0, 1)):
    """box from a to b, width w, height h"""
    a, b = V(a), V(b); x = (b - a); L = x.length; x.normalize(); u = V(up); y = u.cross(x).normalized(); z = x.cross(y)
    M = Matrix(((x.x, y.x, z.x, 0), (x.y, y.y, z.y, 0), (x.z, y.z, z.z, 0), (0, 0, 0, 1))); M.translation = (a + b) / 2
    return box(name, (L, w, h), mat, M, bevel)

def plate(name, outer, holes, thick, M, mat, bevel=.008, bres=2):
    """flat shape in the local xy plane, extruded along z, with rounded edges"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    b = min(bevel, thick * .49)
    cu.extrude = thick / 2 - b; cu.bevel_depth = b; cu.bevel_resolution = bres; cu.offset = -b
    for loop in [outer] + list(holes):
        s = cu.splines.new('POLY'); s.points.add(len(loop) - 1); s.use_cyclic_u = True
        for i, p in enumerate(loop): s.points[i].co = (p[0], p[1], 0, 1)
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
    me.transform(M)
    if M.determinant() < 0: me.flip_normals()
    return weld(_obj(name, me, mat, True, 30))

def circle2(cx, cy, r, n=48, ry=None, a0=0): return [(cx + r * math.cos(a0 + 2 * math.pi * k / n), cy + (ry or r) * math.sin(a0 + 2 * math.pi * k / n)) for k in range(n)]
def rrect2(x0, y0, x1, y1, r, n=5):
    return [(p.x, p.y) for p in rounded([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], r, n, True)]
def spl2(pts, n=8, closed=True): return [(p.x, p.y) for p in spline([(x, y, 0) for x, y in pts], n, closed)]

def basis(o, x, y, z):
    x, y, z = V(x).normalized(), V(y).normalized(), V(z).normalized()
    M = Matrix(((x.x, y.x, z.x, 0), (x.y, y.y, z.y, 0), (x.z, y.z, z.z, 0), (0, 0, 0, 1))); M.translation = V(o); return M

def dome(name, c, r, h, mat, nrm=(0, 0, 1), seg=20, squash=1.0):
    n = V(nrm).normalized(); x = n.orthogonal().normalized(); M = basis(c, x, n.cross(x), n)
    return lathe(name, [(r * math.cos(t * math.pi / 2 / 6), h * math.sin(t * math.pi / 2 / 6)) for t in range(7)][:-1] + [(0, h)], mat, M, seg)

def bolt(p, n, r=.013, mat='steel_white'):
    return dome('bolt', V(p), r, r * .8, mat, n, 10)

def join(obs, name):
    obs = [o for o in obs if o]
    bm = bmesh.new(); mats = []
    for o in obs:
        off = len(bm.faces); bm.from_mesh(o.data)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return me
