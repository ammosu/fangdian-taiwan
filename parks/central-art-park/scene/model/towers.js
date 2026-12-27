import { TAU, add, mul, unit, cross, polar, lerp, mix, smooth, spline, frames, ringPoint } from './mesh.js';

export const towers = [
  { name: 'A', x: 4.38, y: 10.78, floor: 4.50, top: 8.60, base: 1.65, angle: -.035, length: 6.91 },
  { name: 'B', x: 10.25, y: 8.63, floor: 3.39, top: 7.43, base: 2.50, angle: -.047, length: 5.75 },
];
const up = [0, 0, 1];

// Folded sheet either side of the slide mouth. The cut-out must continue all
// the way through the chimney, including the upper edge of the lower panel.
function aperture(g, tower) {
  const { x, y, angle, floor } = tower;
  const across = [Math.cos(angle), Math.sin(angle), 0];
  const front = [Math.sin(angle), -Math.cos(angle), 0];
  const origin = [x, y, floor + .46];
  const at = (u, v, d = .9) => add(add(origin, mul(across, u)), add([0, 0, v], mul(front, d)));
  const rim = (a, t) => {
    const c = Math.cos(a), s = Math.sin(a);
    const r = mix(1 / Math.max(Math.abs(c) / .56, Math.abs(s) / .489), .423, t);
    return at(c * r, s * r);
  };
  g.grid('frame', 72, 3, (u, v) => rim(u * TAU, v), { wrapU: true });
  g.hoop('steel', at(0, 0, .921), front, .449, .03, 36, 7);
  for (const side of [-1, 1]) {
    g.quad('iron', at(.56 * side, -.488), at(.66 * side, -.488, .65),
      at(.618 * side, .49, .618), at(.56 * side, .49));
    const post = at(.553 * side, -.474);
    g.rod('frame', post, add(post, [0, 0, 1.065]), .033, 8);
    for (let i = 0; i < 6; i++) {
      const p = at(side * .521, -.428 + .172 * i, .898);
      g.rod('steel', p, add(p, mul(front, .029)), .017, 6);
    }
  }
  g.rod('rope', at(-.569, .492), at(.569, .492), .035, 9);
}

function chimney(g, tower) {
  const { name, x, y, floor, top, base, angle } = tower;
  g.part('Chimney ' + name);
  const center = [x, y, floor];
  const span = top - floor, radius = n => .965 - .091 * n;
  const edge = (a, n, offset = 0) => polar(center, a, radius(n) + offset, floor + span * n / 5);
  const phase = Math.PI * .25 + angle;
  g.rod('iron', [x, y, floor - .094], center, .95, 36);
  g.disk('rubber', [x, y, floor + .005], up, .90, 32);
  for (let i = -4; i <= 4; i++) {
    const half = Math.sqrt(.91 ** 2 - (.18 * i) ** 2);
    g.box('iron', [x + i * .18, y, floor - .098], [.052, half * 2, .061], angle);
  }
  for (let n = 0; n <= 5; n++) {
    const z = floor + n * span / 5;
    if (n !== 1) g.hoop('frame', [x, y, z], up, radius(n), n ? .061 : .079, 36, 8);
    if (n === 5) break;
    for (let k = 0; k < 4; k++) {
      const a = phase + k * Math.PI / 2;
      const cage = k === 1 || (k === 3 && name === 'A');
      if (n < 2 && (cage || k === 2 && n === 0)) continue;
      const opening = n === 1 && (k === 0 || k === 2);
      const start = k === 2 && n === 1 ? 1.15 : n;
      if (n === 1 && k !== 2) {
        g.tube('frame', Array.from({ length: 15 }, (_, i) => edge(a + i * Math.PI / 28, 1)), .061);
      }
      const panel = (u, v) => edge(a + Math.PI * .5 * u, mix(start, n + 1, v), -.02);
      g.grid(opening ? 'net' : 'screen', 14, 4, panel, {
        uv: (u, v) => [u * radius(n) * Math.PI / 2, v * span / 5],
      });
      if (opening) {
        for (const v of [.01, .99]) {
          g.tube('rope', Array.from({ length: 11 }, (_, i) => panel(i / 10, v)), .037);
        }
        for (const u of [.055, .951]) g.rod('rope', panel(u, 0), panel(u, 1), .041, 7);
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const a = phase + k * Math.PI / 2;
    g.shaft('frame', edge(a, 0), edge(a, 5), .088, 12, .072);
    const p = polar(center, a, name === 'A' ? 1.92 : 1.32, base - .09);
    const foot = polar(center, a, 1, floor);
    g.shaft('frame', p, foot, .106, 12, .086);
    g.rod('steel', p, add(p, [0, 0, .14]), .154, 16);
    g.barrier(p, lerp(p, foot, .6), .12);
    for (let n = 0; n <= 5; n++) {
      const h = edge(a, n), out = [Math.cos(a), Math.sin(a), 0];
      g.rod('steel', add(h, mul(out, .068)), add(h, mul(out, .098)), .024, 6);
    }
  }
  aperture(g, tower);
  g.rod('iron', [x, y, top - .035], [x, y, top + .045], .58, 36);
  g.hoop('steel', [x, y, top + .035], up, .575, .023, 32);
  g.rod('frame', [x, y, top - .274], [x, y, top - .041], .17, 12, .128);
  if (name === 'B') {
    // Two stacked finishes on the lower chimney's sloped pedestal.
    g.rod('concrete', [x, y, .78], [x, y, base], 1.89, 40, 1.396);
    g.rod('turf', [x, y, base - .055], [x, y, floor - .084], 1.42, 40, 1.11);
    g.obstacle(center, 1.652);
  }
}

// A constant-radius turn keeps the inside of the cage from folding into
// itself. Ease the climb into the upper run and the chimney floor.
function cagePath() {
  const turn = .856, x = .84, y = 10.71 + turn;
  const path = [
    [2.029, y + turn, 2.274], [1.763, y + turn, 2.278],
    [1.418, y + turn, 2.325], [1.08, y + turn, 2.427],
  ];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, a = Math.PI * (.5 + t);
    const h = 2.569 + 2.202 * t - 1.141 * t * t + .165 * t ** 3;
    path.push([x + turn * Math.cos(a), y + turn * Math.sin(a), h]);
  }
  for (let i = 1; i <= 24; i++) {
    const t = i / 24;
    path.push([x + 2.81 * t, 10.71 + .07 * t * t, 3.795 + .429 * t + 2.847 * t * t - 2.041 * t ** 3]);
  }
  return path;
}

function passage(g, name, controls, sections, radius) {
  g.part(name);
  const path = spline(controls, sections), row = frames(path);
  for (const f of row) {
    f.normal = unit(cross(up, f.tangent));
    f.up = unit(cross(f.tangent, f.normal));
  }
  const L = row.at(-1).distance;
  // Dark ribs stand out from the finer, open mesh. An inner run of transverse
  // steps is visible through the side, particularly at the bend.
  g.grid('net', 20, sections, (u, v, i, j) => ringPoint(row[j], radius, u * TAU), {
    wrapU: true, uv: (u, v, i, j) => [u * TAU * radius, row[j].distance],
  });
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    g.tube('rope', row.map(f => ringPoint(f, radius + .005, a)), i % 3 ? .012 : .035, 6);
  }
  const rings = Math.round(L / .291);
  for (let i = 0; i <= rings; i++) {
    const f = row[Math.round(i * sections / rings)];
    g.hoop('rope', f.p, f.tangent, radius + .017, i % 4 ? .021 : .035, 18, 6);
    const a = ringPoint(f, radius, -2.27), b = ringPoint(f, radius, -.87);
    g.rod('iron', a, b, .039, 7, .039, false);
  }
  return row;
}

function slide(g, tower) {
  const { x, y, floor, angle, name, length: d } = tower;
  g.part('Tube slide ' + name);
  const r = .419, drop = floor + .46;
  const local = (d, h, side = 0) => [
    x + d * Math.sin(angle) + side * Math.cos(angle),
    y - d * Math.cos(angle) + side * Math.sin(angle), h,
  ];
  const path = spline([
    local(.76, drop), local(1.18, drop - .03), local(1.76, drop - .24),
    local(d - 1.36, 1.49), local(d - .68, 1.01), local(d - .25, .874), local(d, .818),
  ], 44);
  const row = frames(path, [Math.cos(angle), Math.sin(angle), 0]);
  g.grid('slide', 32, row.length - 1, (u, v, i, j) => ringPoint(row[j], r, TAU * u),
    { wrapU: true, uv: (u, v, i, j) => [u * r * TAU, row[j].distance] });
  // Dark lining at the mouth gives the enclosed tube its real depth.
  g.grid('inside', 28, row.length - 1, (u, v, i, j) => ringPoint(row[j], r - .012, -TAU * u), {
    wrapU: true, shade: (u, v) => .058 + .77 * v ** 14,
  });
  for (const j of [2, 5, 8, 15, 22, 30, 38]) {
    const f = row[j];
    g.hoop('steel', f.p, f.tangent, r + .004, j < 10 ? .017 : .012, 32, 6);
    const pins = j < 10 ? 6 : 4;
    for (let k = 0; k < pins; k++) {
      const a = k * TAU / pins + Math.PI / 6;
      const pin = ringPoint(f, r + .025, a);
      g.rod('steel', add(pin, mul(f.tangent, -.052)), add(pin, mul(f.tangent, .052)), .024, 7);
    }
  }
  // Continuous transition from a round pipe to a shallow U-shaped run-out.
  // Carry the rolled edge around the front return in the local slide frame.
  const run = 2.34, bend = .064;
  const lip = (u, t, offset = 0) => {
    const open = smooth(0, .315, t), flat = smooth(.083, .786, t);
    const a = (u - .5) * Math.PI * (2 - open);
    const side = mix(r * Math.sin(a), (u - .5) * .98, flat);
    const z = mix(.818 - r * Math.cos(a), .319 + .047 * (2 * u - 1) ** 6, flat) - .024 * t;
    const rim = ringPoint(row.at(-1), r, a - Math.PI / 2);
    const flatRim = local(d, .818 - r * Math.cos(a), r * Math.sin(a));
    const correction = mul(rim.map((v, i) => v - flatRim[i]), 1 - smooth(0, .2, t));
    return add(local(d + t * (run - bend), z + offset, side), correction);
  };
  const apron = (u, j) => {
    if (j <= 32) return lip(u, j / 32);
    const a = Math.min(1, (j - 32) / 4) * Math.PI / 2;
    const z = lip(u, 1)[2] - bend * (1 - Math.cos(a));
    return local(d + run + bend * (Math.sin(a) - 1), z * Math.min(1, (39 - j) / 3), (u - .5) * .98);
  };
  g.grid('runout', 32, 39, (u, v, i, j) => apron(1 - u, j), {
    uv: (u, v, i, j) => [.02 + .96 * u, j <= 32 ? .05 + .77 * j / 32 : j <= 36 ? .82 + .009 * (j - 32) : .856 + .04 * (j - 36)],
    shade: (u, t) => (.21 + .81 * smooth(.004, .36, t)) * (.77 + .26 * smooth(.084, .251, Math.abs(u - .5))),
  });
  for (const u of [0, 1]) g.tube('steel', Array.from({ length: 40 }, (_, j) => apron(u, j)), .013, 7);
  g.beam('concrete', local(d + run - .034, .007, -.478), local(d + run - .034, .007, .478), .144, .036, .79);
  // A transverse saddle joins the two central supports. The short braces
  // meet the fold at the end rather than protruding through the top sheet.
  const saddle = i => lip(i / 32, 17 / 32, -.024);
  g.tube('steel', Array.from({ length: 23 }, (_, i) => saddle(i + 5)), .014, 6);
  for (const i of [5, 27]) {
    const p = saddle(i), base = [p[0], p[1], -.012];
    g.rod('steel', base, p, .018, 8);
    g.rod('steel', base, add(base, [0, 0, .052]), .034, 10);
    const u = i / 32;
    g.rod('steel', local(d + 2.067, -.014, (u - .5) * .91), lip(u, .993, -.012), .017, 8);
  }
  g.rod('steel', saddle(16), add(saddle(16), [0, 0, .023]), .054, 10);
  // Each upright is linked to the pipe by a pair of shallow crescent plates.
  for (const j of [11, 25, 42]) {
    const f = row[j], h = f.p[2];
    const across = [Math.cos(angle), Math.sin(angle), 0];
    const front = [Math.sin(angle), -Math.cos(angle), 0];
    const stretch = 1 / Math.hypot(f.tangent[0], f.tangent[1]);
    g.grid('steel', 32, 1, (u, v) => add(ringPoint(f, r + .011, TAU * u), mul(f.tangent, (v - .5) * .124)), {
      wrapU: true, shade: .82,
    });
    for (const side of [-1, 1]) {
      const p = add(f.p, mul(across, .509 * side));
      const top = [p[0], p[1], h + (j === 42 ? 1.303 : .906)];
      const foot = [p[0], p[1], j === 42 ? .083 : -.018];
      g.shaft('copper', foot, top, .049, 12);
      g.rod('iron', top, add(top, [0, 0, .061]), .052, 10);
      if (j === 42) {
        g.rod('steel', [p[0], p[1], -.009], foot, .034, 10);
        g.rod('steel', foot, add(foot, [0, 0, .03]), .053, 12);
      }
      for (const k of [-1, 1]) {
        const point = (u, t, depth = .079) => {
          const a = u * TAU, b = Math.PI / 4 + t * .562 * Math.cos(a);
          const r = .54 + t * .112 * Math.sin(a);
          const x = side * r * Math.cos(b), z = k * r * Math.sin(b) * stretch;
          return add(add(add(f.p, mul(across, x)), [0, 0, z]), mul(front, depth));
        };
        g.grid('clamp', 18, 1, (u, v) => point(u, 1, .041 + .038 * v), { wrapU: true });
        for (const depth of [.041, .079]) {
          const reverse = side * k * (depth > .05 ? 1 : -1) < 0;
          g.grid('clamp', 18, 2, (u, v) => point(reverse ? 1 - u : u, .001 + .999 * v, depth), {
            wrapU: true,
          });
        }
        for (const u of [0, .5]) {
          const bolt = point(u, .81);
          g.rod('iron', bolt, add(bolt, mul(front, .013)), .018, 6);
        }
      }
    }
    for (const k of [-1, 1]) {
      const center = add(f.p, [0, 0, k * .494 * stretch]);
      g.rod('copper', add(center, mul(across, -.511)), add(center, mul(across, .511)), .045, 10);
    }
  }
  g.barrier(local(1.55, 0), local(d + run - .36, 0), .585);
}

export function addTowers(g) {
  for (const t of towers) { chimney(g, t); slide(g, t); }
  const entry = passage(g, 'Climbing cage', cagePath(), 60, .594);
  const lip = entry[0];
  const step = ringPoint(lip, .57, -Math.PI / 2);
  const foot = [step[0] + .083, step[1], 1.719];
  g.box('rubber', foot, [.473, .756, .157]);
  g.hoop('rope', lip.p, lip.tangent, .615, .052, 24, 7);
  for (const side of [-1, 1]) {
    const a = ringPoint(lip, .628, side < 0 ? .08 : Math.PI - .08);
    const b = add(a, [.439, 0, -.006]);
    const c = add(b, [.154, 0, -.156]);
    const d = [c[0], c[1], 1.607];
    g.tube('frame', spline([a, b, c, d], 14), .033, 7);
    g.barrier(a, d, .077);
  }
  g.obstacle(foot, .413);
  passage(g, 'Suspended bridge', [
    [5.07, 10.73, 5.03], [6.05, 10.46, 4.79], [7.45, 9.91, 4.22],
    [8.31, 9.42, 4.091], [9.58, 8.91, 4.046],
  ], 42, .616);
  g.part('Cage supports');
  for (const [x, y, z] of [[.867, 10.71, 3.795], [6.65, 10.24, 4.44], [8.56, 9.32, 4.076]]) {
    for (const sign of [-1, 1]) {
      const foot = [x, y + sign * .78, 1.54];
      g.rod('frame', foot, [x, y + sign * .47, z - .26], .063);
      g.obstacle(foot, .18);
    }
  }
  for (let i = 0; i < 36; i += 4) g.barrier(entry[i].p, entry[i + 4].p, .602);
}
