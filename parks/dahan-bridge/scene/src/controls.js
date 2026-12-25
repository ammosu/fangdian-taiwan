// Walking (keyboard, mouse, touch), collision, overview orbit and the equipment tour.
import * as THREE from 'three';
import COL from '../data/colliders.js';
import GROUND from '../data/ground.js';
/** measured height of the paving */
export function groundz(x, y) { const c = GROUND.c, b = Math.min(9.5, Math.max(0, x * .1424 + y * .9898 - 2)), q = -.021 * b * b / (b + 1) - .012 * Math.min(5, Math.max(0, x - 11)); x = Math.min(GROUND.x[1], Math.max(GROUND.x[0], x)); y = Math.min(GROUND.y[1], Math.max(GROUND.y[0], y)); return q + c[0] + c[1] * x + c[2] * y + (c[3] * x * x + c[4] * x * y + c[5] * y * y) / 10; }
const R = .24;                    // body radius
export function collide(p) {
  for (let it = 0; it < 4; it++) {
    for (const [x, y, r] of COL.circles) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy), m = r + R; if (d < m && d > 1e-6) { p.x = x + dx / d * m; p.y = y + dy / d * m; } }
    for (const [x1, y1, x2, y2, r] of COL.capsules) {
      const ex = x2 - x1, ey = y2 - y1, t = Math.min(1, Math.max(0, ((p.x - x1) * ex + (p.y - y1) * ey) / (ex * ex + ey * ey))), cx = x1 + ex * t, cy = y1 + ey * t, dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), m = r + R;
      if (d < m) { if (d > 1e-6) { p.x = cx + dx / d * m; p.y = cy + dy / d * m; } else { const l = Math.hypot(ex, ey); p.x = cx - ey / l * m; p.y = cy + ex / l * m; } }
    }
    let a = p.x * COL.U[0] + p.y * COL.U[1], b = p.x * COL.N[0] + p.y * COL.N[1];
    for (const [a0, a1, b0, b1] of COL.boxes) if (a > a0 - R && a < a1 + R && b > b0 - R && b < b1 + R) { const d = [a - a0 + R, a1 + R - a, b - b0 + R, b1 + R - b], i = d.indexOf(Math.min(...d)); if (i === 0) a = a0 - R; else if (i === 1) a = a1 + R; else if (i === 2) b = b0 - R; else b = b1 + R; }
    const [A0, A1, B0, B1] = COL.bounds; a = Math.min(A1 - R, Math.max(A0 + R, a)); b = Math.min(B1 - R, Math.max(B0 + R, b));
    p.x = a * COL.U[0] + b * COL.N[0]; p.y = a * COL.U[1] + b * COL.N[1];
  }
  return p;
}
export class Rig {
  constructor(camera, el) {
    this.cam = camera; this.el = el; camera.up.set(0, 0, 1); this.mode = 'walk'; this.pos = new THREE.Vector3(-5.6, -6.3, 1.52); this.yaw = .50; this.pitch = -.02; this.vel = new THREE.Vector3(); this.keys = new Set(); this.stick = null; this.look = null; this.sm = { yaw: this.yaw, pitch: this.pitch }; this.bob = 0; this.exposure = 1;
    this.orb = { c: new THREE.Vector3(.5, -.6, .6), r: 13.5, th: -2.0, ph: 1.08, auto: true }; this.stops = []; this.stop = 0; this.tour = null; this.pointers = new Map();
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; this.keys.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (this.mode !== 'walk' && /^(Key[WASD]|Arrow)/.test(e.code)) this.onwalk?.(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    el.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.upp(e)); addEventListener('pointercancel', (e) => this.upp(e));
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.mode === 'orbit') { this.orb.r = Math.min(24, Math.max(4, this.orb.r * Math.exp(e.deltaY * .001))); this.orb.auto = false; } }, { passive: false }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  down(e) {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.orb.auto = false;
    if (this.mode === 'walk' && e.pointerType === 'touch' && e.clientX < innerWidth * .42 && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.onstick?.(this.stick); } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  }
  move(e) {
    const o = this.pointers.get(e.pointerId); if (!o) return;
    if (this.mode === 'orbit' && this.pointers.size === 2) { const [a, b] = [...this.pointers.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); o.x = e.clientX; o.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y); this.orb.r = Math.min(24, Math.max(4, this.orb.r * d0 / Math.max(d1, 1))); return; }
    o.x = e.clientX; o.y = e.clientY;
    if (this.stick?.id === e.pointerId) { const m = 52; let dx = e.clientX - this.stick.x, dy = e.clientY - this.stick.y; const l = Math.hypot(dx, dy); if (l > m) { dx *= m / l; dy *= m / l; } this.stick.dx = dx / m; this.stick.dy = dy / m; this.onstick?.(this.stick); return; }
    if (this.look?.id !== e.pointerId) return; const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y; this.look.x = e.clientX; this.look.y = e.clientY; const k = this.cam.fov / 60 * (e.pointerType === 'touch' ? .0046 : .0032);
    if (this.mode === 'walk') { this.yaw += dx * k; this.pitch = Math.min(1.35, Math.max(-1.35, this.pitch + dy * k)); } else if (this.mode === 'orbit') { this.orb.th -= dx * .005; this.orb.ph = Math.min(1.5, Math.max(.25, this.orb.ph - dy * .004)); } else if (this.mode === 'tour' && this.tour) { this.tour.dyaw = Math.min(.7, Math.max(-.7, this.tour.dyaw + dx * k)); this.tour.dpitch = Math.min(.4, Math.max(-.4, this.tour.dpitch + dy * k)); }
  }
  upp(e) { this.pointers.delete(e.pointerId); if (this.stick?.id === e.pointerId) { this.stick = null; this.onstick?.(null); } if (this.look?.id === e.pointerId) this.look = null; }
  setMode(m) { if (m === 'walk' && this.mode === 'tour') { const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.pos.set(this.cam.position.x, this.cam.position.y, 1.52); collide(this.pos); this.yaw = Math.atan2(d.y, d.x); this.pitch = Math.asin(d.z); this.sm.yaw = this.yaw; this.sm.pitch = this.pitch; } this.mode = m; if (m === 'orbit') this.orb.auto = true; }
  /** fly to one stop of the tour: { pos, look }; from anywhere, over the top of the equipment when it is far */
  setStop(i, jump = false) {
    this.stop = (i + this.stops.length) % this.stops.length; const s = this.stops[this.stop], d = new THREE.Vector3(); this.cam.getWorldDirection(d); const p1 = new THREE.Vector3(...s.pos), l1 = new THREE.Vector3(...s.look), p0 = jump ? p1.clone() : this.cam.position.clone(), dist = p0.distanceTo(p1);
    this.tour = { p0, l0: jump ? l1.clone() : p0.clone().addScaledVector(d, 4), p1, l1, t: jump ? 1 : 0, T: Math.min(2.6, .9 + dist * .16), up: dist > 3 ? Math.max(0, 3.6 - (p0.z + p1.z) / 2) : 0, dyaw: 0, dpitch: 0 }; this.mode = 'tour';
  }
  update(dt) {
    const c = this.cam; this.exposure += (1 - this.exposure) * (1 - Math.exp(-dt * 4));
    if (this.mode === 'walk') {
      const K = this.keys, f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (this.stick?.dy || 0), s = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0) + (this.stick?.dx || 0); this.yaw += ((K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0)) * dt * 1.6;
      const sp = K.has('ShiftLeft') || K.has('ShiftRight') ? 3.2 : 1.6, l = Math.max(1, Math.hypot(f, s)), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), a = 1 - Math.exp(-dt * 9); this.vel.x += ((cy * f + sy * s) / l * sp - this.vel.x) * a; this.vel.y += ((sy * f - cy * s) / l * sp - this.vel.y) * a;
      const n = Math.ceil(Math.hypot(this.vel.x, this.vel.y) * dt / .1) || 1; for (let i = 0; i < n; i++) { this.pos.x += this.vel.x * dt / n; this.pos.y += this.vel.y * dt / n; collide(this.pos); }
      const v = Math.hypot(this.vel.x, this.vel.y); this.bob += v * dt * 4.2; const q = 1 - Math.exp(-dt * 28); this.sm.yaw += (this.yaw - this.sm.yaw) * q; this.sm.pitch += (this.pitch - this.sm.pitch) * q;
      c.position.set(this.pos.x, this.pos.y, 1.52 + groundz(this.pos.x, this.pos.y) + Math.sin(this.bob * 2) * .008 * Math.min(1, v)); const cp = Math.cos(this.sm.pitch); c.lookAt(c.position.x + Math.cos(this.sm.yaw) * cp, c.position.y + Math.sin(this.sm.yaw) * cp, c.position.z + Math.sin(this.sm.pitch)); this.fov = innerWidth < innerHeight ? 68 : 58;
    } else if (this.mode === 'orbit') { const o = this.orb; if (o.auto) o.th += dt * .05; const sp = Math.sin(o.ph); c.position.set(o.c.x + o.r * sp * Math.cos(o.th), o.c.y + o.r * sp * Math.sin(o.th) * .72, Math.min(5.6, o.c.z + o.r * Math.cos(o.ph))); c.lookAt(o.c); this.fov = innerWidth < innerHeight ? 70 : 50; } else if (this.mode === 'tour' && this.tour) {
      const o = this.tour; o.t = Math.min(1, o.t + dt / o.T); const k = o.t * o.t * (3 - 2 * o.t); c.position.lerpVectors(o.p0, o.p1, k); c.position.z += Math.sin(Math.PI * k) * o.up; const l = new THREE.Vector3().lerpVectors(o.l0, o.l1, k).sub(c.position), h = Math.hypot(l.x, l.y), a = Math.atan2(l.y, l.x) + o.dyaw, e = Math.atan2(l.z, h) + o.dpitch;
      c.lookAt(c.position.x + Math.cos(a) * Math.cos(e), c.position.y + Math.sin(a) * Math.cos(e), c.position.z + Math.sin(e)); this.fov = innerWidth < innerHeight ? 72 : 52;
    }
    if (this.fov && Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
}
