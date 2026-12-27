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
  const buttons = [], pins = [];
  const visit = i => {
    dialog.close();
    rig.setStop(i);
    document.getElementById('view').focus({ preventScroll: true });
  };
  rig.stops.forEach((s, i) => {
    const [x, y] = project(s.at);
    const g = svg(drawing, 'g', { transform: 'translate(' + x + ' ' + y + ')', class: 'pin' });
    svg(g, 'circle', { r: .87 });
    svg(g, 'text', { 'text-anchor': 'middle', y: .35 }).textContent = i + 1;
    g.addEventListener('click', () => visit(i));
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
  };
  document.getElementById('close-plan').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
}
