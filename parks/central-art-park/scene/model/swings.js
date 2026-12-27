import { TAU, add, polar, lerp, spline, unit, sub } from './mesh.js';

const frames = [
  [13.35, -21.92, 3.08, -.39, 'flat'],
  [7.76, -24.35, 2.51, -.22, 'seat'],
  [1.84, -24.99, 2.62, -.04, 'nest'],
];

// The blue seat has a scooped back and a retaining bar. A single attachment
// point above it becomes two separate straps on the zipline seat.
export function bucket(g, at, side = 'blue') {
  const shell = (u, v, inset) => {
    const a = (u - .5) * 3.65;
    const r = .239 + .031 * v - inset;
    return at(r * Math.sin(a), .052 - .847 * r * Math.cos(a), v * (.307 + .165 * Math.cos(a)));
  };
  for (const depth of [0, .021]) {
    g.grid(depth ? 'rubber' : side, 22, 7, (u, v) => shell(depth ? 1 - u : u, v, depth));
  }
  g.tube(side, Array.from({ length: 23 }, (_, i) => shell(i / 22, 1, .008)), .024, 7);
  g.tube(side, spline([at(-.23, .033, .218), at(-.204, .186, .197), at(0, .231, .18),
    at(.204, .186, .197), at(.23, .033, .218)], 18), .031, 8);
  g.rod(side, at(0, .129, .016), at(0, .233, .181), .035, 9);
  g.oval('rubber', at(0, .016, .004), [.254, .204, .061], 15);
  for (const s of [-1, 1]) {
    g.rod(side, shell(s > 0 ? 1 : 0, 0, .009), shell(s > 0 ? 1 : 0, 1, .009), .02, 7);
    g.rod('steel', at(s * .229, .072, .196), at(s * .272, .072, .196), .022, 7);
  }
}

function hanger(g, a, b, axis) {
  const top = add(a, [0, 0, -.106]);
  g.rod('iron', top, a, .035, 9);
  g.hoop('steel', a, axis, .056, .016, 10, 5);
  g.rod('steel', top, b, .011, 6);
  g.rod('rope', lerp(top, b, .57), b, .017, 7);
  for (const p of [top, lerp(top, b, .57), b]) g.hoop('graphite', p, axis, .024, .008, 8, 5);
}

function swing(g, [x, y, z, angle, kind]) {
  const local = (u, v, h) => [x + u * Math.cos(angle) - v * Math.sin(angle), y + u * Math.sin(angle) + v * Math.cos(angle), h];
  const axis = unit(sub(local(1, 0, 0), local(0, 0, 0)));
  const w = kind === 'nest' ? 1.51 : 1.85, light = kind === 'seat';
  g.part('Swing ' + kind);
  g.rod('clay', [x, y, -.08], [x, y, .017], w + 1.08, 48);
  for (const s of [-1, 1]) {
    const tip = local(s * w, 0, z);
    for (const t of [-1, 1]) {
      const base = local(s * w, t * .97, -.041);
      const elbow = local(s * w, t * .085, z - .151);
      const leg = [0, .058, .28, .59, .88].map(f => lerp(base, elbow, f));
      const bend = spline([elbow, local(s * w, t * .061, z - .068), tip], 6);
      g.tube(light ? 'frame' : 'graphite', [...leg, ...bend], .047, 10);
      g.rod('steel', lerp(base, elbow, .009), lerp(base, elbow, .036), .052, 9);
      g.barrier(base, lerp(base, tip, .73), .058);
    }
    g.rod('steel', local(s * (w - .062), 0, z), local(s * (w + .063), 0, z), .066, 12);
    if (light) g.rod('frame', local(s * w, -.327, z - .81), local(s * w, .327, z - .81), .025, 8);
  }
  g.shaft('frame', local(-w, 0, z), local(w, 0, z), .051, 12);
  for (const offset of kind === 'nest' ? [0] : [-.814, .814]) {
    const p = local(offset, 0, .49), large = kind === 'nest', main = light && offset < 0;
    for (const sign of [-1, 1]) {
      const q = local(offset + sign * (large ? .68 : .292), 0, z);
      if (large) {
        g.rod('iron', q, add(q, [0, 0, -.103]), .038, 9);
        for (const v of [-1, 1]) {
          const end = local(offset + sign * .428, v * .428, .514);
          g.rod('rope', q, end, .018, 6);
          g.rod('vermilion', lerp(q, end, .915), lerp(q, end, .946), .023, 6);
        }
      } else {
        const end = local(offset + sign * .235, main ? .064 : 0, main ? .713 : .561);
        hanger(g, q, end, axis);
      }
    }
    if (large) {
      g.hoop('rubber', p, [0, 0, 1], .604, .061, 38, 9);
      const vertex = (u, v) => polar(p, v * TAU, .602 * u, .347 + .143 * u * u);
      for (let i = 1; i <= 5; i++) {
        const u = i / 6;
        g.hoop('rope', [x, y, .347 + .143 * u * u], [0, 0, 1], .602 * u, .011, 20, 5);
      }
      for (let i = 0; i < 18; i++) {
        const points = Array.from({ length: 8 }, (_, j) => vertex(j / 7, i / 18));
        g.tube(i % 3 === 0 ? 'vermilion' : 'rope', points, .011, 5);
      }
    } else if (main) {
      bucket(g, (u, v, h) => local(offset + u, v, .516 + h));
    } else {
      const seat = (u, v, dz = 0) => local(offset + (u - .5) * .49, (v - .5) * .19, .49 + .081 * (u * 2 - 1) ** 4 + dz);
      g.grid('rubber', 12, 4, (u, v) => seat(u, v));
      for (const v of [0, 1]) g.grid('rubber', 12, 1, (u, t) => seat(u, v, -.024 * t));
      g.grid('rubber', 12, 2, (u, v) => seat(1 - u, v, -.024));
      for (const u of [0, 1]) g.rod('graphite', seat(u, .022), seat(u, .978), .017, 7);
    }
    g.obstacle(p, large ? .675 : .316);
  }
}
export function addSwings(g) {
  for (const f of frames) swing(g, f);
}
