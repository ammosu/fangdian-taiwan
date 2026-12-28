// Draw the floor colours and the printed signs on canvases at load time, so
// no image of them is downloaded. The alpha channel names the grain that the
// ground shader adds: 1 rubber, .9 gravel, .8 concrete, .7 lawn.
import { CanvasTexture, SRGBColorSpace } from 'three';
import * as P from '../model/paint.js';
import { extent } from '../model/terrain.js';
import { decals } from '../model/kit.js';
import { randomStream } from '../model/mesh.js';

const hex = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
function outline(c, p) {
  const n = p.length; c.beginPath(); c.moveTo(...p[0]);
  for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], d = p[(i + 1) % n], e = p[(i + 2) % n]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, ...d); }
  c.closePath();
}
function line(c, p, w, color) {
  c.beginPath(); c.moveTo(...p[0]);
  for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], d = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, ...d); }
  c.lineWidth = w; c.lineCap = 'butt'; c.strokeStyle = color; c.stroke();
}
export function floorTexture(small, anisotropy) {
  const [x0, y0, x1, y1] = extent, W = small ? 2048 : 4096, k = W / (x1 - x0), canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = Math.round(k * (y1 - y0));
  const c = canvas.getContext('2d'); c.setTransform(k, 0, 0, -k, -x0 * k, y1 * k);
  const fill = (color, a, p, smooth = true) => { if (smooth) outline(c, p); else { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); } c.globalCompositeOperation = 'source-over'; c.fillStyle = hex(color, 1); c.fill(); if (a < 1) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${1 - a})`; c.fill(); c.globalCompositeOperation = 'source-over'; } };
  const disc = (x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
  const beige = '#b9b39c', all = [[x0 - 1, y0 - 1], [x1 + 1, y0 - 1], [x1 + 1, y1 + 1], [x0 - 1, y1 + 1]];
  fill('#84965a', .7, all, false);
  fill('#a8957c', .8, [[-18, -21], [-1, -21], [-1.6, -18.7], [-4, -17.9], [-7, -17.4], [-10, -16.6], [-13, -14.9], [-14.6, -12.4], [-15.4, -9], [-15.8, -3], [-15.2, 2], [-14.8, 3.4], [-18, 3.4]], false);
  fill('#a8957c', .8, [[15, 7.4], [16.4, 5.2], [18, 4.2], [19.5, 3.6], [19.5, 8.5], [15, 8.5]], false);
  c.lineJoin = 'round'; outline(c, P.rubber); c.lineWidth = .34; c.strokeStyle = hex('#b5afa2', 1); c.stroke();
  fill('#78a5cd', 1, P.rubber);
  c.save(); outline(c, P.rubber); c.clip();
  for (const [color, p] of P.zones) fill(color, 1, p);
  for (const p of P.mint) fill('#9fd0aa', 1, p);
  for (const p of P.stripes) line(c, p, .125, hex(beige, 1));
  for (const d of P.dots) disc(...d, hex(beige, 1));
  for (const p of P.chalk) line(c, p, .1, hex('#dbe5e4', 1));
  for (const d of P.chalkDots) disc(...d, hex('#dbe5e4', 1));
  // Starfish and shells on the far side of the pit.
  for (const [x, y, r] of [[-10.3, .5, .55], [-9.1, 2.4, .5]]) for (let i = 0; i < 7; i++) line(c, [[x + .12 * r * Math.cos(i * .9), y + .12 * r * Math.sin(i * .9)], [x + r * Math.cos(i * .9), y + r * Math.sin(i * .9)]], .1, hex('#e8efe6', 1));
  for (const p of P.slabs) fill('#64686a', 1, p, false);
  for (const s of P.shards) fill('#64686a', 1, [[s[0], s[1]], [s[2], s[3]], [s[4], s[5]]], false);
  { // pale chips in the dark rubber
    const r = randomStream(12); c.save(); c.beginPath(); for (const p of P.slabs) { p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); } c.clip();
    for (let i = 0; i < 90000; i++) disc(-16 + 34 * r(), -18 + 24 * r(), .0045, 'rgba(201,197,186,.75)'); c.restore();
  }
  disc(P.spinnerPad[0], P.spinnerPad[1], P.spinnerPad[2] + .025, hex('#a9b5b4', 1)); disc(...P.spinnerPad, hex('#6b7068', 1));
  c.restore();
  // Pit edge: drain grate outside, concrete kerb, then gravel.
  fill('#8cc6ac', 1, P.offset(P.pit, P.kerb + P.drain));
  const mid = P.offset(P.pit, P.kerb + P.drain / 2), ring = [...mid, mid[0]]; let left = 0;
  c.strokeStyle = hex('#5a9a83', 1); c.lineWidth = .016;
  for (let i = 0; i + 1 < ring.length; i++) { const [a, b] = [ring[i], ring[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; for (; left < L; left += .042) { const x = a[0] + (b[0] - a[0]) * left / L, y = a[1] + (b[1] - a[1]) * left / L; c.beginPath(); c.moveTo(x - n[0] * .052, y - n[1] * .052); c.lineTo(x + n[0] * .052 + .012, y + n[1] * .052); c.stroke(); } left -= L; }
  fill('#bcb9ad', .8, P.offset(P.pit, P.kerb)); fill('#adaa9e', .9, P.pit);
  const green = () => { fill('#86b98d', 1, P.offset(P.headFoot, .06)); };
  green(); fill('#b4644c', 1, P.shellOutline);
  c.save(); outline(c, P.shellOutline); c.clip(); c.lineWidth = .13; c.strokeStyle = hex('#9a978b', 1); for (const p of P.seams) { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); } c.restore();
  // Pebbles scattered where children carry them out.
  const rng = randomStream(77);
  { // On the north-west side the gravel runs over the kerb onto the rubber.
    const edge = P.offset(P.pit, -.08), far = P.offset(P.pit, .75);
    const run = edge.map((_, i) => i).filter(i => edge[i][0] <= -7.5 && edge[i][1] >= -6), over = i => .36 + .07 * Math.sin(i * 1.7) + .05 * Math.sin(i * 4.1);
    fill('#adaa9e', .9, [...run.map(i => edge[i]), ...[...run].reverse().map(i => [0, 1].map(q => edge[i][q] + (far[i][q] - edge[i][q]) * over(i)))], false);
    for (let i = 0; i + 1 < edge.length; i++) {
      if (edge[i][0] > -7.5 || edge[i][1] < -6) continue;
      const n = Math.hypot(edge[i + 1][0] - edge[i][0], edge[i + 1][1] - edge[i][1]) * 4200;
      for (let k = 0; k < n; k++) {
        const u = rng(), s = i + u, v = over(s) + .34 * rng() ** 2.2;
        const p = q => edge[i][q] + (edge[i + 1][q] - edge[i][q]) * u, f = q => far[i][q] + (far[i + 1][q] - far[i][q]) * u;
        disc(p(0) + (f(0) - p(0)) * v, p(1) + (f(1) - p(1)) * v, .008 + .009 * rng(), ['#adaa9e', '#b8b4a6', '#a19d90', '#adaa9e'][k & 3]);
      }
    }
  }
  for (const [x, y, r] of P.spills) for (let i = 0; i < r * r * 9000; i++) { const a = rng() * 6.283, q = r * 1.15 * rng() ** .62 * (1 + .25 * Math.sin(a * 3 + x)); c.beginPath(); c.arc(x + q * Math.cos(a), y + q * Math.sin(a), .007 + .007 * rng(), 0, 7); c.fillStyle = ['#c9b998', '#a99878', '#ddd1b4', '#8e8068'][i & 3]; c.fill(); }
  for (let i = 0; i < 1500; i++) { const x = -16 + 34 * rng(), y = -18 + 24 * rng(); c.save(); c.translate(x, y); c.rotate(rng() * 6); c.beginPath(); c.ellipse(0, 0, .022, .011, 0, 0, 7); c.fillStyle = ['#6b4a2b', '#8b6a3a', '#4c5a2c'][i % 3]; c.globalAlpha = .75; c.fill(); c.restore(); }
  const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; t.anisotropy = anisotropy; return t;
}
export function decalTexture() {
  const S = 1024, canvas = document.createElement('canvas'); canvas.width = canvas.height = S; const c = canvas.getContext('2d');
  const box = name => { const [x, y, w, h] = decals[name]; return [x * S, y * S, w * S, h * S]; }, font = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const text = (s, x, y, size, color, w, weight = 700) => { c.font = `${weight} ${size}px ${font}`; c.fillStyle = color; c.fillText(s, x, y, w); };
  let [x, y, w, h] = box('climb'); text('請勿攀爬', x + w / 2, y + h / 2, 96, '#f3d23c', w * .92);
  [x, y, w, h] = box('donot'); text('Do Not Climb', x + w / 2, y + h / 2 + 8, 58, '#8b9198', w * .62);
  for (const s of [-1, 1]) { const px = x + w / 2 + s * w * .4, py = y + h * .62; c.strokeStyle = '#8b9198'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(px, py, 17, 0, 7); c.stroke(); for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * .42; c.beginPath(); c.moveTo(px + 20 * Math.cos(a), py + 20 * Math.sin(a)); c.lineTo(px + 42 * Math.cos(a), py + 42 * Math.sin(a)); c.stroke(); } }
  [x, y, w, h] = box('blank'); c.fillStyle = '#f2efe9'; c.fillRect(x, y, w, h);
  // Small print on the real boards is unreadable in the footage: rows of marks.
  [x, y, w, h] = box('notice'); const r = randomStream(5);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 11; k++) { if (r() < .14) continue; c.strokeStyle = '#c3455c'; c.lineWidth = 3; const a = x + 24 + i * 37, b = y + 22 + k * 43; c.strokeRect(a, b, 21, 22); c.beginPath(); c.moveTo(a, b + 11); c.lineTo(a + 21, b + 11); c.stroke(); }
  for (const [name, tint] of [['round', '#e88f9b'], ['round2', '#eb9aa1']]) { [x, y, w, h] = box(name); c.fillStyle = tint; c.beginPath(); c.arc(x + w / 2, y + h / 2, w * .47, 0, 7); c.fill(); c.strokeStyle = '#f6d9d8'; c.lineWidth = 7; c.stroke(); c.fillStyle = '#c9606f'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(x + w * (.28 + .44 * r()), y + h * (.24 + .3 * r()), 6 + 9 * r(), 0, 7); c.fill(); } text('遊戲場', x + w / 2, y + h * .68, 50, '#fbf1ea', w * .7); }
  for (const [name, tint] of [['rules', '#d9ded6'], ['rules2', '#e3d6b4']]) { [x, y, w, h] = box(name); c.fillStyle = tint; c.fillRect(x, y, w, h); c.fillStyle = '#6f8f97'; c.fillRect(x, y, w, 34); for (let i = 0; i < 9; i++) { c.fillStyle = i % 3 ? '#8d938c' : '#b36b57'; c.fillRect(x + 20, y + 52 + i * 21, w * (.5 + .36 * r()), 7); } }
  const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
