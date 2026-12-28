import * as THREE from 'three';
import { assetUrl, loadTexture } from './assets.js';
import { buildParkAsync } from '../model/park.js';
import { readLight } from '../model/light.js';
import { floodlights, lanterns } from '../model/surroundings.js';
import { decalTexture, floorTexture } from './paint.js';
import { finish, light } from './finish.js';
import { addGroups } from './batches.js';
import manifest from '../assets/scene.json' with { type: 'json' };

function sky() {
  // City night: a purplish haze near the horizon under a dark, cloudy sky.
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
      void main() {
        vec3 n = normalize(d); float h = max(0., n.z); vec2 q = n.xy / (h + .22) * 1.7;
        float cloud = noise(q) * .55 + noise(q * 2.1 + 4.) * .3 + noise(q * 4.3) * .15;
        vec3 c = mix(vec3(.046, .043, .044), vec3(.014, .0145, .0145), pow(h, .55));
        gl_FragColor = vec4(c * (.72 + .62 * cloud), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), material);
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'sky';
  return mesh;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [[0, 1], [.05, 1], [.085, .5], [.14, .2], [.3, .075], [.55, .02], [.8, .004], [.97, 0], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
function halos(scene) {
  const map = glowTexture(), add = (p, size, color, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.position.set(...p); s.scale.setScalar(size); s.renderOrder = 6; s.name = 'halo'; scene.add(s);
  };
  for (const l of floodlights) {
    const d = Math.hypot(l.at[0], l.at[1] + 7), out = [l.at[0] * (1 - .5 / d), l.at[1] - (l.at[1] + 7) * .5 / d, l.h + .05]; // in front of the housing
    add(out, 9, new THREE.Color('#d5e0ff').multiplyScalar(4), 1); add(out, 40, new THREE.Color('#8a9ccc').multiplyScalar(.6), 1); }
  for (const [x, y] of lanterns) add([x, y, 3.08], 2.6, '#ff9d4a', .8);
}
export async function loadScene(small, renderer, progress) {
  const scene = new THREE.Scene(), aniso = small ? 2 : 8;
  scene.fog = new THREE.FogExp2('#313338', .013);
  const maps = new Map(), urls = [...new Set(Object.values(manifest.mats).filter(m => m.tex).map(m => m.tex.f))];
  let built = 0; const report = () => progress(.3 * built + .5 * maps.size / urls.length);
  const lightData = fetch(assetUrl('light.bin')).then(r => { if (!r.ok) throw new Error('light.bin ' + r.status); return r.arrayBuffer(); }).then(b => readLight(new Uint8Array(b)));
  const textures = Promise.all(urls.map(async path => {
    const t = await loadTexture(path); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = small ? 2 : 4; maps.set(path, t); report();
  }));
  const [baked, floorLight, grains, dents, { parts, colliders }] = await Promise.all([lightData, loadTexture('ground-light.webp'), loadTexture('grains.webp'), loadTexture('dents.webp'),
    buildParkAsync(v => { built = v; report(); }), textures]);
  grains.wrapS = grains.wrapT = THREE.RepeatWrapping; grains.anisotropy = aniso; dents.wrapS = dents.wrapT = THREE.RepeatWrapping; dents.anisotropy = aniso; light.peak.value = baked.peak;
  const paint = floorTexture(small, aniso); progress(.9);
  const materials = {};
  for (const [name, m] of Object.entries(manifest.mats)) {
    const props = { name, color: m.color, side: THREE.DoubleSide, map: m.tex ? maps.get(m.tex.f) : null };
    if (m.glow) { materials[name] = new THREE.MeshBasicMaterial({ ...props, fog: m.glow <= 1 }); materials[name].color.multiplyScalar(m.glow); continue; }
    const floor = name === 'ground';
    if (floor) props.map = paint;
    if (name === 'decal') { props.map = decalTexture(); props.transparent = true; props.polygonOffset = true; props.polygonOffsetFactor = -2; props.polygonOffsetUnits = -2; props.depthWrite = false; }
    if (m.cutoff) { props.alphaTest = m.cutoff; props.alphaToCoverage = true; }
    materials[name] = finish(m.roughness >= .6 && !m.metalness ? new THREE.MeshLambertMaterial(props)
      : new THREE.MeshStandardMaterial({ ...props, roughness: m.roughness, metalness: m.metalness }), floor ? { floor: { light: floorLight, grains, dents } } : { soften: m.soften });
  }
  addGroups(scene, parts, materials, manifest.mats, baked);
  scene.add(sky()); halos(scene); progress(.97);
  // Reflections are captured from the finished scene, and again after a
  // phone has lost and recovered its graphics context.
  let previous;
  const capture = () => {
    previous?.dispose(); scene.environment = null;
    const target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const eye = new THREE.CubeCamera(.3, 90, target); eye.position.set(1.2, -9.4, 1.9); eye.update(renderer, scene);
    const pmrem = new THREE.PMREMGenerator(renderer); previous = pmrem.fromCubemap(target.texture); scene.environment = previous.texture; target.dispose(); pmrem.dispose();
  };
  return { scene, colliders, capture };
}
