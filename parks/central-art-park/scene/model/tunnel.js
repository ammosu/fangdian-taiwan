import { TAU, add, mix, smooth, lerp, spline, randomStream } from './mesh.js';
import { spray, tree } from './trees.js';

const start = -5.77, end = 7.38, length = 2.84, halfWidth = 1.024;
const sections = [[start, 0, 28], [0, length, 16], [length, end, 20]];
const stations = [start];
for (const [a, b, n] of sections) for (let i = 1; i <= n; i++) stations.push(mix(a, b, i / n));
const archSteps = 40, across = u => Math.cos(Math.PI * u);
const elevation = u => .11 + 1.954 * smooth(start, -.26, u) * smooth(end, length + .35, u);
const arch = t => 1.15 + .477 * Math.sqrt(Math.max(0, 1 - t * t));
const width = u => halfWidth + .584 * smooth(-.17, -4.51, u) + .396 * smooth(length, end, u);
const dim = u => 1 - .653 * smooth(-.51, 1.13, u) * smooth(length + .68, 1.76, u);

// The track bends out of sight in the footage. Only the near approach and
// portal are directly observed. Continue the curve to give a plausible exit.
export function tunnelAt(u, v, z = 0) {
  const front = Math.max(0, -u - 1.56), back = Math.max(0, u - 1.39), k = Math.max(0, u - 2.4);
  const x = 16.82 + u - .086 * k * k, y = -8.11 - .059 * u - .164 * front * front + .18 * back * back;
  const dx = 1 - .172 * k, dy = -.059 + .328 * front + .36 * back;
  const offset = v / Math.hypot(dx, dy);
  // The entrance flares into the plaza on the tables side.
  const edge = Math.min(1, Math.max(0, -u / -start)) ** 2.2;
  const fraction = .5 + .5 * v / width(u), left = edge * fraction, right = edge - left;
  // Sweep the near wall back around the table terrace. The tree mosaics
  // are seen along its inside face from the deck.
  const flare = fraction * smooth(-5.24, -3.58, u) * smooth(-.12, -3.23, u);
  return [x - dy * offset + 1.4 * left - 1.03 * right + .149 * flare,
    y + dx * offset + 3.51 * left + 1.158 * right + 1.12 * flare, z];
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
  g.grid('stoneWall', archSteps, 4, (u, v) => {
    const t = across(front ? u : 1 - u);
    return tunnelAt(x, halfWidth * t, mix(arch(t), elevation(x), v));
  }, { uv: (u, v, i, j, p) => [across(u) * halfWidth, p[2]] });
  const rim = Array.from({ length: archSteps + 1 }, (_, i) => {
    const t = across(i / archSteps);
    return tunnelAt(x, halfWidth * t, arch(t));
  });
  g.tube('concrete', rim, .017, 6);
  if (front) {
    for (let i = 0; i < 21; i++) {
      const t = (i % 2 ? -1 : 1) * (.36 + .559 * Math.abs(Math.sin(i * 2.73)));
      const z = mix(arch(t), elevation(x), .21 + .6 * (.5 + .5 * Math.cos(4.23 * i)));
      tileLeaf(g, (s, h, d) => tunnelAt(x - d, t - s, z + h),
        i * 2.24, .039 + i % 4 * .006, i % 3 ? 'leafLamp' : 'mosaic');
    }
  }
}

// The two splayed retaining walls continue as interior walls below the arch.
const wallAt = (u, side, z, recess = 0) => tunnelAt(u, side * (width(u) - recess), z);
function walls(g, side) {
  for (const [a, b, count] of sections) {
    const height = u => a === 0 ? 1.15 : elevation(u);
    const U = t => mix(a, b, side > 0 ? t : 1 - t);
    g.grid('stoneWall', count, 9, (s, v) => wallAt(U(s), side, mix(-.016, height(U(s)), v)), {
      shade: (s, v) => mix(.79, 1, v) * dim(U(s)),
      uv: (s, v) => [s * (b - a), v * height(U(s))],
    });
    if (a !== 0) {
      g.tube('rim', Array.from({ length: count + 1 }, (_, j) => {
        const u = mix(a, b, j / count);
        return wallAt(u, side, height(u));
      }), .067, 8);
    }
    for (let i = 0; i < 12; i++) {
      g.barrier(wallAt(mix(a, b, i / 12), side, 0), wallAt(mix(a, b, (i + 1) / 12), side, 0), .081);
    }
  }
  if (side < 0) {
    // Shallow ledge inside the shaded return, behind the walking clearance.
    const shelf = (t, z, d) => wallAt(.583 + t * 1.317, side, z, d);
    g.grid('concrete', 9, 1, (u, v) => shelf(u, v * .429, .011), { shade: .19 });
    for (let i = 0; i < 9; i++) {
      g.beam('stoneWall', shelf(i / 9, .436, .094), shelf((i + 1) / 9, .436, .094), .211, .079, .79);
    }
    for (const t of [0, 1]) g.beam('concrete', shelf(t, .203, 0), shelf(t, .203, .184), .094, .406, .64);
  }
}

// Shallow, pointed reliefs follow the local angle of the curved concrete.
// The raised centre catches the light without a floating flat decal.
function tileLeaf(g, at, angle, r, material) {
  const c = Math.cos(angle), s = Math.sin(angle);
  g.grid(material, 4, 2, (u, v) => {
    const x = r * (2 * u - 1), y = r * (.034 + .398 * Math.sin(u * Math.PI)) * (2 * v - 1);
    const depth = .009 + .014 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    return at(x * c - y * s, x * s + y * c, depth);
  }, { uv: (u, v) => [2 * r * u, r * v], shade: (u, v) => .667 + .59 * v });
}

function relief(g) {
  g.part('Tunnel mosaic');
  const rng = randomStream(793);
  // Simplified branching tile motifs on the visible cheeks, without lettering.
  for (const [u, side, size] of [[-2.67, 1, .76], [-1.57, 1, 1.12], [-.57, 1, 1.31], [1.43, 1, .84], [2.23, -1, .73]]) {
    const branch = (points, base) => {
      const path = spline(points, 12);
      g.grid('tile', 4, 12, (s, v, i, j) => {
        const [x, z] = path[j], a = path[Math.max(0, j - 1)], b = path[Math.min(12, j + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const k = side * (2 * s - 1) * mix(base, .016, v) / Math.hypot(dx, dz);
        return wallAt(u + (x + k * dz) * size, side, .033 + (z - k * dx) * size, .006 + .012 * Math.sin(Math.PI * s));
      }, { uv: (s, v) => [2 * s * base, v * size], shade: 1.13 });
    };
    branch([[0, 0], [-.041, .54], [.031, .84], [-.018, 1.17]], .085);
    branch([[-.046, .47], [-.108, .69], [-.381, .846]], .043);
    branch([[.002, .622], [.18, .86], [.37, .93]], .047);
    for (let i = 0; i < 48; i++) {
      const a = rng() * TAU, r = Math.sqrt(rng());
      const x = u + Math.cos(a) * r * size * .563, z = size * (1.012 + Math.sin(a) * r * .43);
      if (z + .082 > (x >= 0 ? 1.15 : elevation(x)) || Math.abs(x) < .081) continue;
      const material = ['mosaic', 'leafLamp', 'lamp', 'ochre', 'leafLamp', 'leafLamp'][i % 6];
      tileLeaf(g, (s, h, d) => wallAt(x + side * s, side, z + h, d), a + .69, .04 + rng() * .042, material);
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
  const left = side === 1, count = stations.length - 1;
  const controls = left ? [
    [11.24, -5.71], [12.62, -3.82], [13.21, -2.74], [14.11, -.49],
    [16.33, .69], [18.16, .57], [19.41, .31], [20.07, .08],
  ] : [
    // Return to grade before the planted boundary beside the road.
    [11.24, -12.94], [15.87, -15.21], [20.31, -15.61], [22.34, -14.72],
    [23.25, -11.48], [23.74, -7.05], [23.57, -2.79],
  ];
  const outer = spline(controls, count);
  const hill = (i, t) => {
    const u = stations[i], h = elevation(u);
    const p = lerp(wallAt(u, side, h), outer[i], t);
    p[2] = mix(h, -.023, smooth(.046, .984, t));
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
    const p = hill(i, left ? .244 + .071 * rand() : .104 + .057 * rand());
    const s = (left ? .273 : .369) + .116 * rand();
    g.oval('hedge', p, [s * 1.23, s, s * .91], 9, .67 + .38 * rand());
    for (let j = 0; j < 22; j++) {
      const a = j * 2.4, z = .13 + rand() * .87, r = s * Math.sqrt(1 - z * z);
      const point = add(p, [1.21 * r * Math.cos(a), r * Math.sin(a), .91 * s * z]);
      spray(g, 'shrub', point, z * 1.3, a, .39, .338, .5 + rand() * .683);
    }
  }
  if (left) {
    const [x, y, base] = hill(19, .457);
    const part = g.name;
    g.part('Tunnel planting');
    tree(g, x, y, 4.96, 2.24, 2563, { distant: true, base });
    g.part(part);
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
  g.grid('concrete', archSteps, 16, (u, v) => {
    const t = across(u);
    return tunnelAt(length * v, halfWidth * t, arch(t));
  }, {
    shade: (u, v) => dim(v * length), uv: (u, v) => [u * 2.489, v * length],
  });
  g.grid('grass', 16, archSteps, (u, v) => tunnelAt(u * length, -across(v) * halfWidth, elevation(u * length)),
    { uv: (u, v) => [u * length, -across(v) * halfWidth] });
  for (const side of [-1, 1]) {
    walls(g, side);
    shoulder(g, side);
  }
  relief(g);
  track(g);
}
