import { Box3, BufferAttribute, BufferGeometry, Mesh, Sphere } from 'three';

// Pieces sharing a finish become one draw. Wide groups are cut into four
// regions of the park, so views from one corner skip what is behind them.
const region = p => {
  if (/^(Far canopy|City beyond|Surrounding ground|Tree belt)$/.test(p.name)) return 'far';
  const box = new Box3().setFromArray(p.position), x = (box.min.x + box.max.x) / 2, y = (box.min.y + box.max.y) / 2;
  return y < -14.5 ? 'south' : x < -.6 ? 'crab' : 'turtle';
};
export function addGroups(scene, parts, materials, mats, light) {
  const groups = new Map();
  for (const p of parts) {
    const key = p.material + '/' + (p.material === 'ground' ? 'floor' : region(p));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  for (const [key, items] of groups) {
    const name = items[0].material, mat = materials[name], scale = mats[name].tex?.repeat || 1;
    const count = items.reduce((n, p) => n + p.color.length, 0), length = items.reduce((n, p) => n + p.index.length, 0);
    const position = new Float32Array(count * 3), normal = new Int16Array(count * 3), uv = new Float32Array(count * 2), glow = new Uint8Array(count * 3);
    const index = new (count < 65536 ? Uint16Array : Uint32Array)(length);
    let v = 0, f = 0;
    for (const p of items) {
      position.set(p.position, v * 3);
      for (let i = 0; i < p.normal.length; i++) normal[3 * v + i] = Math.round(p.normal[i] * 32767);
      for (let i = 0; i < p.uv.length; i++) uv[2 * v + i] = p.uv[i] / scale;
      const baked = light?.of(p);
      for (let i = 0; i < p.color.length; i++) for (let c = 0; c < 3; c++) glow[3 * (v + i) + c] = Math.min(255, (baked ? baked[3 * i + c] : 110) * Math.sqrt(p.color[i]));
      for (let i = 0; i < p.index.length; i++) index[f + i] = p.index[i] + v;
      v += p.color.length; f += p.index.length;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(position, 3)); geo.setAttribute('normal', new BufferAttribute(normal, 3, true));
    geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setAttribute('light', new BufferAttribute(glow, 3, true));
    geo.setIndex(new BufferAttribute(index, 1));
    geo.boundingSphere = new Box3().setFromArray(position).getBoundingSphere(new Sphere());
    const mesh = new Mesh(geo, mat);
    mesh.name = key; mesh.matrixAutoUpdate = false;
    // Opaque equipment first; leaves and the distance only where still visible.
    mesh.renderOrder = (key.endsWith('/far') ? 3 : 0) + (mat.alphaTest ? 2 : name === 'ground' ? 1 : 0);
    scene.add(mesh);
  }
}
