import { TAU, add, mul, unit, cross, lerp, mix, polar, frames, ringPoint, randomStream, smooth, append3 } from './mesh.js';
import { terrain } from './ground.js';

// Individual twigs are fixed in world space. A spray is a small group of
// leaves, with normal variation across it, never a camera-facing tree.
export function spray(g, material, p, tilt, a, width, height, light) {
  const d = [Math.cos(a), Math.sin(a), 0], b = [-Math.sin(a), Math.cos(a), 0];
  const n = [d[0] * Math.cos(tilt), d[1] * Math.cos(tilt), Math.sin(tilt)];
  const X = mul(b, width * .5), Y = mul(cross(n, b), height * .5);
  const data = g.data(material), first = data.position.length / 3;
  // A shallow crown keeps foreground sprays from collapsing into a long
  // dark line when viewed edge-on. Each spray is fixed in world space.
  const curved = g.name === 'Playground trees' || g.name === 'Clipped hedges';
  const center = curved ? add(p, mul(n, -.086 * width)) : p;
  for (let i = 0; i < 4; i++) {
    const u = i === 1 || i === 2 ? 1 : 0, v = i > 1 ? 1 : 0;
    const offset = add(mul(X, 2 * u - 1), mul(Y, 2 * v - 1));
    append3(data.position, add(center, offset));
    data.uv.push(u, v);
    data.color.push(light * (.78 + v * .37));
    append3(data.normal, unit(add(n, mul(offset, .57 / width))));
  }
  if (curved) {
    append3(data.position, add(p, mul(n, .071 * width)));
    append3(data.normal, n); data.uv.push(.5, .5); data.color.push(light * 1.037);
    for (let j = 0; j < 4; j++) data.index.push(first + j, first + (j + 1) % 4, first + 4);
  } else data.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

export function tree(g, x, y, height, radius, seed, { bare = false, distant = false, sparse = false, base } = {}) {
  const rng = randomStream(seed), jitter = () => rng() * 2 - 1;
  const stairTree = bare && sparse;
  const grade = terrain(x, y), z = base ?? grade;
  const scale = height / 9, thick = (.156 + rng() * .068) * scale * (stairTree ? .803 : 1);
  const foot = [x, y, z - .11], joint = [x + .26 * jitter(), y + .31 * jitter(),
    z + ((stairTree ? .196 : bare ? .272 : .245) + rng() * .149) * height];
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
      const delta = terrain(point[0], point[1]) - grade;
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
    const n = distant ? 7 : sparse ? 8 : 15;
    for (let i = 0; i < n; i++) {
      const a = branch + i * 2.39996 + rng() * .318;
      const r = (.16 + .63 * rng()) * size;
      const p = polar(tip, a, r, tip[2] + size * jitter() * .57);
      const tilt = rng() * 1.59 - .235;
      const w = size * (distant ? 1.4 : 1.06) * (.76 + .61 * rng());
      spray(g, sparse ? 'lime' : 'leaves', p, tilt, a, w, w * (.75 + .56 * rng()), shade * (.76 + .49 * rng()));
    }
  };
  // The two deciduous trees beside the slides have a fine open silhouette.
  // Carry the main axis through the fork, with side shoots leaving the bend.
  // A detached canopy spray is very conspicuous against the sky here.
  const tips = randomStream(seed * 17 + 1);
  function twig(p, a, r, d, rise, depth) {
    const tip = polar(p, a, d, p[2] + rise);
    const b = lerp(p, tip, .52);
    if (depth) {
      b[0] += .182 * jitter() * d; b[1] += .182 * jitter() * d;
      const radial = depth > 2 ? 6 : 4;
      g.rod('bark', p, b, r, radial, r * .77, false);
      g.rod('bark', b, tip, r * .78, radial, r * .51, false);
      const side = rng() < .5 ? -1 : 1;
      twig(tip, a + jitter() * .63, r * .59, d * (.64 + rng() * .32), rise * (.61 + rng() * .27), depth - 1);
      twig(b, a + side * (.58 + rng() * .94), r * .47, d * (.48 + rng() * .52), rise * (.49 + rng() * .44), depth - 1);
      if (depth >= 3) {
        twig(lerp(b, tip, .43), a - side * (.55 + rng() * .85), r * .41, d * (.37 + rng() * .39), rise * .63, depth - 1);
      }
    } else {
      // At the end of a shoot both spurs are only a few millimetres
      // wide. Keep the junction on the straight, tapered final segment.
      g.rod('bark', p, tip, r, 3, r * .43, false);
      const end = polar(b, a + (tips() < .5 ? -1 : 1) * .98, d * (.23 + tips() * .62), b[2] + rise * .64);
      g.rod('bark', b, end, r * .57, 3, .0007, false);
      if (sparse && tips() < .33) spray(g, 'lime', tip, .27, a, .108, .13, .89);
    }
  }
  const wood = randomStream(41 * seed + 7);
  for (let i = 0; i < count; i++) {
    const a = phase + i * 2.39996 + jitter() * .19;
    const origin = lerp(mid, joint, i === 0 ? 1 : (bare ? .397 + .603 * rng() : .49 + .51 * rng()));
    const trunk = polar(origin, a, radius * (.21 + rng() * .26), z + height * ((bare ? .394 : .48) + .117 * rng()));
    const radial = thick * (.36 + rng() * .15);
    let fork;
    if (distant) {
      g.rod('bark', origin, trunk, radial, 7, radial * .67, false);
    } else {
      const bow = (bare ? .59 : .23) * scale * (wood() - .5), sag = .33 * scale * (wood() - .64);
      const low = polar(lerp(origin, trunk, .32), a + 1.1, bow, mix(origin[2], trunk[2], .32) + sag);
      fork = polar(lerp(origin, trunk, .72), a + 1.94, bow * 1.24, mix(origin[2], trunk[2], .72) + sag * .46);
      const rows = frames([origin, low, fork, trunk]);
      g.grid('bark', 7, 3, (u, v, k, j) => ringPoint(rows[j], radial * mix(1.08, .67, v), TAU * u), {
        wrapU: true, uv: (u, v, k, j) => [u * TAU * radial, rows[j].distance],
      });
    }
    if (bare) {
      twig(trunk, a, radial * .69, radius * (.14 + .21 * rng()), height * .149, 4);
      twig(fork, a + jitter() * 1.21, radial * .39, radius * (.18 + .179 * rng()), height * .098, 3);
      if (!sparse) twig(fork, a - 1.14, radial * .42, radius * (.17 + .156 * rng()), height * .052, 3);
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
  const nx = Math.max(4, Math.ceil(width * 3.25));
  const ny = Math.max(4, Math.ceil(length * 3.25));
  const layers = Math.max(3, Math.ceil(height * 4));
  const point = (a, b, v) => {
    const curve = 1 - .085 * Math.abs(a * b) ** 5;
    const jitter = .012 * Math.sin(13 * a + 12 * b + 6 * v);
    const inset = .084 * v ** 7;
    const taper = flare * .5 * (1 - a) * b;
    const px = x + a * (width * .48 * curve + jitter - inset) - taper;
    const py = y + b * (length * .487 * curve + jitter - inset);
    return [px, py, mix(Math.min(cap - .27, terrain(px, py) - .108), cap + jitter - .042, v)];
  };
  // Tall clipped hedges have a deep shaded core below the layer of new
  // growth. Low hedges around the ramp are exposed almost to the ground.
  const light = v => height > 1 ? .52 + .49 * smooth(.57, .97, v) : .93 + .16 * v;
  const shade = (u, v) => (.42 + .38 * v + rng() * .145) * light(v);
  for (const side of [-1, 1]) {
    g.grid('hedge', ny, layers, (u, v) => point(side, side * (2 * u - 1), v), { shade, uv: (u, v) => [u * length, v * height] });
    g.grid('hedge', nx, layers, (u, v) => point(side * (1 - 2 * u), side, v), { shade, uv: (u, v) => [u * width, v * height] });
  }
  g.grid('hedge', nx, ny, (u, v) => point(2 * u - 1, 2 * v - 1, 1), {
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
      p = point(a, Math.sign(b), v); yaw = Math.sign(b) * Math.PI / 2; tilt = -.48 + .72 * rng();
    } else {
      p = point(Math.sign(a), b, v); yaw = a > 0 ? 0 : Math.PI; tilt = -.48 + .72 * rng();
    }
    const leaf = polar(p, yaw, .015 + .025 * rng(), p[2] + rng() * .061);
    const bright = (.26 + 1.27 * rng()) * (p[2] > cap - .21 ? 1.12 : .77 * light(v));
    spray(g, 'shrub', leaf, tilt, yaw + (rng() - .5) * 1.42, .23 + .18 * rng(), .19 + .19 * rng(), bright);
  }
  const r = Math.min(width, length) * .5;
  const dx = Math.max(0, width / 2 - r), dy = Math.max(0, length / 2 - r);
  g.barrier([x - dx, y - dy], [x + dx, y + dy], r + .067);
  if (height > 1) {
    for (const s of [-.916, .916]) g.barrier(point(-.953, s, .35), point(.953, s, .35), .081);
  }
}

// The loosely rounded planting in front of the tall hedges is a second
// layer, just above the chips. Leave both of the tube exits clear.
function lowerShrubs(g) {
  const rng = randomStream(51681);
  for (const [a, b, y] of [[2.33, 3.02, 4.57], [5.29, 6.03, 4.74], [7.13, 8.55, 4.67], [10.83, 13.26, 4.82]]) {
    const count = Math.ceil((b - a) / .47);
    for (let i = 0; i <= count; i++) {
      const x = mix(a, b, i / count), cy = y + rng() * .19 + .21 * smooth(12.3, 12.91, x);
      const z = terrain(x, cy) - .06, r = .261 + rng() * .167, h = r * (1.16 + rng() * .48);
      const point = (angle, f) => polar([x + .115 * f, cy], angle, r * (1 - f * f) ** .34, z + h * f);
      g.grid('hedge', 7, 3, (u, v) => point(TAU * u, v * .99998), {
        wrapU: true, shade: (u, v) => .31 + v * .32, uv: (u, v) => [u * TAU * r, v * h],
      });
      for (let j = 0; j < 27; j++) {
        const angle = TAU * rng(), f = .21 + .79 * rng();
        const p = point(angle, f);
        spray(g, j % 4 ? 'leaves' : 'shrub', p, f * 1.42 - .57, angle,
          .34 + rng() * .215, .32 + rng() * .19, (.29 + rng() * .85) * (.52 + f));
      }
    }
    const edge = x => [x, y - .246 + .19 * smooth(12.21, 13.09, x), .052];
    const start = edge(a - .24), end = edge(b + .26);
    g.beam('concrete', start, end, .114, .144, .83);
    g.barrier([a, y], [b, y], .269);
  }
}

// Sparse short grass along the worn bank. Only the edges need geometry.
// The clipped field and the more distant lawns use the ground maps.
function groundCover(g) {
  const rng = randomStream(81935), signed = () => 2 * rng() - 1;
  const grass = g.data('grass');
  for (const [x, y, w, d, count] of [
    [-6.61, 5.82, .85, 1.18, 117], [-6.31, 7.46, .69, .93, 63],
    [-4.39, 18.69, 1.40, 2.27, 124], [-2.9, 14.82, 1.09, 1.69, 51],
  ]) {
    for (let i = 0; i < count; i++) {
      const cx = x + signed() * w, cy = y + signed() * d;
      const height = .026 + .039 * rng();
      for (let k = 0; k < 5; k++) {
        const bx = cx + signed() * .038, by = cy + signed() * .038, z = terrain(bx, by);
        const a = rng() * TAU, c = Math.cos(a), s = Math.sin(a), r = .005 + .005 * rng();
        const h = height * (.5 + rng() * .67), lean = h * (.3 + rng());
        const start = grass.color.length, n = unit([-s * .37, c * .37, 1]);
        grass.position.push(bx + c * r, by + s * r, z - .025, bx - c * r, by - s * r, z - .025,
          bx + s * lean, by - c * lean, z + h);
        grass.uv.push(bx, by, bx + r, by, bx, by + h);
        for (let j = 0; j < 3; j++) append3(grass.normal, n);
        grass.color.push(.64, .64, 1.04 + .69 * rng());
        grass.index.push(start, start + 1, start + 2);
      }
    }
  }
  // A small number of splinters break the silhouette where loose fill
  // meets the rubber floor. Set one end below grade so no chip floats.
  for (let i = 0; i < 765; i++) {
    let x, y;
    if (i < 225) {
      y = .01 + rng() * 3.66;
      x = 2.89 - .279 * y + signed() * .35;
    } else if (i < 405) {
      x = 4.7 + 5.48 * rng();
      y = -1.91 + .081 * (x - 6.95) ** 2 + signed() * .36;
    } else {
      x = 3.12 + 8.76 * rng();
      y = -.87 + 4.79 * rng();
    }
    const a = rng() * TAU, d = .026 + .064 * rng(), w = .008 + .017 * rng();
    const end = .004 + .011 * rng(), p = (t, r, z) => [
      x + Math.cos(a) * d * t - Math.sin(a) * w * r,
      y + Math.sin(a) * d * t + Math.cos(a) * w * r, z,
    ];
    g.quad(i % 4 ? 'walnut' : 'woodDark', p(0, -.31, -.001), p(1, -.5, end),
      p(.79, .5, end), p(.06, .31, -.001), .78 + rng() * 1.17);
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
  lowerShrubs(g);
  g.part('Playground trees');
  groundCover(g);
  const foreground = [
    [6.49, 4.61, 9.73, 4.22, { bare: true }], [-5.84, 6.07, 8.45, 3.79, { bare: true, sparse: true }],
    [-3.72, -.11, 8.7, 3.59], [-2.65, 13, 9.6, 3.28], [-5.69, 16.22, 7.06, 2.45, { sparse: true }],
    [-11.73, -1.16, 10.84, 4.61], [-15.7, 2.66, 11.8, 5.46], [-18.25, 4.33, 9.24, 3.77],
    [-7.56, -13.06, 8.27, 3.51], [5.03, -14.21, 8.89, 3.15], [11.84, -11.46, 6.16, 2.37, { sparse: true }],
    [15.43, 3.3, 6.52, 2.67, { sparse: true }], [18.69, 1.87, 7.31, 2.64], [11.54, 19.78, 6.38, 3.02],
    [4.75, 27.34, 9.16, 4.04], [-5.42, -21.21, 9.44, 3.47],
    [6.53, -19.72, 8.91, 3.05],
  ];
  foreground.forEach(([x, y, h, r, options], i) => tree(g, x, y, h, r, 8215 * i + 77, options));
  const rng = randomStream(8974);
  for (let side = 0; side < 4; side++) {
    g.part('Tree belt ' + side);
    for (let i = 0; i < 13; i++) {
      const a = -32 + i * 5.28 + rng() * 1.35;
      const b = ([33.45, 37.03, 28.1, 40.4][side]) + rng() * 5.48;
      const x = [a > 10 ? 31.23 + .41 * Math.sin(a) : b, a, -b, a][side], y = [a, b, a, -b][side];
      const gap = side === 0 && a > -27 && a < -7;
      const street = (side === 1 && a > 17.1) || (side === 0 && a > 10);
      const h = (7.92 + rng() * 6.66) * (gap ? .378 : street ? .73 : 1);
      tree(g, x, y, h, (3.67 + rng() * 2.69) * (gap || street ? .723 : 1), 2313 + i * 5971 + side,
        { distant: true, sparse: rng() < .25 });
    }
  }
}
