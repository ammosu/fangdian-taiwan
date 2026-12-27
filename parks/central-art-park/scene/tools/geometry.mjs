// In-memory model -> temporary raw geometry for the offline ray tracer.
// Usage: node geometry.mjs <directory outside the repository>
import fs from 'node:fs';
import path from 'node:path';
import { buildPark } from '../model/park.js';

const out = process.argv[2];
if (!out) throw new Error('Specify a temporary directory for the bake');
fs.mkdirSync(out, { recursive: true });
const { parts } = buildPark(), buffers = [], surfaces = [], meshes = [];
for (const p of parts) {
  const name = p.name + '/' + p.material;
  meshes.push({ name, n: p.position.length / 3, i: p.index.length });
  buffers.push(Buffer.from(p.position.buffer), Buffer.from(p.normal.buffer), Buffer.from(new Uint32Array(p.index).buffer));
  if (process.argv.includes('--probe')) surfaces.push(Buffer.from(p.uv.buffer), Buffer.from(p.color.buffer));
}
fs.writeFileSync(path.join(out, 'model.bin'), Buffer.concat(buffers));
if (surfaces.length) fs.writeFileSync(path.join(out, 'probe.bin'), Buffer.concat(surfaces));
fs.writeFileSync(path.join(out, 'meshes.json'), JSON.stringify(meshes));
