// Reduce the traced floor shapes to the plan drawing used by the park page.
import fs from 'node:fs';
import * as P from '../model/paint.js';
import { crab } from '../model/crab.js';
import { spinner, ducks } from '../model/climber.js';
import { deckPosts } from '../model/turtle.js';
import { headPosts, headSlide } from '../model/terrain.js';
const ring = (x, y, r, n = 8, a = .3927) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(a + i * 2 * Math.PI / n), y + r * Math.sin(a + i * 2 * Math.PI / n)]);
const band = (p, w) => { const side = s => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - s * w * (b[1] - a[1]) / l, q[1] + s * w * (b[0] - a[0]) / l]; }); return [...side(1), ...side(-1).reverse()]; };
const round = p => p.map(q => q.map(v => +v.toFixed(2)));
const S = (color, points) => ({ color, points: round(points) });
const plan = {
  note: '依現場影片推估，單位為公尺。圖的上方不是正北。', bounds: [-16.5, -19.5, 18, 7], base: '#dfe6d3',
  surfaces: [S('#6da0df', P.rubber), S('#93b4e3', P.zones[0][1]), S('#dcd2bd', P.pit),
    S('#c8705a', P.shellOutline.filter((_, i) => i % 3 === 0)), S('#8fcf9d', P.headFoot), S('#b9bab2', [...headSlide.left, ...[...headSlide.right].reverse()]), S('#b9bab2', [[5.47, -3.1], [6.17, -3.1], [5, -6.66], [4.3, -6.5]]),
    S('#f0a43c', ring(crab.x, crab.y, 2.7)), S('#d9566a', [[-6.95, -4.9], [-5.85, -4.9], [-5.7, -2.7], [-3.7, -2.5], [-3.95, -3.4], [-6.4, -1.6], [-6.8, -2.5]]),
    S('#d9566a', band([[crab.x, -10], [-6.65, -13]], .4)), S('#d9566a', band([[-9, -7.4], [-12, -7.3]], .4)),
    S('#c8283a', band([[-4.6, -7.7], [-3.1, -7.8], [-2, -7.5], [-1.35, -6.6], [-1.1, -5.2]], .36)), S('#c8283a', band([[-5.2, -8.7], [-4.4, -9.7], [-3.6, -10.7]], .36)),
    S('#7ba96b', ring(spinner.x, spinner.y, .95)), S('#59605f', ring(spinner.x, spinner.y, .55)), S('#4b3a2f', band(ducks, .08))],
  posts: round([...Object.values(deckPosts), ...Object.values(headPosts), ...ducks]),
};
fs.writeFileSync(new URL('../../plan.json', import.meta.url), JSON.stringify(plan).replace(/(\{"color)/g, '\n$1') + '\n');
