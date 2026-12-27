import { TAU, add, sub, frames, len, unit, mul, mix, polar, lerp, spline, randomStream } from './mesh.js';
import { plateau, terrain, rampHeight, stairCorner } from './ground.js';

function rail(g, controls, h, struts = false) {
  const total = controls.slice(1).reduce((d, p, i) => d + len(sub(p, controls[i])), 0);
  const n = Math.max(4, Math.round(total / .16));
  const path = spline(controls, n);
  const top = path.map(p => add(p, [0, 0, h]));
  g.tube('frame', top, .028, 8);
  if (struts) g.tube('frame', path.map(p => add(p, [0, 0, .104])), .023, 7);
  for (let i = 0; i <= n; i++) {
    const post = !(i % 8) || i === n;
    if (struts || post) {
      const p = path[i], base = add(p, [0, 0, post ? -.081 : .098]);
      if (!post) g.rod('frame', base, top[i], .012, 6, .012, false, 1.24);
      else {
        g.shaft('frame', base, top[i], .023, 8);
        g.rod('steel', add(p, [0, 0, -.017]), add(p, [0, 0, .029]), .055, 9);
        if (i) g.barrier(path[i - (i % 8 || 8)], p, .041);
      }
    }
  }
}

function retainingWalls(g) {
  g.part('Raised path');
  const path = (x, y, h) => [x, y, rampHeight(y) + h];
  for (let i = 0; i < 23; i++) {
    const y0 = 5.64 + i, y1 = y0 + .993;
    for (const x of [-11.53, -8.03]) {
      if (x > -10 && i >= 16) continue;
      const h = x < -10 ? .44 - .391 * Math.min(1, (y0 - 6) / 19.5) : .38;
      const a = path(x, y0, h - .336), b = path(x, y1, h - .336);
      g.beam('concrete', a, b, .18, .654);
      g.beam('stoneWall', add(a, [0, 0, .339]), add(b, [0, 0, .339]), .191, .046);
      if (i < 19) g.barrier(a, b, .091);
    }
    if (!(i % 2)) {
      const z = rampHeight(y0);
      g.beam('track', [-11.47, y0, z + .004], [-8.09, y0, z + .004], .021, .007, .61);
    }
  }
  const wall = [[-8.04, 5.64, 0]];
  for (let i = 0; i <= 16; i++) {
    const { x, y, radius } = stairCorner;
    const a = Math.PI * (1 + .5 * i / 16);
    wall.push([x + Math.cos(a) * radius, y + Math.sin(a) * radius, 0]);
  }
  wall.push([-5.59, 4.23, 0]);
  // Continuous retaining wall. Short rectangular blocks used to leave
  // radial gaps facing the path, most visible at walking height.
  const rows = frames(wall);
  const profile = [[-.089, -.024], [-.089, .355], [-.084, .378], [-.071, .389],
    [.071, .389], [.084, .378], [.089, .355], [.089, -.024]];
  const corner = (i, offset, z) => add(add(wall[i], mul(rows[i].normal, offset)), [0, 0, z]);
  g.grid('concrete', wall.length - 1, profile.length - 1, (u, v, i, j) => corner(i, ...profile[j]), {
    uv: (u, v, i, j) => [rows[i].distance, [0, .379, .402, .419, .561, .578, .601, .98][j]],
    shade: (u, v, i, j) => [.72, .962, 1, 1.05, 1.05, .81, .71, .56][j],
  });
  for (const i of [0, wall.length - 1]) {
    g.grid('concrete', 1, 3, (u, v, k, j) => {
      const [offset, z] = profile[j];
      return corner(i, mix(offset, -offset, i ? u : 1 - u), z);
    }, { uv: (u, v) => [u * .178, v * .412] });
  }
  for (let i = 1; i < wall.length; i++) {
    if ([5, 12, 17].includes(i)) g.beam('concrete', corner(i, -.084, .388), corner(i, .084, .388), .009, .006, .37);
    g.barrier(wall[i - 1], wall[i], .082);
  }
  // Sloped approach bends behind the tower. The film shows an outer row of
  // closely spaced round rails and intermittent low rails along the deck.
  const inner = [
    [-8.31, 22.41], [-6.14, 22.49], [-4.33, 22.51], [-3.06, 21.93],
    [-2.1, 20.64], [-1.23, 18.98], [-0.38, 17.51], [0.23, 16.24],
    [1.38, 15.09], [3.22, 13.99], [5.05, 13.21], [6.37, 12.77],
    [8.61, 12.02], [10.43, 11.67], [12.21, 10.93], [12.62, 10.54],
  ];
  const outer = [
    [-8.31, 24.76], [-6.24, 24.78], [-4.22, 24.64], [-2.37, 24.25],
    [-0.46, 23.39], [0.59, 22.05], [1.22, 20.57], [2.13, 18.77],
    [2.94, 16.88], [4.21, 15.62], [6.12, 14.68], [8.84, 14.13],
    [11.84, 13.6], [13.43, 12.8], [13.78, 11.82], [13.61, 10.73],
  ];
  const left = spline(inner, 108), right = spline(outer, 108);
  const at = (i, t, lift = .016) => {
    const [x, y] = lerp(left[i], right[i], t);
    return [x, y, terrain(x, y) + lift];
  };
  rail(g, right.filter((p, i) => i % 3 === 0).map(([x, y]) => [x, y, terrain(x, y)]), 1.064, true);
  // Fine, pale expansion joints cross the walk and follow the darker edge.
  for (const side of [0, 1]) {
    const from = side === 0 ? -.031 : .953;
    g.grid('basalt', 108, 2, (u, v, i) => at(i, from + .061 * v), { uv: (u, v) => [u * 29, v * .147] });
    g.grid('terrazzo', 108, 1, (u, v, i) => at(i, (side ? .936 : .045) + .013 * v), { uv: (u, v) => [u * 29, v * .029] });
  }
  for (let i = 6; i < 108; i += 9) {
    for (let j = 0; j < 7; j++) {
      const a = mix(.049, .941, j / 7), b = mix(.049, .941, (j + 1) / 7);
      g.beam('terrazzo', at(i, a, .012), at(i, b, .012), .025, .011);
    }
  }
  rail(g, [[-5.6, 8.28, plateau], [-5.68, 10.11, plateau], [-4.4, 11.3, plateau]], .811);
  rail(g, [[-3.19, 7.91, plateau], [-2.13, 7.9, plateau], [-1.47, 7.9, plateau]], .82);
  rail(g, [[1.01, 7.94, plateau], [2.07, 7.94, plateau], [3.01, 7.94, plateau]], .885, true);
  rail(g, [[5.31, 7.94, plateau], [7.67, 7.94, plateau], [8.55, 7.94, plateau]], .927, true);
  rail(g, [[11.02, 7.92, 1.39], [12.33, 8.61, 1.64], [13.6, 10.63, 1.64]], .955, true);
}

// Shared control line between the entrance to the low arch and the swings.
// Slate margins flank a pale paved strip with occasional cross bands.
function footpath(g) {
  g.part('Swing path');
  const points = [
    [10.95, -7.78], [9.14, -9.36], [8.14, -11.83], [6.81, -15.47], [4.69, -16.94],
    [1.99, -17.56], [-4.17, -17.98], [-11.56, -17.02], [-17.28, -16.43], [-27.27, -16.43],
  ];
  const row = frames(spline(points, 174));
  const at = (i, d, z) => add(add(row[i].p, mul(row[i].normal, d)), [0, 0, z]);
  for (const [a, b, material, shade] of [[-1.22, -.85, 'basalt', 1.19], [-.85, .85, 'pavers', 1.124], [.85, 1.22, 'basalt', 1.19]]) {
    g.grid(material, row.length - 1, 4, (u, v, i) => at(i, mix(a, b, v), .005), {
      uv: (u, v, i) => [row[i].distance, v * (b - a)], shade,
    });
  }
  // Pale strips divide the paving at regular intervals.
  for (let i = 8; i < row.length - 1; i += 3) {
    for (let j = -3; j <= 2; j++) {
      const p = at(i, .24 * (j + .5), .007);
      g.block('stoneWall', p, mul(row[i].tangent, .127), mul(row[i].normal, .226), [0, 0, .003]);
    }
  }
}

function curvedSeat(g, controls, material, thickness = .57, loop = false) {
  const row = frames(spline(controls, loop ? 64 : 32, loop));
  const h = .393, r = thickness / 2;
  const sections = [[-r, -.024], [-r, h - .062], [-r + .014, h - .026], [-r + .04, h],
    [r - .04, h], [r - .014, h - .026], [r, h - .062], [r, -.024]];
  const lengths = [0];
  for (let i = 1; i < sections.length; i++) {
    const [x, z] = sections[i], [u, w] = sections[i - 1];
    lengths.push(lengths.at(-1) + Math.hypot(x - u, z - w));
  }
  g.grid(material, row.length - 1, sections.length - 1, (u, v, i, j) => {
    const { p, normal } = row[i], [d, z] = sections[j];
    return add(add(p, mul(normal, d)), [0, 0, z]);
  }, { wrapU: loop, uv: (u, v, i, j) => [row[i].distance, lengths[j]] });
  if (loop) return;
  for (const sign of [-1, 1]) {
    const { p, normal, tangent } = sign === 1 ? row.at(-1) : row[0];
    const curve = [[r, -.024], [r, h - .062], [r - .014, h - .026], [r - .04, h], [.001, h]];
    g.grid(material, 13, 4, (u, v, i, j) => {
      const [d, z] = curve[j], a = Math.PI * sign * (u - .5);
      const n = add(mul(tangent, sign * Math.cos(a)), mul(normal, Math.sin(a)));
      return add(add(p, mul(n, d)), [0, 0, z]);
    }, { uv: (u, v) => [u * Math.PI * r, v * .59] });
  }
  for (let i = 0; i < row.length - 1; i += 2) g.barrier(row[i].p, row[i + 2].p, r);
}

function picnicTable(g, x, y, angle) {
  const r = .485, z = .712;
  g.shaft('frame', [x, y, -.013], [x, y, z - .026], .069, 12);
  g.rod('graphite', [x, y, z - .059], [x, y, z - .023], .212, 14);
  g.rod('woodDark', [x, y, z - .038], [x, y, z - .015], r, 42);
  // Rectangular slats are clipped to a common circle, with narrow seams.
  const pt = (q, t, h = z) => {
    const u = Math.sqrt(Math.max(.00004, r * r - q * q)) * (2 * t - 1);
    return [x + u * Math.cos(angle) - q * Math.sin(angle), y + u * Math.sin(angle) + q * Math.cos(angle), h];
  };
  for (let i = 0; i < 6; i++) {
    const a = -r + 2 * r * i / 6 + .002, b = -r + 2 * r * (i + 1) / 6 - .002;
    g.grid('walnut', 2, 9, (u, v) => pt(mix(a, b, v), u), {
      uv: (u, v, j, k, p) => [p[0] * Math.cos(angle) + p[1] * Math.sin(angle), v * (b - a) + a],
      shade: .92 + .12 * Math.sin(i * 8.42),
    });
    for (const s of [0, 1]) {
      g.grid('woodDark', 9, 1, (u, v) => pt(mix(a, b, u), s, z - .018 * v));
    }
  }
  g.obstacle([x, y], r);
}

function picnic(g) {
  g.part('Tables and seats');
  const ring = [-3.72, -.11, 0];
  curvedSeat(g, Array.from({ length: 24 }, (_, i) => polar(ring, i * TAU / 24, 1.06)), 'orange', .492, true);
  g.rod('soil', ring, [-3.72, -.11, .332], .847, 36);
  g.obstacle(ring, 1.314);
  curvedSeat(g, [[-8.96, 3.55], [-9.82, 3.15], [-10.94, 2.98], [-12.24, 2.34], [-13.01, 1.61]], 'tile', .74);
  curvedSeat(g, [[-8.32, 7.41], [-8.32, 6.47], [-8.31, 5.96]], 'tile', .427);
  curvedSeat(g, [[13.49, -1.13], [12.95, -2.64], [12.14, -4.41], [11.48, -5.31]], 'tile');
  curvedSeat(g, [[11.48, -5.57], [10.24, -5.49], [9.54, -5.87], [9.11, -6.83], [8.83, -7.78]], 'tile', .475);
  for (const [x, y, a] of [[11.67, -3.74, -.61], [9.81, -4.63, .95], [8.68, -5.54, -.28]]) {
    picnicTable(g, x, y, a);
  }
  for (const [x, y, angle] of [[-20.93, 27.74, 0], [-6.91, -19.8, .03]]) {
    const z = terrain(x, y);
    const at = (u, v, h) => [x + u * Math.cos(angle) - v * Math.sin(angle), y + u * Math.sin(angle) + v * Math.cos(angle), z + h];
    for (const s of [-1, 1]) g.box('iron', at(.79 * s, 0, .155), [.12, .364, .31], angle);
    for (let i = -1; i <= 1; i++) g.box('woodDark', at(0, i * .155, .362), [2.32, .149, .105], angle, 1 + i * .09);
    g.barrier(at(-.964, 0, .38), at(.964, 0, .38), .219);
  }
}
function plaque(g, x, y, a, z = terrain(x, y)) {
  const dir = [Math.cos(a), Math.sin(a), 0], v = [-Math.sin(a), Math.cos(a), .55];
  const p = [x, y, z], origin = add(p, [0, 0, .968]);
  for (const sign of [-1, 1]) {
    const b = add(p, mul(dir, .48 * sign));
    g.box('woodDark', add(b, [0, 0, .482]), [.079, .079, .974], a);
  }
  g.box('woodDark', add(p, [0, 0, .49]), [1.03, .06, .097], a);
  const normal = unit([Math.sin(a) * .55, -Math.cos(a) * .55, 1]);
  g.block('woodDark', origin, mul(dir, 1.13), mul(v, .69), mul(normal, .074));
  // Show the same schematic as the plan dialog on the otherwise unreadable
  // panels, with a red dot at this sign. No invented names or instructions.
  g.block('sign', add(origin, mul(normal, .041)), mul(dir, .992), mul(v, .57), mul(normal, .012));
  const point = (u, t, h = .05) => add(add(add(origin, mul(normal, h)), mul(dir, u * .986)), mul(v, t * .562));
  g.quad('plan', point(-.5, -.5), point(.5, -.5), point(.5, .5), point(-.5, .5), 1, 1, 1);
  g.disk('sign', point(5 * y / 384, -5 * x / 256, .052), normal, .023, 16);
  g.disk('vermilion', point(5 * y / 384, -5 * x / 256, .055), normal, .016, 16);
  for (const side of [-1, 1]) {
    g.block('woodDark', add(add(origin, mul(dir, .531 * side)), mul(normal, .054)),
      mul(dir, .066), mul(v, .74), mul(normal, .078));
    for (const t of [-1, 1]) {
      const pin = add(add(origin, mul(dir, side * .466)), mul(v, .244 * t));
      g.rod('graphite', pin, add(pin, mul(normal, .057)), .012, 6);
    }
  }
  g.barrier(add(p, mul(dir, -.45)), add(p, mul(dir, .45)), .219);
}

function lamps(g) {
  g.part('Garden lights');
  for (const [x, y, z] of [[-4.14, 9.38, 1.65], [13.07, -11.76, 0], [-4.74, 19.66, terrain(-4.74, 19.66)]]) {
    const p = [x, y, z];
    g.shaft('lamp', p, add(p, [0, 0, 4.09]), .072, 11, .052);
    g.disk('lamp', add(p, [0, 0, 4.09]), [0, 0, 1], .052, 11);
    g.rod('lamp', add(p, [0, 0, -.32]), add(p, [0, 0, .064]), .18, 12);
    for (let i = 0; i < 3; i++) {
      const a = TAU * i / 3, tip = polar(p, a, .63, z + 4.47 + .21 * (i % 2));
      const elbow = polar(p, a, .29, z + 4.17);
      g.tube('lamp', [add(p, [0, 0, 3.49]), elbow, tip], .031, 7);
      const bulb = polar(p, a, .517, z + 3.87);
      g.rod('lamp', elbow, bulb, .113, 10, .134);
      g.disk('sign', bulb, unit(sub(bulb, elbow)), .102, 10);
      g.grid('leafLamp', 7, 3, (u, v) => {
        const leaf = polar(tip, a, (u - .5) * .96, tip[2] + u * .4 - .116 * u * u);
        return add(leaf, mul([-Math.sin(a), Math.cos(a), 0], (v - .5) * .49 * (.01 + Math.sin(u * Math.PI))));
      });
    }
    g.obstacle(p, .153);
  }
  for (const [x, y] of [[-21.6, 13.63], [-21.5, 22.98], [-18.26, 3.48], [-11.99, -3.73], [-12.03, -15.1], [4.97, -17.12], [21.1, -17.6]]) {
    const p = [x, y, terrain(x, y)];
    g.rod('frame', p, add(p, [0, 0, 3.61]), .063, 10, .034);
    g.rod('lamp', add(p, [0, 0, 3.58]), add(p, [0, 0, 3.726]), .082, 9, .159);
    g.rod('sign', add(p, [0, 0, 3.71]), add(p, [0, 0, 4.04]), .116, 9, .19);
    g.rod('lamp', add(p, [0, 0, 4.03]), add(p, [0, 0, 4.19]), .23, 9, .029);
    g.obstacle(p, .079);
  }
}
function stones(g) {
  g.part('Boulders');
  const rng = randomStream(6291);
  const rocks = [[-6.64, 8.94], [-7.28, 9.76], [-7.2, 11.11], [-5.89, 12.41], [-2.73, 6.18],
    [-2.72, 5.53], [-2.98, 6.91], [7.01, 4.91], [-5.58, -14.93], [-4.9, -15.01], [10.24, -13.64]];
  // Stone edging protects the trunks between the swings and the boardwalk.
  for (const [x, y] of [[5.03, -14.21], [6.53, -19.72]]) {
    g.rod('soil', [x, y, -.009], [x, y, .014], .831, 20);
    for (let i = 0; i < 7; i++) {
      const p = polar([x, y], i * TAU / 7, .76, .043);
      const size = .152 + rng() * .118;
      g.oval('boulder', p, [size * .97, size, size * .648], 8, 1.09 + .28 * rng());
    }
  }
  for (const [x, y] of rocks) {
    const z = terrain(x, y), r = .335 + .272 * rng();
    const phase = rng() * TAU;
    g.grid('boulder', 10, 6, (u, v) => {
      const a = TAU * u, alpha = (v - .5) * 3.119, b = Math.cos(alpha) ** .61;
      const rr = r * b * (1 + .135 * Math.sin(a * 3 + phase) + .073 * Math.sin(a * 5 + v * 3.1));
      return [x + Math.cos(a) * rr, y + .83 * Math.sin(a) * rr, z + .01 + .57 * r * Math.sin(alpha) + .13 * rr * Math.cos(a + phase)];
    }, { wrapU: true, shade: .76 + .34 * rng() });
    g.obstacle([x, y], r * .91);
  }
}
export function addSite(g) {
  retainingWalls(g);
  picnic(g);
  footpath(g);
  g.part('Interpretive signs');
  for (const p of [[1.86, 14.29, -2.29], [-5.61, 9.89, 2.45], [10.665, -11.08, -2.305], [9.16, -13.625, -2.018], [-20.7, 24.94, -1.3]]) plaque(g, ...p);
  // Small notices by the stone stair are visible but not readable.
  for (const [x, y] of [[-5.77, 4.54]]) {
    const z = terrain(x, y);
    g.rod('iron', [x, y, z - .089], [x, y, z + .873], .019, 8);
    g.box('sign', [x, y, z + .798], [.228, .026, .38], -1.036);
    g.box('yellow', [x, y, z + .806], [.197, .032, .029], -1.036);
    for (const h of [.68, .692, .704, .716, .745, .841, .859, .88, .918]) {
      g.box('concrete', [x, y, z + h], [h > .9 ? .113 : .166, .031, .005], -1.036, .48);
    }
    g.obstacle([x, y], .096);
  }
  lamps(g);
  stones(g);
}
