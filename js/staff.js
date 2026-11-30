// Minimal SVG staff notation for melodies (treble/bass clef, key signatures, accidentals, ledger lines).
import { keySignature, keySigAccFor, ACC } from './theory.js';

const LG = 10; // staff line gap
const TOP_LINE = { treble: 38, bass: 26 }; // F5, A3
const SHARP_POS = [38, 35, 39, 36, 33, 37, 34];
const FLAT_POS = [34, 37, 33, 36, 32, 35, 31];
const ACC_GLYPH = { '-2': '𝄫', '-1': '♭', '0': '♮', '1': '♯', '2': '𝄪' };

/** Decide which accidentals must be printed (per measure, given key signature). */
export function withDisplayAccidentals(key, notes, perMeasure = 0) {
  let altered = {};
  return notes.map((n, i) => {
    if (perMeasure && i % perMeasure === 0) altered = {};
    if (n.rest) return n;
    const expected = n.step in altered ? altered[n.step] : keySigAccFor(key, n.letter);
    const show = n.acc !== expected ? n.acc : null;
    altered[n.step] = n.acc;
    return { ...n, showAcc: show };
  });
}

/**
 * notes: [{step, showAcc, dur:'q'|'h'|'w', color, label, rest}]
 * opts: { clef, key, time:[num,den], barEvery, spacing, highlight, minWidth }
 */
export function staffSVG(notes, opts = {}) {
  const clef = opts.clef || 'treble';
  const top = TOP_LINE[clef];
  const mid = top - 4;
  const spacing = opts.spacing || 40;
  const steps = notes.filter((n) => !n.rest).map((n) => n.step);
  const maxStep = Math.max(top + 2, ...steps.map((s) => s + 7));
  const minStep = Math.min(top - 10, ...steps.map((s) => s - 7));
  const padTop = (maxStep - top) * (LG / 2) + 4;
  const staffH = 4 * LG;
  const labelsH = notes.some((n) => n.label) ? 18 : 0;
  const height = padTop + staffH + (top - 8 - minStep) * (LG / 2) + labelsH + 4;
  const y = (step) => padTop + (top - step) * (LG / 2);

  let x = 6;
  const parts = [];
  const clefX = x;
  // clef
  if (clef === 'treble') parts.push(`<text x="${clefX}" y="${y(top - 6) + 1}" class="clef" font-size="${LG * 4.1}">𝄞</text>`);
  else parts.push(`<text x="${clefX}" y="${y(top - 2) + 1}" class="clef" font-size="${LG * 3.9}">𝄢</text>`);
  x += 34;
  // key signature
  if (opts.key) {
    const ks = keySignature(opts.key);
    const pos = ks.type === 'sharp' ? SHARP_POS : FLAT_POS;
    const off = clef === 'bass' ? -14 : 0;
    for (let i = 0; i < ks.count; i++) {
      parts.push(`<text x="${x}" y="${y(pos[i] + off) + (ks.type === 'sharp' ? 5 : 3)}" class="acc" font-size="18">${ks.type === 'sharp' ? '♯' : '♭'}</text>`);
      x += 9;
    }
    x += 6;
  }
  if (opts.time) {
    parts.push(`<text x="${x + 8}" y="${y(top - 2) + 1}" class="tsig" text-anchor="middle">${opts.time[0]}</text>`);
    parts.push(`<text x="${x + 8}" y="${y(top - 6) + 1}" class="tsig" text-anchor="middle">${opts.time[1]}</text>`);
    x += 22;
  }
  x += 10;
  const noteXs = [];
  notes.forEach((n, i) => {
    if (opts.barEvery && i > 0 && i % opts.barEvery === 0) {
      parts.push(`<line x1="${x - spacing / 2 + 4}" x2="${x - spacing / 2 + 4}" y1="${y(top)}" y2="${y(top - 8)}" class="bar"/>`);
      x += 6;
    }
    const nx = x + (n.showAcc != null ? 10 : 0);
    noteXs.push(nx);
    const col = n.color ? ` style="fill:${n.color};stroke:${n.color}"` : '';
    if (n.rest) {
      parts.push(`<text x="${nx - 5}" y="${y(top - 4) + 6}" class="acc" font-size="${LG * 3}"${col}>𝄽</text>`);
    } else {
      const ny = y(n.step);
      // ledger lines
      for (let s = top - 10; s >= n.step; s -= 2) parts.push(`<line x1="${nx - 10}" x2="${nx + 10}" y1="${y(s)}" y2="${y(s)}" class="ledger"/>`);
      for (let s = top + 2; s <= n.step; s += 2) parts.push(`<line x1="${nx - 10}" x2="${nx + 10}" y1="${y(s)}" y2="${y(s)}" class="ledger"/>`);
      if (n.showAcc != null) parts.push(`<text x="${nx - 20}" y="${ny + (n.showAcc < 0 ? 3 : 5)}" class="acc" font-size="18"${col}>${ACC_GLYPH[n.showAcc]}</text>`);
      const hollow = n.dur === 'h' || n.dur === 'w';
      parts.push(`<ellipse cx="${nx}" cy="${ny}" rx="6.3" ry="4.5" transform="rotate(-20 ${nx} ${ny})" class="head${hollow ? ' hollow' : ''}"${col}/>`);
      if (n.dur !== 'w') {
        const up = n.step < mid;
        const sx = up ? nx + 5.6 : nx - 5.6;
        parts.push(`<line x1="${sx}" x2="${sx}" y1="${ny + (up ? -1 : 1)}" y2="${ny + (up ? -3.4 * LG : 3.4 * LG)}" class="stem"${col}/>`);
      }
      if (n.label) parts.push(`<text x="${nx}" y="${height - 4}" class="nlabel" text-anchor="middle"${col}>${n.label}</text>`);
    }
    if (opts.highlight === i) parts.unshift(`<rect x="${nx - 13}" y="2" width="26" height="${height - 4}" rx="6" class="hl"/>`);
    x += spacing + (n.showAcc != null ? 10 : 0);
  });
  const width = Math.max(opts.minWidth || 0, x + 4);
  // staff lines (behind)
  const lines = [];
  for (let i = 0; i < 5; i++) lines.push(`<line x1="2" x2="${width - 2}" y1="${y(top - 2 * i)}" y2="${y(top - 2 * i)}" class="sline"/>`);
  if (opts.endBar !== false) lines.push(`<line x1="${width - 6}" x2="${width - 6}" y1="${y(top)}" y2="${y(top - 8)}" class="bar"/><line x1="${width - 2.5}" x2="${width - 2.5}" y1="${y(top)}" y2="${y(top - 8)}" class="bar thick"/>`);
  return `<svg class="staff" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${lines.join('')}${parts.join('')}</svg>`;
}

export function staffEl(notes, opts) {
  const d = document.createElement('div');
  d.className = 'staff-wrap';
  d.innerHTML = staffSVG(notes, opts);
  return d;
}

export { ACC };
