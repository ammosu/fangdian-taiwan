import { TAU, add, sub, len, unit, mul, lerp, mix, polar, randomStream, smooth, spline } from './mesh.js';
import { boardwalkHeight, deckHeight, deck, lower, upper } from './boardwalk.js';

const up = [0, 0, 1];
export const canopy = [
  [.57, -4.86, 4.47], [1.29, -10.36, 4.02],
  [-3.97, -8.37, 4.52], [-4.81, -3.11, 3.87],
];

function boardwalk(g) {
  g.part('Boardwalk');
  const rand = randomStream(715), grain = randomStream(8473);
  const rim = deck.path, count = rim.length - 1, p = [...deck.center, 0];
  // The wood rises over a concrete edge on both ends and returns almost to
  // grade on the approaches. Each board follows the perimeter individually.
  const position = (outer, t, offset = 0) => {
    const [x, y] = lerp(p, outer, t);
    return [x, y, deckHeight(x, y) + offset];
  };
  g.grid('concrete', count, 2, (u, v, i) => {
    const q = position(rim[i], .997);
    q[2] = mix(-.014, q[2] - .038, v);
    return q;
  }, { wrapU: true, uv: (u, v) => [u * 42, v * .41] });
  g.grid('woodDark', count, 8, (u, v, i) => position(rim[i], 1 - v * .997, -.017), { wrapU: true });
  for (let i = 0; i < count; i++) {
    const a = rim[i], b = lerp(a, rim[i + 1], .967);
    const w = len(sub(a, b)), d = len(sub(a, p)), du = grain() * 2.6, dv = grain() * .98;
    g.grid('boards', 9, 1, (u, v, j, k) => position(k ? b : a, .002 + .998 * u), {
      shade: .81 + .31 * rand(), uv: (u, v) => [du + u * d, dv + v * w],
    });
    const mark = deckHeight(a[0], a[1]) > .216;
    const material = mark ? (i % 4 < 2 ? 'rubber' : 'stripe') : 'woodDark';
    g.quad(material, position(a, 1, -.054), position(b, 1, -.054), position(b, 1), position(a, 1));
    if (mark) {
      // Fold the marker onto the top of the plank as seen from the deck.
      const top = (q, u) => lerp(position(q, 1, .002), position(q, 8 / 9, .002), u * .64 / d);
      g.quad(material, top(a, 1), top(a, 0), top(b, 0), top(b, 1));
    }
  }
}

// Two membranes share the long diagonal between posts 0 and 2. The edges
// bow inward slightly and the panels have different sags and fixing heights.
function sail(g, posts, drop, offset) {
  const center = mul(add(posts[0], add(posts[1], posts[2])), 1 / 3);
  const [a, b, c] = posts.map(point => {
    const p = add(point, [0, 0, offset]), n = unit(sub(center, p));
    const q = add(p, mul(n, .232));
    g.rod('steel', p, q, .011, 7);
    g.rod('steel', lerp(p, q, .49), lerp(p, q, .814), .022, 7);
    g.hoop('steel', q, up, .039, .008, 10, 5);
    return q;
  });
  const surface = (s, t) => {
    const u = 1 - t, v = (1 - s) * t, w = s * t;
    const p = lerp(a, lerp(b, c, s), t);
    const pull = u * v + v * w + u * w;
    p[0] += (center[0] - p[0]) * .235 * pull;
    p[1] += (center[1] - p[1]) * .235 * pull;
    p[2] -= drop * pull + 3.9 * u * v * w;
    return p;
  };
  g.grid('canvas', 22, 24, (s, t) => surface(s, .001 + .999 * t), {
    uv: (u, v, i, j, p) => p.slice(0, 2),
  });
  for (const t of [0, .25, .5, .75, 1]) {
    g.tube('hem', Array.from({ length: 21 }, (_, j) => surface(t, j / 20)), t === 0 || t === 1 ? .016 : .006, 6);
  }
  g.tube('hem', Array.from({ length: 21 }, (_, i) => surface(i / 20, 1)), .016, 6);
}

function shade(g) {
  g.part('Shade sails');
  for (const p of canopy) {
    const floor = boardwalkHeight(p[0], p[1]);
    g.shaft('frame', [p[0], p[1], floor - .087], p, .087, 14, .079, 1.14);
    g.rod('steel', p, add(p, [0, 0, .041]), .078, 12);
    for (const k of [0, -.119]) g.hoop('steel', add(p, [0, 0, k]), up, .091, .011, 12, 5);
    g.obstacle(p, .093);
  }
  sail(g, [canopy[3], canopy[0], canopy[2]], .86, -.02);
  sail(g, [canopy[1], canopy[2], canopy[0]], 1.34, -.126);
}

function sandCone(g, x, y, r, height) {
  const base = .377;
  const radius = t => r * (1 - .271 * t - .139 * smooth(.175, .621, t) - .08 * smooth(.637, .972, t));
  // Inlay the narrow coloured rings in a single, curved profile. Exact
  // shared boundaries keep the bands from disappearing at grazing angles.
  const levels = [0, .213, .229, .568, .584, .864, .88, 1];
  const at = (k, u) => {
    if (!k || k === levels.length - 1) return levels[k];
    const ring = Math.floor((k - 1) / 2);
    return levels[k] + .039 * Math.sin(u * TAU + ring * .87);
  };
  for (let k = 0; k < levels.length - 1; k++) {
    const band = k % 2, t = (u, v) => mix(at(k, u), at(k + 1, u), v);
    g.grid(band ? 'mosaic' : 'ochre', 48, band ? 1 : 5, (u, v) =>
      polar([x, y], u * TAU, radius(t(u, v)), mix(base, height, t(u, v))), {
      wrapU: true,
      uv: (u, v) => [u * TAU * r, band ? .026 * v : t(u, v) * (height - base)],
      normal: (u, v) => {
        const f = t(u, v), dz = (radius(f - .001) - radius(f + .001)) / (.002 * (height - base));
        return unit([Math.cos(u * TAU), Math.sin(u * TAU), dz]);
      },
      shade: (u, v) => .82 + .21 * smooth(0, .21, t(u, v)),
    });
  }
  g.disk('ochre', [x, y, height], up, radius(1), 48);
  g.disk('sand', [x, y, height + .002], up, r * .46, 48);
  g.hoop('ochre', [x, y, height], up, r * .481, .024, 40, 6);
  g.obstacle([x, y], r * .937);
}

function sandSurface(g, { center, path }, h) {
  const mesh = g.data('sand');
  const radius = (x, y, cx, cy, w, d) => ((x - cx) / w) ** 2 + ((y - cy) / d) ** 2;
  const pit = (x, y) => Math.exp(-radius(x, y, 2.18, -6.37, .69, .52))
    + Math.exp(-radius(x, y, -4.3, -5.65, .66, .54));
  // Low ridges and shallow, darker depressions fade out at the rim.
  const relief = (x, y) => {
    const z = .013 * Math.sin(3.1 * x) * Math.cos(4.2 * y)
      + .009 * Math.sin(7 * x + 5 * y) + .007 * Math.sin(12.2 * x - 8.7 * y)
      + .036 * Math.exp(-radius(x, y, 1.61, -6.9, .57, .73)) - .044 * pit(x, y);
    // Leave at least 10 mm of sand over the deck at its highest point.
    return z < -.019 ? -.019 + .014 * Math.tanh((z + .019) / .014) : z;
  };
  function sample(i, t) {
    const [x, y] = lerp(path[i], center, t), fade = smooth(0, .16, t);
    const z = h + relief(x, y) * fade;
    const dx = relief(x - .025, y) - relief(x + .025, y);
    const dy = relief(x, y - .025) - relief(x, y + .025);
    const wet = .129 * Math.sin(2.6 * x - y) * Math.cos(3.1 * y) + .066 * Math.cos(7 * y + x);
    mesh.position.push(x, y, z);
    mesh.normal.push(...unit([fade * dx, fade * dy, .05]));
    mesh.uv.push(x, y);
    mesh.color.push(1 + wet - .44 * pit(x, y) - .11 * (1 - fade));
    return mesh.color.length - 1;
  }
  // Keep all 144 samples around the curved rim. Halve the ring density as
  // its circumference shrinks. A single vertex closes the central fan.
  const n = path.length - 1, faces = mesh.index;
  let outer;
  for (let j = 0; j < 28; j++) {
    const step = j < 9 ? 1 : j < 19 ? 2 : j < 24 ? 4 : 8;
    const row = Array.from({ length: n / step }, (_, i) => sample(i * step, j / 28));
    row.push(row[0]);
    if (outer) {
      const shrink = row.length !== outer.length;
      for (let i = 0; i < row.length - 1; i++) {
        const k = shrink ? 2 * i : i;
        const a = outer[k], b = outer[k + 1], u = row[i], v = row[i + 1];
        faces.push(a, b, u, b, v, u);
        if (shrink) faces.push(b, outer[k + 2], v);
      }
    }
    outer = row;
  }
  const tip = sample(0, 1);
  for (let i = 0; i < outer.length - 1; i++) faces.push(outer[i], outer[i + 1], tip);
}

function sandBed(g, shape, h) {
  const rim = shape.path, n = rim.length - 1;
  sandSurface(g, shape, h);
  g.grid('rim', n, 3, (u, v, i) => [rim[i][0], rim[i][1], mix(.009, h + .024, v)],
    { wrapU: true, uv: (u, v) => [u * 24, v * h] });
  const edge = rim.map(([x, y]) => [x, y, h + .018]);
  g.tube('rim', edge, shape === upper ? .046 : .026, 7);
  if (shape === upper) {
    for (let i = 0; i < n; i += 4) g.barrier(edge[i], edge[i + 4], .037);
  }
}

function sandPit(g) {
  g.part('Sand beds');
  sandBed(g, lower, .421);
  sandBed(g, upper, .715);
  g.part('Sand mounds');
  sandCone(g, -1.41, -6.95, 1.468, 1.679);
  sandCone(g, -2.12, -9.41, 1.063, 1.493);
  g.beam('rim', [-1.49, -7.22, 1.101], [-2.15, -9.12, 1.049], .217, .084);
  // Red seating edge facing the lower deck.
  const bench = spline([[-1.65, -5.01, .731], [-2.06, -4.31, .731], [-2.62, -3.71, .731], [-3.12, -3.31, .731]], 8);
  for (let i = 1; i < bench.length; i++) {
    g.beam('vermilion', bench[i - 1], bench[i], .384, .089);
  }
}

function wash(g) {
  g.part('Mosaic wash wall');
  const p = (s, d, z) => [-9.67 - .32 * s + d * .948, -9.58 + .948 * s + d * .32, z];
  const wave = s => 1.28 + .172 * Math.sin(2.92 * s - .23) + .137 * Math.sin(1.38 * s + .34);
  const point = (t, d, h) => p(t, d + .124 * Math.sin(t * 1.78), mix(.116, wave(t), h));
  for (const side of [-1, 1]) {
    g.grid('porcelain', 54, 6, (u, v) => point(side * (u - .5) * 4.78, .115 * side, v),
      { uv: (u, v, i, j, p) => [u * 4.78, p[2]] });
    const t = side * 2.39;
    g.quad('porcelain', point(t, -.115, 0), point(t, .115, 0), point(t, .115, 1), point(t, -.115, 1));
  }
  g.grid('rim', 54, 4, (u, v) => point((u - .5) * 4.78, (.5 - v) * .23, 1),
    { uv: (u, v) => [u * 4.78, v * .23] });
  g.box('tile', p(0, .536, .061), [1.73, 4.97, .129], .326);
  g.box('paving', p(0, .63, .137), [1.35, 4.73, .033], .326);
  for (const s of [-1.53, -.44, .72, 1.64]) {
    const base = point(s, .086, .471);
    const tip = add(base, [.22, .076, 0]);
    g.rod('steel', base, tip, .026, 9);
    g.rod('steel', tip, add(tip, [0, 0, -.082]), .03, 9);
    g.disk('graphite', p(s, .82, .157), up, .088, 10);
  }
  g.barrier(p(-2.35, 0, 0), p(2.35, 0, 0), .244);
}

export function addSand(g) {
  boardwalk(g);
  sandPit(g);
  shade(g);
  wash(g);
}
