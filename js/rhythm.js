// Rhythm cells, generation, SVG rendering and playback. 12 ticks = one beat.
import { click, wood, now } from './audio.js';

export const METERS = {
  '2/4': { beats: 2, compound: false, sig: [2, 4] },
  '3/4': { beats: 3, compound: false, sig: [3, 4] },
  '4/4': { beats: 4, compound: false, sig: [4, 4] },
  '6/8': { beats: 2, compound: true, sig: [6, 8] },
  '9/8': { beats: 3, compound: true, sig: [9, 8] },
  '12/8': { beats: 4, compound: true, sig: [12, 8] },
};

// durations in ticks; negative = rest. lvl = difficulty level at which the cell appears.
export const CELLS = {
  simple: [
    { d: [12], lvl: 1 }, { d: [24], lvl: 1 }, { d: [-12], lvl: 1 }, { d: [48], lvl: 1 }, { d: [36], lvl: 2 },
    { d: [6, 6], lvl: 2 }, { d: [18, 6], lvl: 3 }, { d: [-6, 6], lvl: 3 }, { d: [6, -6], lvl: 3 },
    { d: [3, 3, 3, 3], lvl: 4 }, { d: [6, 3, 3], lvl: 4 }, { d: [3, 3, 6], lvl: 4 },
    { d: [9, 3], lvl: 5 }, { d: [3, 9], lvl: 5 }, { d: [3, 6, 3], lvl: 5 }, { d: [6, 12, 6], lvl: 5 }, { d: [-3, 3, 3, 3], lvl: 5 },
    { d: [4, 4, 4], lvl: 6 }, { d: [8, 4], lvl: 6 }, { d: [-4, 4, 4], lvl: 6 }, { d: [4, 8], lvl: 6 },
  ],
  compound: [
    { d: [12], lvl: 1 }, { d: [24], lvl: 1 }, { d: [-12], lvl: 1 },
    { d: [4, 4, 4], lvl: 2 }, { d: [8, 4], lvl: 2 },
    { d: [4, 8], lvl: 3 }, { d: [-4, 4, 4], lvl: 3 }, { d: [4, 4, -4], lvl: 3 }, { d: [-8, 4], lvl: 3 },
    { d: [6, 2, 4], lvl: 4 }, { d: [2, 2, 4, 4], lvl: 4 }, { d: [4, 2, 2, 4], lvl: 4 }, { d: [4, 4, 2, 2], lvl: 4 },
    { d: [2, 2, 2, 2, 2, 2], lvl: 5 }, { d: [8, 2, 2], lvl: 5 }, { d: [-4, 8], lvl: 5 }, { d: [6, 6], lvl: 5 },
  ],
};

export const cellTicks = (c) => c.d.reduce((a, b) => a + Math.abs(b), 0);
export const cellId = (c) => c.d.join(',');

export function cellsFor(meter, level, exactLevel = false) {
  const m = METERS[meter];
  return CELLS[m.compound ? 'compound' : 'simple'].filter((c) => (exactLevel ? c.lvl === level : c.lvl <= level) && cellTicks(c) <= m.beats * 12 && !(c.d[0] === 48 && m.beats !== 4) && !(c.d[0] === 36 && m.beats < 3));
}

/** Generate measures (array of arrays of cells). */
export function generateRhythm(meter, level, measures) {
  const m = METERS[meter];
  const pool = cellsFor(meter, level);
  const out = [];
  for (let i = 0; i < measures; i++) {
    let rem = m.beats * 12;
    const bar = [];
    while (rem > 0) {
      const fits = pool.filter((c) => cellTicks(c) <= rem && !(c.d.length === 1 && c.d[0] < 0 && bar.length === 0 && i === 0));
      // weight the newest level more, and long notes less
      const w = fits.map((c) => (c.lvl === level ? 2.5 : 1) * (cellTicks(c) > 12 ? 0.45 : 1) * (c.d.every((x) => x < 0) ? 0.5 : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      let pickC = fits[fits.length - 1];
      for (let k = 0; k < fits.length; k++) { r -= w[k]; if (r <= 0) { pickC = fits[k]; break; } }
      bar.push(pickC);
      rem -= cellTicks(pickC);
    }
    if (bar.every((c) => c.d.every((x) => x < 0))) { i--; continue; }
    out.push(bar);
  }
  return out;
}

/** Flatten to events [{start, dur, rest}] in ticks. */
export function events(measures) {
  const ev = [];
  let t = 0;
  for (const bar of measures) for (const c of bar) for (const d of c.d) { ev.push({ start: t, dur: Math.abs(d), rest: d < 0 }); t += Math.abs(d); }
  return ev;
}

// ---------- rendering ----------
function noteType(ticks, compound, inTriplet) {
  if (!compound && inTriplet) return { base: ticks === 8 ? 4 : 8, dots: 0 };
  const table = compound
    ? { 48: [1, 0], 36: [2, 1], 24: [2, 1], 18: [4, 2], 12: [4, 1], 8: [4, 0], 6: [8, 1], 4: [8, 0], 3: [16, 1], 2: [16, 0], 1: [32, 0] }
    : { 48: [1, 0], 36: [2, 1], 24: [2, 0], 18: [4, 1], 12: [4, 0], 9: [8, 1], 6: [8, 0], 3: [16, 0] };
  // in compound meter an eighth = 4 ticks, so 24 ticks = dotted half
  const [base, dots] = table[ticks] || [4, 0];
  return { base, dots };
}

/** Render measures of cells. opts: {meter, colors: per-event colors, scale, showTime, placeholders: beats count to pad} */
export function rhythmSVG(measures, opts = {}) {
  const m = METERS[opts.meter || '4/4'];
  const compound = m.compound;
  const scale = opts.scale || 1;
  const H = 82, lineY = 52, stemH = 30;
  const parts = [];
  let x = 8;
  if (opts.showTime !== false) {
    parts.push(`<text x="${x + 8}" y="${lineY - 3}" class="tsig" text-anchor="middle">${m.sig[0]}</text><text x="${x + 8}" y="${lineY + 19}" class="tsig" text-anchor="middle">${m.sig[1]}</text>`);
    x += 26;
  }
  let evIndex = 0;
  const unit = 2.6 * scale; // px per tick
  const minW = 20 * scale;
  measures.forEach((bar, bi) => {
    x += 8;
    for (const cell of bar) {
      const triplet = !compound && cell.d.some((d) => Math.abs(d) === 4 || Math.abs(d) === 8);
      const notes = cell.d.map((d) => {
        const ticks = Math.abs(d);
        const t = noteType(ticks, compound, triplet);
        const w = Math.max(minW, ticks * unit);
        const n = { x: x + 7, w, rest: d < 0, ...t, color: opts.colors?.[evIndex] || null };
        evIndex++; x += w;
        return n;
      });
      // beam groups: consecutive non-rest notes with base >= 8
      const groups = [];
      let cur = [];
      for (const n of notes) {
        if (!n.rest && n.base >= 8) cur.push(n); else { if (cur.length) groups.push(cur); cur = []; }
      }
      if (cur.length) groups.push(cur);
      for (const n of notes) {
        const col = n.color ? ` style="fill:${n.color};stroke:${n.color}"` : '';
        if (n.rest) {
          if (n.base === 1) parts.push(`<rect x="${n.x - 6}" y="${lineY}" width="13" height="5" class="restblk"${col}/>`);
          else if (n.base === 2) parts.push(`<rect x="${n.x - 6}" y="${lineY - 5}" width="13" height="5" class="restblk"${col}/>`);
          else parts.push(`<text x="${n.x - 5}" y="${lineY + 8}" class="rest" font-size="30"${col}>${n.base === 4 ? '𝄽' : n.base === 8 ? '𝄾' : '𝄿'}</text>`);
          if (n.dots) parts.push(`<circle cx="${n.x + 11}" cy="${lineY - 4}" r="2" class="dot"${col}/>`);
          continue;
        }
        const hollow = n.base <= 2;
        parts.push(`<ellipse cx="${n.x}" cy="${lineY}" rx="6.3" ry="4.5" transform="rotate(-20 ${n.x} ${lineY})" class="head${hollow ? ' hollow' : ''}"${col}/>`);
        if (n.base > 1) parts.push(`<line x1="${n.x + 5.6}" x2="${n.x + 5.6}" y1="${lineY - 1}" y2="${lineY - stemH}" class="stem"${col}/>`);
        if (n.dots) parts.push(`<circle cx="${n.x + 11}" cy="${lineY - 3}" r="2" class="dot"${col}/>`);
      }
      for (const g of groups) {
        const top = lineY - stemH;
        if (g.length === 1) {
          const n = g[0];
          const fx = n.x + 5.6;
          const flags = n.base === 8 ? 1 : n.base === 16 ? 2 : 3;
          for (let f = 0; f < flags; f++) parts.push(`<path d="M${fx} ${top + f * 7} q 2 7 9 11 q 2 4 -1 9" class="flag"/>`);
        } else {
          const x1 = g[0].x + 5.6, x2 = g[g.length - 1].x + 5.6;
          parts.push(`<rect x="${x1}" y="${top}" width="${x2 - x1 + 1}" height="4.5" class="beam"/>`);
          // secondary beams for 16ths
          for (let i = 0; i < g.length; i++) {
            if (g[i].base < 16) continue;
            const nx = g[i].x + 5.6;
            const prev16 = i > 0 && g[i - 1].base >= 16;
            const next16 = i < g.length - 1 && g[i + 1].base >= 16;
            if (next16) parts.push(`<rect x="${nx}" y="${top + 7}" width="${g[i + 1].x - g[i].x + 1}" height="4.5" class="beam"/>`);
            else if (!prev16) {
              const dir = i === g.length - 1 ? -1 : 1;
              parts.push(`<rect x="${dir > 0 ? nx : nx - 8}" y="${top + 7}" width="9" height="4.5" class="beam"/>`);
            }
          }
        }
      }
      if (triplet && notes.length) {
        const cx = (notes[0].x + notes[notes.length - 1].x) / 2 + 5;
        parts.push(`<text x="${cx}" y="${lineY - stemH - 5}" class="tuplet" text-anchor="middle">3</text>`);
      }
    }
    if (bi < measures.length - 1 || opts.placeholders) parts.push(`<line x1="${x + 2}" x2="${x + 2}" y1="${lineY - 14}" y2="${lineY + 14}" class="bar"/>`);
  });
  if (opts.placeholders) {
    for (let i = 0; i < opts.placeholders; i++) {
      const w = 12 * unit;
      parts.push(`<rect x="${x + 6}" y="${lineY - 12}" width="${w - 6}" height="24" rx="5" class="ph${i === 0 ? ' cur' : ''}"/>`);
      x += w;
      if (opts.barAfter && opts.barAfter.includes(i)) { parts.push(`<line x1="${x + 3}" x2="${x + 3}" y1="${lineY - 14}" y2="${lineY + 14}" class="bar"/>`); x += 6; }
    }
  }
  x += 10;
  const W = x;
  const endBar = opts.endBar === false ? '' : `<line x1="${W - 6}" x2="${W - 6}" y1="${lineY - 14}" y2="${lineY + 14}" class="bar"/><line x1="${W - 2.5}" x2="${W - 2.5}" y1="${lineY - 14}" y2="${lineY + 14}" class="bar thick"/>`;
  return `<svg class="rhythm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><line x1="0" x2="${W}" y1="${lineY}" y2="${lineY}" class="sline"/>${parts.join('')}${endBar}</svg>`;
}

// ---------- playback ----------
/** Schedule count-in + rhythm. Returns {start (audio time of downbeat), end, beatSec}. */
export function playRhythm(measures, meter, bpm, { countIn = true, metronome = true, at = now(), pitch = 76, sound = true } = {}) {
  const m = METERS[meter];
  const beat = 60 / bpm;
  const tick = beat / 12;
  let t0 = at;
  if (countIn) {
    for (let b = 0; b < m.beats; b++) click(at + b * beat, b === 0, 0.55);
    t0 = at + m.beats * beat;
  }
  const total = measures.length * m.beats;
  if (metronome) for (let b = 0; b < total; b++) click(t0 + b * beat, b % m.beats === 0, 0.3);
  if (sound) for (const e of events(measures)) if (!e.rest) wood(t0 + e.start * tick, Math.min(0.25, e.dur * tick * 0.8), pitch);
  return { start: t0, end: t0 + total * beat, beatSec: beat, tickSec: tick };
}

const GLYPH = { 48: '𝅝', 36: '𝅗𝅥.', 24: '𝅗𝅥', 18: '♩.', 12: '♩', 9: '♪.', 8: '♩³', 6: '♪', 4: '♪³', 3: '𝅘𝅥𝅯', 2: '𝅘𝅥𝅯' };
const RGLYPH = { 48: '𝄻', 24: '𝄼', 12: '𝄽', 8: '𝄽³', 6: '𝄾', 4: '𝄾³', 3: '𝄿' };
/** Text label for a cell id like "6,-6" (for stats). */
export function cellLabel(id) {
  return String(id).split(',').map(Number).map((d) => (d < 0 ? RGLYPH[-d] || 'rest' : GLYPH[d] || d)).join(' ');
}
