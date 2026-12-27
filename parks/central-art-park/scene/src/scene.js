import * as THREE from 'three';
import { assetUrl, loadTexture } from './assets.js';
import { buildParkAsync } from '../model/park.js';
import { readShade } from '../model/shade.js';
import { groundDetail } from './ground-material.js';
import { addGroups, tintScale } from './batches.js';
import manifest from '../assets/scene.json' with { type: 'json' };

function daylight(scene, small) {
  scene.environmentIntensity = .52;
  scene.environmentRotation.x = Math.PI / 2;
  scene.backgroundRotation.x = Math.PI / 2;
  scene.fog = new THREE.FogExp2('#d6dfe6', .0138);
  const hemi = new THREE.HemisphereLight(0xeaf2ff, 0xddd2bf, 2.32);
  hemi.position.set(0, 0, 1);
  const sun = new THREE.DirectionalLight(0xfff4e7, .98);
  sun.position.set(17, -24, 43);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 5, far: 110 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00018;
  sun.shadow.normalBias = .023;
  scene.add(sun, hemi);
}
export async function loadScene(small, progress) {
  const scene = new THREE.Scene();
  daylight(scene, small);
  const maps = new Map();
  const urls = [...new Set(Object.values(manifest.mats).filter(m => m.tex).map(m => m.tex.f))];
  let geometry = 0;
  const report = () => progress(.32 * geometry + .56 * maps.size / urls.length);
  const shadeRequest = fetch(assetUrl('shade.bin')).then(r => {
    if (!r.ok) throw new Error('Unable to load the shade cache (' + r.status + ')');
    return r.arrayBuffer();
  }).then(a => readShade(new Uint8Array(a)));
  const sky = loadTexture('daylight.webp').then(t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = t;
  });
  const reflections = loadTexture('reflection.webp').then(t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = t;
  });
  const groundMaterials = groundDetail(small);
  const groundAO = loadTexture('ground-ao.webp');
  const textures = Promise.all(urls.map(async path => {
    const texture = await loadTexture(path);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = small ? 2 : 4;
    maps.set(path, texture);
    report();
  }));
  const park = buildParkAsync(value => { geometry = value; report(); });
  const [shade, groundMap, setupGround, { parts, colliders }] = await Promise.all([
    shadeRequest, groundAO, groundMaterials, park, textures, sky, reflections,
  ]);
  // The baked ground occlusion is monochrome. The AO shader reads red only.
  groundMap.format = THREE.RedFormat;
  groundMap.anisotropy = small ? 2 : 4;
  const materials = {};
  for (const [name, m] of Object.entries(manifest.mats)) {
    const props = {
      name, color: m.color,
      side: THREE.DoubleSide, vertexColors: true, alphaTest: m.cutoff || 0,
      map: m.tex ? maps.get(m.tex.f) : null,
    };
    // Diffuse finishes need no per-pixel reflection lookup. The sky fill
    // compensates for the diffuse component of the environment map.
    const matte = m.roughness >= .7 && m.metalness < .2 && name !== 'ground' && name !== 'canvas';
    materials[name] = matte ? new THREE.MeshLambertMaterial(props)
      : new THREE.MeshStandardMaterial({ ...props, roughness: m.roughness, metalness: m.metalness });
    materials[name].color.multiplyScalar((matte ? 1.26 : 1) * 255 / tintScale);
  }
  for (const name of ['slide', 'runout', 'steel']) {
    const m = materials[name];
    m.envMap = scene.environment;
    m.envMapRotation.copy(scene.environmentRotation);
    m.envMapIntensity = name === 'steel' ? .89 : 1.56;
  }
  Object.assign(materials.canvas, { transparent: true, opacity: .81, depthWrite: false, forceSinglePass: true });
  setupGround(materials.ground);
  materials.ground.aoMap = groundMap;
  materials.ground.aoMapIntensity = 1.12;
  addGroups(scene, parts, materials, manifest.mats, shade);
  progress(.96);
  return { scene, colliders };
}
