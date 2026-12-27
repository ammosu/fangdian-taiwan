import { TAU, add, mix, smooth, lerp, spline, randomStream } from './mesh.js';

const start = -5.77, end = 7.38, length = 2.84, halfWidth = 1.024;
const up = [0, 0, 1];
const elevation = u => .11 + 1.954 * smooth(start, -.26, u) * smooth(end, length + .35, u);
const arch = t => 1.15 + .477 * Math.sqrt(Math.max(0, 1 - t * t));
const width = u => halfWidth + .584 * smooth(-.17, -4.51, u) + .396 * smooth(length, end, u);
const dim = u => 1 - .49 * smooth(-.52, 1.28, u) * smooth(length + .62, 1.49, u);

// The track bends out of sight in the footage. Only the near approach and
// portal are directly observed. Continue the curve to give a plausible exit.
export function tunnelAt(u, v, z = 0) {
  const front = Math.max(0, -u - 1.56), back = Math.max(0, u - 1.39), k = Math.max(0, u - 2.4);
  const x = 16.82 + u - .086 * k * k, y = -8.11 - .059 * u - .164 * front * front + .18 * back * back;
  const dx = 1 - .172 * k, dy = -.059 + .328 * front + .36 * back;
  const offset = v / Math.hypot(dx, dy);
  // The entrance flares into the plaza on the tables side.
  const edge = Math.min(1, Math.max(0, -u / -start)) ** 2.2;
  const left = edge * (.5 + .5 * v / width(u)), right = edge - left;
  return [x - dy * offset + 1.4 * left - 1.03 * right, y + dx * offset + 3.51 * left + 1.158 * right, z];
}

const axis = Array.from({ length: 26 }, (_, i) => tunnelAt(mix(-.23, length + .23, i / 25), 0));
export function eyeHeight(x, y) {
  // The low arch is closer to a child's height. Ease the virtual eye down
  // over the approach and return to walking height beyond it.
  if (x < 13.2 || x > 23.2 || y < -11.84 || y > -4.14) return 1.55;
  let d = Infinity;
  for (const p of axis) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - y) ** 2);
  return mix(.99, 1.55, smooth(.93, 2.81, Math.sqrt(d)));
}

function portal(g, x, front) {
  const outward = front ? -1 : 1;
  g.grid('stoneWall', 40, 4, (u, v) => {
    const t = (front ? 1 - u : u) * 2 - 1;
    return tunnelAt(x, halfWidth * t, mix(arch(t), elevation(x), v));
  }, { uv: (u, v) => [u * halfWidth * 2, v * .95] });
  const rim = Array.from({ length: 33 }, (_, i) =>
    tunnelAt(x, halfWidth * Math.cos(i * Math.PI / 32), 1.15 + .477 * Math.sin(i * Math.PI / 32)));
  g.tube('rim', rim, .026, 6);
  if (front) {
    for (let i = 0; i < 16; i++) {
      const t = (i % 2 ? -1 : 1) * (.46 + .453 * Math.abs(Math.sin(i * 9.44 + i * .173)));
      const z = mix(arch(t), elevation(x), .19 + .66 * (.5 + .5 * Math.cos(4.23 * i)));
      const p = tunnelAt(x, t, z), q = tunnelAt(x + .015 * outward, t, z);
      g.rod(i % 3 === 0 ? 'leafLamp' : 'mosaic', p, q, .029 + i % 4 * .007, 7);
    }
  }
}

// The two splayed retaining walls continue as interior walls below the arch.
const wallAt = (u, side, z, recess = 0) => tunnelAt(u, side * (width(u) - recess), z);
function walls(g, side) {
  for (const [a, b] of [[start, 0], [0, length], [length, end]]) {
    const height = u => a === 0 ? 1.15 : elevation(u);
    const U = t => mix(a, b, side > 0 ? t : 1 - t);
    g.grid('stoneWall', 36, 9, (s, v) => wallAt(U(s), side, v * height(U(s)) - .002), {
      shade: (s, v) => mix(.79, 1, v) * dim(U(s)),
      uv: (s, v) => [s * (b - a), v * height(U(s))],
    });
    if (a !== 0) {
      g.tube('rim', Array.from({ length: 31 }, (_, j) => {
        const u = mix(a, b, j / 30);
        return wallAt(u, side, height(u));
      }), .067, 8);
    }
    for (let i = 0; i < 12; i++) {
      g.barrier(wallAt(mix(a, b, i / 12), side, 0), wallAt(mix(a, b, (i + 1) / 12), side, 0), .081);
    }
  }
}

function relief(g) {
  g.part('Tunnel mosaic');
  const rng = randomStream(793);
  // Simplified branching tile motifs on the visible cheeks, without lettering.
  for (const [u, side, size] of [[-2.74, 1, .54], [-1.61, 1, .83], [-.34, 1, .91], [1.45, 1, .78], [1.96, -1, .69]]) {
    const at = (x, z) => wallAt(u + x * size, side, .09 + z * size, .012);
    const branch = points => {
      const path = spline(points.map(([x, z]) => at(x, z)), 10);
      g.tube('tile', path, .028 * size, 6);
    };
    branch([[0, 0], [-.041, .54], [.031, .84], [-.018, 1.17]]);
    branch([[-.046, .47], [-.108, .69], [-.381, .846]]);
    branch([[.002, .622], [.18, .86], [.37, .93]]);
    for (let i = 0; i < 26; i++) {
      const a = rng() * TAU, r = Math.sqrt(rng());
      const x = u + Math.cos(a) * r * size * .568, z = size * (.967 + Math.sin(a) * r * .36);
      const p = wallAt(x, side, z, .007), q = wallAt(x, side, z, .022);
      const material = ['mosaic', 'leafLamp', 'lamp', 'ochre', 'leafLamp'][i % 5];
      g.rod(material, p, q, .029 + rng() * .032, 7);
    }
  }
  for (let i = 0; i < 54; i++) {
    const u = mix(start, -.52, i / 54), v = mix(start, -.52, (i + .972) / 54);
    const at = (s, z) => wallAt(s, -1, z, .012);
    g.quad(['stripe', 'leafLamp', 'mosaic', 'tile'][i % 4], at(v, .03), at(u, .03), at(u, .103), at(v, .103));
  }
}

// Map each shoulder from the curving wall to the foot of the grass bank.
// Both edges are closed to walkers so that the route stays in the passage.
function shoulder(g, side) {
  const left = side === 1, count = 64;
  const controls = left ? [
    [11.24, -5.71], [12.62, -3.82], [13.21, -2.74], [14.11, -.49],
    [16.33, .69], [18.16, .57], [19.41, .31], [20.07, .08],
  ] : [
    [11.24, -12.94], [15.87, -15.21], [20.31, -15.61], [24.57, -14.72],
    [27.02, -11.48], [27.78, -7.05], [27.25, -2.79],
  ];
  const outer = spline(controls, count);
  const hill = (i, t) => {
    const u = mix(start, end, i / count), h = elevation(u);
    const p = lerp(wallAt(u, side, h), outer[i], t);
    p[2] = h * (1 - smooth(.046, .984, t)) - .023;
    return p;
  };
  g.grid('grass', count, 19, (s, v, i) => hill(left ? i : count - i, v), {
    uv: (s, v, i, j, p) => [p[0], p[1]],
  });
  for (let i = 0; i < count; i += 4) g.barrier(hill(i, .83), hill(i + 4, .83), .238);
  for (const i of [0, count]) {
    g.barrier(hill(i, 0), hill(i, .84), .139);
    g.grid('concrete', 10, 1, (u, v) => {
      const p = hill(i, u);
      p[2] = mix(-.041, p[2], v);
      return p;
    });
  }
  const rand = randomStream(left ? 175 : 195);
  for (let i = 4; i <= 43; i += 2) {
    const p = hill(i, .129 + .098 * rand()), s = .335 + .16 * rand();
    g.oval('hedge', p, [s * 1.16, s, s * .93], 9, .66 + .34 * rand());
  }
  if (left) {
    for (let i = 4; i <= 14; i++) {
      const p = hill(i, .698);
      g.oval('hedge', p, [.39, .44, .42], 8);
    }
    const posts = [7, 11, 15, 19, 23, 27, 31].map(i => hill(i, .633));
    for (const p of posts) g.rod('woodDark', add(p, [0, 0, -.12]), add(p, [0, 0, .59]), .029, 7);
    for (const h of [.267, .52]) {
      const line = posts.flatMap((p, i) => {
        const q = add(p, [0, 0, h]);
        return i ? [add(lerp(posts[i - 1], p, .5), [0, 0, h - .078]), q] : [q];
      });
      g.tube('rim', spline(line, 35), .012, 5);
    }
  }
}

function track(g) {
  g.part('Rail pattern');
  const a = start - .98, b = end + .52;
  const at = (s, t, z) => {
    const u = mix(a, b, s);
    return tunnelAt(u, t * width(u), z);
  };
  g.grid('pavers', 99, 8, (s, v) => at(s, v * 2 - 1, .012), {
    shade: s => dim(mix(a, b, s)), uv: (s, v) => [s * 16.2, v * 2.22],
  });
  for (const side of [-1, 1]) {
    g.grid('basalt', 99, 1, (s, v) => at(s, side * .695 + v * .127, .018), {
      shade: s => dim(mix(a, b, s)), uv: (s, v) => [s * 16.2, v * .146],
    });
  }
  for (let i = 0; i < 49; i++) {
    g.grid('track', 2, 1, (s, v) => at((i + .543 * s) / 49, (v - .5) * .925, .02),
      { shade: dim(mix(a, b, i / 49)), uv: (s, v) => [s * .186, v * 1.143] });
  }
}

export function addTunnel(g) {
  g.part('Railway tunnel');
  portal(g, 0, true);
  portal(g, length, false);
  g.grid('concrete', 34, 18, (u, v) => {
    const t = Math.cos(Math.PI * u);
    return tunnelAt(length * v, halfWidth * t, arch(t));
  }, {
    shade: (u, v) => dim(v * length), uv: (u, v) => [u * 2.489, v * length],
  });
  g.grid('grass', 24, 10, (u, v) => tunnelAt(u * length, mix(-halfWidth, halfWidth, v), elevation(u * length)),
    { uv: (u, v) => [u * length, v * 2 * halfWidth] });
  for (const side of [-1, 1]) {
    walls(g, side);
    shoulder(g, side);
  }
  relief(g);
  track(g);
}
