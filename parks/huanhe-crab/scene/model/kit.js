// Shared pieces for the playground: tapered tubes, subdivided plates (the
// night lighting is stored per vertex, so flat panels need inner vertices),
// climbing holds, steel grips and railings.
import { ShapeUtils, Vector2 } from 'three';
import { MeshBuilder, TAU, add, sub, mul, len, unit, dot, cross, mix, lerp, frames, ringPoint, append3, randomStream } from './mesh.js';

// Regions of the sheet drawn by src/paint.js: left, top, width, height.
export const decals = {
  climb: [0, 0, .5, .125], donot: [0, .125, .5, .125], blank: [.5, 0, .125, .125], notice: [.5, .25, .25, .5],
  round: [0, .25, .25, .25], rules: [0, .5, .25, .25], round2: [.25, .25, .25, .25], rules2: [.25, .5, .25, .25], eye: [.625, 0, .125, .125],
};
export const rad = a => a * Math.PI / 180;

export class Kit extends MeshBuilder {
  // Closed tube with a radius per path point.
  taper(m, path, radii, sides = 8, shade = 1) {
    const rows = frames(path);
    this.grid(m, sides, path.length - 1, (u, v, i, j) => ringPoint(rows[j], radii[j], u * TAU),
      { wrapU: true, shade, uv: (u, v, i, j) => [u * TAU * radii[j], rows[j].distance] });
  }
  // Tube with rounded ends, for posts and rails that stop in mid-air.
  pipe(m, path, r, sides = 12) {
    const a = path[0], b = path.at(-1), da = unit(sub(a, path[1])), db = unit(sub(b, path.at(-2)));
    const cap = [.0, .42, .75, .95], full = [], radii = [];
    for (const t of [...cap].reverse()) { full.push(add(a, mul(da, r * t - r))); radii.push(r * Math.sqrt(1 - t * t)); }
    const n = Math.max(1, Math.ceil(len(sub(path[1], a)) / .35));
    if (path.length === 2) for (let i = 1; i < n; i++) { full.push(lerp(a, b, i / n)); radii.push(r); }
    else for (const p of path.slice(1, -1)) { full.push(p); radii.push(r); }
    for (const t of cap) { full.push(add(b, mul(db, r * t - r))); radii.push(r * Math.sqrt(1 - t * t)); }
    this.taper(m, full, radii, sides);
  }
  straight(m, a, b, r, sides = 10) { // rod with lighting samples along it
    const n = Math.max(1, Math.ceil(len(sub(b, a)) / .3));
    this.tube(m, Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), r, sides);
  }
  // Flat outline [[x,y],...] in the frame o + x X + y Y, with holes, cut into
  // pieces no longer than `cell`. Both faces and the rim are separate.
  plate(m, o, X, Y, outline, { holes = [], thick = .02, cell = .22, back = m, edge = m, uv, shade = 1 } = {}) {
    const n = unit(cross(X, Y));
    const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const ring = (p, ccw) => (area(p) > 0) === ccw ? p : [...p].reverse();
    outline = ring(outline, true); holes = holes.map(h => ring(h, false));
    const V = x => new Vector2(x[0], x[1]);
    let tris = ShapeUtils.triangulateShape(outline.map(V), holes.map(h => h.map(V)));
    const pts = [...outline, ...holes.flat()].map(p => [p[0], p[1]]);
    // Split by edge so neighbouring triangles always agree on the midpoint.
    for (let pass = 0; pass < 9; pass++) {
      const mids = new Map(), next = [];
      const midpoint = (a, b) => {
        const d = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
        if (d <= cell * 1.0001) return -1;
        const k = a < b ? a + '_' + b : b + '_' + a;
        if (!mids.has(k)) { mids.set(k, pts.length); pts.push([(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2]); }
        return mids.get(k);
      };
      let split = false;
      for (const [a, b, c] of tris) {
        const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a), k = (ab >= 0) + (bc >= 0) + (ca >= 0);
        if (!k) { next.push([a, b, c]); continue; }
        split = true;
        if (k === 3) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
        else {
          const r = ab >= 0 && ca < 0 ? [a, b, c, ab, bc] : bc >= 0 && ab < 0 ? [b, c, a, bc, ca] : [c, a, b, ca, ab];
          const [p, q, s, pq, qs] = r;
          if (qs < 0) next.push([p, pq, s], [pq, q, s]);
          else next.push([pq, q, qs], [p, pq, qs], [p, qs, s]);
        }
      }
      tris = next;
      if (!split) break;
    }
    tris = tris.filter(([a, b, c]) => Math.abs((pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[c][0] - pts[a][0]) * (pts[b][1] - pts[a][1])) > 1e-9);
    const at = (p, z) => add(add(o, add(mul(X, p[0]), mul(Y, p[1]))), mul(n, z));
    for (const [mat, side] of [[m, 1], [back, -1]]) {
      const g = this.data(mat), base = g.position.length / 3;
      for (const p of pts) {
        append3(g.position, at(p, side * thick / 2)); append3(g.normal, mul(n, side));
        g.uv.push(...(uv ? uv(p) : p)); g.color.push(shade);
      }
      for (const t of tris) side > 0 ? g.index.push(base + t[0], base + t[1], base + t[2]) : g.index.push(base + t[0], base + t[2], base + t[1]);
    }
    for (const r of [outline, ...holes]) for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) this.quad(edge, at(p, -thick / 2), at(q, -thick / 2), at(q, thick / 2), at(p, thick / 2), shade);
    }
  }
  // Plate through three or four corners given in space.
  panel(m, corners, options) {
    const [a, b] = corners, d = corners.at(-1), X = unit(sub(b, a)), n = unit(cross(X, sub(d, a))), Y = cross(n, X);
    this.plate(m, a, X, Y, corners.map(p => [dot(sub(p, a), X), dot(sub(p, a), Y)]), options);
  }
  // Moulded climbing hold: a lopsided pebble with a bolt recess.
  hold(p, n, color, size = .062, seed = 1) {
    const rng = randomStream(Math.floor(seed * 7919) + 17), turn = rng() * TAU, w = 1 + rng() * .45, dent = rng() * TAU;
    const f = frames([p, add(p, n)])[0];
    const at = (a, b) => {
      // Two lobes, a waist and a rounded back, like cast resin holds.
      const r = size * Math.cos(b) ** .62 * (1 + .2 * Math.cos(2 * a) + .1 * Math.sin(3 * a + dent)), x = r * w * Math.cos(a), y = r * .92 * Math.sin(a);
      return add(p, add(add(mul(f.normal, x * Math.cos(turn) - y * Math.sin(turn)), mul(f.up, x * Math.sin(turn) + y * Math.cos(turn))), mul(n, size * (.72 + .1 * Math.cos(2 * a)) * Math.sin(b))));
    };
    this.grid(color, 16, 5, (u, v) => at(u * TAU, v * 1.54), { wrapU: true });
    const q = [Math.cos(turn), Math.sin(turn)];
    for (const s of [-.42, .42]) this.disk('bolt', add(p, add(mul(add(mul(f.normal, q[0]), mul(f.up, q[1])), size * w * s), mul(n, size * .79))), n, size * .13, 6);
  }
  // Bent steel bar standing `off` from a surface.
  grip(m, a, b, n, off = .055, r = .011) {
    const L = unit(sub(b, a)), k = off * .8;
    this.tube(m, [a, add(a, mul(n, off * .55)), add(add(a, mul(n, off)), mul(L, k * .6)), ...[.33, .66].map(t => add(lerp(a, b, t), mul(n, off))),
      add(add(b, mul(n, off)), mul(L, -k * .6)), add(b, mul(n, off * .55)), b], r, 6);
  }
  // Loop handles on the yellow barrier posts.
  loop(m, p, dir, z0, z1, out = .1, r = .013) {
    const at = (d, z) => [p[0] + dir[0] * d, p[1] + dir[1] * d, z];
    this.tube(m, [at(.02, z0), at(out * .6, z0 + .01), at(out, z0 + .06), at(out, mix(z0, z1, .5)), at(out, z1 - .06), at(out * .6, z1 - .01), at(.02, z1)], r, 7);
  }
  // Printed sheet: X points right and Y up for someone reading it.
  decal(name, p, X, Y, w, h) {
    const [u, v, s, t] = decals[name], x = mul(X, w / 2), y = mul(Y, h / 2), at = (a, b) => add(p, add(mul(x, a), mul(y, b))), n = unit(cross(X, Y));
    this.grid('decal', 4, 4, (a, b) => at(2 * a - 1, 2 * b - 1), { uv: (a, b) => [u + a * s, 1 - (v + (1 - b) * t)], normal: () => n });
  }
  bars(m, a0, b0, a1, b1, count, r = .012, sides = 6) { // rails a0-b0 (low) and a1-b1 (high)
    for (let i = 0; i < count; i++) { const t = (i + .5) / count; this.straight(m, lerp(a0, b0, t), lerp(a1, b1, t), r, sides); }
  }
}
