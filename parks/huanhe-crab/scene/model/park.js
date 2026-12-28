import { Kit } from './kit.js';
import { mix } from './mesh.js';
import { terrain, extent, tunnel } from './terrain.js';
import { buildCrab } from './crab.js';
import { buildTurtle } from './turtle.js';
import { buildSpinner, buildDucks } from './climber.js';
import { buildSurroundings } from './surroundings.js';
import { buildTrees } from './trees.js';

// One height field for paint, gravel and mound. Lines are dense where the
// surface bends; the light map uses the same plan projection as the paint.
export function ground(g) {
  const lines = (stops) => { const out = [stops[0][0]]; for (let i = 1; i < stops.length; i++) { const [a, ] = stops[i - 1], [b, s] = stops[i], n = Math.max(1, Math.round((b - a) / s)); for (let k = 1; k <= n; k++) out.push(mix(a, b, k / n)); } return out; };
  const [x0, y0, x1, y1] = extent;
  const X = lines([[x0], [-14.1, 1.45], [1.6, .15], [2.1, .25], [12.1, .11], [x1, 1.4]]), Y = lines([[y0], [-15.3, 1.2], [-7.8, .15], [2.9, .11], [y1, 1.2]]);
  g.part('Ground');
  const d = g.data('ground'), nx = X.length, e = .02, mouth = [];
  const ax = tunnel.b[0] - tunnel.a[0], ay = tunnel.b[1] - tunnel.a[1], L = Math.hypot(ax, ay), dx = ax / L, dy = ay / L;
  for (const y of Y) for (const x of X) {
    const a = terrain(x - e, y) - terrain(x + e, y), b = terrain(x, y - e) - terrain(x, y + e), n = Math.hypot(a, b, 2 * e);
    let z = terrain(x, y);
    // Behind each tunnel mouth the mound is folded away below the turf hood.
    const s = (x - tunnel.a[0]) * dx + (y - tunnel.a[1]) * dy, t = Math.abs(-(x - tunnel.a[0]) * dy + (y - tunnel.a[1]) * dx), depth = Math.min(s, L - s);
    const near = depth > -.12 && depth < 1.6 && t < .36, open = near && z < .36 + .45 * Math.sqrt(1 - (t / .41) ** 2); // still inside the hood's wall
    if (open) z = Math.min(z, -.01);
    d.position.push(x, y, z); d.normal.push(a / n, b / n, 2 * e / n); d.uv.push((x - x0) / (x1 - x0), (y - y0) / (y1 - y0)); d.color.push(1);
    mouth.push(open ? 1 : near && depth > .1 ? 2 : 0);
  }
  for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, q = [mouth[a], mouth[a + 1], mouth[a + nx], mouth[a + nx + 1]];
    if (q.includes(1) && q.includes(2)) continue;
    d.index.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx);
  }
}
const steps = [ground, buildCrab, buildTurtle, buildSpinner, buildDucks, buildSurroundings, buildTrees];
export function buildPark() { const g = new Kit(); steps.forEach(f => f(g)); return g.finish(); }
export async function buildParkAsync(progress) {
  const g = new Kit();
  for (const [i, f] of steps.entries()) { f(g); progress?.((i + 1) / steps.length); await new Promise(r => setTimeout(r)); }
  return g.finish();
}
