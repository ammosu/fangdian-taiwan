// HDR target -> soft glare around lamps -> the tone curve fitted to the footage -> screen
import * as THREE from 'three';
import tone from '../data/tone.js';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false });
export class Post {
  constructor(renderer) {
    this.r = renderer; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.cam = new THREE.Camera(); this.q.frustumCulled = false; this.levels = 8; this.samples = 4; this.mips = [];
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=vec3(0.); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 s=min(texture2D(t,v+vec2(x,y)*px).rgb,vec3(1500.)); float k=(x==0?2.:1.)*(y==0?2.:1.); if(first>.5){ float l=max(s.r,max(s.g,s.b)); s*=clamp((l-1.)/3.,0.,1.); } c+=s*k; w+=k; } gl_FragColor=vec4(c/w,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture2D(t,v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; gl_FragColor=vec4(c*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.out = pass(`uniform sampler2D t,b; uniform float ex,sh,toe,sat,bloom,time,grain; uniform vec3 wb,haze;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*bloom; c=(max(c,0.)+haze)*ex*wb; vec3 y=mix(c,1.-(1.-sh)*exp(-(max(c,sh)-sh)/(1.-sh)),step(sh,c)); y=pow(max(y,1e-7),vec3(toe)); float l=dot(y,vec3(.2126,.7152,.0722)); y=clamp(max(l+(y-l)*sat,y*.16),0.,1.);
      y=mix(y*12.92,1.055*pow(max(y,1e-6),vec3(1./2.4))-.055,step(.0031308,y)); float n=h(gl_FragCoord.xy+fract(time)*61.)-.5; y+=n*(grain*(1.-l*.7)+1./255.); gl_FragColor=vec4(y,1.); }`,
      { t: { value: null }, b: { value: null }, ex: { value: tone.exposure }, sh: { value: tone.shoulder }, toe: { value: tone.toe || 1 }, sat: { value: tone.sat }, wb: { value: new THREE.Vector3(...tone.wb) }, haze: { value: new THREE.Vector3(...(tone.haze || [0, 0, 0])) }, bloom: { value: .001 }, time: { value: 0 }, grain: { value: .012 } });
  }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.rt?.dispose(); this.mips.forEach((m) => m.dispose());
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples }); this.mips = []; let a = w, b = h;
    for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  /** weight of every mip level so that the sum equals the six fitted gaussians (sigma 5..160 px at the phone's focal length) */
  weights(f) {
    const n = this.levels, W = new Array(n).fill(0); tone.glare.forEach((g, k) => { const l = Math.min(n - 1, Math.max(0, Math.log2(5 * 2 ** k * f / 1658.22 / 1.83))), i = Math.floor(l), t = l - i; W[i] += g * (1 - t); if (i + 1 < n) W[i + 1] += g * t; });
    for (let i = 0; i < n; i++) W[i] = Math.max(W[i], 2e-4); return W;
  }
  blit(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.r.render(this.q, this.cam); }
  render(scene, camera, time) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera); const ac = r.autoClear; r.autoClear = false;
    const W = this.weights(camera.projectionMatrix.elements[5] * this.h / 2); let src = this.rt; this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; this.blit(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.mips[i].texture; this.up.uniforms.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.up.uniforms.k.value = W[i] / W[i - 1]; this.blit(this.up, this.mips[i - 1]); }
    const u = this.out.uniforms; u.bloom.value = W[0]; u.ex.value = tone.exposure * (this.exposure ?? 1); u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; u.time.value = time; this.blit(this.out, null); r.autoClear = ac;
  }
}
