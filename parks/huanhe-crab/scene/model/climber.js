// 無障礙旋轉盤 and the short duck rope bridge (鳥造型).
import { TAU, add, sub, mul, unit, mix, lerp, polar } from './mesh.js';
import { rad } from './kit.js';

export const spinner = { x: 4.55, y: -10.87, r: .9, z: .5 };
export const ducks = [[1.42, -13.52], [.11, -16.83]];
export function buildSpinner(g) {
  g.part('Rope spinner');
  const { x, y, r, z } = spinner, c = h => [x, y, h], at = (a, q, h) => polar(c(h), a, q);
  g.rod('blue', c(0), c(z - .05), .085, 16);
  g.straight('blue', c(z), c(2.1), .088, 18);
  g.tube('blue', [c(1.98), c(2.16)], .1, 18); g.disk('blue', c(2.16), [0, 0, 1], .125, 20); g.rod('blue', c(2.13), c(2.16), .125, 20);
  g.oval('blue', c(2.27), [.122, .122, .125], 22);
  g.rod('steel', c(z + .01), c(z + .07), .135, 18);
  // Deck: eight grey segments, green tube rim.
  for (let i = 0; i < 8; i++) {
    const a0 = i / 8 * TAU + .008, a1 = (i + 1) / 8 * TAU - .008;
    g.grid('deckGrey', 6, 4, (u, v) => at(mix(a0, a1, u), mix(r - .02, .1, v), z), { normal: () => [0, 0, 1], uv: (u, v, i, j, p) => [p[0], p[1]] });
  }
  g.disk('dark', c(z - .012), [0, 0, 1], r - .02, 32); g.grid('dark', 32, 3, (u, v) => at(-u * TAU, mix(.08, r, 1 - v), z - .05), { normal: () => [0, 0, -1] });
  g.tube('barGreen', Array.from({ length: 49 }, (_, i) => at(i / 48 * TAU, r, z - .015)), .034, 9);
  const R1 = .47, z1 = 1.33, n = 10;
  g.tube('barGreen', Array.from({ length: 33 }, (_, i) => at(i / 32 * TAU, R1, z1)), .022, 8);
  for (let i = 0; i < n; i++) {
    const a = (i + .5) / n * TAU, top = at(a, .115, 2.06), mid = at(a, R1, z1), foot = at(a, r, z + .02);
    g.straight('ropeRed', top, mid, .0115, 6); g.straight('ropeRed', mid, foot, .0115, 6);
    g.rod('steel', top, lerp(top, mid, .1), .017, 6);
    g.oval('blue', mid, [.036, .036, .05], 7); g.rod('blue', foot, lerp(foot, mid, .1), .03, 7, .016); g.oval('blue', at(a, r, z - .01), [.042, .042, .042], 7);
    // Two levels of horizontal rope with a little slack.
    for (const [t, m] of [[.36, 'ropeSky'], [.68, 'ropeSky']]) {
      if (i % 5 === 4 && t < .5) continue;
      const b = (i + 1.5) / n * TAU, p = lerp(foot, mid, t), q = lerp(at(b, r, z + .02), at(b, R1, z1), t);
      g.tube(m, Array.from({ length: 7 }, (_, k) => { const s = k / 6, e = lerp(p, q, s); return [e[0], e[1], e[2] - .045 * 4 * s * (1 - s)]; }), .011, 6);
      g.oval('ropeRed', p, [.02, .02, .025], 6);
    }
  }
  g.obstacle([x, y], r + .02);
}
const duckShape = [[-.2, .02], [-.12, -.02], [.06, -.02], [.15, .02], [.19, .1], [.17, .17], [.13, .2], [.11, .25], [.12, .29], [.19, .31], [.2, .35], [.13, .37], [.1, .42], [.03, .45], [-.03, .42], [-.055, .36], [-.05, .29], [-.02, .23], [-.04, .2], [-.12, .2], [-.21, .24], [-.25, .19], [-.25, .1]];
export function buildDucks(g) {
  g.part('Duck rope bridge');
  const [a, b] = ducks, H = 1.33, dir = unit([b[0] - a[0], b[1] - a[1], 0]);
  // Flat cut-outs in line with the rope, both heading away from the spinner.
  ducks.forEach((p, i) => {
    g.straight('postBrown', [...p, 0], [...p, H], .058, 14); g.obstacle(p, .07);
    g.disk('postBrown', [...p, H], [0, 0, 1], .058, 14);
    for (const z of [.2, .27, .34]) g.rod('steel', [...p, z], [...p, z + .045], .075, 16);
    g.box('yellowPale', [p[0] + .1 * (i ? 1 : 1), p[1] + .02, .3], [.26, .07, .03], .2);
    const s = i ? 1 : -1, X = [.966 * s, -.26 * s, 0], Yv = [0, 0, 1];
    g.plate('duck', [...p, H + .05], X, Yv, duckShape.map(([x, y]) => [x * .86, y * .94]), { thick: .035, cell: .14 });
    for (const k of [1, -1]) { const n = mul([X[1], -X[0], 0], k); g.disk('dark', add([...p, H + .37], add(mul(X, .055), mul(n, .0185))), n, .019, 10); for (const u of [-.05, .05]) g.disk('dark', add([...p, H + .1], add(mul(X, u), mul(n, .0185))), n, .012, 8); }
    g.straight('postBrown', add([...p, H - .16], mul(X, -.25)), add([...p, H - .16], mul(X, .25)), .02, 7);
    for (const z of [.19, .32]) g.tube('yellowPale', Array.from({ length: 17 }, (_, k) => polar([...p, z], k / 16 * TAU, .083)), .012, 5);
  });
  const L = 28, sag = (t, h, s) => { const p = lerp([...a, h], [...b, h], t); return [p[0], p[1], h - s * 4 * t * (1 - t)]; };
  const side = [.22, -.06, 0];
  for (const s of [-1, 1]) g.tube('rope', Array.from({ length: L + 1 }, (_, i) => add(sag(i / L, 1.17, .22), mul(side, s))), .011, 6);
  g.tube('rope', Array.from({ length: L + 1 }, (_, i) => sag(i / L, .36, .13)), .017, 6);
  for (let i = 0; i < 15; i++) {
    const t = (i + .5) / 15, m = sag(t, .36, .13);
    for (const s of [-1, 1]) {
      const u = add(sag(Math.min(.985, Math.max(.015, t + s * .024)), 1.17, .22), mul(side, s));
      g.tube('rope', Array.from({ length: 6 }, (_, k) => { const q = k / 5, p = lerp(m, u, q); return [p[0], p[1], p[2] - .03 * Math.sin(q * Math.PI)]; }), .007, 5);
      g.rod('shield', add(u, [0, 0, -.06]), add(u, [0, 0, -.15]), .015, 6);
    }
  }
  g.barrier(a, b, .1);
}
