// The park's ground: painted rubber, the gravel pit and the turtle mound are
// one height field. Positions were traced from the solved camera poses.
import { clamp, mix, smooth } from './mesh.js';

export const extent = [-17, -20, 19, 8];      // the painted / light-mapped rectangle
export const bounds = [-15.3, -17.8, 15.6, 4.6];

export const pit = [[.9, -4.3], [1.3, -5.5], [1.45, -7], [1.38, -8.2], [1.02, -9.2], [.35, -10.3], [-.45, -11.3], [-1.2, -12.3], [-2, -13.4], [-3.1, -14.4],
  [-4.5, -15], [-6, -15.15], [-7.5, -14.95], [-8.6, -14.35], [-9.45, -13.4], [-10, -12.3], [-10.7, -11.4], [-11.8, -10.6], [-12.9, -9.7], [-13.6, -8.5], [-13.9, -7],
  [-13.7, -5.6], [-12.9, -4.6], [-11.8, -4.25], [-10.7, -3.85], [-9.85, -3.05], [-9.55, -1.9], [-9.35, -.8], [-8.7, .2], [-7.4, .85], [-5.6, 1.1], [-4, .9], [-2.7, .2], [-1.5, -1], [-.4, -2.1], [.35, -3.2]];

export const shell = { x: 6.65, y: -1.65 };
const lobes = [[-180, 3.75], [-135, 3.6], [-90, 3.68], [-45, 3.6], [0, 3.55], [30, 3.75], [60, 4.05], [90, 4.2], [120, 4.35], [150, 4.15], [180, 3.75]];
const profile = [[0, 1.5], [.17, 1.49], [.31, 1.43], [.44, 1.31], [.58, 1.09], [.72, .78], [.86, .39], [.96, .09], [1, 0]];
function table(rows, x) {
  for (let i = 1; i < rows.length; i++) if (x <= rows[i][0]) {
    const [a, p] = rows[i - 1], [b, q] = rows[i];
    return mix(p, q, (x - a) / (b - a));
  }
  return rows.at(-1)[1];
}
export const shellRadius = a => table(lobes, a * 180 / Math.PI);
export function shellHeight(x, y) {
  const dx = x - shell.x, dy = y - shell.y, r = Math.hypot(dx, dy);
  return r > 4.4 ? 0 : Math.max(0, table(profile, r / shellRadius(Math.atan2(dy, dx))));
}

// Turtle head: a plateau inside the yellow posts that falls to a rounded edge.
export const headPosts = { b1: [10.12, -6.4], b2: [9.09, -6.38], b3: [10.67, -5.65], b4: [8.59, -5.57], b5: [10.46, -4.92], b6: [9.81, -4.39] };
const headTop = [[9.05, -6.5], [10.2, -6.5], [10.8, -5.65], [10.55, -4.8], [9.8, -4.25], [8.45, -5.5]];
export const headFoot = [[7, -5.3], [7.75, -6.35], [8.4, -6.95], [9.3, -7.38], [10.75, -7.62], [11.4, -6.85], [11.9, -6], [11.65, -5], [11.15, -4.15], [10.15, -3.02], [8.5, -2.6], [7, -3.6]];
function toEdge(poly, x, y) {
  let d = 1e9, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[j], [c, e] = poly[i], u = c - a, v = e - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v));
    d = Math.min(d, Math.hypot(x - a - u * t, y - b - v * t));
    if (e > y !== b > y && x < (a - c) * (y - e) / (b - e) + c) inside = !inside;
  }
  return inside ? -d : d;
}
export const inside = (poly, x, y) => toEdge(poly, x, y) < 0;
export const distanceTo = toEdge;
// The wide terrazzo slide is cut into the head. `t` runs from its top to the lip.
export const headSlide = { left: [[10.02, -6.52], [10.42, -7.05], [10.8, -7.65], [11.1, -8.05]], right: [[10.78, -5.58], [11.2, -5.78], [11.86, -6.04], [12.51, -6.28]] };
const chute = [...headSlide.left, ...[...headSlide.right].reverse()], middle = headSlide.left.map((p, i) => [(p[0] + headSlide.right[i][0]) / 2, (p[1] + headSlide.right[i][1]) / 2]);
export const chuteFloor = t => t < .5 ? mix(1.03, .34, (t / .5) ** 1.08) : t < .72 ? mix(.34, .2, 1 - (1 - (t - .5) / .22) ** 2) : .2;
function alongChute(x, y) {
  const [a, b] = [middle[0], middle[3]], u = b[0] - a[0], v = b[1] - a[1];
  return clamp(((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v));
}
export function headHeight(x, y) {
  if (x < 6.9 || x > 12 || y < -7.7 || y > -2.5) return 0;
  const out = -toEdge(headFoot, x, y);
  if (out <= 0) return 0;
  const t = out / (out + Math.max(0, toEdge(headTop, x, y)));
  const z = 1.02 * (t * .72 + .28 * smooth(0, 1, t));
  const e = toEdge(chute, x, y); if (e >= 0) return z;
  return mix(z, Math.min(z, Math.max(.02, chuteFloor(alongChute(x, y)) - .13)), Math.min(1, -e / .08));
}
const wave = (x, y) => .5 + .2 * Math.sin(x * 2.7 + 1.3 * Math.sin(y * 1.9)) + .16 * Math.sin(y * 3.3 + 1.7 * Math.sin(x * 1.3)) + .14 * Math.sin(x * 5.1 - y * 4.3);
export function gravelHeight(x, y) {
  const d = -toEdge(pit, x, y);
  return d <= 0 ? 0 : -.045 * smooth(0, .12, d) + .055 * wave(x, y) * smooth(.1, .9, d);
}
// Tunnel mouths (the turtle's eyes): the green mound is cut behind each hood.
export const tunnel = { a: [8.06, -6.42], b: [10.9, -4.06] };
export function terrain(x, y) {
  const m = Math.max(shellHeight(x, y), headHeight(x, y));
  if (m > 0) return m;
  return x < 1.5 && x > -14 && y < 1.2 && y > -15.2 ? gravelHeight(x, y) : 0;
}
export const walkHeight = (x, y) => Math.max(0, terrain(x, y));
