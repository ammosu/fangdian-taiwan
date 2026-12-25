import * as THREE from 'three';
import { loadScene, captureEnv, lampShadows } from './scene.js';
import { Post } from './post.js';
import { Rig, collide } from './controls.js';
import STOPS from '../stops.js';
import { buildUI } from './ui.js';
const q = new URLSearchParams(location.search), touch = matchMedia('(pointer:coarse)').matches, small = q.has('small') || (touch && Math.min(screen.width, screen.height) < 900);
// data comes either from inline base64 blocks (dist/index.html) or from /assets while developing
const raw = async (n) => { const el = document.getElementById('d:' + n); if (!el) { const r = await fetch('assets/' + n); if (!r.ok) throw new Error(n + ' ' + r.status); return r.arrayBuffer(); } const s = el.textContent.trim(); el.remove(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const get = { small, buffer: raw, json: async (n) => JSON.parse(new TextDecoder().decode(await raw(n))), blob: async (n) => new Blob([await raw(n)], { type: n.endsWith('.webp') ? 'image/webp' : n.endsWith('.png') ? 'image/png' : 'image/jpeg' }) };
const boot = document.getElementById('boot'), bar = boot.querySelector('i');
async function start() {
  const canvas = document.createElement('canvas'); canvas.id = 'view'; document.body.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('shot') }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const S = await loadScene(renderer, get, (p) => { bar.style.transform = `scaleX(${p})`; });
  const camera = new THREE.PerspectiveCamera(60, 1, .03, 400), post = new Post(renderer), rig = new Rig(camera, canvas); rig.stops = STOPS; if (small) post.samples = 2;
  lampShadows(renderer, S); captureEnv(renderer, S, new THREE.Vector3(3.2, -2.9, 1.7));
  let scale = small ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2);
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * scale), Math.round(h * scale), false); post.size(Math.round(w * scale), Math.round(h * scale)); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const ui = buildUI(rig, { hidden: (q.has('shot') && !q.has('ui')) || q.has('noui') });
  const park = window.park = { ready: false, rig, camera, renderer, S, post, THREE, collide, frozen: false, stats: { ms: [] },
    freeView(pos, look, fov = 60) { rig.mode = 'fixed'; rig.exposure = 1; camera.position.set(...pos); camera.lookAt(...look); rig.fov = fov; rig.update(0); }, frame() { draw(0); },
    async bench(sec = 3) { const n0 = frames, t0 = performance.now(); await new Promise((r) => setTimeout(r, sec * 1000)); const gl = renderer.getContext(); const t1 = performance.now(), fps = (frames - n0) * 1000 / (t1 - t0); const a = performance.now(); const px = new Uint8Array(4); for (let i = 0; i < 60; i++) { draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return { fps, gpuMsPerFrame: (performance.now() - a) / 60, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, size: [renderer.domElement.width, renderer.domElement.height] }; } };
  let last = performance.now(), frames = 0, slow = 0; const t0 = last;
  const draw = (dt) => { rig.update(dt); ui.update(); renderer.info.reset(); post.exposure = rig.exposure; post.render(S.scene, camera, (performance.now() - t0) / 1000); };
  const loop = (t) => { requestAnimationFrame(loop); const ms = t - last; last = t; frames++; draw(Math.min(.1, ms / 1000)); if (frames > 60 && ms < 200) { slow = slow * .97 + ms * .03; if (slow > 24 && scale > .7 && !q.has('shot')) { scale *= .85; slow = 14; resize(); } } };
  const at = STOPS.findIndex((s) => s.id === q.get('at')); if (at >= 0) { rig.setStop(at, true); ui.sync(); } else if (q.get('mode')) { rig.setMode(q.get('mode')); ui.sync(); }
  draw(0); requestAnimationFrame(loop); boot.classList.add('done'); setTimeout(() => boot.remove(), 900); park.ready = true;
}
start().catch((e) => { console.error(e); boot.innerHTML = '<p>這台裝置無法開啟 3D 場景（需要 WebGL2）。</p>'; });
