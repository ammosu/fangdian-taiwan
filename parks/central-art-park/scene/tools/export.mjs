// Generate a single, editable, offline glTF 2.0 file from the web model.
// Usage: node export.mjs destination.glb scratch-directory [ground resolution]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Color } from 'three';
import { buildPark } from '../model/park.js';
import { readShade } from '../model/shade.js';
import manifest from '../assets/scene.json' with { type: 'json' };

const [file, temporary, quality = '4096'] = process.argv.slice(2);
if (!file?.endsWith('.glb') || !temporary) throw new Error('Specify destination.glb and a scratch directory');
const size = Number(quality);
if (!Number.isInteger(size) || size < 512 || size > 8192) throw new Error('Use a ground texture size from 512 to 8192');
const scratch = path.resolve(temporary);
const script = fileURLToPath(new URL('./portable.py', import.meta.url));
execFileSync(process.env.PYTHON || 'python', ['-B', script, scratch, String(size)], { stdio: 'inherit' });
const images = JSON.parse(fs.readFileSync(path.join(scratch, 'portable.json'), 'utf8'));
const shade = readShade(fs.readFileSync(new URL('../assets/shade.bin', import.meta.url)));
const { parts } = buildPark();
const title = '中央藝文公園（華山大草原遊戲場）';
const doc = {
  asset: {
    version: '2.0', generator: 'fangdian-taiwan / central-art-park',
    copyright: '放電去哪裡 / ammosu • CC BY 4.0 • https://github.com/ammosu/fangdian-taiwan',
  },
  scene: 0, scenes: [{
    name: title, nodes: [],
    extras: { model: '依現場影片推估的遊戲場模型。尺度、隧道後段與周邊環境均為近似。', units: 'metres' },
  }],
  nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [],
  materials: [], textures: [], images: [],
  samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
};

const chunks = [];
let bytes = 0;
function view(data, target) {
  const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const padding = (4 - b.length % 4) % 4;
  chunks.push(b, Buffer.alloc(padding));
  const id = doc.bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: b.length, target }) - 1;
  bytes += b.length + padding;
  return id;
}

function accessor(data, n, options = {}) {
  const componentType = data instanceof Float32Array ? 5126 : data instanceof Uint32Array ? 5125
    : data instanceof Uint16Array ? 5123 : 5121;
  const attribute = {
    bufferView: view(data, n === 1 ? 34963 : 34962), componentType,
    count: data.length / n, type: n === 1 ? 'SCALAR' : 'VEC' + n, ...options,
  };
  return doc.accessors.push(attribute) - 1;
}

const textures = new Map();
for (const [key, name] of Object.entries(images)) {
  const mimeType = name.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const bufferView = view(fs.readFileSync(path.join(scratch, name)));
  const source = doc.images.push({ name, mimeType, bufferView }) - 1;
  textures.set(key, doc.textures.push({ sampler: 0, source }) - 1);
}
const materials = new Map();
for (const [name, mat] of Object.entries(manifest.mats)) {
  if (!parts.some(p => p.material === name)) continue;
  const pbr = {
    baseColorFactor: [...new Color(mat.color).toArray(), name === 'canvas' ? .81 : 1],
    metallicFactor: mat.metalness, roughnessFactor: mat.roughness,
  };
  if (mat.tex) pbr.baseColorTexture = { index: textures.get(mat.tex.f) };
  const value = { name, pbrMetallicRoughness: pbr, doubleSided: true };
  if (name === 'canvas') value.alphaMode = 'BLEND';
  else if (mat.cutoff) Object.assign(value, { alphaMode: 'MASK', alphaCutoff: mat.cutoff });
  materials.set(name, doc.materials.push(value) - 1);
}

function extremes(positions) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const data of positions) {
    for (let i = 0; i < data.length; i++) {
      const axis = i % 3;
      if (data[i] < min[axis]) min[axis] = data[i];
      if (data[i] > max[axis]) max[axis] = data[i];
    }
  }
  return { min, max };
}

// Convert +Z up to glTF's +Y up with a proper rotation, preserving winding.
// The origin of each editable object is at the centre of its footprint.
const axis = ([x, y, z]) => [x, z, -y];
function rotate(a, center = [0, 0, 0]) {
  const [x, y, z] = center;
  for (let i = 0; i < a.length; i += 3) {
    const v = a[i + 1] - y;
    a[i] -= x;
    a[i + 1] = a[i + 2] - z;
    a[i + 2] = -v;
  }
  return a;
}

function primitive(p, center) {
  const m = manifest.mats[p.material], repeat = m.tex?.repeat || 1;
  const position = rotate(p.position, center);
  const color = new Uint8Array(p.color.length * 4);
  const light = shade(p);
  if (!light && p.material !== 'ground') throw new Error('Run bake.py after changing ' + p.name);
  for (let i = 0; i < p.color.length; i++) {
    const v = Math.min(255, Math.round(p.color[i] * (light?.[i] ?? 255)));
    color.fill(v, i * 4, i * 4 + 3);
    color[i * 4 + 3] = 255;
    p.uv[i * 2] /= repeat;
    p.uv[i * 2 + 1] = 1 - p.uv[i * 2 + 1] / repeat;
  }
  const attributes = {
    POSITION: accessor(position, 3, extremes([position])),
    NORMAL: accessor(rotate(p.normal), 3),
    COLOR_0: accessor(color, 4, { normalized: true }),
  };
  if (m.tex) attributes.TEXCOORD_0 = accessor(p.uv, 2);
  return { attributes, indices: accessor(p.index, 1), material: materials.get(p.material) };
}

for (const [name, group] of Object.entries(Object.groupBy(parts, p => p.name))) {
  const { min, max } = extremes(group.map(p => p.position));
  const center = name === 'Ground' ? [0, 0, 0] : [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, min[2]];
  const mesh = doc.meshes.push({ name, primitives: group.map(p => primitive(p, center)) }) - 1;
  const node = doc.nodes.push({ name, mesh, translation: axis(center) }) - 1;
  doc.scenes[0].nodes.push(node);
}

doc.buffers.push({ byteLength: bytes });
const json = Buffer.from(JSON.stringify(doc), 'utf8');
const jsonSize = Math.ceil(json.length / 4) * 4;
const sizeInBytes = 12 + 8 + jsonSize + 8 + bytes;
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(sizeInBytes, 8);
header.writeUInt32LE(jsonSize, 12);
header.write('JSON', 16);
const binary = Buffer.alloc(8);
binary.writeUInt32LE(bytes);
binary.write('BIN\0', 4);
fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
fs.writeFileSync(file, Buffer.concat([header, json, Buffer.alloc(jsonSize - json.length, 32), binary, ...chunks]));
console.log(doc.nodes.length + ' objects, ' + doc.materials.length + ' materials, ' +
  doc.images.length + ' embedded images, ' + (sizeInBytes / 1e6).toFixed(2) + ' MB');
