// One small staff with whole notes, for drills and calculators: notes side by side or stacked, and taps told as staff steps.
import { h } from './ui.js';
import { G, CLEF, sigSteps } from './engrave.js';
import { stepOf } from './spell.js';

/**
 * opts: { clef, cols: [[{letter, oct, acc, color?, sel?}]], sig: { type, count }?, sp?, room: ledger space to keep above and below, onTap?(step), label? }
 */
export function ministaff({ clef = 'treble', cols = [], sig = null, sp = 10, room = 0, onTap = null, label = null }) {
  const c = CLEF[clef], y = (step) => (c.top - step) * (sp / 2);
  const out = [];
  let lo = -2 * sp, hi = 6.5 * sp;
  if (room) { lo = -(room + 1) * sp; hi = (5 + room) * sp; }
  const glyph = (g, x, yy, cls = '', col = null) => out.push(`<text x="${x}" y="${yy}" class="m ${cls}" font-size="${4 * sp}"${col ? ` style="fill:${col}"` : ''}>${g}</text>`);
  let x = 0.6 * sp;
  glyph(c.glyph, x, y(c.line)); x += 3.4 * sp;
  if (sig?.count) { for (const s of sigSteps(clef, sig)) { glyph(G.acc[sig.type === 'sharp' ? 1 : -1], x, y(s)); x += 1.05 * sp; } x += 0.8 * sp; }
  const ACC_W = 1.15 * sp, HEAD = 1.7 * sp;
  for (const col of cols) {
    const ns = col.map((n) => ({ ...n, step: stepOf(n) })).sort((a, b) => a.step - b.step);
    ns.forEach((n, i) => { n.shift = i > 0 && n.step - ns[i - 1].step < 2 && !ns[i - 1].shift; });
    // accidentals, from the top note down: each goes in the first column to the left where it has room
    const lanes = [];
    ns.slice().reverse().forEach((n) => { if (!n.acc) return; let k = 0; while (lanes[k] != null && lanes[k] - n.step < 6) k++; lanes[k] = n.step; n.lane = k; });
    const wide = lanes.length * ACC_W * (ns.some((n) => Math.abs(n.acc) > 1) ? 1.5 : 1), nx = x + wide + 0.3 * sp;
    for (const n of ns) {
      const yy = y(n.step), hx = nx + (n.shift ? HEAD : 0);
      for (let s = c.top + 2; s <= n.step; s += 2) out.push(`<line class="ink" stroke-width="${0.16 * sp}" x1="${hx - 0.4 * sp}" x2="${hx + HEAD + 0.4 * sp}" y1="${y(s)}" y2="${y(s)}"/>`);
      for (let s = c.top - 10; s >= n.step; s -= 2) out.push(`<line class="ink" stroke-width="${0.16 * sp}" x1="${hx - 0.4 * sp}" x2="${hx + HEAD + 0.4 * sp}" y1="${y(s)}" y2="${y(s)}"/>`);
      if (n.sel) out.push(`<rect class="hl" x="${hx - 0.5 * sp}" y="${yy - 0.9 * sp}" width="${HEAD + sp}" height="${1.8 * sp}"/>`);
      glyph(G.whole, hx, yy, '', n.color);
      if (n.acc) {
        const parts = Math.abs(n.acc) > 2 ? [Math.sign(n.acc), Math.sign(n.acc) * 2] : [n.acc];
        const step = wide / Math.max(1, lanes.length);
        parts.forEach((a, k) => glyph(G.acc[a], nx - 0.25 * sp - (n.lane + 1) * step - (parts.length - 1 - k) * ACC_W, yy, '', n.color));
      }
      lo = Math.min(lo, yy - 1.6 * sp); hi = Math.max(hi, yy + 1.6 * sp);
    }
    x = nx + HEAD + (ns.some((n) => n.shift) ? HEAD : 0) + 1.5 * sp;
  }
  const w = Math.max(x, 16 * sp), lines = Array.from({ length: 5 }, (_, i) => `<line class="ink" stroke-width="${0.13 * sp}" x1="0" x2="${w}" y1="${i * sp}" y2="${i * sp}"/>`).join('');
  const el = h('div', { class: 'ministaff' + (onTap ? ' tappable' : ''), role: 'img', 'aria-label': label });
  el.innerHTML = `<svg class="engraving" viewBox="0 ${lo} ${w} ${hi - lo}" width="${w}" height="${hi - lo}">${onTap ? `<rect x="0" y="${lo}" width="${w}" height="${hi - lo}" fill="transparent"/>` : ''}${lines}${out.join('')}</svg>`;
  if (onTap) el.addEventListener('click', (e) => {
    const r = el.querySelector('svg').getBoundingClientRect();
    onTap(Math.round(c.top - (lo + ((e.clientY - r.top) / r.height) * (hi - lo)) / (sp / 2)));
  });
  return el;
}
