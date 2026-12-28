// Lamps, benches, notice boards, lawn, paths and the dim buildings beyond.
import { TAU, add, sub, mul, unit, lerp, mix, spline, polar, randomStream } from './mesh.js';

export const floodlights = [
  { id: 'west', at: [-12.9, .2], h: 6.05 }, { id: 'north', at: [-5.9, 4.6], h: 6.35 }, { id: 'south', at: [-4.35, -19.4], h: 6.8 },
  { id: 'east', at: [16.5, -2.1], h: 6.4 }, { id: 'southeast', at: [10.7, -14.7], h: 6.4 },
];
export const lanterns = [[-10.4, 13.5], [-16.5, -10.8], [-17.6, -20.4], [-15.4, -16.8], [18.8, 5.9], [.4, -26.8], [-6.5, -25.8], [-12, -22.6], [4.5, -28.5], [-19.2, -5.6]];
export const poles = [];
function floodlight(g, { at: [x, y], h }) {
  g.taper('lampPole', [[x, y, .2], [x, y, 2], [x, y, 4], [x, y, h]], [.075, .066, .056, .045], 12);
  g.block('concrete', [x, y, .1], [.42, 0, 0], [0, .42, 0], [0, 0, .24]); g.obstacle([x, y], .24);
  const d = unit([0 - x, -7 - y, 0]), s = [-d[1], d[0], 0];
  g.beam('lampPole', add([x, y, h], mul(s, -.34)), add([x, y, h], mul(s, .34)), .05, .05);
  for (const k of [-.2, .2]) {
    const c = add([x, y, h + .12], add(mul(s, k), mul(d, .06))), X = unit(add(d, [0, 0, -.9])), up = unit(sub([0, 0, 1], mul(X, X[2])));
    g.block('lampHead', c, mul(s, .34), mul(up, .26), mul(X, .09)); g.block('lampLight', add(c, mul(X, .05)), mul(s, .3), mul(up, .22), mul(X, .012));
  }
}
function lantern(g, x, y) {
  g.taper('iron', [[x, y, 0], [x, y, .5], [x, y, .55], [x, y, 2.85]], [.07, .06, .036, .03], 10);
  g.taper('iron', [[x, y, 2.82], [x, y, 2.9], [x, y, 2.95]], [.05, .1, .1], 8);
  g.taper('lanternLight', [[x, y, 2.95], [x, y, 3.2]], [.09, .16], 8); g.taper('iron', [[x, y, 3.2], [x, y, 3.25], [x, y, 3.33]], [.19, .17, .02], 8); g.obstacle([x, y], .1);
}
function bench(g, x, y, a) {
  const D = [Math.cos(a), Math.sin(a), 0], N = [-D[1], D[0], 0], P = (l, n, z) => add([x, y, z], add(mul(D, l), mul(N, n)));
  for (let i = 0; i < 4; i++) g.beam('benchWood', P(-.75, -.2 + i * .115, .43), P(.75, -.2 + i * .115, .43), .09, .035);
  for (let i = 0; i < 4; i++) g.beam('benchWood', P(-.75, .235 + i * .03, .54 + i * .1), P(.75, .235 + i * .03, .54 + i * .1), .03, .085);
  for (const l of [-.62, .62]) {
    g.tube('iron', spline([P(l, -.26, 0), P(l, -.2, .22), P(l, -.24, .4), P(l, .18, .41), P(l, .27, .6), P(l, .36, .92)], 14), .02, 6);
    g.tube('iron', spline([P(l, .34, 0), P(l, .2, .2), P(l, .16, .4)], 7), .02, 6); g.tube('iron', spline([P(l, -.24, .41), P(l, -.27, .6), P(l, -.1, .66), P(l, .27, .64)], 9), .018, 6);
  }
  g.barrier(P(-.75, .05, 0), P(.75, .05, 0), .28);
}
function board(g, x, y, a, k) { // round pink heading over a rules panel; X points to the reader's right
  const X = [Math.cos(a), Math.sin(a), 0], F = [X[1], -X[0], 0], p = (l, z, f = 0) => add([x, y, z], add(mul(X, l), mul(F, f)));
  const arch = [p(-.27, 0)]; for (let i = 0; i <= 12; i++) { const t = Math.PI * (1 - i / 12); arch.push(p(.27 * Math.cos(t), 1.28 + .27 * Math.sin(t))); } arch.push(p(.27, 0));
  g.tube('iron', arch, .022, 7);
  g.plate('signGrey', p(0, 0), X, [0, 0, 1], [[-.24, .42], [.24, .42], [.24, .98], [-.24, .98]], { thick: .02 }); g.decal(k ? 'rules2' : 'rules', p(0, .7, .012), X, [0, 0, 1], .46, .54);
  g.disk('signGrey', p(0, 1.27, -.01), mul(F, -1), .235, 24); g.disk('signGrey', p(0, 1.27, .006), F, .235, 24); g.decal(k ? 'round2' : 'round', p(0, 1.27, .012), X, [0, 0, 1], .45, .45);
  g.barrier(p(-.27, 0), p(.27, 0), .04);
}
function building(g, x, y, w, d, h, a, seed, lit) {
  const X = [Math.cos(a), Math.sin(a), 0], N = [X[1], -X[0], 0], rng = randomStream(seed);
  g.block('facade', [x, y, h / 2], mul(X, w), mul(N, -d), [0, 0, h]);
  const floors = Math.floor(h / 3), cols = Math.floor(w / 2.6);
  for (let f = 0; f < floors; f++) {
    g.beam('facadeDark', add([x, y, f * 3 + .15], add(mul(X, -w / 2), mul(N, d / 2 + .05))), add([x, y, f * 3 + .15], add(mul(X, w / 2), mul(N, d / 2 + .05))), .3, .16);
    for (let c = 0; c < cols; c++) {
      const on = rng(), p = add([x, y, f * 3 + 1.75], add(mul(X, (c + .5 - cols / 2) * 2.6), mul(N, d / 2 + .02)));
      const m = on < lit ? (rng() < .75 ? 'windowWarm' : 'windowCool') : 'windowDark', W = .55 + .25 * rng();
      g.quad(m, add(p, add(mul(X, -W), [0, 0, -.6])), add(p, add(mul(X, W), [0, 0, -.6])), add(p, add(mul(X, W), [0, 0, .6])), add(p, add(mul(X, -W), [0, 0, .6])), .6 + .8 * rng());
      g.box('facadeDark', add(p, mul(N, .04)), [.05, .05, 1.2], a);
    }
  }
}
export function buildSurroundings(g) {
  g.part('Lighting'); floodlights.forEach(l => floodlight(g, l)); lanterns.forEach(([x, y]) => lantern(g, x, y));
  // Power line strung between the poles.
  const F = Object.fromEntries(floodlights.map(l => [l.id, [...l.at, l.h - 1.75]]));
  const wire = (a, b, s) => g.tube('cable', Array.from({ length: 21 }, (_, i) => { const t = i / 20, p = lerp(a, b, t); return [p[0], p[1], p[2] - s * 4 * t * (1 - t)]; }), .009, 5);
  wire(F.west, F.north, .5); wire(F.north, [7.5, 8.9, 5.4], .7); wire([7.5, 8.9, 5.4], F.east, .8); wire(F.south, [4.2, -17, 3.6], .5); wire(F.south, [-14.4, -17.6, 4.2], .7); wire([4.2, -17, 3.6], F.southeast, .6);
  g.part('Benches');
  for (const [x, y, a] of [[-3.3, 2.75, .12], [-1.7, 3.0, .14], [.3, 3.55, .2], [2.3, 4.3, .22], [15.4, 2.7, -1], [13.7, 4.2, -.8], [-10.4, -17.6, Math.PI + .1], [-9.4, -18, Math.PI + .1], [-15.8, -12, -Math.PI / 2 - .1], [-15.9, -9.6, -Math.PI / 2], [-16, -6.8, -Math.PI / 2]]) bench(g, x, y, a);
  g.part('Notice boards');
  board(g, 4.1, 4.95, .15, 0); board(g, 3.3, 6.9, .15, 1); board(g, 7.45, -16.35, Math.PI - .05, 0); board(g, 6.55, -16.6, Math.PI - .05, 1); board(g, -11.5, -15.95, Math.PI + .5, 1); board(g, -15.4, -8.2, -Math.PI / 2 - .1, 0);
  g.part('Surrounding ground');
  // Beyond the painted rectangle: a coarse ring of lawn and paving.
  const X = [-60, -44, -34, -26, -21, -17], X2 = [19, 23, 28, 36, 46, 62], Y = [-62, -46, -36, -28, -24, -20], Y2 = [8, 12, 16, 22, 30, 42, 56];
  const ring = (m, x0, x1, y0, y1, nx, ny) => g.grid(m, nx, ny, (u, v) => [mix(x0, x1, u), mix(y0, y1, v), 0], { normal: () => [0, 0, 1], uv: (u, v, i, j, p) => [p[0], p[1]] });
  ring('lawn', -17, 19, 8, 56, 36, 30); ring('lawn', 19, 62, -20, 56, 26, 44); ring('paving', -60, -17, -20, 56, 26, 44); ring('paving', -22, 4, -27, -20, 26, 8); ring('lawn', 4, 62, -27, -20, 40, 8); ring('lawn', -60, -22, -27, -20, 24, 8); ring('lawn', -60, 62, -62, -27, 70, 24);
  g.part('City beyond');
  building(g, -11, 21, 17, 7, 7.2, .22, 4, .42); building(g, 9, 29, 9, 7, 10, .05, 7, .14); building(g, 0, 24, 13, 6, 6, .05, 9, .4); building(g, 21, 27, 13, 9, 9, -.35, 15, .1); building(g, -44, 17, 13, 9, 9, 1.35, 22, .16); building(g, 37, 14, 12, 12, 16, -1.2, 28, .06); building(g, -27, 25, 12, 8, 9, .5, 31, .3);
}
