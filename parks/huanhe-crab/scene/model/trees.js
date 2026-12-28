// Banyans and the tree belt. Crowns are world-fixed leaf cards on real limbs.
import { TAU, add, sub, mul, len, unit, cross, lerp, mix, spline, frames, randomStream, append3, polar } from './mesh.js';

function spray(g, m, p, n, size, spin, shade) {
  const X = unit(cross(Math.abs(n[2]) < .9 ? [0, 0, 1] : [1, 0, 0], n)), Y = cross(n, X), c = Math.cos(spin) * size / 2, s = Math.sin(spin) * size / 2;
  const A = add(mul(X, c), mul(Y, s)), B = add(mul(X, -s), mul(Y, c)), d = g.data(m), k = d.position.length / 3;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    append3(d.position, add(p, add(mul(A, 2 * u - 1), mul(B, 2 * v - 1)))); append3(d.normal, unit(add(n, add(mul(A, (2 * u - 1) * .8 / size), mul(B, (2 * v - 1) * .8 / size)))));
    d.uv.push(u, v); d.color.push(shade * (.86 + .28 * v));
  }
  d.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function limb(g, rng, a, dir, L, r, sag, segs = 5, wild = .42) {
  const p = [a]; let d = dir;
  for (let i = 1; i <= segs; i++) { d = unit(add(d, [(rng() - .5) * wild, (rng() - .5) * wild, (rng() - .5) * wild * .7 + sag])); p.push(add(p.at(-1), mul(d, L / segs))); }
  g.taper('bark', p, p.map((_, i) => r * (1 - .72 * i / segs)), r > .06 ? 8 : 5);
  return { path: p, dir: d, r: r * .3 };
}
// Leaves hang in loose clumps around the twig ends, leaving limbs in view.
function foliage(g, rng, tips, count, size, centre, mat = 'leaves') {
  for (let i = 0; i < count; i++) {
    const t = tips[i % tips.length], q = 1.0 * Math.cbrt(rng()) * (size + .1), a = rng() * TAU, z = rng() * 2 - 1, s = Math.sqrt(1 - z * z);
    const p = add(t, [q * s * Math.cos(a), q * s * Math.sin(a), q * z * .6 + .1]);
    if (p[2] < 1.9) continue;
    const n = unit(add(unit(sub(p, centre)), [(rng() - .5) * 1.3, (rng() - .5) * 1.3, (rng() - .5) * 1.3 + .3]));
    spray(g, mat, p, n, size * (.7 + .6 * rng()), rng() * TAU, .78 + .42 * rng());
  }
}
export function banyan(g, x, y, { height = 11, spread = 6, girth = .5, stems = 5, roots = 14, leaves = 900, size = .72, seed = 1, lean = [0, 0], fork = 2.6, strands = 0, limbs = 5 } = {}) {
  const rng = randomStream(seed * 7717 + 5), base = [x, y, 0], tips = [], head = [x + lean[0], y + lean[1], fork];
  // Fused trunk: several strands wrap a shared, slightly leaning axis.
  for (let i = 0; i < stems; i++) {
    const a = i / stems * TAU + rng(), p = [], turn = (rng() - .4) * 1.5;
    for (let k = 0; k <= 7; k++) { const t = k / 7, w = a + t * turn, q = girth * (.62 - .3 * t + .16 * Math.sin(t * 5 + i)); p.push([mix(x, head[0], t) + q * Math.cos(w), mix(y, head[1], t) + q * Math.sin(w), t * fork * (1.02 + .1 * rng()) - .1]); }
    g.taper('bark', spline(p, 12), Array.from({ length: 13 }, (_, k) => girth * (.46 - .14 * k / 12) * (1 + .09 * Math.sin(k * 1.9 + i * 2))), 10);
    const out = [Math.cos(a), Math.sin(a), 0], f = []; for (let k = 0; k <= 5; k++) { const t = k / 5; f.push(add(base, add(mul(out, girth * (.5 + 1.3 * t)), [0, 0, .7 * (1 - t) ** 2.4 - .04]))); }
    g.taper('bark', f, f.map((_, k) => girth * (.26 - .2 * k / 5)), 7);
  }
  // Four orders of branching, each one shorter, thinner and flatter.
  const grow = (p, d, L, r, order) => {
    const n = order > 1 ? 4 : 6, b = limb(g, rng, p, d, L, r, order ? .05 : .09, n, order < 2 ? .6 : .85);
    if (order === 3) { tips.push(b.path.at(-1), b.path[2]); return; }
    const kids = order === 0 ? 4 : 3;
    for (let k = 0; k < kids; k++) {
      const at = Math.round(mix(n * .45, n, k / (kids - 1))), a = rng() * TAU, side = unit(cross(b.dir, [Math.cos(a), Math.sin(a), .3]));
      grow(b.path[at], unit(add(mul(b.dir, .85), add(mul(side, .75 + .3 * rng()), [0, 0, .12]))), L * (.56 + .14 * rng()), r * (.66 - .1 * at / n), order + 1);
    }
  };
  for (let i = 0; i < limbs; i++) {
    const a = i / limbs * TAU + .7 * rng(), up = .75 + .75 * rng();
    grow(add(head, [girth * .3 * Math.cos(a), girth * .3 * Math.sin(a), -.35 + .5 * rng()]), unit([Math.cos(a), Math.sin(a), up]), Math.min(spread * .62, (height - fork) * .5), girth * .36, 0);
  }
  // Aerial roots, bundled near the trunk and hanging from limbs.
  for (let i = 0; i < roots; i++) {
    const a = rng() * TAU, q = girth * (.9 + 1.5 * rng() ** 2), top = [head[0] + q * 1.2 * Math.cos(a), head[1] + q * 1.2 * Math.sin(a), fork + .4 + rng() * 1.8], low = polar(base, a + .3 * (rng() - .5), q, -.05), mid = add(lerp(top, low, .5), [(rng() - .5) * .22, (rng() - .5) * .22, 0]);
    g.taper('bark', spline([top, mid, low], 8), Array.from({ length: 9 }, (_, k) => girth * (.03 + .035 * (i % 3)) * (1 + .15 * Math.sin(k * 2 + i))), 5);
  }
  for (let i = 0; i < strands; i++) { const t = tips[Math.floor(rng() * tips.length)], z = Math.max(1.9, t[2] - 1 - 2.4 * rng()); if (t[2] > 3) g.rod('bark', t, [t[0] + .1 * (rng() - .5), t[1] + .1 * (rng() - .5), z], .008, 4, .004, false); }
  foliage(g, rng, tips, leaves, size, [head[0], head[1], fork + (height - fork) * .3]);
  g.obstacle([x, y], girth * 1.15);
}
// Upright, dense trees behind the crab and along the park edge.
export function beltTree(g, x, y, { height = 9, spread = 2.8, seed = 1, leaves = 330, size = 1.05, trunk = 1.9, mat = 'farLeaves' } = {}) {
  const rng = randomStream(seed * 911 + 3), tips = [];
  for (let i = 0; i < 2; i++) { const a = rng() * TAU, l = limb(g, rng, [x + .14 * Math.cos(a), y + .14 * Math.sin(a), -.1], unit([.1 * Math.cos(a), .1 * Math.sin(a), 1]), height * .8, .15 + .05 * rng(), .1, 6); tips.push(...l.path.slice(3)); }
  const mid = trunk + (height - trunk) * .46;
  for (let i = 0; i < leaves; i++) {
    const t = rng() ** .8, z = trunk + (height - trunk) * t, w = spread * Math.sin(Math.PI * Math.min(.97, .16 + .84 * t)) ** .7, a = rng() * TAU, lob = 1 + .22 * Math.sin(4 * a + z * 1.7 + seed), q = w * lob * (.62 + .42 * rng());
    const n = unit([Math.cos(a) + (rng() - .5) * .9, Math.sin(a) + (rng() - .5) * .9, .35 + (z - mid) / height + (rng() - .5) * .8]);
    spray(g, mat, [x + q * Math.cos(a), y + q * Math.sin(a), z], n, size * (.7 + .6 * rng()), rng() * TAU, .72 + .45 * rng());
  }
}
export function hedge(g, a, b, h, w, seed) {
  const L = len(sub(b, a)), rng = randomStream(seed), d = unit(sub(b, a)), n = [-d[1], d[0], 0];
  g.beam('hedgeCore', [a[0], a[1], h * .45], [b[0], b[1], h * .45], w * .8, h * .86);
  for (let i = 0; i < L * 11; i++) { const s = rng() < .5 ? -1 : 1, z = rng() * h, top = rng() < .4, p = add(add(a, mul(d, rng() * L)), add(mul(n, top ? (rng() - .5) * w : s * w * .48), [0, 0, top ? h : z])); spray(g, 'shrub', p, unit([n[0] * s + (rng() - .5), n[1] * s + (rng() - .5), top ? 1.4 : .4]), .42 + .25 * rng(), rng() * TAU, .8 + .4 * rng()); }
}
export function buildTrees(g) {
  g.part('Banyan by the spinner'); banyan(g, 4.1, -17.4, { height: 11.5, spread: 6.6, girth: .46, stems: 5, roots: 3, leaves: 2700, size: .62, seed: 3, fork: 2.7, lean: [1, .1], strands: 6 });
  g.part('Banyan behind the crab'); banyan(g, -7.6, -19.2, { height: 12, spread: 6.4, girth: .55, stems: 6, roots: 50, leaves: 3300, size: .64, seed: 9, fork: 3.2, lean: [-.5, .3], strands: 60, limbs: 6 });
  g.part('Banyan west'); banyan(g, -13.6, -18.6, { height: 11, spread: 5.6, girth: .34, stems: 4, roots: 16, leaves: 1500, size: .64, seed: 14, strands: 24 });
  g.part('Tree by the east lamp'); banyan(g, 14, -14.8, { height: 9.5, spread: 5, girth: .28, stems: 3, roots: 0, leaves: 900, size: .62, seed: 21 });
  g.part('Tree north of the lamp'); banyan(g, -3.2, 8.4, { height: 9, spread: 5, girth: .28, stems: 3, roots: 0, leaves: 1700, size: .62, seed: 31 });
  g.part('Tree by the turtle'); banyan(g, 14.4, 5.2, { height: 10, spread: 5, girth: .28, stems: 4, roots: 0, leaves: 1100, size: .62, seed: 43 });
  g.part('Tree belt');
  const row = [[-19.5, -15.5, 14], [-20.6, -12, 13.5], [-19.6, -8.2, 14.5], [-20.8, -4.6, 13.6], [-19.6, -1, 13], [-20, 3.2, 11], [-18, 7.2, 10], [-14.4, 10.2, 8.4], [-10, 12.4, 7.6], [.8, 11.6, 9], [4.4, 10.4, 11.5], [7.4, 9.4, 12], [10.4, 9.2, 12], [17.6, 8, 12], [22.6, 2.9, 11], [22, .4, 11.5], [21, -5, 11], [21, -10.5, 11.5], [18.6, -17.4, 12], [12.4, -21.4, 12.5], [8.8, -22.6, 11.5], [-2.2, -30.4, 12.5], [-7.6, -30, 12.5], [-13.5, -29, 13], [-17, -21.4, 13.5]];
  row.forEach(([x, y, h], i) => beltTree(g, x, y, { height: h, spread: 3.1 + (i * 7 % 5) * .18, seed: i + 60, leaves: 900, size: .88, trunk: 1.5 + (i % 3) * .5 }));
  g.part('Far canopy');
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = 33 + 3.4 * Math.sin(i * 2.4), x = 1 + r * 1.06 * Math.cos(a), y = -6 + r * Math.sin(a); if (a > 1.75 && a < 2.25) continue; beltTree(g, x, y, { height: 8.6 + 2.2 * Math.sin(i * 1.9), spread: 4.4, seed: i + 200, leaves: 110, size: 2.5, trunk: .8 }); }
  g.part('Hedges');
  hedge(g, [-15.8, 5.9, 0], [-5.4, 6.9, 0], .75, .8, 5); hedge(g, [-13, -27.4, 0], [6, -28, 0], .8, .9, 8); hedge(g, [-1, 7, 0], [12.5, 6.6, 0], .8, .9, 6);
}
