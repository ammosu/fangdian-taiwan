import * as THREE from 'three';
import { assetUrl } from './assets.js';
import { buildPark } from '../model/park.js';
import { readShade } from '../model/shade.js';
import { groundDetail } from './ground-material.js';
import manifest from '../assets/scene.json' with { type: 'json' };

function daylight(scene, small) {
  scene.environmentIntensity = .52;
  scene.environmentRotation.x = Math.PI / 2;
  scene.backgroundRotation.x = Math.PI / 2;
  scene.fog = new THREE.FogExp2('#d6dfe6', .0138);
  const hemi = new THREE.HemisphereLight(0xeaf2ff, 0xd8c9b4, 1.98);
  hemi.position.set(0, 0, 1);
  const sun = new THREE.DirectionalLight(0xfff4e7, 1.41);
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
  const loader = new THREE.TextureLoader(), maps = new Map();
  const urls = [...new Set(Object.values(manifest.mats).filter(m => m.tex).map(m => m.tex.f))];
  const shadeRequest = fetch(assetUrl('shade.bin')).then(r => {
    if (!r.ok) throw new Error('Unable to load the shade cache (' + r.status + ')');
    return r.arrayBuffer();
  }).then(a => readShade(new Uint8Array(a)));
  const sky = loader.loadAsync(assetUrl('daylight.webp')).then(t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = t;
  });
  const reflections = loader.loadAsync(assetUrl('reflection.webp')).then(t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = t;
  });
  const groundMaterials = groundDetail(loader, small);
  const groundAO = loader.loadAsync(assetUrl('ground-ao.webp'));
  const textures = Promise.all(urls.map(async path => {
    const texture = await loader.loadAsync(assetUrl(path));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = small ? 2 : 4;
    maps.set(path, texture);
    progress(.22 + .7 * maps.size / urls.length);
  }));
  const { parts, colliders } = buildPark();
  progress(.22);
  const [shade, groundMap, setupGround] = await Promise.all([shadeRequest, groundAO, groundMaterials, textures, sky, reflections]);
  groundMap.anisotropy = small ? 2 : 4;
  const materials = {};
  for (const [name, m] of Object.entries(manifest.mats)) {
    materials[name] = new THREE.MeshStandardMaterial({
      name, color: m.color, roughness: m.roughness, metalness: m.metalness,
      side: THREE.DoubleSide, vertexColors: true, alphaTest: m.cutoff || 0,
      map: m.tex ? maps.get(m.tex.f) : null,
    });
  }
  for (const name of ['slide', 'runout', 'steel']) {
    const m = materials[name];
    m.envMap = scene.environment;
    m.envMapRotation.copy(scene.environmentRotation);
    m.envMapIntensity = name === 'steel' ? .89 : 1.44;
  }
  Object.assign(materials.canvas, { transparent: true, opacity: .81, depthWrite: false, forceSinglePass: true });
  setupGround(materials.ground);
  materials.ground.aoMap = groundMap;
  materials.ground.aoMapIntensity = 1.12;
  for (const p of parts) {
    const geo = new THREE.BufferGeometry(), m = manifest.mats[p.material];
    const scale = m.tex?.repeat || 1;
    if (scale !== 1) for (let i = 0; i < p.uv.length; i++) p.uv[i] /= scale;
    const colors = new Float32Array(p.position.length);
    const ao = shade(p);
    for (let i = 0; i < p.color.length; i++) {
      const value = p.color[i] * (ao ? ao[i] / 255 : 1);
      colors.fill(value, i * 3, i * 3 + 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(p.normal, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(new THREE.BufferAttribute(p.index, 1));
    const mesh = new THREE.Mesh(geo, materials[p.material]);
    mesh.name = p.name + '/' + p.material;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = p.name !== 'Ground';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  progress(.96);
  return { scene, colliders };
}
