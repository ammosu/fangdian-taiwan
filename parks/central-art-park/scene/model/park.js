import { MeshBuilder } from './mesh.js';
import { addTerrain } from './ground.js';
import { addTowers } from './towers.js';
import { addSlope } from './slope.js';
import { addZipline } from './zipline.js';
import { addSand } from './sand.js';
import { addSwings } from './swings.js';
import { addSite } from './site.js';
import { addTunnel } from './tunnel.js';
import { addTrees } from './trees.js';
import { addSkyline } from './skyline.js';

const areas = [addTerrain, addTowers, addSlope, addZipline, addSand,
  addSwings, addSite, addTunnel, addTrees, addSkyline];

// Keep only compact typed arrays when moving on to the next area.
function generate(populate) {
  const builder = new MeshBuilder();
  populate(builder);
  return builder.finish();
}

function combine(sections) {
  return { parts: sections.flatMap(s => s.parts), colliders: sections.flatMap(s => s.colliders) };
}

export function buildPark() {
  return combine(areas.map(generate));
}

// The viewer can yield to input, image decoding and the progress bar.
// Use the same order as the synchronous baker and editable exports.
export async function buildParkAsync(progress) {
  const sections = [];
  let since = performance.now();
  for (const populate of areas) {
    sections.push(generate(populate));
    progress(sections.length / areas.length);
    if (sections.length < areas.length && performance.now() - since >= 24) {
      await new Promise(resolve => setTimeout(resolve, 0));
      since = performance.now();
    }
  }
  return combine(sections);
}
