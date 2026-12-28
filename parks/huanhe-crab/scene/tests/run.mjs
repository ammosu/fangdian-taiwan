import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { buildPark, buildParkAsync } from '../model/park.js';
import { readLight } from '../model/light.js';
import { bounds, extent, pit, inside, terrain, walkHeight } from '../model/terrain.js';
import { crab, slides, bays, local } from '../model/crab.js';
import { floodlights } from '../model/surroundings.js';
import { collide, entryView, frameStop, moveBy, nearDistance, portraitStart, start, stickVector, walkFov } from '../src/controls.js';
import { pinPositions } from '../src/plan.js';
import { Resolution } from '../src/resolution.js';
import { addGroups } from '../src/batches.js';
import { stops } from '../stops.js';

const root = path.resolve(import.meta.dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative));
const json = relative => JSON.parse(read(relative));
const park = json('../park.json'), plan = json('../plan.json'), { mats } = json('assets/scene.json');
const { parts, colliders } = buildPark();
const light = readLight(new Uint8Array(read('assets/light.bin')));
const views = [{ id: 'start', view: start }, { id: 'portrait', view: portraitStart }, ...stops];
const free = (x, y) => { const q = collide({ x, y }, colliders); return Math.hypot(q.x - x, q.y - y) < 1e-5; };
const T = (name, f) => test('huanhe-crab · ' + name, f);

T('the browser builds the same model as the light baker', async () => {
  let last = 0;
  const model = await buildParkAsync(p => { assert.ok(p > last && p <= 1); last = p; });
  assert.equal(last, 1);
  assert.deepEqual(model.colliders, colliders);
  assert.equal(model.parts.length, parts.length);
  for (const [i, part] of model.parts.entries()) assert.deepEqual(part, parts[i], part.name);
});

T('finite geometry, unit normals, outward faces and triangle budget', t => {
  let triangles = 0;
  for (const { name, material, position: p, normal: n, index: f, uv, color } of parts) {
    const label = name + '/' + material;
    assert.ok(p.length === color.length * 3 && n.length === p.length && uv.length === color.length * 2 && f.length % 3 === 0, label);
    assert.ok(p.every(v => Number.isFinite(v) && Math.abs(v) < 150) && uv.every(Number.isFinite) && color.every(Number.isFinite), label);
    for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < .005, label);
    for (let i = 0; i < f.length; i += 3) {
      const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3];
      const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
      const q = [y * w - z * v, z * u - x * w, x * v - y * u], area = Math.hypot(...q);
      assert.ok(area > 1e-11, label + ' has a degenerate face or invalid index at ' + [p[a], p[a + 1], p[a + 2]]);
      const dot = [0, 1, 2].reduce((s, k) => s + q[k] * (n[a + k] + n[b + k] + n[c + k]), 0);
      assert.ok(dot >= -.45 * area, label + ' has a reversed face at ' + [p[a], p[a + 1], p[a + 2]]);
    }
    triangles += f.length / 3;
  }
  assert.ok(triangles < 500000);
  t.diagnostic(triangles + ' triangles, ' + parts.length + ' part/material pairs');
});

T('every mesh has a material and matching baked light', t => {
  let lit = 0, sum = 0;
  for (const p of parts) {
    assert.ok(mats[p.material], p.material);
    // The floor has its own light map, and glowing parts are drawn unlit.
    if (p.material === 'ground' || mats[p.material].glow) continue;
    const baked = light.of(p);
    assert.equal(baked?.length, 3 * p.color.length, 'Rebake the light for ' + p.name + '/' + p.material);
    for (const v of baked) { lit += v > 4; sum++; }
  }
  assert.ok(lit / sum > .7, 'Most vertices should receive some light');
  t.diagnostic((lit / sum * 100).toFixed(1) + '% of samples are lit');
});

T('textures are complete WebP files and all of them are used', () => {
  const source = fs.readdirSync(path.join(root, 'src')).map(f => read('src/' + f).toString()).join('\n');
  const named = new Set(Object.values(mats).filter(m => m.tex).map(m => m.tex.f));
  for (const f of fs.readdirSync(path.join(root, 'assets/tex'))) assert.ok(named.has('tex/' + f), 'Unused texture ' + f);
  for (const f of fs.readdirSync(path.join(root, 'assets')).filter(f => f.endsWith('.webp'))) { assert.ok(source.includes("'" + f + "'"), 'Unused texture ' + f); named.add(f); }
  for (const f of named) {
    const b = read('assets/' + f);
    assert.equal(b.toString('ascii', 8, 12), 'WEBP', f);
    assert.equal(b.readUInt32LE(4) + 8, b.length, f);
  }
});

T('shipped files hold no local paths or image metadata', () => {
  const visit = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? visit(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  const local = new RegExp(['[A-Za-z]:[\\\\/]+User' + 's', '/hom' + 'e/', '/User' + 's/', 'AppDat' + 'a'].join('|'), 'i');
  for (const f of visit(path.dirname(root))) {
    const bytes = fs.readFileSync(f), text = bytes.toString('latin1');
    assert.ok(!local.test(text) && !local.test(bytes.toString('utf16le')), f);
    if (/\.(webp|jpg)$/.test(f)) assert.ok(!/Exif\0|ns\.adobe\.com|EXIF/.test(text), f + ' has metadata');
  }
});

T('the ground covers the baked area and follows the walking surface', t => {
  const { position: p, index: f } = parts.find(p => p.material === 'ground');
  let area = 0, max = 0;
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3], det = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1]);
    assert.ok(det > 0, 'folded ground');
    area += det / 2;
    const x = (p[a] + p[b] + p[c]) / 3, y = (p[a + 1] + p[b + 1] + p[c + 1]) / 3, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
    if (inside(pit, x, y) || y < -8 || x < 1) max = Math.max(max, Math.abs(z - terrain(x, y)));
  }
  const whole = (extent[2] - extent[0]) * (extent[3] - extent[1]);
  assert.ok(whole - area >= 0 && whole - area < .8, 'Only the slits under the two tunnel hoods may be open');
  assert.ok(max < .06);
  t.diagnostic('largest height difference outside the turtle ' + (max * 100).toFixed(1) + ' cm');
});

T('equipment counts match the footage', () => {
  assert.equal(floodlights.length, 5);
  assert.equal(Object.keys(slides).length, 2);
  assert.ok(slides.high[0][2] > slides.low[0][2] + 1, 'one slide starts from the upper level');
  for (const [name, path] of Object.entries(slides)) {
    for (let i = 1; i < path.length; i++) assert.ok(path[i][2] < path[i - 1][2], name + ' slide runs uphill');
    assert.ok(inside(pit, ...path.at(-1)), name + ' slide ends in the gravel');
  }
  // Eight ribs, two climbing walls and the claw all stand in the pit.
  for (let i = 0; i < 8; i++) assert.ok(inside(pit, ...local(crab.phase + 45 * i)(2.95, 0, 0)));
  for (const a of [bays.s, bays.w]) assert.ok(inside(pit, ...local(a)(5.6, 0, 0)));
  for (const name of ['High climbing wall', 'Brown climbing wall', 'Deck climbing board', 'Claw ramp', 'High tube slide', 'Low tube slide', 'Head slide', 'Turtle tunnel', 'Rope spinner', 'Turtle holds']) assert.ok(parts.some(p => p.name === name), name);
});

T('park page and viewer share the same stations', () => {
  if (park.equipment) assert.deepEqual(park.equipment, stops);
  assert.equal(new Set(stops.map(s => s.id)).size, stops.length);
  const [x0, y0, x1, y1] = plan.bounds;
  for (const { id, name, note, at: [x, y] } of stops) {
    assert.ok(/^[a-z-]+$/.test(id) && name && note, id);
    assert.ok(x > x0 && x < x1 && y > y0 && y < y1, id + ' is off the plan');
  }
});

T('every station can be reached on foot from the start', t => {
  const [x0, y0, x1, y1] = bounds, step = .15, nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step);
  const at = (x, y) => Math.round((x - x0) / step) + Math.round((y - y0) / step) * nx;
  const cells = new Uint8Array(nx * ny);
  for (let i = 0; i < cells.length; i++) cells[i] = free(x0 + i % nx * step, y0 + Math.floor(i / nx) * step);
  const queue = [at(...start.pos)];
  assert.equal(cells[queue[0]], 1); cells[queue[0]] = 2;
  for (let i = 0; i < queue.length; i++) for (const v of [queue[i] - 1, queue[i] + 1, queue[i] - nx, queue[i] + nx]) if (cells[v] === 1) { cells[v] = 2; queue.push(v); }
  for (const { id, view: { pos: [x, y, z] } } of views) {
    assert.ok(free(x, y), id + ' starts inside something');
    assert.equal(cells[at(x, y)], 2, id + ' is cut off');
    assert.ok(Math.abs(z - walkHeight(x, y) - 1.5) < .12, id);
  }
  assert.ok(!free(crab.x, crab.y), 'the crab is solid');
  t.diagnostic(queue.length + ' reachable cells, ' + stops.length + ' stations');
});

T('walking into equipment never leaves the walker inside', t => {
  let steps = 0;
  for (const { id, view: { pos } } of views) for (let i = 0; i < 30; i++) {
    const p = { x: pos[0], y: pos[1] }, dx = Math.cos(i * 2.399) * .096, dy = Math.sin(i * 2.399) * .096;
    for (let j = 0; j < 170; j++, steps++) { moveBy(p, dx, dy, colliders); assert.ok(free(p.x, p.y), id + ' ' + [p.x, p.y]); }
  }
  t.diagnostic(steps + ' steps');
});

T('merged batches keep every triangle and stay within budget', t => {
  const scene = new Scene(), materials = Object.fromEntries(Object.keys(mats).map(n => [n, new MeshBasicMaterial()]));
  addGroups(scene, parts, materials, mats, light);
  let total = 0, bytes = 0;
  for (const mesh of scene.children) {
    assert.ok(mesh instanceof Mesh);
    const { index, attributes } = mesh.geometry, count = attributes.position.count;
    for (const a of Object.values(attributes)) { assert.equal(a.count, count); bytes += a.array.byteLength; }
    assert.ok(index.array.every(i => i < count)); total += index.count; bytes += index.array.byteLength;
  }
  assert.equal(total, parts.reduce((n, p) => n + p.index.length, 0));
  assert.ok(bytes < 20e6 && scene.children.length < 160);
  t.diagnostic((bytes / 1e6).toFixed(1) + ' MB geometry, ' + scene.children.length + ' draws at most');
});

T('main subjects fit the start and tour pictures on common screens', () => {
  const camera = new PerspectiveCamera(); camera.up.set(0, 0, 1);
  const sees = (points, label, limit = .97) => { camera.updateProjectionMatrix(); camera.updateMatrixWorld(); for (const p of points) { const v = new Vector3(...p).project(camera); assert.ok(v.z < 1 && Math.abs(v.x) < limit && Math.abs(v.y) < limit, label + ' ' + p + ' -> ' + v.x.toFixed(2) + ',' + v.y.toFixed(2)); } };
  const [cx, cy] = [crab.x, crab.y];
  const subject = { crab: [[cx, cy, 3.8], [cx, cy, 1.2]], 'high-slide': [slides.high[2], slides.high.at(-1)], 'low-slide': [slides.low.at(-1), slides.low[2]], 'high-wall': [local(bays.s)(4.4, 0, 3), local(bays.s)(5.5, 0, .3)], 'brown-wall': [local(bays.w)(4.4, 0, 3), local(bays.w)(5.1, 0, 1.2)],
    claw: [[-3.8, -3, .1], [-6.3, -2.2, 2]], turtle: [[6.6, -1.7, 1.6], [4.7, -6.5, .4]], 'wide-slide': [[11.8, -7.3, .3], [10.4, -6, 1.1]], tunnel: [[8.06, -6.42, .4]], spinner: [[4.55, -10.87, 2.3], [4.55, -10.87, .3]], ducks: [[1.42, -13.52, 1.3], [.11, -16.83, 1.3]] };
  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [568, 320], [844, 390], [1280, 800], [1920, 1080]]) {
    camera.aspect = w / h;
    const first = entryView(w / h); camera.position.set(...first.pos); camera.lookAt(...first.look); camera.fov = walkFov(w / h);
    sees([[cx, cy, 3.8], [cx, cy, .3]], 'start at ' + w + 'x' + h);
    for (const stop of stops) {
      const { yaw, pitch, fov } = frameStop(stop, w / h, h);
      camera.position.set(...stop.view.pos); camera.fov = fov;
      camera.lookAt(camera.position.clone().add(new Vector3(Math.sin(yaw), Math.cos(yaw), Math.tan(pitch))));
      assert.ok(subject[stop.id], stop.id); sees(subject[stop.id], stop.id + ' at ' + w + 'x' + h);
    }
  }
});

T('touch stick, plan numbers, depth range and resolution behave', () => {
  const speed = (x, y) => { const { dx, dy } = stickVector(x, y); return Math.hypot(dx, dy); };
  assert.equal(speed(3, 4), 0); assert.equal(speed(0, 46), 1);
  for (let r = 6, last = 0; r <= 76; r++) { const v = speed(r, 0); assert.ok(v >= last - 1e-9 && v <= 1.000001 && Math.abs(v - speed(r * .6, -r * .8)) < 1e-9); last = v; }
  const anchors = stops.map(s => s.at);
  for (const pixels of [8.5, 9, 10, 12, 20]) {
    const { points, scale } = pinPositions(anchors, pixels);
    points.forEach(([x, y], i) => { assert.ok(Math.hypot(x - anchors[i][0], y - anchors[i][1]) < scale * .975, stops[i].id); for (const [u, v] of points.slice(i + 1)) assert.ok(Math.hypot(x - u, y - v) > scale * 1.95, stops[i].id); });
  }
  for (const z of [1.5, 3.2, 8]) assert.equal(nearDistance(z), .05);
  const res = new Resolution(true, false); res.resize(390, 844, 3);
  const full = res.sample(0, false); for (let i = 0; i < 12; i++) res.sample(.064, true);
  assert.equal(res.sample(0, false), full);
});
