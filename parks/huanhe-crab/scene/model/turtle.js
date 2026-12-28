// 河龜: the shell and head surfaces belong to the ground mesh. This file adds
// the barriers, holds, tunnels, both concrete slides, hoops and stair rails.
import { TAU, add, sub, mul, unit, cross, mix, lerp, spline, len } from './mesh.js';
import { terrain, headPosts, headSlide, chuteFloor, tunnel } from './terrain.js';

const Y = 'yellow';
const above = ([x, y], z = 0) => [x, y, terrain(x, y) + z];
export const deckPosts = { p1: [6.28, -3.19], p2: [7.02, -3.24], p3: [8.09, -2.13], p4: [8.1, -1.31], p5: [7.66, -.58], p6: [6.93, -.08], p7: [5.83, -.3], p8: [5.43, -.93], pc: [5.1, -1.5], pb: [5.2, -2.28], pa: [5.52, -2.77] };

function normalAt(x, y) { const e = .03; return unit([terrain(x - e, y) - terrain(x + e, y), terrain(x, y - e) - terrain(x, y + e), 2 * e]); }
const holds = {
  shell: [[7.84, -1.63, 'Blue'], [8.09, -1.37, 'Yellow'], [8.34, -1.7, 'Cream'], [8.54, -1.34, 'Red'], [8.85, -1.63, 'Yellow'], [9.15, -1.38, 'Blue'], [9.39, -1.64, 'Cream'], [9.65, -1.4, 'Blue'], [9.89, -1.75, 'Cream'], [7.5, -0.05, 'Yellow'], [7.92, 0.19, 'Red'], [7.45, 0.75, 'Yellow'], [7.84, 0.7, 'Blue'], [7.55, 1.35, 'Cream'], [8.89, -0.07, 'Red'], [9.19, -0.32, 'Cream'], [8.29, 0.68, 'Yellow'], [8.98, 0.12, 'Green'], [9.7, -0.47, 'Yellow'], [9.25, -0.02, 'Yellow'], [8.82, 0.68, 'Red'], [9.2, 0.36, 'Yellow'], [9.6, -0.01, 'Blue'], [9.9, -0.39, 'Green'], [8.25, 1.3, 'Cream'], [8.88, 0.89, 'Blue'], [9.24, 0.77, 'Red'], [8.92, 1.24, 'Cream'], [9.45, 0.75, 'Blue'], [7.95, 1.75, 'Red'], [8.45, 1.8, 'Blue']],
  head: [[9.73, -6.64, 'Green'], [9.54, -6.8, 'Red'], [9.7, -7.01, 'Blue'], [9.46, -7.14, 'Yellow'], [10.72, -5.2, 'Red'], [10.98, -4.98, 'Yellow'], [11.2, -5.12, 'Blue'], [11.38, -4.85, 'Red']],
};

function posts(g) {
  g.part('Turtle barriers');
  const post = (p, top, r = .058) => { g.pipe(Y, [above(p, -.1), [p[0], p[1], top]], r, 14); g.obstacle(p, r); };
  const top = 2.37, H = headPosts, D = deckPosts;
  for (const p of Object.values(D)) post(p, top);
  for (const p of Object.values(H)) post(p, 1.94, .062);
  const fence = (a, b, hi, n) => {
    const A = above(a), B = above(b), t = h => [[a[0], a[1], h], [b[0], b[1], h]], lo = Math.max(A[2], B[2]) + .06;
    g.straight(Y, ...t(hi), .02, 8); g.straight(Y, ...t(lo), .016, 7); g.bars(Y, ...t(lo), ...t(hi), n, .0125, 6); g.barrier(a, b, .04);
  };
  fence(D.p1, D.p2, top - .14, 8); fence(D.pa, D.pb, top - .14, 6); fence(D.pc, D.p8, top - .14, 6);
  fence(H.b4, H.b2, 1.8, 10); fence(H.b5, H.b6, 1.8, 9);
  const bar = (m, a, b, h0, h1 = h0, r = .02, sag = 0) => g.tube(m, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(h0, h1, t) - sag * 4 * t * (1 - t)]; }), r, 7);
  // Solid bars and the blue / purple wrapped ropes.
  bar('orangeBar', D.p2, D.p3, top - .1, top - .16); bar('steel', D.p1, D.p2, 1.86);
  const wrap = (a, b, h, r = .023) => { for (let i = 0; i < 6; i++) bar(['ropeBlue', 'ropeGrey', 'ropePurple'][i % 3], lerp(a, b, i / 6), lerp(a, b, (i + 1) / 6), h - .02 * Math.sin(Math.PI * i / 6), h - .02 * Math.sin(Math.PI * (i + 1) / 6), r); };
  wrap(D.p3, D.p4, top - .13); wrap(D.p4, D.p5, top - .13); wrap(D.p6, D.p7, top - .13); wrap(D.pb, D.pc, top - .13); wrap(D.pa, D.p1, top - .12);
  bar('barGreen', D.pa, D.p1, 1.92, 1.95, .016); bar('steel', D.p5, D.p6, top - .3, top - .3, .012);
  bar('steel', H.b1, H.b2, 1.8, 1.8, .019); bar('orangeBar', H.b4, H.b6, 1.78, 1.78, .017); bar('steel', H.b1, H.b3, 1.84, 1.8); bar('steel', H.b1, H.b3, 1.42, 1.42); bar('orangeBar', H.b3, H.b5, 1.8, 1.8, .017);
  for (const [a, b] of [[D.p2, D.p3], [D.p3, D.p4], [D.p4, D.p5], [H.b1, H.b2]]) void a, b; // open sides: climbing entrances
  const handle = (p, q, h) => { const d = unit([q[0] - p[0], q[1] - p[1], 0]); g.loop(Y, [p[0] + d[0] * .05, p[1] + d[1] * .05, 0], d, h, h + .5, .1, .014); };
  const c = [6.7, -1.7];
  for (const [p, q] of [[D.p3, D.p4], [D.p4, D.p3], [D.p4, D.p5], [D.p5, D.p4], [D.p5, D.p6], [D.p6, D.p5], [D.p6, D.p7], [D.p7, D.p6], [D.p8, D.p7]]) handle(p, q, 1.66);
  for (const [p, q] of [[H.b2, H.b1], [H.b1, H.b2], [H.b5, H.b3], [H.b3, H.b5], [H.b6, H.b4], [H.b4, H.b6]]) handle(p, q, 1.24);
  // Stairs down the north-west side: two barred, sloping rails.
  const dir = unit([-.62, 1.32, 0]);
  for (const p of [D.p7, D.p8]) {
    const n = 14, L = 2.55, low = t => above([p[0] + dir[0] * L * t, p[1] + dir[1] * L * t], .06);
    const hi = t => { const q = low(t); return [q[0], q[1], Math.max(q[2] + .5, mix(top - .1, .72, t))]; };
    g.tube(Y, Array.from({ length: n + 1 }, (_, i) => hi(i / n)), .019, 7); g.tube(Y, Array.from({ length: n + 1 }, (_, i) => low(i / n)), .015, 6);
    for (let i = 1; i <= n + 3; i++) { const t = i / (n + 3); g.straight(Y, low(t), hi(t), .0115, 6); }
    const e = hi(1); g.pipe(Y, [above(e, -.05), e], .03, 8); g.barrier(p, e, .04);
  }
  for (let i = 1; i < 9; i++) { // steps between the rails
    const t = i / 9 * 2.5, a = above([D.p7[0] + dir[0] * t - .05, D.p7[1] + dir[1] * t - .1]), b = above([D.p8[0] + dir[0] * t + .06, D.p8[1] + dir[1] * t + .05]);
    g.beam('shellDark', [a[0], a[1], Math.max(a[2], b[2]) - .03], [b[0], b[1], Math.max(a[2], b[2]) - .03], .2, .12);
  }
}

function hoops(g) {
  g.part('Turtle hoops');
  const tops = [[4.4, -1.94, 2.02], [3.73, -1.96, 1.81], [3.1, -2.06, 1.46], [2.6, -2.2, .955]], dy = .275;
  const rail = [[], []];
  for (const t of tops) {
    // Each hoop stands square to the shell, so the outer ones nearly lie down.
    let foot = t;
    for (let i = 0; i < 60 && foot[2] > terrain(foot[0], foot[1]); i++) foot = add(foot, mul(unit(add(normalAt(Math.max(foot[0], 3.35), foot[1]), [0, 0, .35])), -.03));
    const up = sub(t, foot), h = len(up), U = unit(up), W = unit(cross(U, [1, 0, 0])), P = (w, k) => add(foot, add(mul(W, w * dy), mul(U, k * h)));
    const arch = [P(-1, -.06), P(-1, .3)]; for (let i = 0; i <= 12; i++) { const u = Math.PI * (1 - i / 12); arch.push(P(Math.cos(u), .5 + .5 * Math.sin(u))); } arch.push(P(1, .3), P(1, -.06));
    g.tube(Y, spline(arch, 34), .018, 8);
    const s = W[1] > 0 ? 1 : -1; rail[0].push(P(-s, .46)); rail[1].push(P(s, .46));
    for (const w of [-1, 1]) g.barrier(P(w, 0), P(w, 0), .03);
  }
  const D = deckPosts;
  rail[0].unshift([D.pb[0], D.pb[1], 1.98]); rail[1].unshift([D.pc[0], D.pc[1], 1.98]);
  for (const r of rail) g.tube(Y, spline(r, 26), .013, 6);
  g.barrier([2.75, -2.2], [4.5, -1.94], .3);
}

function shellSlide(g) {
  g.part('Shell slide');
  // Straight concrete chute down the crab-facing side.
  const top = [5.82, -3.02, 0], foot = [4.66, -6.58, 0], X = unit(sub(foot, top)), N = [-X[1], X[0], 0], L = len(sub(foot, top)), W = .35;
  const floor = t => t < .04 ? 1.45 : t < .74 ? mix(1.45, .2, ((t - .04) / .7) ** 1.04) : mix(.2, .13, Math.min(1, (t - .74) / .1));
  const wall = t => Math.max(.24, mix(1.68, .24, Math.min(1, Math.max(0, (t - .1) / .64)) ** 1.03)), at = (t, s, z) => add(add(top, mul(X, t * L)), add(mul(N, s), [0, 0, z]));
  const n = 40;
  g.grid('terrazzo', 6, n, (u, v) => at(1 - v, mix(-(W - .055), W - .055, u) * 1, floor(1 - v)), { uv: (u, v) => [u * .7, v * L] });
  for (const s of [-1, 1]) {
    const a = s * W, b = s * (W - .065), low = t => Math.min(terrain(...at(t, s * (W + .03), 0)) - .08, floor(t));
    g.grid('concrete', n, 5, (u, v) => { const t = s > 0 ? 1 - u : u; return at(t, a, mix(low(t), wall(t), v)); }, { uv: (u, v) => [u * L, v * .6] });
    g.grid('concrete', n, 2, (u, v) => { const t = s > 0 ? u : 1 - u; return at(t, b, mix(floor(t), wall(t), v)); }, { uv: (u, v) => [u * L, v * .25] });
    g.grid('concrete', n, 1, (u, v) => { const t = s > 0 ? 1 - u : u; return at(t, mix(a, b, v), wall(t)); }, { uv: (u, v) => [u * L, v * .06] });
    g.barrier(at(.45, a, 0), at(1, a, 0), .05);
  }
  g.grid('concrete', 6, 2, (u, v) => at(1, mix(-W, W, u), v * floor(1)), { uv: (u, v) => [u * .7, v * .2] });
  for (const s of [-1, 1]) { const q = [at(1, s * W, 0), at(1, s * (W - .065), 0), at(1, s * (W - .065), wall(1)), at(1, s * W, wall(1))]; g.quad('concrete', ...(s > 0 ? q.reverse() : q)); }
  g.quad('concrete', at(0, W, .9), at(0, -W, .9), at(0, -W, 1.68), at(0, W, 1.68));
}

function wideSlide(g) {
  g.part('Head slide');
  const curve = p => { const s = spline(p.map(q => [...q, 0]), 60); return t => s[Math.round(t * 60)]; };
  const l = curve(headSlide.left), r = curve(headSlide.right), out = unit([1.05, -1.1, 0]);
  // The outlet is a shallow basin with a rounded front kerb.
  const at = (u, t, z) => { const p = lerp(l(t), r(t), u); return add(p, add(mul(out, .5 * Math.sin(Math.PI * u) ** .8 * Math.max(0, (t - .5) / .5) ** 1.7), [0, 0, z])); };
  const bands = [[0, 30, 'terrazzo'], [30, 43, 'terrazzoLight'], [43, 60, 'terrazzo']];
  for (const [a, b, m] of bands) g.grid(m, 14, b - a, (u, v, i, j) => at(mix(.05, .95, u), (b - j) / 60, chuteFloor((b - j) / 60)), { uv: (u, v, i, j, p) => [p[0], p[1]] });
  const wall = t => t < .66 ? mix(1.26, .44, t / .66) : mix(.44, .37, (t - .66) / .34);
  for (const [s, o, i] of [[0, 0, .07], [1, 1, .93]]) {
    const low = t => { const p = at(o, t, 0); return Math.min(terrain(p[0], p[1]), chuteFloor(t)) - .16; }, f = t => s ? 1 - t : t;
    g.grid('concrete', 60, 4, (u, v) => at(o, f(u), mix(low(f(u)), wall(f(u)), v)), { uv: (u, v) => [u * 2.6, v * .9] });
    g.grid('concrete', 60, 2, (u, v) => at(i, f(1 - u), mix(chuteFloor(f(1 - u)), wall(f(1 - u)), v)), { uv: (u, v) => [u * 2.6, v * .3] });
    g.grid('concrete', 60, 1, (u, v) => at(mix(o, i, v), f(u), wall(f(u))), { uv: (u, v) => [u * 2.6, v * .1] });
  }
  const kerb = (u, k, z) => add(at(u, 1, z), mul(out, k)), top = .275, prof = [[.13, 0], [.125, .19], [.1, .245], [.06, top], [0, top], [-.02, .2]];
  g.grid('concrete', 30, 5, (u, v, i, j) => kerb(u, ...prof[j]), { uv: (u, v) => [u * 2.4, v * .5] });
  for (const u of [0, 1]) { // the side walls end square, a hand above the kerb
    const z = wall(1), e = d => at(u ? 1 - d : d, 1, 0), P = [e(0), add(e(0), mul(out, .13)), add(e(.055), mul(out, .13)), e(.055)];
    if (u) P.reverse();
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; g.quad('concrete', a, b, add(b, [0, 0, z]), add(a, [0, 0, z])); }
    g.quad('concrete', ...P.map(p => add(p, [0, 0, z])));
  }
  g.quad('concrete', at(0, 0, .6), at(1, 0, .6), at(1, 0, 1.04), at(0, 0, 1.04));
  for (const p of [headSlide.left, headSlide.right]) for (let i = 1; i < 3; i++) g.barrier(p[i], p[i + 1], .06);
  const lip = Array.from({ length: 7 }, (_, i) => kerb(i / 6, .05, 0)); for (let i = 0; i < 6; i++) g.barrier(lip[i], lip[i + 1], .07);
}

function eyes(g) {
  g.part('Turtle tunnel');
  // One straight tube below the head platform. Turf hoods frame both mouths.
  const a = [...tunnel.a, 0], b = [...tunnel.b, 0], X = unit(sub(b, a)), S = [-X[1], X[0], 0], L = len(sub(b, a));
  const w = .29, h = .66, arch = (u, k = 0) => { const t = u * TAU; return [(w + k) * Math.cos(t), h / 2 + .03 + (h / 2 + k) * Math.sin(t)]; };
  const at = (d, [s, z]) => add(add(a, mul(X, d)), add(mul(S, s), [0, 0, z]));
  g.grid('tunnelInside', 20, 22, (u, v) => at(v * L, arch(1 - u)), { wrapU: true });
  g.grid('tunnelFloor', 4, 22, (u, v) => at(L * v, [mix(.25, -.25, u), .06]), { normal: () => [0, 0, 1] });
  for (const [d0, s] of [[0, 1], [L, -1]]) {
    // Face ring, then a hood running back into the mound.
    const N = 28, prof = [[0, 0], [.0, .1], [.03, .16], [.1, .19]];
    const P = (u, d, k) => { const q = arch(u, k); return at(d0 + s * d, [q[0], Math.max(q[1], -.02)]); };
    g.grid('turf', N, 3, (u, v, i, j) => P(s > 0 ? u : 1 - u, prof[j][0], prof[j][1]), { wrapU: true, uv: (u, v, i, j, p) => [u * 2.6, v * .2] });
    g.grid('turf', N, 6, (u, v) => P(s > 0 ? u : 1 - u, .1 + v * .95, .19 + v * .05), { wrapU: true, uv: (u, v) => [u * 2.6, v * 1] });
    const c = at(d0 + s * .25, [0, 0]); g.barrier(at(d0, [-.3, 0]), at(d0, [.3, 0]), .1); void c;
  }
}
export function buildTurtle(g) {
  posts(g); hoops(g); shellSlide(g); wideSlide(g); eyes(g);
  g.part('Turtle holds');
  for (const [k, list] of Object.entries(holds)) list.forEach(([x, y, c], i) => { const n = normalAt(x, y); g.hold(add([x, y, terrain(x, y)], mul(n, -.004)), n, 'hold' + c, k === 'head' ? .062 : .052, i + 3); });
  // Inspection cover on the shell.
  const c = [7.58, -3.12], n = normalAt(...c), p = add([...c, terrain(...c)], mul(n, .008)), X = unit(cross([0, 1, 0], n)), Yv = cross(n, X);
  g.plate('rubberDark', p, X, Yv, [[-.12, -.07], [0, -.12], [.12, -.07], [.12, .07], [0, .12], [-.12, .07]], { thick: .012 }); g.disk('concrete', add(p, mul(n, .009)), n, .05, 14);
}
