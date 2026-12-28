// All model coordinates are metres, with +Z up. Arrays make the same generator
// usable in the browser, the offline light baker, the GLB exporter and tests.
import { CatmullRomCurve3, Vector3 } from 'three';

export const TAU = 2 * Math.PI;
export const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
export const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
export const mul = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
export const len = v => Math.hypot(v[0], v[1], v[2]);
export const unit = v => mul(v, 1 / (len(v) || 1));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
export const mix = (a, b, t) => a + (b - a) * t;
export const lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export function smooth(lo, hi, t) {
  const u = clamp((t - lo) / (hi - lo));
  return u * u * (3 - 2 * u);
}
export const polar = (p, a, r, z = p[2]) => [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a), z];
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function spline(points, segments, closed = false) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z = 0]) => new Vector3(x, y, z)), closed);
  return curve.getSpacedPoints(segments).map(p => p.toArray());
}
export function frames(points, axis) {
  let tangent, normal = axis, distance = 0;
  const closed = points.length > 3 && len(sub(points[0], points.at(-1))) < .000001;
  return points.map((p, i) => {
    const before = points[i - 1] || (closed ? points.at(-2) : p);
    const after = points[i + 1] || (closed ? points[1] : p);
    tangent = unit(sub(after, before));
    if (i) distance += len(sub(p, before));
    if (!normal) normal = Math.abs(tangent[2]) > .95 ? [1, 0, 0] : unit(cross([0, 0, 1], tangent));
    const up = unit(cross(tangent, normal));
    normal = unit(cross(up, tangent));
    return { p, tangent, normal, up, distance };
  });
}
export const ringPoint = (f, r, a) => add(f.p, add(mul(f.normal, r * Math.cos(a)), mul(f.up, r * Math.sin(a))));

// Avoid allocating argument arrays for every vertex in the inner loops.
export const append3 = (out, v) => out.push(v[0], v[1], v[2]);

// Keep independently editable components for the GLB. The browser groups
// these by finish and visibility after the vertex shading has been applied.
export class MeshBuilder {
  constructor() {
    this.parts = new Map();
    this.colliders = [];
    this.part('Site');
  }
  part(name) { this.name = name; }
  data(material) {
    const key = this.name + '/' + material;
    if (!this.parts.has(key)) {
      this.parts.set(key, { name: this.name, material, position: [], normal: [], uv: [], color: [], index: [] });
    }
    return this.parts.get(key);
  }
  // A horizontal capsule blocks a walker's centre from passing through a solid.
  barrier(p, q, radius = .06) {
    this.colliders.push([p[0], p[1], q[0], q[1], radius]);
  }
  obstacle(p, radius) { this.barrier(p, p, radius); }
  quad(m, a, b, c, d, shade = 1, u = len(sub(b, a)), v = len(sub(d, a))) {
    const g = this.data(m), i = g.position.length / 3;
    const n = unit(cross(sub(b, a), sub(d, a)));
    append3(g.position, a); append3(g.position, b);
    append3(g.position, c); append3(g.position, d);
    for (let j = 0; j < 4; j++) append3(g.normal, n);
    g.uv.push(0, 0, u, 0, u, v, 0, v);
    g.color.push(shade, shade, shade, shade);
    g.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // param(u,v,i,j) returns an xyz point. UVs default to normalised parameters.
  // For closed rings wrapU joins the two seam normals without joining UVs.
  grid(m, nx, ny, param, { uv, shade = 1, wrapU, normal } = {}) {
    const g = this.data(m), base = g.position.length / 3;
    const P = [], stride = nx + 1;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx, v = j / ny, p = param(u, v, i, j);
        P.push(p);
        append3(g.position, p);
        if (uv) {
          const tex = uv(u, v, i, j, p);
          g.uv.push(tex[0], tex[1]);
        } else g.uv.push(u, v);
        g.color.push(typeof shade === 'function' ? shade(u, v, i, j, p) : shade);
      }
    }
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const k = j * stride + i, a = base + k;
        if (normal) append3(g.normal, normal(i / nx, j / ny, i, j, P[k]));
        else {
          const l = i ? k - 1 : wrapU ? k + nx - 1 : k;
          const r = i < nx ? k + 1 : wrapU ? k - nx + 1 : k;
          const down = j ? k - stride : k, up = j < ny ? k + stride : k;
          append3(g.normal, unit(cross(sub(P[r], P[l]), sub(P[up], P[down]))));
        }
        if (j < ny && i < nx) g.index.push(a, a + 1, a + stride + 1, a, a + stride + 1, a + stride);
      }
    }
  }
  block(m, center, X, Y, Z, shade = 1) {
    // X,Y,Z are full edge vectors in a right-handed frame.
    const p = (x, y, z) => center.map((n, i) => n + (x * X[i] + y * Y[i] + z * Z[i]) * .5);
    const a = p(-1, -1, -1), b = p(1, -1, -1), c = p(1, 1, -1), d = p(-1, 1, -1);
    const A = p(-1, -1, 1), B = p(1, -1, 1), C = p(1, 1, 1), D = p(-1, 1, 1);
    this.quad(m, a, d, c, b, shade);
    this.quad(m, A, B, C, D, shade);
    this.quad(m, a, b, B, A, shade);
    this.quad(m, b, c, C, B, shade);
    this.quad(m, c, d, D, C, shade);
    this.quad(m, d, a, A, D, shade);
  }
  box(m, p, [x, y, z], angle = 0, shade = 1) {
    const c = Math.cos(angle), s = Math.sin(angle);
    this.block(m, p, [x * c, x * s, 0], [-y * s, y * c, 0], [0, 0, z], shade);
  }
  beam(m, a, b, w, h, shade = 1) {
    const v = sub(b, a), side = unit([-v[1], v[0], 0]);
    this.block(m, lerp(a, b, .5), v, mul(side, w), mul(unit(cross(v, side)), h), shade);
  }
  disk(m, p, n, r, sides = 20, shade = 1) {
    const X = unit(cross(Math.abs(n[2]) < .95 ? [0, 0, 1] : [0, 1, 0], n)), Y = cross(n, X);
    const g = this.data(m), base = g.position.length / 3;
    append3(g.position, p); append3(g.normal, n); g.uv.push(r, r); g.color.push(shade);
    for (let i = 0; i <= sides; i++) {
      const x = r * Math.cos(i * TAU / sides), y = r * Math.sin(i * TAU / sides);
      append3(g.position, add(p, add(mul(X, x), mul(Y, y))));
      append3(g.normal, n); g.uv.push(x + r, y + r); g.color.push(shade);
      if (i) g.index.push(base, base + i, base + i + 1);
    }
  }
  rod(m, a, b, r, sides = 10, r2 = r, caps = true, shade = 1) {
    const v = sub(b, a), n = unit(v);
    const x = unit(cross(Math.abs(n[2]) < .95 ? [0, 0, 1] : [0, 1, 0], n)), y = cross(n, x);
    const g = this.data(m), base = g.position.length / 3, L = len(v);
    for (let i = 0; i <= sides; i++) {
      const t = i * TAU / sides, d = add(mul(x, Math.cos(t)), mul(y, Math.sin(t)));
      const normal = r === r2 ? d : unit(add(d, mul(n, (r - r2) / L)));
      append3(g.position, add(a, mul(d, r)));
      append3(g.position, add(b, mul(d, r2)));
      append3(g.normal, normal); append3(g.normal, normal);
      g.uv.push(r * t, 0, r * t, L); g.color.push(shade, shade);
      const k = base + i * 2;
      if (i) g.index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
    }
    if (caps) {
      this.disk(m, a, mul(n, -1), r, sides, shade);
      this.disk(m, b, n, r2, sides, shade);
    }
  }
  // Long supports often have both ends embedded in a clamp or the ground.
  // Give the exposed shaft its own light samples for baked vertex shading.
  shaft(m, a, b, r, sides = 10, r2 = r, shade = 1) {
    const f = frames([a, b])[0], axis = sub(b, a), height = len(axis);
    const levels = [0, .051, .24, .524, .816, .945, 1];
    this.grid(m, sides, levels.length - 1, (u, v, i, j) => {
      const t = levels[j];
      return add(ringPoint(f, mix(r, r2, t), u * TAU), mul(axis, t));
    }, { wrapU: true, shade, uv: (u, v, i, j) => [u * r * TAU, levels[j] * height] });
  }
  tube(m, path, radius, sides = 8, shade = 1, axis) {
    const rows = frames(path, axis);
    this.grid(m, sides, path.length - 1, (u, v, i, j) => ringPoint(rows[j], radius, u * TAU),
      { wrapU: true, shade, uv: (u, v, i, j) => [u * TAU * radius, rows[j].distance] });
  }
  hoop(m, center, n, r, wire, count = 24, sides = 7) {
    const f = frames([center, add(center, n)])[0];
    const path = Array.from({ length: count + 1 }, (_, i) => ringPoint(f, r, i * TAU / count));
    this.tube(m, path, wire, sides, 1, unit(n));
  }
  oval(m, p, [rx, ry, rz], sides = 12, shade = 1) {
    this.grid(m, sides, Math.ceil(sides * .6), (u, v) => {
      const a = TAU * u, b = (v - .5) * (Math.PI - .003);
      return add(p, [rx * Math.cos(b) * Math.cos(a), ry * Math.cos(b) * Math.sin(a), rz * Math.sin(b)]);
    }, { wrapU: true, shade, uv: (u, v) => [rx * u * TAU, v * Math.PI * rz] });
  }
  finish() {
    return {
      parts: [...this.parts.values()].map(g => ({
        name: g.name, material: g.material,
        position: new Float32Array(g.position), normal: new Float32Array(g.normal),
        uv: new Float32Array(g.uv), color: new Float32Array(g.color),
        index: g.position.length / 3 < 65536 ? new Uint16Array(g.index) : new Uint32Array(g.index),
      })),
      colliders: this.colliders,
    };
  }
}
