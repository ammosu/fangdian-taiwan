import assert from 'node:assert/strict';
import { Box3, Frustum, Matrix4, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { addGroups } from '../src/batches.js';
import { frameStop, walkFov } from '../src/controls.js';

// Test the same static buffers and camera callbacks used by WebGL, without
// depending on a particular browser, GPU or frame rate.
export function checkBatches(t, parts, mats, shade, stops) {
  const scene = new Scene(), camera = new PerspectiveCamera(58, 16 / 9, .045, 220);
  const materials = Object.fromEntries(Object.keys(mats).map(name => [name, new MeshBasicMaterial()]));
  addGroups(scene, parts, materials, mats, shade);
  const buffers = new Set();
  let total = 0;
  for (const { geometry: g } of scene.children) {
    const { position, normal, color, uv } = g.attributes;
    assert.equal(position.count, normal.count);
    assert.equal(position.count, color.count);
    assert.equal(position.count, uv.count);
    assert.ok(g.index.array.every(i => i < position.count));
    for (const attr of [position, normal, color, uv, g.index]) buffers.add(attr.array.buffer);
    total += g.index.count;
  }
  assert.equal(total, parts.reduce((n, p) => n + p.index.length, 0));
  const bytes = [...buffers].reduce((n, b) => n + b.byteLength, 0);
  assert.ok(bytes < 16e6, 'GPU vertex and index buffer budget exceeded');

  const frustum = new Frustum(), box = new Box3(), v = new Vector3();
  camera.up.set(0, 0, 1);
  const counts = [];
  const views = [...stops, ...stops.slice(2).map(s => ({ ...s, narrow: true }))];
  for (const stop of views) {
    const { id, view: { pos, look } } = stop;
    const narrow = id === 'portrait' || stop.narrow;
    camera.aspect = narrow ? 390 / 844 : 16 / 9;
    camera.position.set(...pos);
    if (id === 'portrait' || id === 'entrance') {
      camera.fov = walkFov(camera.aspect);
      camera.lookAt(...look);
    } else {
      const { yaw, pitch, fov } = frameStop(stop, camera.aspect, narrow ? 844 : 900);
      camera.fov = fov;
      camera.lookAt(v.set(Math.sin(yaw), Math.cos(yaw), Math.tan(pitch)).add(camera.position));
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    scene.onBeforeRender(null, scene, camera);
    let triangles = 0;
    for (const mesh of scene.children) {
      if (!frustum.intersectsObject(mesh)) continue;
      mesh.onBeforeRender();
      const { index, attributes, drawRange } = mesh.geometry;
      const start = drawRange.start, end = Math.min(start + drawRange.count, index.count);
      assert.ok(start % 3 === 0 && end % 3 === 0 && start <= end && end <= index.count);
      triangles += (end - start) / 3;
      // Every omitted triangle must lie wholly outside at least one plane.
      for (let i = 0; i < index.count; i += 3) {
        if (i >= start && i < end) continue;
        box.makeEmpty();
        for (let j = 0; j < 3; j++) {
          box.expandByPoint(v.fromBufferAttribute(attributes.position, index.getX(i + j)));
        }
        assert.ok(!frustum.intersectsBox(box), id + ' incorrectly clipped ' + mesh.name);
      }
      mesh.onBeforeShadow();
      assert.equal(drawRange.start, 0);
      assert.ok(drawRange.count >= index.count, 'Shadow lost on ' + mesh.name);
    }
    assert.ok(triangles > 0);
    counts.push(triangles);
  }
  assert.ok(counts[0] < 310000 && counts[1] < 260000, 'Check entrance culling');
  t.diagnostic(bytes + ' geometry bytes, ' + scene.children.length + ' batches, ' +
    counts.slice(0, 2).join(' / ') + ' entry triangles (wide / portrait)');
}
