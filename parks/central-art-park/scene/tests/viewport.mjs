import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { entryView, frameStop, nearDistance, stickVector, walkFov } from '../src/controls.js';
import { pinPositions } from '../src/plan.js';
import { Resolution } from '../src/resolution.js';
import { towers } from '../model/towers.js';

test('central-art-park · touch stick has a dead zone and equal speed in all directions', () => {
  const speed = (x, y) => {
    const { dx, dy } = stickVector(x, y);
    return Math.hypot(dx, dy);
  };
  assert.equal(speed(0, 0), 0);
  assert.equal(speed(3, 4), 0);
  let last = 0;
  for (let r = 6; r <= 76; r++) {
    const v = speed(r, 0);
    assert.ok(v >= last - 1e-9 && v <= 1.000001);
    assert.ok(Math.abs(v - speed(r * .6, -r * .8)) < 1e-9);
    last = v;
  }
  assert.ok(speed(12, 0) < .15);
  assert.equal(speed(0, 46), 1);
});

test('central-art-park · aerial depth separates the raised paths while walking retains a close near plane', () => {
  for (const z of [.99, 1.55, 3.2, 4.7, 9]) assert.equal(nearDistance(z), .045);
  const camera = new PerspectiveCamera(54, 1.6, .045, 220);
  for (const d of [44, 66, 94, 94 * 1.24]) {
    camera.near = nearDistance(d * Math.sin(.36));
    camera.updateProjectionMatrix();
    const depth = distance => new Vector3(0, 0, -distance).applyMatrix4(camera.projectionMatrix).z;
    // Check the two levels under the rail pattern on a 24-bit depth buffer.
    assert.ok((depth(d) - depth(d - .006)) * 2 ** 23 > 3);
  }
});

test('central-art-park · slow gestures never permanently lower the resting resolution', () => {
  for (const [w, h, dpr, small] of [[390, 844, 3, true], [1440, 900, 2, false], [3840, 2160, 2, false]]) {
    const res = new Resolution(small, false);
    res.resize(w, h, dpr);
    const full = res.sample(0, false);
    assert.ok(Math.floor(w * full) * Math.floor(h * full) <= (small ? 1480000 : 3690000));
    for (let i = 0; i < 8; i++) assert.equal(res.sample(.064, true), full);
    const low = res.sample(.064, true);
    assert.ok(low < full || full <= .8);
    for (let i = 0; i < 90; i++) res.sample(.016, true);
    assert.ok(res.moving > low || low === full);
    assert.equal(res.sample(0, false), full);
  }
  const shot = new Resolution(false, true);
  shot.resize(1920, 1080, 2);
  for (let i = 0; i < 20; i++) assert.equal(shot.sample(.1, true), 2);
});

export function checkViews(parts, equipment) {
  test('central-art-park · map numbers stay apart and still cover their real anchors', () => {
    const anchors = equipment.map(s => s.at);
    for (const pixels of [5, 6.4, 8.5, 9, 10, 12]) {
      const { points, scale } = pinPositions(anchors, pixels);
      for (const [i, [x, y]] of points.entries()) {
        assert.ok(Math.hypot(x - anchors[i][0], y - anchors[i][1]) < scale * .975);
        for (const [u, v] of points.slice(i + 1)) assert.ok(Math.hypot(x - u, y - v) > scale * 2.05);
      }
    }
  });

  test('central-art-park · tower tops and chute exits fit the entry and tour cameras', () => {
    const camera = new PerspectiveCamera();
    camera.up.set(0, 0, 1);
    for (const [w, h] of [[320, 568], [390, 844], [412, 915], [768, 1024], [512, 294],
      [568, 320], [844, 390], [1024, 768], [1440, 900], [1920, 1080]]) {
      camera.aspect = w / h;
      for (const tower of towers) {
        const id = 'tube-' + tower.name.toLowerCase();
        const stop = equipment.find(s => s.id === id);
        const run = parts.find(p => p.name === 'Tube slide ' + tower.name && p.material === 'runout');
        for (const tour of [false, true]) {
          const view = tour ? stop.view : entryView(w / h);
          camera.position.set(...view.pos);
          if (tour) {
            const { yaw, pitch, fov } = frameStop(stop, w / h, h);
            camera.fov = fov;
            camera.lookAt(camera.position.clone().add(new Vector3(Math.sin(yaw), Math.cos(yaw), Math.tan(pitch))));
          } else {
            camera.fov = walkFov(w / h);
            camera.lookAt(...view.look);
          }
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          const point = new Vector3(tower.x, tower.y, tower.top).project(camera);
          const msg = id + ' at ' + w + '×' + h;
          assert.ok(Math.abs(point.x) < .96 && Math.abs(point.y) < .94, msg);
          for (let i = run.color.length - 33; i < run.color.length; i++) {
            point.fromArray(run.position, 3 * i).project(camera);
            assert.ok(Math.abs(point.x) < .97 && Math.abs(point.y) < .97, msg);
            if (tour && w < h) assert.ok((point.y + 1) * h / 2 > 172, msg);
            if (tour && h <= 500) assert.ok((point.y + 1) * h / 2 > 55, msg);
          }
        }
      }
    }
  });
}
