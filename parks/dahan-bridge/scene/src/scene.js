// Builds the page scene from the packed Blender data: baked diffuse light, live reflections and lamp highlights.
import * as THREE from 'three';

const LAMP_GLSL = /* glsl */`
uniform vec3 uLamps[3]; uniform vec3 uLampCol[3]; uniform float uLmMax; uniform float uSpec; uniform float uEnv; uniform float uF; uniform highp sampler2D uSh[3]; uniform mat4 uLampM[3];
#ifndef LAMP_TAPS
#define LAMP_TAPS 16
#endif
float seen(sampler2D t, mat4 m, vec3 p, vec3 n, vec3 l){ vec3 q0=p+n*.03; vec4 q=m*vec4(q0,1.); if(q.w<=0.) return 0.; vec2 u=q.xy/q.w*.5+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return 0.;
  float d=distance(q0,l)-.06, s=0.; float r=.10/q.w;      // the lamp is 30 cm wide: soft edge
  for(int i=0;i<LAMP_TAPS;i++){ float k=(float(i)+.5)/float(LAMP_TAPS), a=float(i)*2.39996; vec2 e=vec2(cos(a),sin(a))*sqrt(k)*r*.27; s+=step(d,texture2D(t,u+e).r); }
  return s/float(LAMP_TAPS); }
float ggx(float nh, float a){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
float vis(float nv,float nl,float a){ float a2=a*a; float gv=nl*sqrt(nv*nv*(1.-a2)+a2); float gl=nv*sqrt(nl*nl*(1.-a2)+a2); return .5/max(gv+gl,1e-4); }
`;
const LIGHT_GLSL = /* glsl */`
#ifdef USE_LIGHTMAP
  vec3 lmv = pow(texture2D(lightMap, vLightMapUv).rgb, vec3(LM_GAMMA)) * uLmMax;
  irradiance += lmv * PI;
#else
  vec3 lmv = vec3(.05);
#endif
  float lmL = dot(lmv, vec3(.33)); material.specularColor *= uF;
  // highlights of the three floodlights; one static shadow picture per lamp tells lit from shadowed points
  vec3 wN = inverseTransformDirection(geometryNormal, viewMatrix), wV = inverseTransformDirection(geometryViewDir, viewMatrix);
  vec3 wR = reflect(-wV, wN); float a0 = max(material.roughness*material.roughness, .012); vec3 sp = vec3(0.); float nv = clamp(dot(wN,wV),.001,1.);
  float vs[3]; vs[0]=vs[1]=vs[2]=0.; if (uF>.5) { vs[0]=seen(uSh[0],uLampM[0],vWPos,wN,uLamps[0]); vs[1]=seen(uSh[1],uLampM[1],vWPos,wN,uLamps[1]); vs[2]=seen(uSh[2],uLampM[2],vWPos,wN,uLamps[2]); }
  for (int i=0;i<3;i++){ vec3 L=uLamps[i]-vWPos; vec3 c=max(dot(L,wR),0.)*wR-L; L += c*clamp(.10/length(c),0.,1.); float d2=dot(L,L); vec3 l=L/sqrt(d2);
    float nl=clamp(dot(wN,l),0.,1.); if(nl>0.){ float e0=dot(uLampCol[i],vec3(.33))*nl*max(l.z,0.)/d2, lit=smoothstep(.15,.6,lmL*3.14159/max(e0,1e-4))*smoothstep(.0,.15,nl);      // where the baked light says shadow there is no highlight either (thin shells are finer than the shadow picture)
      vec3 h=normalize(l+wV); float a=clamp(a0+.10/(2.*sqrt(d2)),0.,1.); float nh=clamp(dot(wN,h),0.,1.); float f=pow(1.-clamp(dot(wV,h),0.,1.),5.);
      vec3 F0=material.specularColor; vec3 F=F0+(1.-F0)*f; float D=ggx(nh,a0)*(a0*a0)/(a*a); sp += F*min(D*vis(nv,nl,a0),60.)*nl*max(l.z,0.)/d2*uLampCol[i]*vs[i]*lit; } }
  reflectedLight.directSpecular += sp*uSpec;
#ifdef USE_ENVMAP
  float occ = clamp(lmL*6.+.03, 0., 1.);      // what lies in shadow also reflects shadow
  radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * occ * uEnv;
#endif
`;

export async function loadScene(renderer, get, progress) {
  const maxTex = Math.min(renderer.capabilities.maxTextureSize, get.small ? 2048 : 4096);
  const man = await get.json('scene.json'); const bin = await get.buffer('scene.bin'); progress(.3);
  const col = (h) => new THREE.Color('#' + h);
  const image = async (name, o = {}) => {
    const blob = await get.blob(name); let bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' });
    if (Math.max(bmp.width, bmp.height) > maxTex) { const k = maxTex / Math.max(bmp.width, bmp.height); const b2 = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * k), resizeHeight: Math.round(bmp.height * k), resizeQuality: 'high' }); bmp.close(); bmp = b2; }
    const t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = o.aniso || 4; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  };
  const groups = [...new Set(man.parts.map((p) => p.g))].filter((g) => g !== 'far'), lm = {}; let k = 0;
  await Promise.all(groups.map(async (g) => { lm[g] = await image(`lm_${g}.webp`, { aniso: g === 'ground' ? 8 : 4 }); lm[g].channel = 1; progress(.3 + .5 * (++k / groups.length)); }));
  const texs = {}; for (const m of Object.values(man.mats)) if (m.tex) { texs[m.tex.f] ||= image(m.tex.f, { srgb: true, repeat: !!m.tex.rep, aniso: 16, full: m.tex.unlit }); if (m.tex.n) texs[m.tex.n] ||= image(m.tex.n, { repeat: !!m.tex.rep, aniso: 8 }); }
  for (const f in texs) texs[f] = await texs[f]; progress(.9);

  const uniforms = { uLamps: { value: man.lamps.map((l) => new THREE.Vector3(...l)) }, uLampCol: { value: man.lampI.map((c) => new THREE.Vector3(...c)) }, uSpec: { value: 1 }, uEnv: { value: 1 }, uSh: { value: [null, null, null] }, uLampM: { value: man.lamps.map(() => new THREE.Matrix4()) } };
  const scene = new THREE.Scene(); const cache = {};
  const make = (g, name) => cache[g + '/' + name] ||= (() => {
    const d = man.mats[name]; let m;
    if (d.e) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...d.e) }); if (d.tex) m.map = texs[d.tex.f]; return m; }
    if (d.tex && d.tex.unlit) { m = new THREE.MeshBasicMaterial({ map: texs[d.tex.f], color: new THREE.Color().setScalar(d.tex.gain || 1), transparent: !!d.tex.alpha, alphaTest: d.tex.cut || 0, side: THREE.DoubleSide }); return m; }
    m = new THREE.MeshStandardMaterial({ color: d.tex ? new THREE.Color().setScalar(d.tex.gain || 1) : col(d.c), roughness: d.r, metalness: d.m, lightMap: lm[g], side: d.a ? THREE.DoubleSide : THREE.FrontSide });
    if (d.tex) { m.map = texs[d.tex.f]; if (d.tex.n) { m.normalMap = texs[d.tex.n]; m.normalScale.setScalar(d.tex.ns || 1); } if (d.tex.rep) { m.map.repeat.setScalar(1 / d.tex.rep); m.normalMap?.repeat.setScalar(1 / d.tex.rep); } }
    if (d.a) { m.transparent = true; m.opacity = d.a; m.depthWrite = false; }
    m.defines = { ...m.defines, LM_GAMMA: man.gamma.toFixed(2), LAMP_TAPS: get.small ? 4 : 16 };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, { uLmMax: { value: man.lmax[g] }, uF: { value: d.s || 1 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + LAMP_GLSL).replace('#include <lights_fragment_maps>', LIGHT_GLSL);
    };
    m.customProgramCacheKey = () => 'p28'; return m;
  })();
  for (const p of man.parts) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(bin, p.p, p.n * 4), 4), 3, 0, true));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, p.nr, p.n * 4), 4), 3, 0, true));
    geo.setAttribute('uv1', new THREE.BufferAttribute(new Uint16Array(bin, p.l, p.n * 2), 2, true));
    if (p.u !== undefined) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, p.u, p.n * 2), 2));
    geo.setIndex(new THREE.BufferAttribute(p.w === 2 ? new Uint16Array(bin, p.i, p.t) : new Uint32Array(bin, p.i, p.t), 1));
    geo.boundingBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), .8661);
    const mat = make(p.g, p.m), me = new THREE.Mesh(geo, mat); me.position.set(...p.lo); me.scale.set(...p.sz); me.updateMatrix(); me.matrixAutoUpdate = false; me.name = p.g + '/' + p.m; scene.add(me);
    // normals are stored in world space: cancel the anisotropic scale that dequantises positions
    me.onBeforeRender = (r, s, c) => { me.normalMatrix.setFromMatrix4(c.matrixWorldInverse); };
    if (mat.transparent) me.renderOrder = 2;
  }
  scene.background = new THREE.Color(.004, .005, .010);
  return { scene, uniforms, man, materials: Object.values(cache) };
}

/** environment for reflections: captured once from the scene itself */
export function captureEnv(renderer, S, pos) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.05, 200, rt); cam.position.copy(pos);
  const p = new THREE.PMREMGenerator(renderer); S.uniforms.uSpec.value = 0; const off = S.scene.children.filter((o) => /glow_flood/.test(o.name)); for (const o of off) o.visible = false;      /* the floodlights have their own highlights, the street lamps are part of the reflection */ cam.update(renderer, S.scene); const env = p.fromCubemap(rt.texture).texture; S.uniforms.uSpec.value = 1; for (const o of off) o.visible = true;
  for (const m of S.materials) if (m.isMeshStandardMaterial) { m.envMap = env; m.needsUpdate = true; }
  rt.dispose(); p.dispose();
}

/** distance pictures seen from the three floodlights, drawn once: the scene does not move */
export function lampShadows(renderer, S) {
  const keep = S.scene.overrideMaterial, hide = S.scene.children.filter((o) => o.visible && (/glow|backdrop/.test(o.name) || o.material?.transparent)); for (const o of hide) o.visible = false;
  S.man.lamps.forEach((l, i) => {
    const cam = new THREE.PerspectiveCamera(150, 1, .12, 40); cam.up.set(0, 1, 0); cam.position.set(...l); cam.position.z -= .02; cam.lookAt(l[0], l[1], 0); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    S.scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { L: { value: new THREE.Vector3(...l) } }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec3 w; uniform vec3 L; void main(){ gl_FragColor=vec4(distance(w,L),0.,0.,1.); }' });
    const bg = S.scene.background, cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); S.scene.background = null; renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(S.scene, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); S.scene.background = bg; S.scene.overrideMaterial.dispose();
    S.uniforms.uSh.value[i] = rt.texture; S.uniforms.uLampM.value[i].multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  });
  S.scene.overrideMaterial = keep; for (const o of hide) o.visible = true;
}
