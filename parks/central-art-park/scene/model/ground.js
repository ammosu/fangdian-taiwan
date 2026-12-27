import { smooth, clamp, mix, unit } from './mesh.js';
import { boardwalkHeight } from './boardwalk.js';

export const bounds = [-23, -30.5, 23.5, 30];
export const plateau = 1.65;
export const stairCorner = { x: -6.68, y: 5.59, radius: 1.36 };
export const stair = { x: -4.49, y: 4.37, run: 3.2, count: 10, width: 1.94, apron: 3.943 };
export const zipHeight = y => .39 + .08 * smooth(13, 21, y) + 1.01 * smooth(21.55, 24.38, y);
export const rampHeight = y => 1.48 * smooth(5.6, 27.1, y);
const slideTop = 7.69, slideEnd = 3.46;
const slideParameter = y => (slideTop - y) / (slideTop - slideEnd);
// The flared run-out is longer than its curbs. The divider stays off
// centre. Share the same profile with the bank cut and clearance tests.
export function slideProfile(t) {
  const y = mix(slideTop, slideEnd, t);
  const rise = (1 - smooth(-.12, .865, t)) ** 1.24;
  const z = .183 + 1.73 * rise;
  const width = mix(1.092, 2.54, smooth(.04, .94, t));
  const left = -.31 - width, right = -.31 + width;
  return { y, z, width, left, right, mid: mix(left, right, mix(.326, .281, smooth(.06, .94, t))) };
}

// Both the mesh and the walking rig use this terrain. The sloped grass beside
// the stairs meets the level apron below the tube slides.
export function terrain(x, y) {
  const trail = rampHeight(y) * smooth(35.5, 28, y);
  const zip = zipHeight(y) * smooth(4, 5.4, y) * smooth(33, 28, y) * smooth(-23, -20.5, x);
  const shoulder = .36 * smooth(-4.95, -8.18, x);
  const slopeStart = 4.16 + .76 * smooth(1.6, 6.22, x) + .68 * smooth(10, 14.7, x);
  const begins = smooth(slopeStart - .49, slopeStart + .58, y);
  const bank = shoulder * begins + (plateau - shoulder) * smooth(slopeStart, slopeStart + 3.44, y);
  const ridge = bank * smooth(21, 12.92, x) * smooth(30, 17, y);
  const back = Math.max(ridge, trail * smooth(13.2, 6.47, x));
  const low = mix(trail, Math.max(trail, .392 * begins), smooth(-8.22, -7.96, x));
  const high = mix(low, back, smooth(-7.57, -5.16, x));
  let h = mix(zip, high, smooth(-11.72, -11.37, x)) * smooth(-29, -23, x);
  // Cut the bank beneath the flared slide and the stair treads.
  if (y > slideEnd - .1 && y < slideTop + .24 && x > -5.9 && x < 2.8) {
    const t = slideParameter(y);
    const { width, z } = slideProfile(t);
    const edge = smooth(width + .34, width + .09, Math.abs(x + .31));
    h = mix(h, Math.min(h, z - .097), edge);
    const entry = smooth(1.19, 1.01, Math.abs(x - stair.x));
    h = mix(h, Math.min(h, plateau * clamp((y - stair.y) / stair.run) - .022), entry);
  }
  // A low quadrant wall, visible from both the stairs and the ramp, holds
  // the grass back from the apron. Keep the outside at walkway elevation.
  if (x < -5.46 && x > -8.32 && y < 6.36 && y > 3.87) {
    const { x: cx, y: cy, radius } = stairCorner;
    const inset = radius - Math.hypot(Math.max(0, cx - x), Math.max(0, cy - y));
    // Hold the front of the curve near path level. The steep part of
    // the grade stays behind the outside face of the concrete.
    const wall = smooth(-.059, .18, inset) * (.329 + .19 * Math.max(0, inset));
    const blend = smooth(-5.46, -5.75, x) * smooth(6.36, 5.59, y) * smooth(.87, .06, inset);
    h = mix(h, wall, blend);
  }
  if (x >= -3.65 && x < -1.23 && y > 3.66 && y < 6.17) {
    const bank = .271 * smooth(3.78, 4.06, y);
    const blend = smooth(-3.65, -3.4, x) * smooth(-1.23, -2.67, x) * smooth(6.17, 5.21, y);
    const { width: edge } = slideProfile(slideParameter(y));
    h = mix(h, Math.max(bank, h), blend * smooth(-edge - .29, -edge - .51, x));
  }
  return h;
}
export function walkHeight(x, y) {
  if (Math.abs(x - stair.x) <= stair.width / 2 + .1 && y >= stair.apron - .08 && y <= stair.y + stair.run) {
    if (y < stair.y) return .079 * smooth(stair.apron - .08, stair.apron + .12, y);
    return plateau * clamp((y - stair.y) / stair.run + .048);
  }
  return boardwalkHeight(x, y) || terrain(x, y);
}
// Narrow cuts for the stairs and paths need a dense grid only where the
// grade actually changes. Coalesce level rectangles. Include EVERY edge
// sample in the fan so its neighbours still meet it without T-junctions.
function combineLevelCells(data, nx, ny) {
  const { position, normal, index } = data;
  const flat = new Uint8Array(nx * ny);
  const level = (i, z) => position[i * 3 + 2] === z && normal[i * 3 + 2] === 1;
  for (let y = 0; y < ny - 1; y++) {
    for (let x = 0; x < nx - 1; x++) {
      const i = y * nx + x, z = position[i * 3 + 2];
      flat[i] = level(i, z) && level(i + 1, z) && level(i + nx, z) && level(i + nx + 1, z);
    }
  }
  index.length = 0;
  for (let y = 0; y < ny - 1; y++) {
    for (let x = 0; x < nx - 1; x++) {
      const a = y * nx + x;
      if (flat[a] === 2) continue;
      let w = 0, h = 1;
      while (flat[a + w] === 1) w++;
      if (w >= 3) {
        while (y + h < ny - 1 && flat.subarray(a + h * nx, a + h * nx + w).every(v => v === 1)) h++;
      }
      if (h < 3) {
        index.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx);
        continue;
      }
      for (let i = 0; i < h; i++) flat.fill(2, a + i * nx, a + i * nx + w);
      const pivot = a + (h >> 1) * nx + (w >> 1), corner = a + h * nx + w;
      for (let i = 0; i < w; i++) {
        index.push(pivot, a + i, a + i + 1, pivot, corner - i, corner - i - 1);
      }
      for (let i = 0; i < h * nx; i += nx) {
        index.push(pivot, a + w + i, a + w + i + nx, pivot, corner - w - i, corner - w - i - nx);
      }
    }
  }
  // Compact in original row order. Unused vertices would otherwise be
  // uploaded to the browser and included in the portable scene.
  const remap = new Uint32Array(nx * ny);
  for (const i of index) remap[i] = 1;
  let count = 0;
  for (let i = 0; i < remap.length; i++) if (remap[i]) remap[i] = ++count;
  for (const attr of [position, normal, data.uv, data.color]) {
    const size = attr.length / remap.length;
    let end = 0;
    for (let i = 0; i < remap.length; i++) {
      if (remap[i]) for (let j = 0; j < size; j++) attr[end++] = attr[i * size + j];
    }
    attr.length = end;
  }
  for (let i = 0; i < index.length; i++) index[i] = remap[index[i]] - 1;
}

export function addTerrain(g) {
  g.part('Ground');
  // Irregular sampling preserves narrow grade changes at the ramp and
  // slide edges while keeping the level areas very cheap on mobile.
  const D = 35.999;
  function knots(ranges) {
    const p = [-D];
    for (const [end, step] of ranges) {
      const start = p.at(-1), count = Math.ceil((end - start) / step);
      for (let i = 1; i <= count; i++) p.push(mix(start, end, i / count));
    }
    return p;
  }
  const X = knots([[-29, 12], [-23, 1], [-20.5, .26], [-11.72, 2], [-11.37, .07], [-8.22, 1.1],
    [-7.96, .068], [-5.93, .084], [-5.29, .079], [-3.78, .51], [-3.15, .078],
    [2.83, .12], [6.3, .38], [12.92, .324], [21, .442], [D, 9]]);
  const Y = knots([[2.95, 11], [3.52, .094], [5.68, .072], [8.15, .114], [12, .461], [17, .77], [21.56, .45],
    [24.39, .19], [28, .269], [D, .67]]);
  g.grid('ground', X.length - 1, Y.length - 1, (u, v, i, j) => [X[i], Y[j], terrain(X[i], Y[j])], {
    uv: (u, v, i, j, [x, y]) => [.5 + x / (2 * D), .5 + y / (2 * D)],
    normal: (u, v, i, j, [x, y]) => unit([
      terrain(x - .055, y) - terrain(x + .055, y),
      terrain(x, y - .055) - terrain(x, y + .055), .11,
    ]),
  });
  combineLevelCells(g.data('ground'), X.length, Y.length);
  // Continue through the tree belt, beyond the walkable area.
  for (const [x, y, w, h] of [[0, 62, 176, 52], [0, -62, 176, 52], [-62, 0, 52, 72], [62, 0, 52, 72]]) {
    g.box('grass', [x, y, -.08], [w + .14, h + .14, .12]);
  }
}
