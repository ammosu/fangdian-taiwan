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

export function buildPark() {
  const g = new MeshBuilder();
  addTerrain(g);
  addTowers(g);
  addSlope(g);
  addZipline(g);
  addSand(g);
  addSwings(g);
  addSite(g);
  addTunnel(g);
  addTrees(g);
  addSkyline(g);
  return g.finish();
}
