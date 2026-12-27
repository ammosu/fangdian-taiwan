import { Box3, BufferAttribute, BufferGeometry, Frustum, Matrix4, Mesh, Sphere, Vector3 } from 'three';

// 1.0 is an exact byte value, with headroom for brighter foliage. Positions
// still use 32-bit floats, including fine slide and net connections.
export const tintScale = 128;

// The export keeps each piece of furniture independently editable. The
// browser can combine pieces sharing a finish into a single draw. Break
// long runs and groves into smaller cells for visibility checks.
function cellSize({ name, material }) {
  if (name === 'Distant canopy' || name.startsWith('Tree belt ')) return 15;
  if (name === 'Sand beds' || name === 'Boardwalk' || name === 'Swing path') return 4;
  if (material === 'ground' || ['Playground trees', 'Clipped hedges', 'Raised path'].includes(name)) return 6;
  return 0;
}

function partition(part, offset, Index) {
  const { position, index } = part;
  const size = index.length > 2400 ? cellSize(part) : 0;
  if (!size) {
    const indices = new Index(index.length);
    for (let i = 0; i < index.length; i++) indices[i] = index[i] + offset;
    return [{ indices, bounds: new Box3().setFromArray(position) }];
  }
  const cells = new Map(), point = new Vector3();
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3;
    const key = Math.floor(position[a] / size) + 256 * Math.floor(position[a + 1] / size);
    let cell = cells.get(key);
    if (!cell) {
      cell = { indices: [], bounds: new Box3() };
      cells.set(key, cell);
    }
    // Include all three vertices in the bounds even when an edge spans
    // the grid. A frustum cut must never leave a crack in the ground.
    for (let j = i; j < i + 3; j++) {
      cell.indices.push(index[j] + offset);
      cell.bounds.expandByPoint(point.fromArray(position, index[j] * 3));
    }
  }
  return [...cells.values()];
}

function pack(parts, scale, shade) {
  const count = parts.reduce((n, p) => n + p.color.length, 0);
  const length = parts.reduce((n, p) => n + p.index.length, 0);
  const Index = count < 65536 ? Uint16Array : Uint32Array;
  const position = new Float32Array(count * 3), normal = new Int16Array(count * 3);
  const uv = new Float32Array(count * 2), color = new Uint8Array(count * 3);
  const cells = [];
  let offset = 0;
  for (const p of parts) {
    position.set(p.position, offset * 3);
    for (let i = 0; i < p.uv.length; i++) uv[2 * offset + i] = p.uv[i] / scale;
    for (let i = 0; i < p.normal.length; i++) normal[3 * offset + i] = Math.round(p.normal[i] * 32767);
    const ao = shade(p);
    for (let i = 0; i < p.color.length; i++) {
      const value = p.color[i] * (ao ? ao[i] / 255 : 1), k = 3 * (i + offset);
      color[k] = color[k + 1] = color[k + 2] = Math.min(255, Math.round(tintScale * value));
    }
    cells.push(...partition(p, offset, Index));
    offset += p.color.length;
  }
  const attrs = {
    position: new BufferAttribute(position, 3),
    normal: new BufferAttribute(normal, 3, true),
    uv: new BufferAttribute(uv, 2),
    color: new BufferAttribute(color, 3, true),
  };
  return { cells, attrs, Index, length };
}

// Keep large batches in quadrants around the main walkway. The cells in
// each quadrant share one static index buffer, sorted in viewing order
// from the centre. Only the span between visible end cells is submitted.
function batches(parts, material, scale, shade, frustum) {
  const { cells, attrs, Index, length } = pack(parts, scale, shade);
  const regions = new Map(), center = new Vector3();
  for (const cell of cells) {
    cell.bounds.getCenter(center);
    cell.angle = Math.atan2(center.y, center.x);
    const region = length > 18000 ? (center.x < 0 ? 1 : 0) + (center.y < -2 ? 2 : 0) : 0;
    if (!regions.has(region)) regions.set(region, []);
    regions.get(region).push(cell);
  }
  const meshes = [];
  for (const region of regions.values()) {
    const geo = new BufferGeometry(), bounds = new Box3();
    for (const [key, attr] of Object.entries(attrs)) geo.setAttribute(key, attr);
    const index = new Index(region.reduce((n, c) => n + c.indices.length, 0));
    let first = 0;
    region.sort((a, b) => a.angle - b.angle);
    for (const cell of region) {
      bounds.union(cell.bounds);
      cell.first = first;
      index.set(cell.indices, first);
      first += cell.indices.length;
      cell.end = first;
      cell.indices = null;
    }
    geo.setIndex(new BufferAttribute(index, 1));
    geo.boundingSphere = bounds.getBoundingSphere(new Sphere());
    const mesh = new Mesh(geo, material);
    meshes.push(mesh);
    if (region.length === 1) continue;
    // Objects behind the camera can still cast a shadow. Restore the full
    // range during a shadow pass, including after WebGL context recovery.
    mesh.onBeforeShadow = () => geo.setDrawRange(0, index.length);
    mesh.onBeforeRender = () => {
      let lo = 0, hi = region.length - 1;
      while (lo <= hi && !frustum.intersectsBox(region[lo].bounds)) lo++;
      while (hi > lo && !frustum.intersectsBox(region[hi].bounds)) hi--;
      if (lo <= hi) geo.setDrawRange(region[lo].first, region[hi].end - region[lo].first);
      else geo.setDrawRange(0, 0);
    };
  }
  return meshes;
}

export function addGroups(scene, parts, materials, mats, shade) {
  const groups = new Map(), frustum = new Frustum(), matrix = new Matrix4();
  scene.onBeforeRender = (renderer, scene, camera) => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  };
  for (const p of parts) {
    const distant = /^(Distant |Tree belt |City )/.test(p.name);
    const cast = p.name !== 'Ground', name = p.material;
    const key = name + (distant ? '/far' : cast ? '/solid' : '/floor');
    if (!groups.has(key)) groups.set(key, { name, distant, cast, items: [] });
    groups.get(key).items.push(p);
  }
  for (const [key, { name, items, distant, cast }] of groups) {
    const mat = materials[name];
    for (const mesh of batches(items, mat, mats[name].tex?.repeat || 1, shade, frustum)) {
      mesh.name = key;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = cast;
      mesh.receiveShadow = !distant;
      // Let opaque foreground objects occlude expensive leaf and sky pixels.
      mesh.renderOrder = (distant ? 3 : 0) + (mat.alphaTest ? 2 : name === 'ground' ? 1 : 0);
      scene.add(mesh);
    }
  }
}
