import * as THREE from 'three';
import { loadTexture } from './assets.js';
import manifest from '../assets/scene.json' with { type: 'json' };

// Use the plan for the broad colour boundaries and a second UV scale for
// millimetre detail. RGB pack grass, bark chips and gravel into one sample.
export async function groundDetail(small) {
  const [surface, detail] = await Promise.all([loadTexture('surfaces.webp'), loadTexture('aggregate.webp')]);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.anisotropy = small ? 2 : 8;
  // The portable GLB bake reads these same blend coefficients.
  const { strength, slab } = manifest.aggregate;
  return material => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { surfaceMap: { value: surface }, detailMap: { value: detail } });
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D surfaceMap, detailMap;')
        .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
          vec3 weights = texture2D(surfaceMap, vMapUv).rgb;
          float slab = max(0.0, 1.0 - dot(weights, vec3(1.0)));
          vec3 grains = texture2D(detailMap, vMapUv * 36.0).rgb - .5;
          float grit = dot(weights * vec3(${strength.join(', ')}), grains) + slab * dot(grains, vec3(${slab}));
          diffuseColor.rgb *= max(.21, 1. + grit);
        `)
        .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
          vec3 vx = normalize(-dFdx(vViewPosition)), vy = normalize(-dFdy(vViewPosition));
          vec3 s = cross(vy, normal), t = cross(normal, vx);
          float det = dot(vx, s) * faceDirection;
          vec3 slope = dFdx(grit)*s + dFdy(grit)*t;
          normal = normalize(max(.02, abs(det))*normal - sign(det)*slope*.39);
        `);
    };
    material.customProgramCacheKey = () => 'central-ground';
  };
}
