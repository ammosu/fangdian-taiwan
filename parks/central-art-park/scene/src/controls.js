import { Vector3 } from 'three';
import { bounds, walkHeight } from '../model/ground.js';
import { clamp } from '../model/mesh.js';
import { eyeHeight } from '../model/tunnel.js';

export const start = { pos: [4.49, -5.87, 1.928], look: [4.57, 7.48, 2.52] };
// A few metres back along the same deck keeps both towers in a narrow view.
export const portraitStart = { pos: [5.07, -9.54, 1.928], look: [7.17, 6.8, 2.78] };
const radius = .236;

export function collide(p, colliders, previousX, previousY) {
  const [left, bottom, right, top] = bounds;
  for (let pass = 0; pass < 7; pass++) {
    p.x = clamp(p.x, left + radius, right - radius);
    p.y = clamp(p.y, bottom + radius, top - radius);
    let moved = false;
    for (const [x, y, u, v, r] of colliders) {
      const width = r + radius;
      if (p.x < Math.min(x, u) - width || p.x > Math.max(x, u) + width ||
          p.y < Math.min(y, v) - width || p.y > Math.max(y, v) + width) continue;
      const a = u - x, b = v - y, l = a * a + b * b;
      const t = l ? clamp(((p.x - x) * a + (p.y - y) * b) / l) : 0;
      const dx = p.x - x - a * t, dy = p.y - y - b * t, d = Math.hypot(dx, dy);
      if (d >= width - .000001) continue;
      moved = true;
      if (d > .000001) {
        p.x += dx * (width / d - 1);
        p.y += dy * (width / d - 1);
      } else if (l) {
        p.x -= b / Math.sqrt(l) * width;
        p.y += a / Math.sqrt(l) * width;
      } else p.x += width;
    }
    if (!moved) return p;
  }
  // At a gap narrower than the walker (for example, the slide and hedge),
  // two constraints can keep pushing the camera back into one another.
  // Reject that sub-step instead of gradually slipping through the gap.
  if (previousX !== undefined) {
    p.x = previousX;
    p.y = previousY;
  }
  return p;
}

export function moveBy(p, dx, dy, colliders) {
  const { x, y } = p;
  p.x += dx;
  p.y += dy;
  return collide(p, colliders, x, y);
}

const movement = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
export class Rig {
  constructor(camera, el, colliders, stops, requestDraw) {
    this.camera = camera;
    this.el = el;
    this.colliders = colliders;
    this.stops = stops;
    this.requestDraw = requestDraw;
    this.camera.up.set(0, 0, 1);
    this.stop = 0;
    this.keys = new Set();
    this.pointers = new Map();
    this.walk = new Vector3();
    this.dir = new Vector3();
    this.home();
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement || document.querySelector('dialog[open]')) return;
      if (e.code === 'Home') { e.preventDefault(); this.home(); return; }
      if (!movement.test(e.code) && !e.code.startsWith('Shift')) return;
      if (movement.test(e.code)) {
        e.preventDefault();
        if (this.mode !== 'walk') this.setMode('walk');
      }
      this.keys.add(e.code);
      requestDraw();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    document.addEventListener('focusin', e => {
      if (e.target.closest('dialog')) this.release();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, e => this.up(e));
    }
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('wheel', e => {
      if (this.mode !== 'orbit') return;
      e.preventDefault();
      this.distance = clamp(this.distance * Math.exp(e.deltaY * .001), 9, 94);
      requestDraw();
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  release() {
    this.pointers.clear();
    this.stick = this.drag = null;
    this.keys.clear();
    this.onstick?.(null);
  }
  orient(pos, look) {
    const dx = look[0] - pos[0], dy = look[1] - pos[1];
    this.yaw = Math.atan2(dx, dy);
    this.pitch = Math.atan2(look[2] - pos[2], Math.hypot(dx, dy));
  }
  home() {
    this.release();
    this.mode = 'walk';
    const entry = this.el.clientWidth < this.el.clientHeight * .82 ? portraitStart : start;
    this.walk.set(...entry.pos);
    this.orient(entry.pos, entry.look);
    this.distance = 66;
    this.azimuth = 1.41;
    this.altitude = 1.101;
    this.onmode?.();
    this.requestDraw();
  }
  setStop(i) {
    this.release();
    this.mode = 'tour';
    this.stop = (i + this.stops.length) % this.stops.length;
    const { pos, look } = this.stops[this.stop].view;
    this.camera.position.set(...pos);
    this.orient(pos, look);
    this.onmode?.();
    this.requestDraw();
  }
  setMode(mode) {
    if (mode === 'tour') return this.setStop(this.stop);
    if (mode === this.mode || !['walk', 'orbit'].includes(mode)) return;
    this.release();
    if (this.mode === 'tour') {
      this.walk.copy(this.camera.position);
      collide(this.walk, this.colliders);
    }
    this.mode = mode;
    this.onmode?.();
    this.requestDraw();
  }
  down(e) {
    if (e.button !== 0) return;
    const pointer = { x: e.clientX, y: e.clientY, id: e.pointerId };
    this.pointers.set(pointer.id, pointer);
    this.el.setPointerCapture(e.pointerId);
    if (this.mode === 'walk' && e.pointerType === 'touch' && pointer.x < innerWidth * .42 && !this.stick) {
      this.stick = { ...pointer, dx: 0, dy: 0 };
      this.onstick?.(this.stick);
    } else if (!this.drag) this.drag = pointer.id;
    this.requestDraw();
  }
  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'orbit' && this.pointers.size === 2) {
      const other = [...this.pointers.values()].find(t => t.id !== p.id);
      const before = Math.hypot(other.x - p.x + dx, other.y - p.y + dy);
      const after = Math.max(1, Math.hypot(other.x - p.x, other.y - p.y));
      this.distance = clamp(this.distance * before / after, 9, 94);
    } else if (this.stick?.id === e.pointerId) {
      const s = this.stick, x = p.x - s.x, y = p.y - s.y;
      const size = Math.max(46, Math.hypot(x, y));
      s.dx = x / size; s.dy = y / size;
      this.onstick?.(s);
    } else if (this.drag === p.id) {
      if (this.mode === 'orbit') {
        this.azimuth += dx * .005;
        this.altitude = clamp(this.altitude + dy * .004, .36, 1.51);
      } else {
        const k = (e.pointerType === 'touch' ? .0047 : .003) * (this.camera.fov / 60);
        this.yaw -= dx * k;
        this.pitch = clamp(this.pitch + dy * k, -1.35, 1.35);
      }
    }
    this.requestDraw();
  }
  up(e) {
    this.pointers.delete(e.pointerId);
    if (this.stick?.id === e.pointerId) { this.stick = null; this.onstick?.(null); }
    if (this.drag === e.pointerId) this.drag = [...this.pointers.keys()].find(id => id !== this.stick?.id);
  }
  advance(dt) {
    const c = this.camera, portrait = c.aspect < .92, k = this.keys;
    const down = code => Number(k.has(code));
    let fov = portrait ? 76 : 58, settling = false;
    if (this.mode === 'walk') {
      this.yaw += (down('ArrowRight') - down('ArrowLeft')) * dt * 1.65;
      const f = Math.max(down('KeyW'), down('ArrowUp')) - Math.max(down('KeyS'), down('ArrowDown')) - (this.stick?.dy || 0);
      const s = down('KeyD') - down('KeyA') + (this.stick?.dx || 0);
      const step = (down('ShiftLeft') || down('ShiftRight') ? 4.05 : 2.04) * dt / Math.max(1, Math.hypot(f, s));
      const nx = Math.sin(this.yaw), ny = Math.cos(this.yaw);
      const count = Math.ceil(step / .096);
      for (let i = 0; i < count && (f || s); i++) {
        moveBy(this.walk, (f * nx + s * ny) * step / count, (f * ny - s * nx) * step / count, this.colliders);
      }
      const z = walkHeight(this.walk.x, this.walk.y) + eyeHeight(this.walk.x, this.walk.y);
      // Smooth the transition from the raised boards onto the level plaza.
      settling = dt > 0 && Math.abs(z - this.walk.z) > .002;
      this.walk.z = settling ? z + (this.walk.z - z) * Math.exp(-15 * dt) : z;
      c.position.copy(this.walk);
    }
    if (this.mode === 'orbit') {
      const r = this.distance * (portrait ? 1.24 : 1), d = r * Math.cos(this.altitude);
      const a = portrait ? this.azimuth - 1.41 : this.azimuth;
      c.position.set(d * Math.sin(a), -d * Math.cos(a), r * Math.sin(this.altitude));
      c.lookAt(0, 0, 0);
      fov = portrait ? 61 : 54;
    } else {
      if (this.mode === 'tour') fov = portrait ? 79 : 53;
      const cp = Math.cos(this.pitch);
      this.dir.set(Math.sin(this.yaw) * cp, Math.cos(this.yaw) * cp, Math.sin(this.pitch));
      c.lookAt(this.dir.add(c.position));
    }
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
    return this.mode === 'walk' && (settling || !!this.stick?.dx || !!this.stick?.dy || [...k].some(key => movement.test(key)));
  }
}
