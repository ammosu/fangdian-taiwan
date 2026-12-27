import fs from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPark } from '../model/park.js';
import { readShade } from '../model/shade.js';
import { bounds, plateau, stair, terrain, walkHeight, slideProfile } from '../model/ground.js';
import { eyeHeight, tunnelAt } from '../model/tunnel.js';
import { collide, moveBy, start, portraitStart } from '../src/controls.js';

const read = relative => fs.readFileSync(new URL(relative, import.meta.url));
const park = JSON.parse(read('../../park.json'));
const { mats } = JSON.parse(read('../assets/scene.json'));
const { parts, colliders } = buildPark();
const stops = [
  { id: 'entrance', view: start },
  { id: 'portrait', view: portraitStart },
  ...park.equipment,
];
const free = (x, y) => {
  const q = collide({ x, y }, colliders);
  return Math.hypot(q.x - x, q.y - y) < 1e-5;
};

test('central-art-park · finite indexed geometry, unit normals and triangle budget', t => {
  let triangles = 0;
  for (const part of parts) {
    const { position: p, normal: n, index: f, uv, color } = part;
    const label = part.name + '/' + part.material;
    assert.equal(p.length, color.length * 3, label);
    assert.equal(n.length, p.length, label);
    assert.equal(uv.length, color.length * 2, label);
    assert.equal(f.length % 3, 0, label);
    assert.ok(p.every(v => Number.isFinite(v) && Math.abs(v) < 150), label);
    assert.ok(uv.every(Number.isFinite) && color.every(Number.isFinite), label);
    for (let i = 0; i < n.length; i += 3) {
      assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < .005, label);
    }
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3;
      const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
      const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
      const nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
      const area2 = Math.hypot(nx, ny, nz);
      assert.ok(area2 > 1e-10, label + ' has a degenerate face or invalid index');
      const dot = nx * (n[a] + n[b] + n[c]) + ny * (n[a + 1] + n[b + 1] + n[c + 1])
        + nz * (n[a + 2] + n[b + 2] + n[c + 2]);
      assert.ok(dot >= -.3 * area2, label + ' has a reversed face');
    }
    triangles += f.length / 3;
  }
  assert.ok(triangles < 500000);
  t.diagnostic(triangles + ' triangles, ' + parts.length + ' batches');
});

test('central-art-park · every mesh has material, textures and matching shade data', () => {
  const shade = readShade(read('../assets/shade.bin'));
  const files = new Set(['aggregate.webp', 'surfaces.webp', 'daylight.webp', 'reflection.webp', 'ground-ao.webp']);
  for (const p of parts) {
    assert.ok(mats[p.material], p.material);
    if (mats[p.material].tex) files.add(mats[p.material].tex.f);
    // The main ground uses a separate high-resolution AO texture.
    if (p.material !== 'ground') {
      assert.equal(shade(p)?.length, p.color.length, 'Rebake lighting for ' + p.name + '/' + p.material);
    }
  }
  for (const file of files) {
    const bytes = read('../assets/' + file);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', file);
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, file);
  }
});

test('central-art-park · ground mesh tracks the walking surface between vertices', t => {
  const { position: p, index: f } = parts.find(p => p.material === 'ground');
  const samples = [[1/3, 1/3, 1/3], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]];
  let max = 0;
  for (let i = 0; i < f.length; i += 3) {
    for (const [a, b, c] of samples) {
      const point = j => a * p[f[i] * 3 + j] + b * p[f[i + 1] * 3 + j] + c * p[f[i + 2] * 3 + j];
      max = Math.max(max, Math.abs(terrain(point(0), point(1)) - point(2)));
    }
  }
  assert.ok(max < .05);
  t.diagnostic('Max model interpolation difference ' + (max * 100).toFixed(1) + ' cm');
});

test('central-art-park · boulders stay clear of the flared slide', () => {
  const p = parts.find(p => p.material === 'boulder').position;
  const top = slideProfile(0).y, bottom = slideProfile(1).y;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], t = (top - p[i + 1]) / (top - bottom);
    if (t < 0 || t > 1) continue;
    const { left, right } = slideProfile(t);
    assert.ok(x < left || x > right, 'Rock overlaps slide at ' + x + ', ' + p[i + 1]);
  }
});

test('central-art-park · stairs lead to the upper path and the low tunnel is passable', () => {
  let last = 0;
  for (let i = 0; i <= 80; i++) {
    const y = stair.y + stair.run * i / 80;
    assert.ok(free(stair.x, y));
    const z = walkHeight(stair.x, y);
    assert.ok(z >= last && z - last < .1);
    last = z;
  }
  assert.ok(Math.abs(last - plateau) < .01);
  for (let i = -57; i <= 73; i++) {
    const [x, y] = tunnelAt(i / 10, 0);
    assert.ok(free(x, y), 'Blocked tunnel at ' + i / 10);
    if (i >= 0 && i <= 28) assert.ok(eyeHeight(x, y) < 1.1);
  }
  assert.equal(eyeHeight(...start.pos), 1.55);
});

test('central-art-park · every tour stop can be reached on foot from the entrance', t => {
  const [x0, y0, x1, y1] = bounds, step = .159;
  const nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step);
  const index = (x, y) => Math.round((x - x0) / step) + Math.round((y - y0) / step) * nx;
  const cells = new Uint8Array(nx * ny);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = free(x0 + i % nx * step, y0 + Math.floor(i / nx) * step);
  }
  const queue = [index(...start.pos)];
  assert.equal(cells[queue[0]], 1);
  cells[queue[0]] = 2;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const v of [p - 1, p + 1, p - nx, p + nx]) {
      if (cells[v] === 1) { cells[v] = 2; queue.push(v); }
    }
  }
  for (const { id, view: { pos: [x, y, z] } } of stops) {
    assert.ok(free(x, y), id);
    assert.equal(cells[index(x, y)], 2, id);
    assert.ok(Math.abs(z - walkHeight(x, y) - eyeHeight(x, y)) < .11, id);
  }
  t.diagnostic(queue.length + ' reachable cells, ' + park.equipment.length + ' stops');
});

test('central-art-park · walking repeatedly into corners never leaves the camera inside', () => {
  for (const { id, view: { pos } } of stops) {
    for (let i = 0; i < 28; i++) {
      const p = { x: pos[0], y: pos[1] };
      const dx = Math.cos(i * 2.399) * .096, dy = Math.sin(i * 2.399) * .096;
      for (let j = 0; j < 144; j++) {
        moveBy(p, dx, dy, colliders);
        assert.ok(free(p.x, p.y), id);
      }
    }
  }
});
