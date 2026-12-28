// Surface shading. All diffuse light is baked, so no realtime lamps or shadow
// maps are needed. Smooth finishes add the glint of the five floodlights and
// a small reflection of the night surroundings.
import * as THREE from 'three';
import { floodlights } from '../model/surroundings.js';

export const light = { peak: { value: 1 }, lamps: { value: floodlights.map(l => new THREE.Vector3(...l.at, l.h)) }, power: { value: [1, 1, 1, 1, 1] } };
const glint = /* glsl */ `
  vec3 eyeDir = normalize(cameraPosition - vWorld), worldNormal = normalize((vec4(normal, 0.) * viewMatrix).xyz);
  float lit = smoothstep(.02, .3, dot(baked, vec3(.33)) / lightPeak * 3.);
  for (int i = 0; i < 5; i++) {
    vec3 toLamp = lamps[i] - vWorld; float d2 = dot(toLamp, toLamp); toLamp *= inversesqrt(d2);
    float nl = max(0., dot(worldNormal, toLamp)); vec3 h = normalize(toLamp + eyeDir);
    float nh = max(0., dot(worldNormal, h)), a2 = pow(max(.16, material.roughness), 3.4), q = nh * nh * (a2 - 1.) + 1.;
    vec3 fr = material.specularColor + (1. - material.specularColor) * pow(1. - max(0., dot(h, eyeDir)), 5.);
    reflectedLight.directSpecular += fr * min(9., a2 / (q * q) * .25) * nl * lampPower[i] / d2 * lit;
  }`;
export function finish(material, { floor, soften } = {}) {
  const standard = material.isMeshStandardMaterial;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { lightPeak: light.peak, lamps: light.lamps, lampPower: light.power });
    if (floor) Object.assign(shader.uniforms, { floorLight: { value: floor.light }, grains: { value: floor.grains }, dents: { value: floor.dents } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 light; varying vec3 vLight; varying vec3 vWorld;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvLight = light; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLight, vWorld; uniform float lightPeak, lampPower[5]; uniform vec3 lamps[5];
        ${floor ? 'uniform sampler2D floorLight, grains, dents;' : ''}`)
      .replace('#include <lights_fragment_maps>', `
        vec3 baked = ${floor ? 'texture2D(floorLight, vMapUv).rgb' : 'vLight'}; baked *= baked * lightPeak;
        irradiance = baked * PI;
        ${standard ? '\n        #ifdef USE_ENVMAP // off while the reflection itself is being captured\n        iblIrradiance = vec3(0.); radiance = getIBLRadiance(geometryViewDir, normal, material.roughness);\n        #endif\n' + glint : ''}`);
    if (soften) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb *= mix(texture2D(map, vMapUv).rgb, vec3(${(1 - soften * .3).toFixed(2)}), ${soften});`);
    if (floor) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */ `
      vec4 paint = texture2D(map, vMapUv); diffuseColor.rgb *= paint.rgb;
      // Side faces of the mounds would stretch a purely vertical projection.
      vec3 g = texture2D(grains, vWorld.xy / 1.6).rgb - .5, g2 = texture2D(grains, vWorld.yx / 2.73).rgb - .5;
      float gravel = smoothstep(.055, .02, abs(paint.a - .9)), slab = smoothstep(.055, .02, abs(paint.a - .8)), lawn = smoothstep(.76, .72, paint.a), rubber = max(0., 1. - gravel - slab - lawn);
      // Footprints, patchy: deep around the slides, raked flat elsewhere.
      float trodden = mix(.45, 1.25, smoothstep(.42, .58, texture2D(grains, vWorld.xy / 23., 5.).g));
      float dimple = (texture2D(dents, vWorld.xy / 5.).r - .52) * trodden;
      float grit = rubber * (.62 * g.r + .3 * g2.r) + gravel * (1. * g.g + .35 * g2.g + 1.15 * dimple) + slab * (.3 * g.b + .3 * g.r) + lawn * (1.5 * g.b + .8 * g2.b);
      diffuseColor.rgb *= max(.12, 1. + grit);`);
  };
  material.customProgramCacheKey = () => 'crab-' + (standard ? 's' : 'l') + (floor ? 'f' : '') + (soften || '');
  return material;
}
