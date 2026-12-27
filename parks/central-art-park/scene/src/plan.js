import plan from '../../plan.json' with { type: 'json' };

const ns = 'http://www.w3.org/2000/svg';
function svg(parent, tag, attributes) {
  const el = document.createElementNS(ns, tag);
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v);
  return parent.appendChild(el);
}

// Closed Catmull–Rom outline through the same anchors as the park page.
function curve(points) {
  let path = 'M' + points[0];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[(i + n - 1) % n], b = points[i], c = points[(i + 1) % n], d = points[(i + 2) % n];
    const p = b.map((x, j) => x + (c[j] - a[j]) / 6);
    const q = c.map((x, j) => x - (d[j] - b[j]) / 6);
    path += 'C' + p + ' ' + q + ' ' + c;
  }
  return path + 'Z';
}

// Keep small-screen numerals close to 12 CSS pixels. Distribute the
// extra width between neighbouring markers, leaving the plan untouched.
export function pinPositions(anchors, pixels) {
  const scale = Math.min(1.52, Math.max(1, 10 / pixels));
  const points = anchors.map(p => [...p]);
  if (scale > 1) {
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < points.length; i++) {
        for (let j = 0; j < i; j++) {
          const a = points[i], b = points[j], dx = a[0] - b[0], dy = a[1] - b[1];
          const d = Math.hypot(dx, dy);
          if (!d || d >= 2.13 * scale) continue;
          const step = .5 * (2.13 * scale / d - 1);
          a[0] += dx * step; a[1] += dy * step;
          b[0] -= dx * step; b[1] -= dy * step;
        }
      }
    }
  }
  return { points, scale };
}

export function connectPlan(rig) {
  const dialog = document.getElementById('site-plan');
  const drawing = document.getElementById('diagram');
  const list = document.getElementById('landmarks');
  const where = document.getElementById('where');
  const [x0, y0, x1, y1] = plan.bounds;
  drawing.setAttribute('viewBox', [x0, y0, x1 - x0, y1 - y0].join(' '));
  drawing.style.background = plan.base;
  // As on the park page, project the plan's upward axis into SVG's downward Y.
  const project = ([x, y]) => [x, y0 + y1 - y];
  for (const patch of plan.surfaces) svg(drawing, 'path', { d: curve(patch.points.map(project)), fill: patch.color });
  for (const post of plan.posts) {
    const [cx, cy] = project(post);
    svg(drawing, 'circle', { cx, cy, r: .166, fill: '#0874aa' });
  }
  const buttons = [], pins = [], anchors = rig.stops.map(s => project(s.at));
  let locations = anchors;
  const visit = i => {
    dialog.close();
    rig.setStop(i);
    document.getElementById('view').focus({ preventScroll: true });
  };
  rig.stops.forEach((s, i) => {
    const [x, y] = locations[i];
    const g = svg(drawing, 'g', { transform: 'translate(' + x + ' ' + y + ')', class: 'pin' });
    svg(g, 'circle', { r: .975 });
    svg(g, 'text', { 'text-anchor': 'middle', y: .42 }).textContent = i + 1;
    const button = document.createElement('button');
    const number = document.createElement('span');
    number.textContent = i + 1;
    button.append(number, document.createTextNode(s.name));
    button.type = 'button';
    button.addEventListener('click', () => visit(i));
    button.addEventListener('mouseenter', () => g.classList.add('highlight'));
    button.addEventListener('mouseleave', () => g.classList.remove('highlight'));
    button.addEventListener('focus', () => g.classList.add('highlight'));
    button.addEventListener('blur', () => g.classList.remove('highlight'));
    buttons.push(list.appendChild(button));
    pins.push(g);
  });
  function layoutPins() {
    if (!dialog.open) return;
    const ctm = drawing.getScreenCTM();
    if (!ctm) return;
    const { points, scale } = pinPositions(anchors, Math.hypot(ctm.a, ctm.b));
    locations = points;
    points.forEach(([x, y], i) => pins[i].setAttribute('transform',
      'translate(' + x + ' ' + y + ') scale(' + scale + ')'));
  }
  new ResizeObserver(layoutPins).observe(drawing);
  // Several markers are closer than a fingertip on a narrow screen.
  // Route nearby taps to the closest centre in CSS pixels. Enlarging
  // overlapping circles would give later stops priority over earlier ones.
  drawing.addEventListener('click', e => {
    const ctm = drawing.getScreenCTM();
    if (!ctm) return;
    let best = -1, distance = Math.max(22, Math.hypot(ctm.a, ctm.b));
    locations.forEach(([x, y], i) => {
      const pt = new DOMPoint(x, y).matrixTransform(ctm);
      const d = Math.hypot(e.clientX - pt.x, e.clientY - pt.y);
      if (d < distance) { best = i; distance = d; }
    });
    if (best >= 0) visit(best);
  });
  const eye = svg(drawing, 'g', { 'pointer-events': 'none' });
  svg(eye, 'path', { d: 'M.06 0 1.59 -.91 1.59 .91Z', fill: '#b92e24', opacity: .71 });
  svg(eye, 'circle', { r: .47, fill: '#c43329', stroke: '#fff', 'stroke-width': .167 });

  document.getElementById('open-plan').onclick = () => {
    rig.release();
    const { position } = rig.camera;
    const showEye = rig.mode !== 'orbit';
    eye.setAttribute('visibility', showEye ? 'visible' : 'hidden');
    // This schematic is rotated for the page, with +Y pointing right.
    const [x, y] = project([position.y / 2, -position.x / 2]);
    eye.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + (rig.yaw * 180 / Math.PI) + ')');
    where.textContent = showEye ? '紅點和箭頭表示目前位置及朝向' : '目前在俯瞰模式';
    buttons.forEach((b, i) => {
      const active = rig.mode === 'tour' && rig.stop === i;
      b.setAttribute('aria-current', active ? 'location' : 'false');
      pins[i].classList.toggle('current', active);
      pins[i].classList.remove('highlight');
    });
    dialog.showModal();
    layoutPins();
    list.scrollTop = 0;
    if (rig.mode === 'tour') buttons[rig.stop].scrollIntoView({ block: 'nearest' });
  };
  document.getElementById('close-plan').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
}
