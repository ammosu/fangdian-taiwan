import { Vector3 } from 'three';
import { bounds, walkHeight } from '../model/ground.js';
import { clamp } from '../model/mesh.js';
import { eyeHeight } from '../model/tunnel.js';

export const start = { pos: [4.49, -5.87, 1.928], look: [4.99, 7.48, 2.52] };
// A few metres back along the same deck keeps both towers in a narrow view.
export const portraitStart = { pos: [4.83, -9.96, 1.928], look: [7.72, 6.8, 2.76] };
const radius = .236;

// Pad the touch centre against finger tremor, then ease into full speed.
// Use the same radial response for diagonal and straight movement.
export function stickVector(x, y) {
  const distance = Math.hypot(x, y);
  if (distance <= 5) return { dx: 0, dy: 0 };
  const gain = Math.min(1, (distance - 5) / 41) ** 1.26 / distance;
  return { dx: x * gain, dy: y * gain };
}

export function walkFov(aspect) {
  // Keep both chutes in frame on tall phones and squarer tablets.
  if (aspect >= 1.17) return clamp(2 * Math.atan(.963 / aspect) * 180 / Math.PI, 58, 79);
  return clamp(2 * Math.atan(.39 / aspect) * 180 / Math.PI, 76, 88);
}

export const entryView = aspect => aspect < 1.17 ? portraitStart : start;

// Preserve close detail at eye level. From high above the park, increasing
// the near distance separates the thin track and swing mats from the ground
// in the depth buffer, even at the maximum orbit radius.
export const nearDistance = height => clamp((height - 11) * .05, .045, .75);

function viewAngles({ pos, look }) {
  const dx = look[0] - pos[0], dy = look[1] - pos[1];
  return {
    yaw: Math.atan2(dx, dy), pitch: Math.atan2(look[2] - pos[2], Math.hypot(dx, dy)),
  };
}

// The stop coordinates also anchor the map and walking handoff. Adjust
// the framing without moving those points or passing through equipment.
export function frameStop({ id, view }, aspect, height) {
  const portrait = aspect < .92, short = height <= 500 || (height <= 620 && aspect * height < 930);
  let { yaw, pitch } = viewAngles(view);
  let fov = portrait ? Math.max(82, walkFov(aspect)) : 53;
  const tube = id === 'tube-a' || id === 'tube-b';
  if (portrait) {
    // Leave room for the tour note. The polished run-outs are offset to
    // the right of their towers from these two viewing positions.
    pitch -= id === 'net-bridge' ? .049 : Math.min(.196, 83 / height + (tube ? .039 : 0));
    if (tube) yaw += id === 'tube-a' ? .134 : .081;
  } else if (tube) {
    pitch -= short ? .116 : .062;
    fov = short ? 68 : 60;
  } else if (id === 'net-bridge') {
    pitch += .053;
    fov = short ? 72 : 65;
  } else if (id === 'slope-slide' && short) {
    pitch -= .046;
    fov = 58;
  }
  return { yaw, pitch, fov };
}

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
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
          e.target instanceof HTMLSelectElement || document.querySelector('dialog[open]')) return;
      if (e.code === 'Home') { e.preventDefault(); this.home(); return; }
      if (!movement.test(e.code) && !e.code.startsWith('Shift')) return;
      if (movement.test(e.code)) {
        e.preventDefault();
        if (this.mode !== 'walk') {
          // A held Shift still means fast walking on the first step
          // out of a station, even though the mode change clears input.
          const held = [...this.keys].filter(key => key.startsWith('Shift'));
          this.setMode('walk');
          for (const key of held) this.keys.add(key);
        }
      }
      this.keys.add(e.code);
      requestDraw();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    document.addEventListener('focusin', e => {
      if (e.target.closest('dialog')) this.release();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, e => this.up(e));
    }
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('wheel', e => {
      if (this.mode !== 'orbit' || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      this.distance = clamp(this.distance * Math.exp(e.deltaY * unit * .001), 9, 94);
      requestDraw();
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  release() {
    const active = this.pointers.size || this.keys.size;
    this.pointers.clear();
    this.stick = this.drag = null;
    this.keys.clear();
    this.onstick?.(null);
    if (active) this.requestDraw();
  }
  frameView() {
    const h = this.el.clientHeight || 1, aspect = this.el.clientWidth / h;
    if (this.mode === 'tour') {
      const stop = this.stops[this.stop];
      const { yaw, pitch, fov } = frameStop(stop, aspect, h);
      this.stopFov = fov;
      if (!this.autoFrame) return;
      this.camera.position.set(...stop.view.pos);
      this.yaw = yaw;
      this.pitch = pitch;
    } else if (this.mode === 'walk' && this.autoFrame) {
      const view = entryView(aspect);
      this.walk.set(...view.pos);
      Object.assign(this, viewAngles(view));
    }
  }
  home() {
    this.release();
    this.rise = 0;
    this.mode = 'walk';
    this.autoFrame = true;
    this.frameView();
    this.distance = 66;
    this.azimuth = 1.41;
    this.altitude = 1.101;
    this.onmode?.();
    this.requestDraw();
  }
  setStop(i) {
    this.release();
    this.mode = 'tour';
    this.stop = (i % this.stops.length + this.stops.length) % this.stops.length;
    this.autoFrame = true;
    this.frameView();
    this.onmode?.();
    this.requestDraw();
  }
  setMode(mode) {
    if (mode === 'tour') return this.setStop(this.stop);
    if (mode === this.mode || !['walk', 'orbit'].includes(mode)) return;
    this.release();
    this.rise = 0;
    if (this.mode === 'tour') {
      this.walk.copy(this.camera.position);
      collide(this.walk, this.colliders);
    }
    this.mode = mode;
    this.autoFrame = false;
    this.onmode?.();
    this.requestDraw();
  }
  down(e) {
    if (e.button !== 0 || this.pointers.size >= 2) return;
    const pointer = { x: e.clientX, y: e.clientY, id: e.pointerId };
    this.pointers.set(pointer.id, pointer);
    this.el.setPointerCapture(e.pointerId);
    if (this.mode === 'walk' && e.pointerType === 'touch' && pointer.x < this.el.clientWidth * .45 && !this.stick) {
      this.stick = { ...pointer, dx: 0, dy: 0 };
      this.onstick?.(this.stick);
    } else if (this.drag == null) this.drag = pointer.id;
    this.requestDraw();
  }
  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dx && !dy) return;
    p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'orbit' && this.pointers.size === 2) {
      const other = [...this.pointers.values()].find(t => t.id !== p.id);
      const before = Math.max(8, Math.hypot(other.x - p.x + dx, other.y - p.y + dy));
      const after = Math.max(8, Math.hypot(other.x - p.x, other.y - p.y));
      this.distance = clamp(this.distance * before / after, 9, 94);
    } else if (this.stick?.id === e.pointerId) {
      const s = this.stick, x = p.x - s.x, y = p.y - s.y;
      Object.assign(s, stickVector(x, y));
      this.onstick?.(s);
    } else if (this.drag === p.id) {
      if (this.mode === 'orbit') {
        this.azimuth += dx * .005;
        this.altitude = clamp(this.altitude + dy * .004, .36, 1.51);
      } else {
        this.autoFrame = false;
        const k = (e.pointerType === 'touch' ? .0047 : .003) * (this.camera.fov / 60);
        this.yaw -= dx * k;
        this.pitch = clamp(this.pitch + dy * k, -1.35, 1.35);
      }
    }
    this.requestDraw();
  }
  up(e) {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.stick?.id === e.pointerId) { this.stick = null; this.onstick?.(null); }
    if (this.drag === e.pointerId) this.drag = [...this.pointers.keys()].find(id => id !== this.stick?.id);
    this.requestDraw();
  }
  advance(dt) {
    const c = this.camera, portrait = c.aspect < .92, k = this.keys;
    const down = code => Number(k.has(code));
    let fov = walkFov(c.aspect), settling = false;
    if (this.mode === 'walk') {
      this.yaw += (down('ArrowRight') - down('ArrowLeft')) * dt * 1.65;
      const f = Math.max(down('KeyW'), down('ArrowUp')) - Math.max(down('KeyS'), down('ArrowDown')) - (this.stick?.dy || 0);
      const s = down('KeyD') - down('KeyA') + (this.stick?.dx || 0);
      if (s || f || down('ArrowLeft') || down('ArrowRight')) this.autoFrame = false;
      const length = Math.hypot(f, s);
      const step = (down('ShiftLeft') || down('ShiftRight') ? 4.05 : 2.04) * dt / Math.max(1, length);
      const nx = Math.sin(this.yaw), ny = Math.cos(this.yaw);
      const count = Math.ceil(step * length / .096);
      for (let i = 0; i < count; i++) {
        moveBy(this.walk, (f * nx + s * ny) * step / count, (f * ny - s * nx) * step / count, this.colliders);
      }
      const z = walkHeight(this.walk.x, this.walk.y) + eyeHeight(this.walk.x, this.walk.y);
      // A critically damped step eases both the start and end of a
      // height change. Reset momentum when crossing the deck edge back.
      const dz = this.walk.z - z;
      settling = dt > 0 && Math.abs(dz) > .002;
      if (settling) {
        const rate = 20, decay = Math.exp(-rate * dt);
        const limit = rate * Math.abs(dz);
        const speed = this.rise * dz > 0 ? 0 : clamp(this.rise, -limit, limit);
        const c = speed + rate * dz;
        this.walk.z = z + (dz + c * dt) * decay;
        this.rise = (speed - rate * c * dt) * decay;
      } else {
        this.walk.z = z;
        this.rise = 0;
      }
      c.position.copy(this.walk);
    }
    if (this.mode === 'orbit') {
      const r = this.distance * (portrait ? 1.24 : 1), d = r * Math.cos(this.altitude);
      const a = portrait ? this.azimuth - 1.41 : this.azimuth;
      c.position.set(d * Math.sin(a), -d * Math.cos(a), r * Math.sin(this.altitude));
      c.lookAt(0, 0, 0);
      fov = portrait ? 61 : 54;
    } else {
      if (this.mode === 'tour') fov = this.stopFov;
      const cp = Math.cos(this.pitch);
      this.dir.set(Math.sin(this.yaw) * cp, Math.cos(this.yaw) * cp, Math.sin(this.pitch));
      c.lookAt(this.dir.add(c.position));
    }
    const near = nearDistance(c.position.z);
    if (c.fov !== fov || c.near !== near) {
      c.fov = fov;
      c.near = near;
      c.updateProjectionMatrix();
    }
    return this.mode === 'walk' && (settling || !!this.stick?.dx || !!this.stick?.dy || [...k].some(key => movement.test(key)));
  }
}
