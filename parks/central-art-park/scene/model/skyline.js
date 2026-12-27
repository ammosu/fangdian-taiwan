import { TAU, add, polar, randomStream } from './mesh.js';
import { spray } from './trees.js';

// Context only. Distances and façades outside the playground are simplified.
// No storefront names, billboard images, people, vehicles or plates.
function building(g, x, y, w, d, stories, orientation, style, rng) {
  const pitch = 2.98, h = 3.9 + pitch * stories;
  const c = Math.cos(orientation), s = Math.sin(orientation);
  const at = (u, v, z) => [x + c * u - s * v, y + s * u + c * v, z];
  const wall = ['facade', 'brick', 'warmWall', 'facade'][style], light = .76 + .34 * rng();
  const glass = ['blueGlass', 'window', 'window', 'seaGlass'][style];
  g.box(wall, at(0, 0, h / 2 - .08), [w, d, h + .16], orientation, light);
  g.box('slate', at(0, 0, h + .07), [w + .33, d + .33, .14], orientation, .74);
  g.box(wall, at(-w * .17, d * .18, h + .97), [w * .37, d * .35, 1.92], orientation, light * .92);
  if (style === 1) {
    const tank = z => at(.32 * w, -.18 * d, z);
    g.rod(wall, tank(h), tank(h + 1.56), 1.08, 10);
    g.rod('slate', tank(h + 1.56), tank(h + 2.25), 1.25, 10, .28);
  }
  if (style === 2) {
    // Retain the recessed, warm panels without copying any advertising.
    for (let j = 0; j < 3; j++) {
      const row = (j + .5) * .246 * h + .091 * h, edge = -d / 2 - .128;
      g.box('plaster', at(0, edge, row), [w * .915, .21, h * .243], orientation, .91);
      for (let i = 0; i < 4; i++) {
        const px = (i - 1.5) * .22 * w;
        g.box(i === 1 ? 'brick' : 'warmWall', at(px, edge - .17, row),
          [w * .215, .16, h * .232], orientation, .78 + .37 * rng());
      }
    }
  }
  for (const k of [-1, 1]) {
    for (let i = 0; i < stories; i++) {
      const z = 3.43 + i * pitch, edge = k * (d / 2 + .058);
      const count = style === 1 ? Math.floor(w / 2.55) : 1;
      const height = style === 3 ? 2.66 : style === 1 ? 1.54 : 1.77;
      // Vary the row of the glazing sheet per storey. Order all four
      // sides consistently even for single-sided material importers.
      g.grid(glass, 1, 1, (u, v) => at(k * (w / 2 + .061), k * (u - .5) * d * .867, z + v * height), {
        uv: (u, v) => [u * Math.round(d * .54), v + i], shade: .84 + .32 * rng(),
      });
      if (style === 2 && k < 0) continue;
      for (let j = 0; j < count; j++) {
        const center = ((j + .5) / count - .5) * w, span = w / count - .61;
        const panes = Math.max(1, Math.round(span / 1.52));
        g.grid(glass, 1, 1, (u, v) => at(center - k * (u - .5) * span, edge, z + v * height), {
          uv: (u, v) => [u * panes + j + i % 3, v + i], shade: .81 + .44 * rng(),
        });
        if (style === 1 && rng() < .56) {
          g.box('plaster', at(center - .22 * span, edge + .21 * k, z - .23), [.87, .49, .41], orientation);
        }
      }
      g.box(wall, at(0, edge, z - .11), [w, .37, .19], orientation, light * 1.07);
    }
    if (style === 3) {
      for (let i = 0; i <= 4; i++) {
        g.box(wall, at(w * (i / 4 - .5), k * (d / 2 + .148), h * .5), [.56, .28, h], orientation, .93);
      }
    }
  }
}

function warehouses(g) {
  for (let i = 0; i < 3; i++) {
    const x = 36.92, y = 32.64 - i * 8.29, front = x - 3.77;
    g.box('facade', [x, y, 1.88], [7.54, 8.22, 3.76], 0, .86);
    for (const side of [-1, 1]) {
      const eave = y + 4.13 * side;
      g.beam('slate', [x, y, 5.92], [x, eave, 3.74], 8.46, .173, .69);
      for (const end of [-1, 1]) {
        const face = x + 3.77 * end;
        g.quad('facade', [face, y, 3.75], [face, eave, 3.75],
          [face, eave, 3.76], [face, y, 5.91], .85);
      }
      g.beam('slate', [front - .47, y, 5.91], [front - .47, eave, 3.74], .12, .204, .61);
      g.box('slate', [front - .14, y + 3.81 * side, 1.93], [.29, .22, 3.86], 0, .76);
      g.grid('window', 1, 1, (u, v) => [front - .055, y + 2.83 * side + (.5 - u) * 1.4, 1.19 + v * 1.51], {
        uv: (u, v) => [u + i, v + 1], shade: .68,
      });
    }
    g.rod('concrete', [front - .1, y, 4.06], [front - .27, y, 4.06], .75, 16);
    g.disk('slate', [front - .28, y, 4.06], [-1, 0, 0], .618, 16, .53);
    for (let j = -2; j <= 2; j++) {
      g.box('plaster', [front - .302, y, 4.06 + j * .19], [.063, 1.26 - .152 * Math.abs(j), .05], 0, .69);
    }
    g.box('slate', [front - .07, y, 1.49], [.17, 3.83, 2.98], 0, .62);
    g.box('slate', [front - .41, y, 3.11], [.96, 4.18, .12], 0, .72);
    g.box('concrete', [front - .17, y, 1.47], [.089, .087, 2.94], 0, .82);
  }
}

// A handful of points define a low, uneven strip instead of one long
// ruler-straight box across the horizon. Its top and flanks share normals.
function border(g, edge, start, end, vertical, height = .94) {
  const profile = [[-1, -.15], [-.984, .57], [-.83, .93], [0, 1], [.83, .92], [.99, .57], [1, -.15]];
  g.grid('hedge', Math.ceil((end - start) * 1.25), 6, (u, v, i, j) => {
    const t = start + u * (end - start), [offset, h] = profile[j];
    const w = offset * (.59 + .056 * Math.cos(3.67 * t)) + .065 * Math.sin(t * 1.78);
    const z = h * height * (.94 + .11 * Math.sin(t * .79) + .092 * Math.cos(t * 3.14));
    return vertical ? [edge - w, t, z] : [t, edge + w, z];
  }, {
    shade: (u, v) => .54 + .44 * Math.sin(v * Math.PI) + .12 * Math.cos(u * end * 1.6),
    uv: (u, v) => [u * (end - start), v * 2.86],
  });
}

// Low secondary crowns close the view beneath the taller tree belt. They
// are ordinary fixed meshes so distant silhouettes also work in the GLB.
function understory(g) {
  g.part('Distant canopy');
  const rng = randomStream(51149), foliage = randomStream(209);
  // A lower band of foliage breaks up the horizon between distant trunks.
  // It sits beyond the play area, with its own gradual, irregular skyline.
  g.grid('canopy', 320, 7, (u, v) => {
    const a = -u * TAU, h = 3.765 + 1.169 * Math.sin(27 * a) + .582 * Math.sin(83 * a) + .31 * Math.cos(143 * a);
    const d = 62 + Math.sin(a * 26) * .65 + Math.cos(a * 31) * .53 - Math.cos(v * Math.PI) * 4.92;
    return polar([0, 0], a, d, h * Math.sin(Math.PI * v) - .18);
  }, { wrapU: true, uv: (u, v) => [u * 346, v * 12], shade: (u, v) => .64 + .59 * Math.sin(Math.PI * v) });
  for (let i = 0; i < 75; i++) {
    const a = i * 2.399963;
    const p = polar([0, 0], a, 44 + 9.5 * rng(), .01);
    const gap = p[0] > 29 && p[1] < -7;
    const h = (5.1 + rng() * 4.57) * (gap ? .59 : 1);
    g.rod('bark', p, add(p, [0, 0, h * .76]), .18, 6, .091, false);
    for (let j = 0; j < 2; j++) {
      const r = 2.18 + 1.62 * rng(), q = polar(p, a + Math.PI * (j + .5), r * .46, h * (.63 + .17 * rng()));
      g.grid('canopy', 9, 6, (u, v) => {
        const yaw = u * TAU, pitch = (v - .5) * 3.125;
        const spread = Math.cos(pitch) * r * (.98 + .132 * Math.sin(4 * yaw + a + v * 2.22));
        return polar(q, yaw, spread, q[2] + (h * .431 * Math.sin(pitch) + .226 * Math.sin(yaw * 5 + v) * Math.cos(pitch)));
      }, { wrapU: true, shade: .66 + .52 * rng(), uv: (u, v) => [u * TAU * r, h * v] });
      for (let k = 0; k < 11; k++) {
        const angle = k * 2.4 + a, pitch = -.9 + 1.91 * foliage();
        const point = polar(q, angle, r * Math.cos(pitch), q[2] + h * .4 * Math.sin(pitch));
        spray(g, 'leaves', point, pitch, angle, 1.96 + .87 * foliage(), 2.58, .72 + .45 * foliage());
      }
    }
  }
}

export function addSkyline(g) {
  g.part('City context');
  const rng = randomStream(1149);
  const blocks = [
    [60, 8.2, 20, 12, 10, -1.37, 0], [56, 25.8, 12.91, 10, 7, -1.08, 3],
    [43, 35, 14.73, 9.23, 7, -.87, 2], [57, 46.3, 15.44, 11.16, 12, -.87, 0],
    [29.5, 44.1, 11.8, 9.7, 4, -.53, 1], [11.41, 52.38, 14.71, 9, 4, -.12, 1],
    [2, 65.1, 11.68, 11, 5, .01, 1], [-16.15, 73.97, 14, 8.7, 7, -.26, 3],
    [64.61, -10.48, 12.47, 7.3, 3, -1.39, 1], [66, -22, 11.35, 6, 3, -1.42, 3],
    [72, -34, 10.1, 8, 2, -1.96, 1],
    [-28.1, 62.3, 13, 19, 7, .85, 1], [-45.35, -18.4, 15, 8.12, 7, 1.51, 1],
  ];
  for (const b of blocks) building(g, ...b, rng);
  // The small stepped silhouette beyond the railway path.
  for (let i = 0; i < 3; i++) {
    const w = 7.26 - 1.31 * i;
    g.box('slate', [70, -43, i ? 13.19 + i * 1.19 : 6.73], [w, w, i ? 1.21 : 13.8], -.61, .8);
  }
  g.rod('slate', [70, -43, 16.06], [70, -43, 18.91], 2.32, 8, .13);
  warehouses(g);
  g.rod('brick', [-7.1, 56.36, -.17], [-7.1, 56.36, 27.7], 1.07, 13, .657);
  for (let i = 0; i < 4; i++) g.hoop('slate', [-7.1, 56.36, 24.54 + i], [0, 0, 1], .687, .034, 15, 5);
  // Elevated roadway and a strip of planting at the edge of the site.
  g.part('Distant park edges');
  g.box('concrete', [-34.86, .06, 6.31], [7.74, 104.7, 1.31]);
  for (let y = -42; y <= 42; y += 13.5) {
    g.rod('concrete', [-34.86, y, -.03], [-34.86, y, 5.85], .771, 14, .896);
  }
  for (const side of [-1, 1]) {
    border(g, side * 38.14, -33, 33, false);
    g.box('paving', [side * 30.68, 0, .017], [2.63, 73, .037]);
  }
  border(g, -32.63, -38.14, 38.14, true);
  border(g, 24.61, -38.14, 38.14, true, .73);
  g.box('slate', [27.35, 0, .004], [4.19, 76.3, .014], 0, 1.06);
  g.box('concrete', [25.26, 0, .043], [.19, 76.31, .138]);
  for (let y = -37; y < 38; y += 3.4) g.box('plaster', [27.35, y, .019], [.08, 1.65, .014]);
  // The path beyond the zipline meets a series of concrete seats and panels.
  g.part('Path end');
  for (let i = 0; i < 8; i++) {
    const x = -21.63 + 2.81 * i, h = i % 2 ? 1.17 : 1.86;
    g.box('stoneWall', [x, 29.39, 1.24 + h / 2], [1.68, .381, h]);
    g.box('concrete', [x, 29.39, .741], [1.69, .381, 1.482]);
    g.barrier([x - .75, 29.39], [x + .75, 29.39], .224);
  }
  understory(g);
}
