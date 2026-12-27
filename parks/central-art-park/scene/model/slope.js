import { add, mix, smooth, spline, randomStream } from './mesh.js';
import { plateau, stair, terrain, slideProfile as surface } from './ground.js';

function slide(g) {
  g.part('Terrazzo slide');
  g.grid('terrazzo', 24, 42, (u, v) => {
    const { y, z, left, right } = surface(1 - v);
    return [mix(left, right, u), y, z];
  }, { uv: (u, v, i, j, p) => p.slice(0, 2) });
  for (const side of ['left', 'right']) {
    g.grid('terrazzo', 42, 3, (u, v) => {
      const row = surface(side === 'left' ? u : 1 - u);
      return [row[side], row.y, mix(-.03, row.z, v)];
    }, { uv: (u, v, i, j, p) => p.slice(1) });
  }
  const foot = surface(1);
  // Close the run-out exactly at the edge of the landing. An overlapping
  // slab would leave two faces sharing the same plane in a path tracer.
  g.grid('terrazzo', 24, 2, (u, v) => [
    mix(foot.left, foot.right, u), foot.y, mix(-.03, foot.z, v),
  ], { uv: (u, v) => [u * (foot.right - foot.left), v * (foot.z + .03)] });
  for (const key of ['left', 'mid', 'right']) {
    const at = t => {
      const row = surface(t);
      return [row[key] + (key === 'left' ? .092 : key === 'right' ? -.092 : 0), row.y, row.z];
    };
    const profile = [[-.09, -.014], [-.09, .098], [-.082, .126], [-.06, .145], [-.038, .15], [.038, .15], [.06, .145], [.082, .126], [.09, .098], [.09, -.014]];
    g.grid('terrazzo', profile.length - 1, 39, (u, v, i) => {
      const p = at((1 - v) * .895), [dx, dz] = profile[i];
      return add(p, [dx, 0, dz * smooth(-.03, .045, v)]);
    }, { uv: (u, v) => [u * .46, v * 4.28] });
    for (const front of [true, false]) {
      const end = at(front ? .895 : 0);
      const height = front ? smooth(-.03, .045, 0) : 1;
      g.grid('terrazzo', 1, 4, (u, v, i, j) => {
        const [dx, dz] = profile[j];
        return add(end, [mix(dx, -dx, front ? u : 1 - u), 0, dz * height]);
      }, { uv: (u, v) => [u * .18, v * .164 * height] });
    }
    const p = at(0);
    g.rod('steel', p, add(p, [0, 0, .82]), .022, 10);
    const end = at(.894);
    g.barrier(p, end, .125);
  }
  const start = surface(0);
  const z = start.z + .82, x0 = start.left + .092, x1 = start.right - .092;
  g.tube('steel', spline([[x0, start.y, z - .12], [x0, start.y, z - .045], [x0 + .052, start.y, z], [x1 - .052, start.y, z], [x1, start.y, z - .045], [x1, start.y, z - .12]], 30), .022, 9);
  g.box('terrazzo', [-.31, 7.97, (plateau + start.z) / 2], [2.19, .56, start.z - plateau]);
  for (let i = 0; i <= 14; i++) {
    const r = surface(i / 14);
    g.barrier([r.left, r.y], [r.right, r.y], .18);
  }
}
// Split stone courses with a narrow bevel, varying joints and worn edges.
function stoneBlock(g, x0, x1, front, back, z, tone, rng) {
  const inset = .008 + rng() * .009, outer = [
    [x0, front + rng() * .007], [x1, front - rng() * .007], [x1, back], [x0, back],
  ];
  const foot = outer.map(([x, y]) => [x, y, -.015]);
  const shoulder = outer.map(([x, y]) => [x, y, z - inset - .003 * rng()]);
  const top = outer.map(([x, y], i) => [
    x + (i === 0 || i === 3 ? inset : -inset), y + (i < 2 ? inset : -inset), z,
  ]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.quad('basalt', foot[i], foot[j], shoulder[j], shoulder[i], tone * .86);
    g.quad('basalt', shoulder[i], shoulder[j], top[j], top[i], tone * 1.09);
  }
  g.quad('basalt', ...top, tone);
  g.quad('basalt', ...foot.reverse(), tone * .6);
}

function stoneside(g) {
  const p = [-3.16, 3.92, .131];
  g.box('concrete', p, [.766, .169, .296]);
  g.box('stoneWall', add(p, [0, 0, .152]), [.768, .177, .023]);
  g.barrier([-3.52, 3.92], [-2.8, 3.92], .086);
  // A low tubular frame on the gravel shoulder beside the first steps.
  const x = -3.079, y = 4.88, z = .827;
  const at = (s, v, h) => [x + s * .208, y + v * .272, h];
  for (const side of [-1, 1]) {
    const a = at(side, -1, z), b = at(side, 1, z);
    g.rod('steel', a, b, .016, 8);
    for (const corner of [-1, 1]) {
      const p = at(side, corner, z);
      g.rod('steel', [p[0], p[1], terrain(...p) - .09], p, .014, 8);
    }
    for (let i = 1; i <= 3; i++) {
      const h = z - .118 * i;
      g.rod('frame', at(side, -1, h), at(side, 1, h), .009, 7);
    }
    g.rod('steel', at(-1, side, z), at(1, side, z), .016, 8);
  }
  g.barrier(at(0, -1, 0), at(0, 1, 0), .219);
  // Rounded grass lip at the upper landing.
  g.box('turf', [-2.371, 7.657, 1.462], [1.768, .564, .381]);
  g.rod('turf', [-3.218, 7.384, 1.56], [-1.512, 7.384, 1.56], .102, 10);
}
function steps(g) {
  g.part('Stone steps');
  const { x, y, run, count, width } = stair;
  const rng = randomStream(48973);
  for (let i = 0; i < count; i++) {
    const cy = y + run * i / count, z = (i + 1) * plateau / count;
    const joint = .298 * Math.sin(3.47 * i + .48);
    for (const [a, b] of [[-width / 2 + .083 * rng(), joint], [joint, width / 2 - .092 * rng()]]) {
      stoneBlock(g, x + a + .005, x + b - .005, cy + .004, cy + run / count - .006,
        z - .009 * rng(), .857 + .238 * rng(), rng);
    }
  }
  stoneside(g);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 4; i++) {
      const sx = x + (width / 2 + .063) * side, sy = y + run * i / 4;
      const z = plateau * i / 4;
      g.rod('woodDark', [sx, sy, z - .21], [sx, sy, z + .69], .054, 10);
      g.obstacle([sx, sy], .055);
    }
  }
}
export function addSlope(g) {
  slide(g);
  steps(g);
}
