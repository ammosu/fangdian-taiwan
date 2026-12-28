// 招潮蟹: eight curved ribs, perforated roof, round deck, two walkways that end
// in climbing walls, the folded pink claw and two tube slides.
import { TAU, add, sub, mul, unit, cross, dot, mix, lerp, spline, frames, ringPoint, len, polar } from './mesh.js';
import { rad } from './kit.js';

export const crab = { x: -6.49, y: -7.5, phase: -70.5 };
const G = 'frame';
export const local = deg => {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return (r, t, z) => [crab.x + r * c - t * s, crab.y + r * s + t * c, z];
};
const dirs = deg => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return { R: [c, s, 0], T: [-s, c, 0], Z: [0, 0, 1] }; };
export const bays = { se: -48, e: -3, ne: 42, n: 87, nw: 132, w: 177, sw: 222, s: 267 };
const rib = [[2.9, -.12], [2.9, 0], [3.05, .6], [3.17, 1.1], [3.18, 1.4], [3.08, 1.75], [2.83, 2.2], [2.55, 2.55], [2.05, 3.05], [1.5, 3.42], [1, 3.65], [.55, 3.78]];
const ribAt = deg => { const L = local(deg); return rib.map(([r, z]) => L(r, 0, z)); };
const roofRows = [[2.6, 2.51], [2.33, 2.79], [2.05, 3.05], [1.77, 3.25], [1.5, 3.41], [1.24, 3.55], [1, 3.65], [.76, 3.72], [.52, 3.77]];

function shellAndRoof(g) {
  g.part('Crab frame');
  for (let k = 0; k < 8; k++) {
    const a = crab.phase + 45 * k, b = a + 45, A = local(a), B = local(b);
    g.tube(G, spline(ribAt(a), 34), .066, 14);
    g.obstacle(A(2.95, 0, 0), .07);
    // Ring rails under and across the roof.
    g.straight(G, A(2.6, 0, 2.49), B(2.6, 0, 2.49), .06, 12);
    g.straight(G, A(1.52, 0, 3.38), B(1.52, 0, 3.38), .036, 8);
    g.straight(G, A(.56, 0, 3.76), B(.56, 0, 3.76), .04, 8);
    // Red lens-shaped fins behind the knees.
    const { R, T } = dirs(a), fin = [];
    const outer = [[3.02, .62], [3.1, .9], [3.15, 1.12], [3.17, 1.32], [3.1, 1.62], [3.0, 1.88]];
    for (const [r, z] of outer) fin.push([r, z]);
    for (let i = 7; i > 0; i--) { const v = i / 8, z = mix(.62, 1.88, v); fin.push([mix(3.02, 3.0, v) - .235 * Math.sin(Math.PI * v), z]); }
    g.plate('red', [crab.x, crab.y, 0], R, [0, 0, 1], fin, { thick: .016, cell: .3 });
  }
  g.part('Crab roof');
  for (let k = 0; k < 8; k++) {
    const a = crab.phase + 45 * k, mid = a + 22.5, name = Object.entries(bays).find(([, v]) => Math.abs(((v - mid) % 360 + 540) % 360 - 180) < 3)[0];
    const A = local(a), B = local(a + 45), M = 14;
    const surface = (row0, row1, inset, off) => {
      const rows = roofRows.slice(row0, row1 + 1), n = rows.length - 1;
      const p = (u, v) => {
        const j = Math.min(n - 1, Math.floor(v * n)), f = v * n - j, r = mix(rows[j][0], rows[j + 1][0], f), z = mix(rows[j][1], rows[j + 1][1], f);
        const e = inset / (r * .765), w = mix(e, 1 - e, u);
        return add(lerp(A(r, 0, z), B(r, 0, z), w), [0, 0, off]);
      };
      return { p, n };
    };
    for (const [r0, r1] of [[0, 4], [4, 8]]) {
      if (r0 === 0 && (name === 's' || name === 'w' || name === 'n')) {
        // The walkways and the claw enter through these bays: only side strips remain.
        for (const [u0, u1] of [[0, .335], [.665, 1]]) for (const off of [.012, -.012]) {
          const { p, n } = surface(0, 4, .075, off);
          g.grid('roof', 5, n * 3, (u, v) => p(mix(u0, u1, off > 0 ? u : 1 - u), v), { uv: (u, v, i, j, q) => [mix(u0, u1, off > 0 ? u : 1 - u) * 1.9, v * 1.42] });
        }
        continue;
      }
      for (const off of [.012, -.012]) {
        const { p, n } = surface(r0, r1, .075, off), w = r0 ? 1 : 1.9, h = r0 ? 1.03 : 1.42;
        g.grid('roof', M, n * 3, (u, v) => p(off > 0 ? u : 1 - u, v), { uv: (u, v, i, j) => { const uu = off > 0 ? u : 1 - u, pp = p(uu, v), q = sub(pp, lerp(A(1, 0, pp[2]), B(1, 0, pp[2]), .5)); return [dot(q, dirs(mid).T), v * h + r0]; } });
      }
    }
  }
  g.disk('roofSolid', [crab.x, crab.y, 3.79], [0, 0, 1], .6, 16); // never filmed: the very top
  g.disk('roofSolid', [crab.x, crab.y, 3.775], [0, 0, -1], .6, 16);
  // Eyes on stalks above two ribs.
  for (const a of [crab.phase + 45, crab.phase + 180]) {
    const L = local(a), { R, T } = dirs(a);
    g.tube(G, spline([L(1.44, 0, 3.4), L(1.5, 0, 3.7), L(1.55, 0, 4.02), L(1.5, 0, 4.32), L(1.38, 0, 4.55)], 12), .05, 10);
g.oval('eye', L(1.35, 0, 4.67), [.1, .1, .17], 14);
  }
}

// The deck is round at the back. Towards the front it becomes a straight-sided
// landing that reaches out to the panels, with a climbing board on its south side.
export const landing = [[.88, -.75], [2.14, -1.16], [2.62, -1.04], [2.62, 1.04], [2.14, 1.14], [.9, .76]];
const roundFrom = 104, roundTo = 352;
function deck(g) {
  g.part('Crab deck');
  const z = 1.2, R = 1.93, N = 36, at = (a, r, h) => polar([crab.x, crab.y, h], a, r), arcAt = u => rad(mix(roundFrom, roundTo, u));
  for (const [h, nz, m] of [[z, 1, 'deck'], [z - .07, -1, 'dark']]) g.grid(m, N, 5, (u, v) => at(arcAt(nz > 0 ? u : 1 - u), mix(.02, R, 1 - v), h), { normal: () => [0, 0, nz], uv: (u, v, i, j, p) => [p[0], p[1]] });
  for (const [a, b, m] of [[104, 114, 'shield'], [114, 151, 'deckEdge'], [151, 204, 'shield'], [204, 242, 'deckEdge'], [242, 352, 'shield']]) g.grid(m, Math.ceil((b - a) / 5), 1, (u, v) => at(rad(mix(a, b, u)), R, z - .07 + v * .07));
  g.tube(G, Array.from({ length: N + 1 }, (_, i) => at(arcAt(i / N), R + .02, z - .1)), .045, 8);
  for (const a of [roundFrom, roundTo]) g.straight(G, at(rad(a), .3, z - .06), at(rad(a), R, z - .06), .04, 8);
  for (const a of [bays.s, bays.e, bays.n, bays.w]) { // four columns
    const p = local(a)(.8, 0, 0);
    g.straight(G, p, [p[0], p[1], 2.32], .07, 10);
  }
  // Landing.
  const F = local(bays.ne), { R: r, T: t } = dirs(bays.ne), low = 1.17;
  const floor = [[0, 0], [.9 * Math.cos(rad(roundTo - 360 - 42)), .9 * Math.sin(rad(roundTo - 360 - 42))], ...landing, [.9 * Math.cos(rad(62)), .9 * Math.sin(rad(62))]];
  g.plate('deck', F(0, 0, low - .02), r, t, floor, { thick: .04, cell: .24, back: 'dark', edge: 'deckEdge', uv: p => F(p[0], p[1], 0).slice(0, 2) });
  const side = (a, b, m) => { const n = unit([b[1] - a[1], a[0] - b[0], 0]), o = (p, h, k) => F(p[0] + n[0] * k, p[1] + n[1] * k, h); g.panel(m, [o(a, 1.05, .0), o(b, 1.05, .0), o(b, low + .02, .0), o(a, low + .02, .0)], { thick: .02 }); g.straight(G, o(a, 1.005, .01), o(b, 1.005, .01), .047, 10); };
  const [a0, a1, a2, a3, a4, a5] = landing, part = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  side(a0, part(a0, a1, .52), 'deckEdge'); side(part(a0, a1, .52), a1, 'shield'); side(a1, a2, 'shield'); side(a2, a3, 'shield'); side(a3, a4, 'shield'); side(a4, part(a4, a5, .62), 'deckEdge'); side(part(a4, a5, .62), a5, 'shield');
  const fence = (a, b) => {
    const p = (u, h) => F(mix(a[0], b[0], u), mix(a[1], b[1], u), h), n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .098));
    for (const [h, q] of [[2.07, .02], [1.6, .015], [low + .04, .015]]) g.straight(G, p(0, h), p(1, h), q, 7);
    for (let i = 0; i <= n; i++) g.straight(G, p(i / n, low - .03), p(i / n, 2.07), i % n ? .0125 : .02, 6);
  };
  fence(part(a0, a1, .54), a1); fence(a1, a2); fence(a2, a3); fence(a3, a4); fence(a4, a5);
  // Railings of the round part, lower on the two open rear bays.
  const rail = (a0, a1, top, mid, n) => {
    const arc = h => { const k = Math.ceil(Math.abs(a1 - a0) / 5); return Array.from({ length: k + 1 }, (_, i) => at(rad(mix(a0, a1, i / k)), R - .03, h)); };
    g.tube(G, arc(top), .019, 7); g.tube(G, arc(z + .02), .019, 7); if (mid) g.tube(G, arc(mid), .015, 6);
    for (let i = 0; i <= n; i++) { const p = at(rad(mix(a0, a1, i / n)), R - .03, 0); g.straight(G, [p[0], p[1], z - .04], [p[0], p[1], top], i % n ? .0125 : .02, 6); }
  };
  rail(-22, -8.5, 1.84, 1.6, 5); rail(104.5, 156, 1.84, 0, 17); rail(158, 198, 2.04, 1.72, 12); rail(200, 246, 1.82, 0, 15); rail(248, 292, 2.04, 1.72, 13);
  for (const a of [118, 147, 208, 238]) { const p = at(rad(a), R + .02, 0); g.loop(G, p, [Math.cos(rad(a)), Math.sin(rad(a))], 1.3, 1.75, .06, .014); }
  g.obstacle([crab.x, crab.y, 0], 1.98);
  g.barrier(F(1.5, 0, 0), F(1.9, 0, 0), 1.0);
  // Notice on the front rail.
  const sign = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; sign.push([mix(-.225, .225, u), .165 + .045 * Math.sin(Math.PI * u)]); }
  for (let i = 0; i <= 12; i++) { const u = 1 - i / 12; sign.push([mix(-.225, .225, u), -.02 + .085 * Math.sin(Math.PI * u)]); }
  g.plate('signRed', F(2.65, -.03, 1.47), t, [0, 0, 1], sign, { thick: .02, cell: .2 });
  g.decal('climb', F(2.663, -.03, 1.592), t, [0, 0, 1], .38, .13);
  deckBoard(g);
  // Upper level: concentric ropes on spokes with a round pad in the middle.
  g.part('Rope floor');
  for (let i = 0; i < 12; i++) {
    const q = .52 + i * .175, h = 2.39 - .11 * (1 - ((q - .5) / 2) ** 2);
    g.tube('rope', Array.from({ length: 41 }, (_, k) => at(k / 40 * TAU, q, h + .012 * Math.sin(k * 7.3 + i))), .019, 5);
  }
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; g.straight('rope', at(a, .5, 2.25), at(a, 2.48, 2.4), .02, 5); }
  for (let i = 0; i < 8; i++) { const a = rad(crab.phase + 45 * i); g.straight(G, at(a, .34, 2.16), at(a, 1.5, 2.26), .026, 6); }
  for (let i = 0; i < 48; i++) g.oval(i % 3 ? 'rope' : 'yellow', at((i + .5) / 48 * TAU, 2.44, 2.41), [.035, .035, .03], 5);
  g.disk('pink', [crab.x, crab.y, 2.15], [0, 0, -1], .34, 20); g.disk('pink', [crab.x, crab.y, 2.17], [0, 0, 1], .34, 20);
}

// Leaning board under the south side of the landing, corners solved from three clips.
export const board = { tl: [-5.38, -7.45, .985], tr: [-3.92, -6.78, .985], br: [-3.71, -7.14, .11], bl: [-5.03, -7.87, .11] };
function deckBoard(g) {
  g.part('Deck climbing board');
  const { tl, tr, br, bl } = board, n = unit(cross(sub(tr, tl), sub(bl, tl))), out = n[1] < 0 ? n : mul(n, -1);
  const P = (u, t, k = .016) => add(lerp(lerp(tl, tr, u), lerp(bl, br, u), t), mul(out, k));
  g.panel('creamWall', [P(0, 1, 0), P(1, 1, 0), P(1, 0, 0), P(0, 0, 0)], { thick: .03, cell: .16, back: 'yellowWall' });
  // Welded frame behind it and its short feet.
  for (const u of [.02, .34, .66, .98]) g.beam(G, P(u, 0, -.045), P(u, 1, -.045), .04, .05);
  for (const t of [.02, .52, .98]) for (let i = 0; i < 5; i++) g.beam(G, P(mix(.02, .98, i / 5), t, -.045), P(mix(.02, .98, (i + 1) / 5), t, -.045), .04, .05);
  for (const u of [.02, .48, .96]) g.straight(G, P(u, .95, -.05), P(u, 1.3, -.05), .026, 8);
  [['holdRed', .21, .24], ['holdRed', .44, .19], ['holdBlue', .31, .44], ['holdBlue', .45, .38], ['holdCream', .445, .58], ['holdBlue', .36, .78], ['holdCream', .53, .82], ['holdRed', .83, .8], ['holdBlue', .66, .65], ['holdCream', .81, .56], ['holdRed', .15, .64], ['holdOrange', .66, .2]]
    .forEach(([m, u, t], i) => g.hold(P(u, t), out, m, .042, i + 120));
  for (const [a, b] of [[.05, .27], [.37, .6], [.69, .93]]) for (const [u, k] of [[.29, -.05], [.64, .03]]) g.grip('steel', P(u + k * a, a), P(u + k * b, b), out);
  g.barrier(P(0, .5, 0), P(1, .5, 0), .3);
}

function frontPanels(g) {
  g.part('Crab front panels');
  const L = local(bays.ne), { R, T } = dirs(bays.ne), o = L(2.63, .065, 0);
  const circle = (x, y, r) => Array.from({ length: 22 }, (_, i) => [x + r * Math.cos(i / 22 * TAU), y + r * Math.sin(i / 22 * TAU)]);
  const top = x => .955 + .125 * (1 - (x / 1.1) ** 2);
  for (const s of [-1, 1]) {
    const edge = [[.09, .36], [1.04, .36]]; for (let i = 0; i <= 8; i++) { const x = mix(1.07, .09, i / 8); edge.push([x, top(x)]); }
    const holes = s < 0 ? [[.71, .75, .105], [.385, .865, .05], [.22, .725, .047], [.76, .505, .05], [.35, .505, .105]] : [[.89, .79, .105], [.61, .9, .05], [.39, .72, .05], [.9, .54, .048], [.5, .505, .105]];
    g.plate('cream', o, T, [0, 0, 1], edge.map(([x, y]) => [s * x, y]), { holes: holes.map(([x, y, r]) => circle(s * x, y, r)), thick: .02, cell: .13 });
    g.tube(G, spline([[.06, 0], [.06, .55], [.065, .98], [.13, 1.115], [.5, 1.09], [.85, 1.035], [1.13, .955]].map(([x, z]) => add(o, add(mul(T, s * x), [0, 0, z]))), 18), .037, 8);
    g.straight(G, add(o, add(mul(T, s * .06), [0, 0, .31])), add(o, add(mul(T, s * 1.14), [0, 0, .31])), .03, 8);
  }
  g.barrier(L(2.63, -1.1, 0), L(2.63, 1.15, 0), .05);
}

const windowShape = (cx, cy, w, flip) => { // rounded triangle, in panel coordinates
  const out = [], corners = [90, 210, 330].map(a => rad(a + (flip ? 180 : 0)));
  corners.forEach(a => { for (let i = -3; i <= 3; i++) out.push([cx + w * .56 * Math.cos(a) + w * .34 * Math.cos(a + i * .34), cy + w * .5 * Math.sin(a) + w * .34 * Math.sin(a + i * .34)]); });
  return out;
};
function windowFrame(g, o, X, Y, hole, n) {
  const hand = dot(cross(X, Y), n) > 0 ? 1 : -1;
  const p = [...hole, hole[0]].map(([x, y]) => add(o, add(mul(X, x), mul(Y, y))));
  const c = hole.reduce((s, v) => [s[0] + v[0] / hole.length, s[1] + v[1] / hole.length], [0, 0]);
  for (const s of [1, -1]) {
    const big = hole.map(([x, y]) => [c[0] + (x - c[0]) * 1.2, c[1] + (y - c[1]) * 1.2]), k = hole.length;
    g.grid(G, k, 1, (u, v, i) => { const m = (s * hand > 0 ? i : k - i) % k, q = v ? hole[m] : big[m]; return add(add(o, add(mul(X, q[0]), mul(Y, q[1]))), mul(n, s * .018)); }, { normal: () => mul(n, s), wrapU: true });
  }
  g.tube(G, p, .012, 5);
  const xs = hole.map(v => v[0]), ys = hole.map(v => v[1]), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
  // Wire diamonds, clipped to the opening.
  const inOpening = (x, y) => { let r = false; for (let i = 0, j = hole.length - 1; i < hole.length; j = i++) { const [a, b] = hole[i], [d, e] = hole[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) r = !r; } return r; };
  for (const s of [1, -1]) for (let k = -8; k <= 8; k++) {
    const cx = (lo[0] + hi[0]) / 2 + k * .058, cy = (lo[1] + hi[1]) / 2, run = [];
    for (let i = -20; i <= 20; i++) { const t = i * .0125, q = [cx + t * s, cy + t * 1.35]; if (inOpening(...q)) run.push(q); }
    if (run.length > 1) g.rod('steel', ...[run[0], run.at(-1)].map(q => add(o, add(mul(X, q[0]), mul(Y, q[1])))), .0035, 4, .0035, false);
  }
}

const holdColors = { red: 'holdRed', blue: 'holdBlue', green: 'holdGreen', cream: 'holdCream', black: 'holdDark', orange: 'holdOrange' };
function walkway(g, deg, kind) {
  const L = local(deg), { R, T } = dirs(deg), side = s => ({ o: L(0, s * .28, 0), X: R, n: mul(T, s) });
  // The high wall splays out to 1.9 m at the gravel, the brown one only to 1 m.
  const wide = kind === 'high' ? [.29, .97, .27, .925, .225, .91] : [.275, .49, .25, .465, .225, .45];
  const topZ = r => 3.6 + (r - 4.3) * .243;
  g.part(kind === 'high' ? 'High climbing wall' : 'Brown climbing wall');
  for (const s of [-1, 1]) {
    const { o, X, n } = side(s), P = (r, z) => add(add(o, mul(X, r)), [0, 0, z]);
    g.straight(G, P(1.8, 3.27), P(2.3, topZ(2.3) + .06), .04, 9);
    g.straight(G, P(2.2, topZ(2.2) + .07), P(4.36, topZ(4.36) + .07), .042, 10);
    g.straight(G, P(2.5, 2.46), P(4.14, 2.46), .042, 10);
    g.straight(G, P(3.22, 2.46), P(3.22, topZ(3.22) + .06), .036, 10);
    // Pink panel, cut along the curve of the roof.
    const edge = [[2.62, 2.53], [3.18, 2.53], [3.18, topZ(3.18)], [2.1, topZ(2.1)], [1.92, 3.2], [2.14, 3.02], [2.36, 2.8]];
    const wins = kind === 'high' ? [[2.45, 3.08, .17, true]] : [[2.44, 3.1, .17, true], [2.74, 3.0, .155, false]];
    const holes = wins.map(w => windowShape(...w));
    g.plate('pinkPanel', o, X, [0, 0, 1], edge, { holes, thick: .016, cell: .2 });
    for (const h of holes) windowFrame(g, o, X, [0, 0, 1], h, n);
    for (const z of [2.68, 3.28]) g.box('steel', add(P(2.92, z), mul(n, .015)), [.09, .02, .035], rad(deg));
    // Bars beside the posts.
    const e = r => (r - 3.22) * .06;
    g.straight(G, P(3.24, 2.57), P(4.12, 2.57), .016, 6); g.straight(G, P(3.24, topZ(3.24) - .08), P(4.3, topZ(4.3) - .08), .016, 6);
    for (let i = 0; i < 11; i++) { const r = 3.3 + i * .078; g.straight(G, P(r, 2.5), P(r + e(r), topZ(r) - .08), .0115, 6); }
    // Leaning post and the splayed frame of the climbing leg.
    const post = z => L(3.76 + .175 * z, s * .265, z);
    g.pipe(G, [post(-.1), post(4.02)], .075, 16);
    g.barrier(post(0), post(0), .08);
    const front = t => L(mix(4.44, 5.63, t), s * mix(wide[0], wide[1], t), mix(3.45, -.06, t)), back = t => L(mix(4.2, 5.52, t), s * mix(wide[2], wide[3], t), mix(2.47, -.06, t));
    g.straight(G, front(0), front(1), .036, 10); g.straight(G, back(0), back(1), .034, 10);
    g.straight(G, front(.6), back(.46), .032, 8);
    const inset = (p, q, t) => lerp(p, q, t);
    g.panel('red', [inset(front(.04), back(.04), .12), inset(front(.58), back(.445), .1), inset(front(.58), back(.445), .9), inset(front(.04), back(.04), .88)], { thick: .014 });
    g.panel('red', [inset(front(.625), back(.485), .1), inset(front(.975), back(.975), .16), inset(front(.975), back(.975), .84), inset(front(.625), back(.485), .9)], { thick: .014 });
    g.barrier(L(4.3, s * .3, 0), L(5.6, s * wide[1], 0), .05);
  }
  // Floor, mesh ceiling, cross bars.
  g.panel('deckGrey', [L(2.5, -.27, 2.46), L(4.16, -.27, 2.46), L(4.16, .27, 2.46), L(2.5, .27, 2.46)], { thick: .03 });
  for (let i = 0; i < 26; i++) { const r = 2.25 + i * .083; g.rod(G, L(r, -.26, topZ(r) + .06), L(r, .26, topZ(r) + .06), .005, 4, .005, false); }
  for (let i = -3; i <= 3; i++) g.rod(G, L(2.25, i * .08, topZ(2.25) + .06), L(4.3, i * .08, topZ(4.3) + .06), .005, 4, .005, false);
  const cross = (z, r = .034) => g.straight(G, L(3.76 + .175 * z, -.27, z), L(3.76 + .175 * z, .27, z), r, 8);
  cross(3.66); cross(3.06, .02); cross(2.5, .03);
  const U = unit(sub(L(4.4, 0, 3.6), L(4.29, 0, 3.05))), plane = z => L(3.77 + .175 * z, 0, z);
  g.plate('red', plane(3.33), T, U, [[-.185, -.25], [.185, -.25], [.185, .26], [-.185, .26]], { thick: .014 });
  // Doorway with rounded top.
  const door = []; for (const [x, y, a0] of [[.105, .2, 0], [-.105, .2, 90], [-.105, -.21, 180], [.105, -.21, 270]]) for (let i = 0; i < 5; i++) { const a = rad(a0 + i * 22.5); door.push([x + .045 * Math.cos(a), y + .045 * Math.sin(a)]); }
  g.plate('red', plane(2.78), T, U, [[-.185, -.275], [.185, -.275], [.185, .275], [-.185, .275]], { holes: [door], thick: .014 });
  for (const s of [-1, 1]) g.grip('steel', add(plane(2.56), mul(T, s * .15)), add(plane(3.0), mul(T, s * .15)), R, .06, .012);

  // Climbing board between the two back rails.
  const wall = (t, u) => lerp(L(mix(4.215, 5.53, t), -mix(wide[4], wide[5], t), mix(2.46, -.03, t)), L(mix(4.215, 5.53, t), mix(wide[4], wide[5], t), mix(2.46, -.03, t)), u);
  const n = unit(cross_(sub(wall(0, 1), wall(0, 0)), sub(wall(1, 0), wall(0, 0))));
  const out = n[2] < 0 ? mul(n, -1) : n, V = (t, x, off = .012) => { const c = wall(t, .5); return add(add(c, mul(T, x)), mul(out, off)); };
  const surface = (m, t0, t1, off, back) => {
    for (const [d, mat] of [[off, m], [off - .025, back]]) {
      const flip = d === off;
      g.grid(mat, 10, Math.ceil((t1 - t0) * 24), (u, v) => add(wall(mix(t1, t0, v), flip ? u : 1 - u), mul(out, d)), { uv: (u, v) => [u * 1.8, v * (t1 - t0) * 2.9], normal: () => mul(out, flip ? 1 : -1) });
    }
  };
  // Hold orientation: x runs along the board, seen from the front with left negative.
  const seen = 1, H = (t, x, c, k) => g.hold(V(t, seen * x, .012), out, holdColors[c], .042, k + deg);
  if (kind === 'high') {
    surface('lemonWall', 0, 1, .012, 'lemonWall');
    const rows = ['red', 'green', 'blue', 'cream', 'red', 'green', 'blue', 'green', 'red', 'cream', 'blue', 'green', 'red', 'green', 'cream', 'blue', 'green', 'red', 'cream'];
    const px = [[-.115, .03], [.07, .055], [-.13, .115], [.045, .145], [-.155, .2], [.05, .25], [-.15, .3], [.03, .38], [-.13, .455], [.05, .52], [-.1, .575], [.02, .635], [-.21, .7], [.02, .72], [-.09, .77], [-.17, .83], [.03, .87], [-.14, .93], [.03, .985]];
    px.forEach(([x, t], i) => H(Math.min(.965, t), x * (1 + .15 * t), rows[i], i + 1));
    for (const [a, b] of [[.02, .17], [.2, .35], [.38, .54], [.56, .71], [.73, .83], [.85, .985]]) for (const s of [-1, 1]) {
      const x = q => s < 0 ? -.225 - .1 * q : .185 + .015 * q;
      g.grip('steel', V(a, seen * x(a)), V(b, seen * x(b)), out);
    }
  } else {
    surface('yellowWall', .43, 1, .012, 'yellowWall'); surface('brownWall', 0, .43, -.055, 'yellowWall');
    const c = V(.425, 0, 0), W = .345;
    g.block('brownEdge', c, mul(T, 2 * W * 1.06), mul(cross_(out, T), .045), mul(out, .13));
   const dark = [['black', -0.14, 0.026], ['orange', 0.05, 0.026], ['red', -0.11, 0.070], ['black', 0.10, 0.074], ['black', 0.02, 0.120], ['black', -0.19, 0.160], ['orange', 0.11, 0.167], ['red', -0.06, 0.203], ['black', 0.08, 0.245], ['black', 0.01, 0.295], ['black', -0.18, 0.337], ['orange', -0.02, 0.341], ['red', 0.15, 0.336], ['black', -0.07, 0.381]];
    dark.forEach(([k, x, t], i) => g.hold(V(t, seen * x, -.055), out, holdColors[k], .04, i + 40));
    const low = [['cream', -0.19, 0.490], ['blue', 0.20, 0.493], ['red', -0.10, 0.545], ['cream', 0.15, 0.554], ['blue', -0.28, 0.594], ['red', 0.27, 0.598], ['blue', 0.08, 0.644], ['cream', -0.24, 0.687], ['cream', 0.30, 0.695], ['cream', -0.09, 0.740], ['red', 0.08, 0.790], ['cream', -0.27, 0.842], ['blue', 0.03, 0.883], ['cream', 0.26, 0.889], ['cream', -0.18, 0.927]];
    low.forEach(([k, x, t], i) => H(t, x, k, i + 70));
    for (const s of [-1, 1]) {
      for (const [a, b, m] of [[.47, .61, .36], [.64, .775, .375], [.8, .92, .39]]) g.grip('steel', V(a, s * m), V(b, s * (m + .012)), out);
      const q = t => { const p = L(mix(4.32, 5.58, t), s * mix(.265, .48, t), mix(2.96, -.03, t)); return add(p, mul(T, -s * .012)); };
      g.grip('yellow', q(.2), q(.38), mul(unit(add(mul(T, -s), mul(R, .6))), 1), .08, .017);
      g.grip('steel', V(.04, s * .2, -.055), V(.2, s * .23, -.055), out); g.grip('steel', V(.24, s * .24, -.055), V(.4, s * .28, -.055), out);
    }
    // Printed board and curved seat between the posts.
    const B = L(3.76 + .175 * 1.3, 0, 1.3), Up = unit([R[0] * .175, R[1] * .175, 1]);
    g.plate('pinkPale', B, T, Up, [[-.18, -.33], [.18, -.33], [.18, .33], [-.18, .33]], { thick: .02 });
    g.decal('notice', add(B, mul(R, -.013)), mul(T, -1), Up, .32, .58);
    const seat = []; for (let i = 0; i <= 14; i++) seat.push([mix(-.36, .36, i / 14), .2 * Math.sin(Math.PI * i / 14)]); for (let i = 1; i < 14; i++) seat.push([mix(.36, -.36, i / 14), -.09 * Math.sin(Math.PI * i / 14)]);
    g.plate('pinkPale', L(3.93, 0, .84), T, unit([-R[0] * .55, -R[1] * .55, .5]), seat, { thick: .03 });
    g.panel('frame', [L(3.86, -.14, .84), L(3.86, .14, .84), L(3.86, .07, .66), L(3.86, -.07, .66)], { thick: .02 });
  }
  g.barrier(L(5.45, -wide[5], 0), L(5.45, wide[5], 0), .08);
}
const cross_ = cross;

function claw(g) {
  g.part('Claw ramp');
  const U = [-6.35, -4.7, 3.28], K = [-6.29, -2.2, 2.04], S = [-6.42, -5.62, 3.3];
  const w1 = [-6.91, -5.02, 2.49], w2 = [-6.76, -2.57, 1.2], e1 = [-5.88, -5.06, 2.49], e2 = [-5.72, -2.66, 1.23], n1 = [-6.45, -1.64, 1.22];
  const sw = [-7.02, -5.62, 2.72], se = [-5.86, -5.72, 2.72];
  const wall = (a, b, c, d, wins, color = 'pinkPanel') => { // a-b along the ridge, d-c along the eave
    const X = unit(sub(b, a)), n = unit(cross(X, sub(d, a))), Y = cross(n, X), q = p => [dot(sub(p, a), X), dot(sub(p, a), Y)];
    const holes = wins.map(([p, w, flip]) => windowShape(...q(p), w, flip));
    g.plate(color, a, X, Y, [q(a), q(b), q(c), q(d)], { holes, thick: .014, cell: .2, back: 'red' });
    for (const h of holes) windowFrame(g, a, X, Y, h, n);
  };
  wall(U, K, w2, w1, [[lerp(lerp(U, K, .27), lerp(w1, w2, .27), .45), .155, true]]);
  wall(K, U, e1, e2, [[lerp(lerp(U, K, .18), lerp(e1, e2, .18), .47), .15, true], [lerp(lerp(U, K, .7), lerp(e1, e2, .7), .48), .15, true]]);
  for (const t of [[U, w1, sw], [U, sw, S]]) g.panel('pinkPanel', cross(sub(t[1], t[0]), sub(t[2], t[0]))[0] < 0 ? t : [t[0], t[2], t[1]], { thick: .014, cell: .2, back: 'red' });
  wall(U, S, se, e1, []);
  // Folded slivers where neighbouring plates are not quite in one plane.
  const fold = (a, b, d, p) => { const n = unit(cross(sub(b, a), sub(d, a))), q = sub(p, mul(n, dot(sub(p, a), n))); if (len(sub(p, q)) > .004) for (const f of [[a, p, q], [a, q, p]]) g.panel('pinkPanel', f, { thick: .012 }); };
  fold(U, K, e2, e1);
  g.panel('pinkPanel', [K, n1, w2], { thick: .014, back: 'red' });
  g.decal('blank', add(lerp(lerp(n1, w2, .5), K, .1), mul(unit(cross(sub(w2, K), sub(n1, K))), .014)), unit(sub(w2, n1)), unit(cross(unit(cross(sub(w2, K), sub(n1, K))), unit(sub(w2, n1)))), .26, .14);
  { const X = unit(sub(K, U)), n = unit(cross(X, sub(w1, U))), q = sub(w2, mul(n, dot(sub(w2, U), n))); g.panel('pinkPanel', [K, q, w2], { thick: .014 }); g.panel('pinkPanel', [K, w2, q], { thick: .014 }); }
  // Yellow underside, visible from the pit.
  for (const f of [[w1, w2, e2, e1], [w2, n1, e2]]) g.panel('yellowWall', cross(sub(f[1], f[0]), sub(f.at(-1), f[0]))[2] < 0 ? f : [...f].reverse(), { thick: .03, back: 'deckGrey' });
  { const down = (p, h) => add(p, [.03, .03, -h]), f = [down(e2, .06), down(n1, .06), down(n1, .16), down(e2, .44)]; g.panel('red', f, { thick: .014 }); }
  for (const [a, b] of [[w1, w2], [e1, e2], [w2, n1]]) { const p = i => add(lerp(a, b, .05 + .9 * i / 6), [0, 0, -.045]); for (let i = 0; i < 6; i++) g.beam(G, p(i), p(i + 1), .055, .07); };
  g.beam('steelDark', lerp(w1, w2, .45), lerp(e1, e2, .45), .04, .05);
  // Triangular entrance.
  for (const [a, b] of [[K, e2], [K, n1]]) { const f = p => add(p, [.05, .02, 0]); g.straight(G, f(a), f(b), .026, 8); }
  g.beam('yellow', add(K, [.02, 0, -.02]), add(e2, [.02, 0, .02]), .07, .03);
  // Ramp down to the gravel.
  // A straight plank below the doorway; its axis is not square to the sill.
  const c = [-3.66, -2.49, -.03], d = [-3.96, -3.41, -.03], axis = [-2.32, .756, 1.21], a = add(d, axis), b = add(c, axis);
  g.panel('creamWall', [d, c, b, a], { thick: .03, cell: .16, back: 'yellowWall' });
  for (const [p, q] of [[a, d], [b, c]]) g.beam(G, add(p, [0, 0, -.05]), add(q, [0, 0, -.02]), .035, .11);
  const n = unit(cross(sub(c, d), sub(a, d))), P = (t, u) => add(lerp(lerp(a, d, t), lerp(b, c, t), u), mul(n, .016));
  const cs = ['holdRed', 'holdGreen', 'holdOrange', 'holdBlue', 'holdOrange', 'holdRed', 'holdBlue', 'holdRed', 'holdCream', 'holdBlue', 'holdGreen', 'holdOrange'];
  cs.forEach((k, i) => g.hold(P(.1 + i * .075, .5 + (i % 2 ? .13 : -.12)), n, k, .046, i + 5));
  for (const u of [.17, .82]) for (const [s, e] of [[.08, .3], [.34, .56], [.6, .8], [.83, .97]]) g.grip('steel', P(s, u), P(e, u), n);
  const post = (p, z) => { g.straight(G, [p[0], p[1], -.1], [p[0], p[1], z], .042, 10); g.obstacle(p, .05); };
  post([-6.44, -1.65], 1.22); post([-6.76, -2.55], 1.2); post([-6.71, -2.89], 1.34); post([-5.84, -2.93], 1.3);
  g.barrier([-6.6, -2.3], [-6, -2.3], .45); g.barrier([-5.9, -2.25], [-3.95, -2.9], .5);
}

export const slides = {
  high: [[-4.62, -7.68, 3.0], [-4.2, -7.72, 2.93], [-3.7, -7.78, 2.78], [-3.1, -7.82, 2.5], [-2.5, -7.76, 2.17], [-1.98, -7.5, 1.84], [-1.6, -7.08, 1.5], [-1.34, -6.55, 1.13], [-1.2, -6.05, .85], [-1.15, -5.74, .68]],
  low: [[-5.25, -8.62, 1.56], [-5, -8.95, 1.42], [-4.72, -9.32, 1.22], [-4.42, -9.72, .97], [-4.15, -10.06, .74], [-3.94, -10.34, .58]],
};
function tubeSlide(g, name, path, scoop) {
  g.part(name === 'high' ? 'High tube slide' : 'Low tube slide');
  const r = .385, points = spline(path, name === 'high' ? 54 : 30), rows = frames(points);
  g.tube('slide', points, r, 26);
  const inner = points.slice(-14), ir = frames(inner);
  g.grid('slideInside', 24, inner.length - 1, (u, v, i, j) => ringPoint(ir[j], r - .012, -u * TAU), { wrapU: true });
  g.disk('slideInside', inner[0], ir[0].tangent, r - .02, 20, .35);
  // Bolted flanges.
  const total = rows.at(-1).distance, count = Math.round(total / .5);
  for (let k = 0; k <= count; k++) {
    const d = Math.min(total - .01, k / count * total + .02), row = rows.findIndex(q => q.distance >= d), f = rows[Math.max(1, row)];
    const ring = o => Array.from({ length: 27 }, (_, i) => add(ringPoint(f, r + .018, i / 26 * TAU), mul(f.tangent, o)));
    g.tube('slide', ring(0), .02, 6);
  }
  // Flared scoop: the mouth is cut back at the top and rolls outward.
  const end = rows.at(-1), t = unit(add(end.tangent, [0, 0, .12])), up = unit(sub([0, 0, 1], mul(t, t[2]))), right = cross(t, up), len_ = scoop, M = 32;
  const lip = (u, s, k) => {
    const a = u * TAU, back = (1 - Math.cos(a)) / 2, d = mix(.09, len_, back ** 1.9) * s, e = s * s, w = r + k + .075 * e * (.5 + .5 * back);
    return add(add(points.at(-1), mul(t, d)), add(mul(right, w * Math.sin(a) * (1 + .1 * e)), mul(up, w * Math.cos(a) * (Math.cos(a) < 0 ? 1 - .2 * e : 1) + .02 * e)));
  };
  g.grid('slide', M, 8, (u, v) => lip(u, v, 0), { wrapU: true }); g.grid('slideInside', M, 8, (u, v) => lip(1 - u, v, -.014), { wrapU: true });
  g.tube('slide', Array.from({ length: M + 1 }, (_, i) => lip(i / M, 1, .006)), .026, 7);
  // Oval shield above the mouth.
  const base = add(points.at(-6), mul(up, .02)), Sx = mul(right, 1), plate = [];
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; plate.push([.5 * Math.cos(a), .37 * Math.sin(a) + .34]); }
  const hole = Array.from({ length: 24 }, (_, i) => [.39 * Math.cos(i / 24 * TAU) * .97, .39 * Math.sin(i / 24 * TAU) * .97]).filter(p => p[1] > -.02);
  const shield = plate.filter(p => Math.hypot(...p) > .4 || p[1] > .3), Uy = unit(add(up, mul(t, .18)));
  const outline = []; for (let i = 0; i <= 24; i++) { const a = mix(-.32, Math.PI + .32, i / 24); outline.push([.5 * Math.cos(a), .35 + .37 * Math.sin(a)]); }
  for (let i = 0; i <= 16; i++) { const a = mix(Math.PI - .5, .5, i / 16); outline.push([.4 * Math.cos(a), .4 * Math.sin(a)]); }
  g.plate('shield', base, Sx, Uy, outline, { thick: .022, cell: .16 });
  g.decal('donot', add(add(base, mul(Uy, .555)), mul(cross(Sx, Uy), .016 * Math.sign(dot(cross(Sx, Uy), t)))), dot(cross(Sx, Uy), t) > 0 ? Sx : mul(Sx, -1), Uy, .74, .2);
  for (let i = 0; i < points.length - 1; i += 4) if (points[i][2] < 2.25) g.barrier(points[i], points[Math.min(points.length - 1, i + 4)], .34);
  const tip = add(points.at(-1), mul(t, len_)); g.barrier(points.at(-1), tip, .4);
}
function slideParts(g) {
  tubeSlide(g, 'high', slides.high, .55); tubeSlide(g, 'low', slides.low, .56);
  g.part('High tube slide');
  // Orange collar where the slide leaves the roof.
  const c = spline([[-5.1, -7.6, 2.93], [-4.85, -7.64, 2.98], [-4.6, -7.68, 3.0], [-4.32, -7.71, 2.96]], 8);
  g.taper('roofSolid', c, c.map((_, i) => .5 - i * .013), 26);
  const leg = (a, b) => g.straight(G, a, b, .024, 8);
  for (const [top, feet] of [[[-2.78, -7.75, 1.98], [[-2.63, -8.1, 0], [-2.76, -7.36, 0]]], [[-1.85, -7.3, 1.3], [[-1.56, -7.41, 0], [-2.22, -7.16, 0]]], [[-1.36, -5.97, .4], [[-1.4, -5.97, 0]]]]) for (const f of feet) { leg(top, f); g.obstacle(f, .04); }
  g.part('Low tube slide'); leg([-4.42, -9.72, .6], [-4.42, -9.72, 0]); leg([-3.98, -10.25, .25], [-3.98, -10.25, 0]);
  // Round frame where the low slide leaves the deck.
  const f = frames(slides.low.slice(0, 2))[0];
  g.tube('red', Array.from({ length: 29 }, (_, i) => ringPoint(f, .44, i / 28 * TAU)), .035, 8);
  g.disk('red', add(f.p, mul(f.tangent, -.05)), mul(f.tangent, -1), .43, 24);
}
export function buildCrab(g) { shellAndRoof(g); deck(g); frontPanels(g); walkway(g, bays.s, 'high'); walkway(g, bays.w, 'brown'); claw(g); slideParts(g); }
