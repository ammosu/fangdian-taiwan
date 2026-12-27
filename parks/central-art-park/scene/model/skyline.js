import { TAU, add, polar, randomStream } from './mesh.js';
import { spray } from './trees.js';

// Context only. Distances and façades outside the playground are simplified.
// No storefront names, billboard images, people, vehicles or plates.
function building(g, x, y, w, d, stories, orientation, style, rng) {
  const pitch = 2.98, h = 3.9 + pitch * stories;
  const c = Math.cos(orientation), s = Math.sin(orientation);
  const at = (u, v, z) => [x + c * u - s * v, y + s * u + c * v, z];
  const wall = ['facade', 'brick', 'warmWall', 'facade'][style], light = .76 + .34 * rng();
  g.box(wall, at(0, 0, h / 2 - .08), [w, d, h + .16], orientation, light);
  g.box('slate', at(0, 0, h + .07), [w + .33, d + .33, .14], orientation);
  g.box(wall, at(-w * .17, d * .18, h + .97), [w * .37, d * .35, 1.92], orientation, light * .92);
  if (style === 2) {
    // Blank, warm feature wall where the view contains a large billboard.
    g.box('plaster', at(0, -d / 2 - .07, h / 2 + 1.3), [w * .9, .18, h * .793], orientation, 1.22);
    for (let i = 0; i < 6; i++) {
      const px = (i / 6 - .42) * w * .9, ph = (i % 2 ? .67 : .78) * h;
      g.box('warmWall', at(px, -d / 2 - .17, ph * .5 + 1.4), [.34, .03, ph], orientation, .94);
    }
  }
  for (const k of [-1, 1]) {
    if (style === 2 && k < 0) continue;
    for (let i = 0; i < stories; i++) {
      const z = 3.43 + i * pitch, edge = k * (d / 2 + .03);
      const count = style === 1 ? Math.floor(w / 2.12) : 1;
      for (let j = 0; j < count; j++) {
        const x0 = (j / count - .5) * w + .34, x1 = ((j + 1) / count - .5) * w - .34;
        const z1 = z + (style === 3 ? 2.61 : 1.77);
        g.quad(style === 0 ? 'blueGlass' : style === 3 ? 'seaGlass' : 'window',
          at(x0, edge, z), at(x1, edge, z), at(x1, edge, z1), at(x0, edge, z1), .76 + .36 * rng());
      }
      if (style === 0 || style === 3) g.box('facade', at(0, edge, z - .19), [w, .31, .29], orientation, light);
      const u = k * (w / 2 + .014);
      g.quad('window', at(u, -d * .41, z), at(u, d * .41, z), at(u, d * .41, z + 1.69), at(u, -d * .41, z + 1.69), .81 + .21 * rng());
    }
    if (style !== 1) {
      const step = style === 3 ? w / 4 : 1.79;
      for (let u = -w / 2; u <= w / 2; u += step)
        g.box(wall, at(u, k * (d / 2 + .039), h * .5), [style === 3 ? .67 : .074, .183, h], orientation, .983);
    }
  }
}

function warehouses(g) {
  for (let i = 0; i < 3; i++) {
    const x = 9.55 + i * 7.81, y = 35.3;
    g.box('plaster', [x, y, 1.88], [7.77, 7.22, 3.76]);
    for (const side of [-1, 1]) {
      g.quad('slate', [x, y - 3.82, 5.29], [x + 4.04 * side, y - 3.82, 3.73],
        [x + 4.04 * side, y + 3.82, 3.73], [x, y + 3.82, 5.29]);
      g.quad('plaster', [x, y - 3.61, 3.75], [x + 3.91 * side, y - 3.61, 3.75],
        [x + 3.91 * side, y - 3.61, 3.76], [x, y - 3.61, 5.25]);
    }
    g.rod('window', [x, y - 3.68, 3.74], [x, y - 3.62, 3.74], .49, 14);
    g.box('slate', [x, y - 3.62, 1.32], [3.8, .06, 2.64]);
  }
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
    [57, 22.5, 26, 12, 10, -1.37, 0], [48, 38, 19.55, 11, 12, -1.12, 3],
    [28.4, 42.8, 17.19, 12, 9, -.46, 2], [15.43, 48.41, 14.71, 9, 6, -.12, 1],
    [2, 65.1, 11.68, 11, 5, .01, 1], [-16.15, 73.97, 14, 8.7, 7, -.26, 3],
    [45.61, 4.38, 14.3, 7.3, 6, -1.39, 1], [66, -6, 13, 6, 4, -1.42, 1],
    [58, -27, 14.4, 10, 3, -1.96, 0], [63, -41, 22.46, 10, 6, -1.72, 1],
    [-28.1, 62.3, 13, 19, 7, .85, 1], [-45.35, -18.4, 15, 8.12, 7, 1.51, 1],
  ];
  for (const b of blocks) building(g, ...b, rng);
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
    g.box('hedge', [side * 32.63, 0, .386], [1.16, 83.1, .83]);
    g.box('hedge', [0, side * 38.14, .359], [66, 1.13, .782]);
    g.box('paving', [side * 30.1, 0, .004], [2.32, 73, .014]);
  }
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
