// Geometry for the light baker: node tools/export.mjs out.bin
import fs from 'node:fs';
import { buildPark } from '../model/park.js';
import { floodlights, lanterns } from '../model/surroundings.js';
import { extent } from '../model/terrain.js';
const { parts } = buildPark(), { mats } = JSON.parse(fs.readFileSync(new URL('../assets/scene.json', import.meta.url)));
const chunks = []; let offset = 0;
const push = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = offset; chunks.push(b); offset += b.length; return [at, a.length]; };
const list = parts.map(p => ({ name: p.name, material: p.material, position: push(p.position), normal: push(p.normal), uv: push(p.uv), index: push(Uint32Array.from(p.index)) }));
const head = Buffer.from(JSON.stringify({ parts: list, mats, floodlights, lanterns, extent })), size = Buffer.alloc(4); size.writeUInt32LE(head.length);
fs.writeFileSync(process.argv[2], Buffer.concat([size, head, ...chunks]));
