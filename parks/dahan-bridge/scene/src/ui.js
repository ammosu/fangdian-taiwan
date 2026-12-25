const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const button = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.onclick = () => { f(); b.blur(); }; return b; };
export function buildUI(rig, { hidden }) {
  const ui = el('div', 'ui'), touch = matchMedia('(pointer:coarse)').matches; if (hidden) ui.hidden = true; document.body.append(ui);
  const back = el('a', 'plate', '‹ 公園介紹'); back.href = '../';
  const nav = el('nav', 'modes'); nav.setAttribute('aria-label', '觀看方式'); const B = {};
  for (const [m, t] of [['walk', '走走'], ['orbit', '俯瞰'], ['tour', '看遊具']]) nav.append(B[m] = button('', t, () => { if (m === 'tour') rig.setStop(rig.stop); else rig.setMode(m); sync(); }));
  const card = el('section', 'card'), name = el('h2'), note = el('p'), count = el('span', 'count'), row = el('div', 'row'); card.setAttribute('aria-live', 'polite');
  const step = (d) => { rig.setStop(rig.stop + d); sync(); }, prev = button('', '上一個', () => step(-1)), next = button('', '下一個', () => step(1)); row.append(prev, count, next); card.append(name, note, row);
  const hint = el('p', 'hint'), knob = el('div', 'stick', '<i></i>'); ui.append(back, nav, card, hint, knob);
  let ht = 0; const say = (t) => { hint.textContent = t; hint.classList.toggle('on', !!t); clearTimeout(ht); ht = setTimeout(() => hint.classList.remove('on'), 6500); };
  function sync() {
    for (const m in B) B[m].setAttribute('aria-pressed', rig.mode === m); const on = rig.mode === 'tour'; card.classList.toggle('on', on);
    if (on) { const s = rig.stops[rig.stop]; name.textContent = s.name; note.textContent = s.note; count.textContent = `${rig.stop + 1} / ${rig.stops.length}`; }
    say(rig.mode === 'walk' ? (touch ? '左手拖曳走路，右手拖曳轉頭' : '拖曳轉頭，W A S D 走路，Shift 快走') : rig.mode === 'orbit' ? (touch ? '拖曳旋轉，兩指縮放' : '拖曳旋轉，滾輪縮放') : '');
  }
  rig.onwalk = () => { rig.setMode('walk'); sync(); };
  rig.onstick = (s) => { knob.classList.toggle('on', !!s); if (s) { knob.style.left = s.x + 'px'; knob.style.top = s.y + 'px'; knob.firstChild.style.transform = `translate(${s.dx * 34}px,${s.dy * 34}px)`; } };
  sync(); return { sync, update() {} };
}
