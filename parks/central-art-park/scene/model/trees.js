import { TAU, add, mul, unit, cross, lerp, mix, polar, randomStream } from './mesh.js';
import { terrain } from './ground.js';

// Individual twigs are fixed in world space. A spray is a small group of
// leaves, with normal variation across it, never a camera-facing tree.
export function spray(g, material, p, tilt, a, width, height, light) {
  const d = [Math.cos(a), Math.sin(a), 0], b = [-Math.sin(a), Math.cos(a), 0];
  const n = [d[0] * Math.cos(tilt), d[1] * Math.cos(tilt), Math.sin(tilt)];
  const X = mul(b, width * .5), Y = mul(cross(n, b), height * .5);
  const data = g.data(material), first = data.position.length / 3;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const offset = add(mul(X, 2 * u - 1), mul(Y, 2 * v - 1));
    data.position.push(...add(p, offset));
    data.uv.push(u, v);
    data.color.push(light * (.78 + v * .37));
    data.normal.push(...unit(add(n, mul(offset, .57 / width))));
  }
  data.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

function tree(g, x, y, height, radius, seed, { bare = false, distant = false, sparse = false } = {}) {
  const rng = randomStream(seed), jitter = () => rng() * 2 - 1;
  const z = terrain(x, y), scale = height / 9, thick = (.156 + rng() * .068) * scale;
  const foot = [x, y, z - .11], joint = [x + .26 * jitter(), y + .31 * jitter(), z + (.245 + rng() * .149) * height];
  const mid = add(lerp(foot, joint, .46), [.132 * jitter(), .13 * jitter(), 0]);
  if (distant) {
    g.rod('bark', foot, mid, thick * 1.18, 8, thick * .925, false);
    g.rod('bark', mid, joint, thick * .94, 8, thick * .775, false);
  } else {
    // Blend the root flare into the grade, including the steep stair bank.
    // The UV runs uninterrupted from the root collar to the first fork.
    const t = [0, .035, .061, .089, .135, .22, .46, .74, 1];
    const phase = rng() * TAU;
    g.barrier(foot, mid, thick * 1.21);
    g.barrier(mid, lerp(mid, joint, .4), thick * 1.033);
    g.grid('bark', 18, t.length - 1, (u, v, i, j) => {
      const a = TAU * u, f = t[j];
      const p = f <= .46 ? lerp(foot, mid, f / .46) : lerp(mid, joint, (f - .46) / .54);
      const root = (.5 + .5 * Math.sin(a * 6 + phase - f * 2)) ** 1.4;
      const r = thick * (1 - f * .24 + Math.exp(-f * 22) * (.58 + .91 * root));
      const point = polar(p, a, r * (1 + .041 * Math.sin(a * 4 + phase + f * 5.3)));
      const delta = terrain(point[0], point[1]) - z;
      point[2] += delta * Math.exp(-f * 16);
      if (!j) point[2] -= .09;
      return point;
    }, { wrapU: true, shade: (u, v) => (bare ? 1.25 : .94) * (.69 + .37 * Math.min(v * 2, 1)),
      uv: (u, v, i, j) => [u * TAU * thick, t[j] * (joint[2] - foot[2])] });
    g.oval('bark', joint, [thick * .79, thick * .79, thick * .83], 8);
  }
  const count = distant ? 4 : bare ? 8 : 5;
  const phase = TAU * rng();
  const leaves = (tip, branch, size, shade) => {
    const n = bare ? 1 : distant ? 7 : sparse ? 8 : 15;
    for (let i = 0; i < n; i++) {
      const a = branch + i * 2.39996 + rng() * .318;
      const r = (.16 + .63 * rng()) * size;
      const p = polar(tip, a, r, tip[2] + size * jitter() * .57);
      const tilt = rng() * 1.59 - .235;
      const w = size * (distant ? 1.4 : 1.06) * (.76 + .61 * rng());
      spray(g, sparse ? 'lime' : 'leaves', p, tilt, a, w, w * (.75 + .56 * rng()), shade * (.76 + .49 * rng()));
    }
  };
  function twig(p, a, r, d, rise, depth) {
    const tip = polar(p, a, d, p[2] + rise);
    const b = lerp(p, tip, .52);
    b[0] += .138 * jitter() * d; b[1] += .138 * jitter() * d;
    const radial = depth > 2 ? 6 : 4;
    g.rod('bark', p, b, r, radial, r * .77, false);
    g.rod('bark', b, tip, r * .78, radial, r * .51, false);
    if (depth > 0) {
      const branches = depth >= 3 ? 3 : 2;
      for (let i = 0; i < branches; i++) {
        twig(i ? b : tip, a + jitter() * 1.44, r * (i ? .51 : .59), d * (.64 + rng() * .46), rise * (.54 + rng() * .36), depth - 1);
      }
    } else if (rng() < .37) leaves(tip, a, .17 + .25 * rng(), .72);
  }
  for (let i = 0; i < count; i++) {
    const a = phase + i * 2.39996 + jitter() * .19;
    const origin = lerp(mid, joint, i === 0 ? 1 : .49 + .51 * rng());
    const trunk = polar(origin, a, radius * (.21 + rng() * .26), z + height * ((bare ? .422 : .48) + .117 * rng()));
    const radial = thick * (.36 + rng() * .15);
    g.rod('bark', origin, trunk, radial, 7, radial * .67, false);
    if (bare) {
      twig(trunk, a, radial * .69, radius * (.14 + .19 * rng()), height * .149, 4);
      const fork = lerp(origin, trunk, .75);
      twig(fork, a + jitter() * 1.21, radial * .39, radius * (.18 + .179 * rng()), height * .098, 3);
      continue;
    }
    const endCount = distant ? 2 : 4;
    for (let j = 0; j < endCount; j++) {
      const yaw = a + jitter() * 1.29;
      const span = radius * (.25 + rng() * .37);
      const bend = polar(trunk, yaw, span * .61, trunk[2] + rng() * .14 * height);
      const crownZ = z + height * (.714 + .211 * rng() - .095 * span / radius);
      const tip = polar(trunk, yaw, span, crownZ);
      g.rod('bark', trunk, bend, radial * .6, 6, radial * .37, false);
      g.rod('bark', bend, tip, radial * .37, 5, radial * .145, false);
      leaves(tip, yaw, radius * (distant ? .59 : .391), .76 + rng() * .46);
      if (!distant) {
        const branch = polar(bend, yaw + 1.04 * jitter(), span * .6, bend[2] + .21 * scale);
        g.rod('bark', bend, branch, radial * .32, 5, radial * .08, false);
        leaves(branch, yaw, radius * .31, .63 + rng() * .19);
      }
    }
  }
}

// Trimmed, rounded hedge with individual sprays on the sides and top.
// Width/length follow local X/Y. Each run is also a walking barrier.
function hedge(g, x, y, width, length, height, seed, flare = 0) {
  const rng = randomStream(seed);
  const z = terrain(x, y), cap = z + height;
  const n = Math.ceil(Math.max(width, length) * 3.4);
  const layers = Math.ceil(height * 6.5);
  const point = (a, b, v) => {
    const curve = 1 - .041 * Math.abs(a * b) ** 6;
    const jitter = .012 * Math.sin(13 * a + 12 * b + 6 * v);
    const inset = .027 * v ** 5;
    const taper = flare * .5 * (1 - a) * b;
    const px = x + a * (width * .48 * curve + jitter - inset) - taper;
    const py = y + b * (length * .487 * curve + jitter - inset);
    return [px, py, mix(Math.min(cap - .27, terrain(px, py) - .108), cap + jitter - .042, v)];
  };
  const shade = (u, v) => .43 + .42 * v + rng() * .14;
  for (const side of [-1, 1]) {
    g.grid('hedge', n, layers, (u, v) => point(side, side * (2 * u - 1), v), { shade, uv: (u, v) => [u * length, v * height] });
    g.grid('hedge', n, layers, (u, v) => point(side * (1 - 2 * u), side, v), { shade, uv: (u, v) => [u * width, v * height] });
  }
  g.grid('hedge', n, n, (u, v) => point(2 * u - 1, 2 * v - 1, 1), {
    shade: () => .92 + rng() * .21, uv: (u, v) => [u * width, v * length],
  });
  const total = (width * length + 2 * (width + length) * height) * (height > 1 ? 43 : 19);
  for (let i = 0; i < total; i++) {
    const a = 2 * rng() - 1, b = 2 * rng() - 1, v = rng();
    const surface = rng() * (width * length + 2 * (width + length) * height);
    let p, yaw, tilt;
    if (surface < width * length) {
      p = point(a, b, 1); yaw = rng() * TAU; tilt = .84 + .49 * rng();
    } else if (surface < width * length + 2 * width * height) {
      p = point(a, Math.sign(b), v); yaw = Math.sign(b) * Math.PI / 2; tilt = .04 + .48 * rng();
    } else {
      p = point(Math.sign(a), b, v); yaw = a > 0 ? 0 : Math.PI; tilt = .04 + .48 * rng();
    }
    const leaf = polar(p, yaw, .047 + .05 * rng(), p[2] + rng() * .087);
    const bright = (.52 + .98 * rng()) * (p[2] > cap - .19 ? 1.09 : .74);
    spray(g, 'shrub', leaf, tilt, yaw + (rng() - .5) * 1.42, .23 + .18 * rng(), .19 + .19 * rng(), bright);
  }
  const r = Math.min(width, length) * .5;
  const dx = Math.max(0, width / 2 - r), dy = Math.max(0, length / 2 - r);
  g.barrier([x - dx, y - dy], [x + dx, y + dy], r + .067);
  if (height > 1) {
    for (const s of [-.916, .916]) g.barrier(point(-.953, s, .35), point(.953, s, .35), .081);
  }
}
export function addTrees(g) {
  g.part('Clipped hedges');
  const hedges = [
    [2.39, 6.23, 2.08, 3.01, 1.82, .667], [6.32, 6.07, 2.74, 2.34, 2.11],
    [8.24, 6.01, 1.41, 2.39, 2.10], [11.48, 5.99, 1.93, 2.22, 2.48],
    [13.01, 6.27, 1.22, 2.28, 2.16], [-7.52, 8.91, .72, 4.03, .68],
    [-7.52, 13.55, .72, 5.32, .63], [-7.52, 18.91, .72, 5.27, .56],
    [-5.77, 21.34, 3.44, .89, .64], [-21.22, 10.24, .73, 6.05, .63],
    [-21.22, 16.23, .75, 5.92, .59], [-21.22, 22.24, .75, 6.05, .63],
    [-13.33, -6.84, .71, 5.1, .77], [-13.29, -11.87, .75, 5.17, .7],
  ];
  hedges.forEach(([x, y, w, l, h, flare], i) => hedge(g, x, y, w, l, h, 9743 * i + 23, flare));
  g.part('Playground trees');
  const foreground = [
    [6.67, 4.63, 9.73, 4.22, { bare: true }], [-5.84, 6.04, 9.74, 4.19, { bare: true }],
    [-3.72, -.11, 8.7, 3.59], [-2.65, 13, 9.6, 3.28], [-5.69, 16.22, 7.06, 2.45, { sparse: true }],
    [-11.73, -1.16, 10.84, 4.61], [-15.7, 2.66, 11.8, 5.46], [-18.25, 4.33, 9.24, 3.77],
    [-7.56, -13.06, 8.27, 3.51], [5.03, -14.21, 8.89, 3.15], [11.84, -11.46, 6.16, 2.37, { sparse: true }],
    [15.43, 3.3, 6.52, 2.67, { sparse: true }], [18.69, 1.87, 7.31, 2.64], [12.46, 16.62, 8.32, 3.56],
    [3.28, 23.97, 10.61, 4.34], [-5.42, -21.21, 9.44, 3.47],
    [6.53, -19.72, 8.91, 3.05],
  ];
  foreground.forEach(([x, y, h, r, options], i) => tree(g, x, y, h, r, 8215 * i + 77, options));
  const rng = randomStream(8974);
  for (let side = 0; side < 4; side++) {
    g.part('Tree belt ' + side);
    for (let i = 0; i < 13; i++) {
      const a = -32 + i * 5.28 + rng() * 1.35;
      const b = ([33.45, 37.03, 28.1, 40.4][side]) + rng() * 5.48;
      const x = [b, a, -b, a][side], y = [a, b, a, -b][side];
      const gap = side === 0 && a > -27 && a < -7;
      const h = (7.92 + rng() * 6.66) * (gap ? .378 : 1);
      tree(g, x, y, h, (3.67 + rng() * 2.69) * (gap ? .723 : 1), 2313 + i * 5971 + side,
        { distant: true, sparse: rng() < .25 });
    }
  }
}
