import * as THREE from 'three';
import park from '../../park.json' with { type: 'json' };
import { loadScene } from './scene.js';
import { nearDistance, Rig } from './controls.js';
import { Resolution } from './resolution.js';
import { connectUI } from './ui.js';

const canvas = document.getElementById('view');
const boot = document.getElementById('boot');
const query = new URLSearchParams(location.search);
function error(message) {
  boot.hidden = false;
  boot.querySelector('progress').hidden = true;
  boot.querySelector('b').textContent = message;
}
async function start() {
  const small = matchMedia('(pointer: coarse)').matches || query.has('small');
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, preserveDrawingBuffer: query.has('shot'),
  });
  const { scene, colliders } = await loadScene(small, p => { boot.querySelector('progress').value = p; });
  const camera = new THREE.PerspectiveCamera(58, 1, .045, 220);
  let raf, time, lost = false, width = 0, height = 0, scale;
  const resolution = new Resolution(small, query.has('shot'));
  const requestDraw = () => {
    if (!raf && !lost) raf = requestAnimationFrame(frame);
  };
  const rig = new Rig(camera, canvas, colliders, park.equipment, requestDraw);
  const at = park.equipment.findIndex(s => s.id === query.get('at'));
  if (at >= 0) rig.setStop(at);
  else if (query.get('mode') === 'orbit') rig.setMode('orbit');
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (width && (w > h) !== (width > height)) rig.release();
    width = w;
    height = h;
    scale = time = null;
    resolution.resize(w, h, devicePixelRatio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    rig.frameView();
    requestDraw();
  };
  function frame(t) {
    raf = 0;
    if (lost || !width || !height) return;
    const dt = time ? (t - time) / 1000 : 1 / 60;
    const moving = rig.advance(Math.min(.09, dt));
    const active = moving || rig.pointers.size > 0;
    const ratio = resolution.sample(moving ? Math.min(.2, dt) : dt, active);
    if (scale !== ratio) {
      renderer.setDrawingBufferSize(width, height, ratio);
      scale = ratio;
    }
    scene.fog.density = rig.mode === 'orbit' ? .0049 : .0138;
    renderer.render(scene, camera);
    time = active ? t : null;
    if (moving) requestDraw();
  }
  const suspend = () => {
    lost = true;
    time = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    rig.release();
    error('正在恢復 3D 畫面。若畫面未恢復，請重新整理。');
  };
  const show = () => {
    lost = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    resize();
    if (raf) cancelAnimationFrame(raf);
    frame(performance.now());
    boot.hidden = true;
  };
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); suspend(); });
  canvas.addEventListener('webglcontextrestored', show);
  if (!query.has('shot') || query.has('ui')) {
    connectUI(rig);
    document.getElementById('ui').hidden = false;
  }
  // A phone can lose its context while assets are still being fetched,
  // before the page has installed its own event listeners.
  if (renderer.getContext().isContextLost()) suspend();
  else show();
  // Same capture switch as the Dahan scene, for checking camera matches.
  if (query.has('shot')) {
    window.park = {
      rig, camera, renderer, scene, ready: true,
      freeView(pos, look, fov = 58) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        camera.position.set(...pos);
        camera.lookAt(...look);
        camera.fov = fov;
        camera.near = nearDistance(pos[2]);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      },
    };
  }
}
start().catch(e => {
  console.error(e);
  error(canvas.getContext('webgl2') ? '遊戲場載入失敗，請重新整理再試一次。' : '這台裝置無法開啟 3D，需要支援 WebGL 2。');
});
