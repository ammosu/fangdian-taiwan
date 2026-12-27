import * as THREE from 'three';
import park from '../../park.json' with { type: 'json' };
import { loadScene } from './scene.js';
import { Rig } from './controls.js';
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const { scene, colliders } = await loadScene(small, p => { boot.querySelector('progress').value = p; });
  const camera = new THREE.PerspectiveCamera(58, 1, .045, 220);
  let raf, time, lost = false, scale = Math.min(devicePixelRatio, small ? 1.5 : 2);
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
    const maxPixels = small ? 1480000 : 3690000;
    renderer.setPixelRatio(query.has('shot') ? scale : Math.min(scale, Math.sqrt(maxPixels / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    requestDraw();
  };
  let slow = 0;
  function frame(t) {
    raf = 0;
    if (lost) return;
    const dt = time ? (t - time) / 1000 : 1 / 60;
    const moving = rig.advance(Math.min(.09, dt));
    scene.fog.density = rig.mode === 'orbit' ? .0049 : .0138;
    renderer.render(scene, camera);
    time = moving ? t : null;
    if (moving) {
      slow = dt > .04 ? slow + 1 : 0;
      if (slow > 12 && scale > .8 && !query.has('shot')) {
        scale = Math.max(.8, scale * .8); slow = 0; resize();
      }
      requestDraw();
    }
  }
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    time = null;
    rig.release();
    error('正在恢復 3D 畫面。若畫面未恢復，請重新整理。');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    requestDraw();
    boot.hidden = true;
  });
  resize();
  if (!query.has('shot') || query.has('ui')) {
    connectUI(rig);
    document.getElementById('ui').hidden = false;
  }
  if (raf) cancelAnimationFrame(raf);
  frame(performance.now());
  boot.hidden = true;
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
