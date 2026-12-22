// On-screen piano keyboard.
import { h } from './ui.js';
import { noteName } from './theory.js';
import { getSettings } from './storage.js';

const BLACK = [1, 3, 6, 8, 10];

export function keyboard({ lo = 48, hi = 72, onPress, marks = {}, labels = 'c' }) {
  const whites = [];
  for (let m = lo; m <= hi; m++) if (!BLACK.includes(m % 12)) whites.push(m);
  const root = h('div', { class: 'kbd', style: { '--n': whites.length } });
  const keys = new Map();
  const press = (m, el) => (e) => {
    e.preventDefault();
    el.classList.add('down');
    setTimeout(() => el.classList.remove('down'), 160);
    onPress && onPress(m);
  };
  whites.forEach((m, i) => {
    const lab = labels === 'all' || (labels === 'c' && m % 12 === 0) ? noteName(m, getSettings().accidentals, m % 12 === 0) : '';
    const el = h('div', { class: 'wkey' + (marks[m] ? ' ' + marks[m] : ''), 'data-midi': m }, h('span', {}, lab));
    el.addEventListener('pointerdown', press(m, el));
    keys.set(m, el);
    root.append(el);
    const b = m + 1;
    if (b <= hi && BLACK.includes(b % 12)) {
      const bel = h('div', { class: 'bkey' + (marks[b] ? ' ' + marks[b] : ''), 'data-midi': b, style: { left: `calc(${((i + 1) / whites.length) * 100}% - (100% / var(--n)) * 0.3)` } });
      bel.addEventListener('pointerdown', press(b, bel));
      keys.set(b, bel);
      root.append(bel);
    }
  });
  return {
    el: root,
    flash(m, cls = 'hit', ms = 400) { const k = keys.get(m); if (!k) return; k.classList.add(cls); setTimeout(() => k.classList.remove(cls), ms); },
    mark(m, cls) { const k = keys.get(m); if (k) k.classList.add(cls); },
    unmark(cls) { keys.forEach((k) => k.classList.remove(cls)); },
  };
}
