import { connectPlan } from './plan.js';

export function connectUI(rig) {
  connectPlan(rig);
  const $ = id => document.getElementById(id);
  const nav = document.querySelectorAll('nav button');
  const touch = matchMedia('(pointer: coarse)').matches;
  const select = $('select'), hint = $('hint'), stick = $('stick');
  let hintTimeout;
  for (const s of rig.stops) select.add(new Option(s.name, s.id));
  select.onchange = () => rig.setStop(select.selectedIndex);
  for (const b of nav) b.onclick = () => {
    if (rig.mode === b.dataset.mode) rig.onmode();
    else rig.setMode(b.dataset.mode);
  };
  $('home').onclick = () => rig.home();
  $('prev').onclick = () => rig.setStop(rig.stop - 1);
  $('next').onclick = () => rig.setStop(rig.stop + 1);
  const details = $('details');
  details.onclick = () => {
    const expanded = details.getAttribute('aria-expanded') !== 'true';
    details.setAttribute('aria-expanded', String(expanded));
    details.textContent = expanded ? '收起' : '說明';
  };
  const help = {
    walk: touch ? '左側拖曳走路，右側拖曳轉頭' : '拖曳轉頭，W A S D 或方向鍵走路，Shift 快走',
    orbit: touch ? '拖曳轉動，兩指縮放' : '拖曳轉動，滾輪縮放',
  };
  rig.onmode = () => {
    for (const b of nav) b.setAttribute('aria-pressed', String(b.dataset.mode === rig.mode));
    $('tour').hidden = rig.mode !== 'tour';
    clearTimeout(hintTimeout);
    hint.hidden = rig.mode === 'tour';
    hint.classList.remove('visible');
    const url = new URL(location.href);
    url.searchParams.delete('mode');
    url.searchParams.delete('at');
    if (rig.mode === 'tour') {
      const s = rig.stops[rig.stop];
      select.selectedIndex = rig.stop;
      $('description').textContent = s.note;
      $('count').textContent = (rig.stop + 1) + ' / ' + rig.stops.length;
      url.searchParams.set('at', s.id);
    } else {
      if (rig.mode === 'orbit') url.searchParams.set('mode', 'orbit');
      hint.textContent = help[rig.mode];
      hint.classList.add('visible');
      hintTimeout = setTimeout(() => hint.classList.remove('visible'), 5800);
    }
    if (location.protocol !== 'file:') history.replaceState(null, '', url);
  };
  rig.onstick = s => {
    stick.hidden = !s;
    if (s) {
      stick.style.left = s.x + 'px';
      stick.style.top = s.y + 'px';
      stick.firstElementChild.style.transform = 'translate(' + s.dx * 32 + 'px,' + s.dy * 32 + 'px)';
    }
  };
  rig.onmode();
}
