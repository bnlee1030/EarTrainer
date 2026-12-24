// Music engraving with the Bravura (SMuFL) font.
// Lays out measures into justified systems the way a printed edition does.
import { keySignature } from './theory.js';

export const G = {
  black: '', half: '', whole: '',
  gClef: '', fClef: '', percClef: '',
  acc: { '-2': '', '-1': '', '0': '', '1': '', '2': '' },
  rest: { 1: '', 2: '', 4: '', 8: '', 16: '', 32: '' },
  flagUp: { 8: '', 16: '', 32: '' }, flagDown: { 8: '', 16: '', 32: '' },
  dot: '', tuplet3: '', metQ: '', metH: '', metDot: '',
};
const ACC_W = { '-2': 1.65, '-1': 0.9, '0': 0.67, '1': 1.0, '2': 1.0 };
const TS_W = [1.88, 1.336, 1.784, 1.684, 1.7, 1.7, 1.736, 1.7, 1.744, 1.736];
const SHARP_POS = [38, 35, 39, 36, 33, 37, 34];
const FLAT_POS = [34, 37, 33, 36, 32, 35, 31];
const SIG_SHIFT = { bass: -14, alto: -7, tenor: -7 };
const TENOR_SHARPS = [31, 35, 32, 36, 33, 37, 34]; // before the shift: the tenor clef starts its sharps low, to stay on the staff
export const CLEF = {
  treble: { top: 38, glyph: G.gClef, line: 32, w: 2.7, lines: 5 },
  bass: { top: 26, glyph: G.fClef, line: 24, w: 2.75, lines: 5 },
  alto: { top: 32, glyph: '\uE05C', line: 28, w: 2.8, lines: 5 },
  tenor: { top: 30, glyph: '\uE05C', line: 28, w: 2.8, lines: 5 },
  perc: { top: 34, glyph: null, line: 34, w: 0, lines: 1 },
};
/** Staff steps of the signs of a key signature, in order. */
export const sigSteps = (clef, { type, count }) => (type === 'flat' ? FLAT_POS : clef === 'tenor' ? TENOR_SHARPS : SHARP_POS).slice(0, count).map((s) => s + (SIG_SHIFT[clef] || 0));
const T = { staff: 0.13, stem: 0.12, ledger: 0.16, ledgerExt: 0.4, beam: 0.5, beamGap: 0.25, thin: 0.16, thick: 0.5 };

/** Note value from duration in ticks (12 = one beat). */
export function noteValue(ticks, compound, tuplet) {
  if (tuplet) return { base: ticks >= 8 ? 4 : ticks >= 4 ? 8 : 16, dots: 0 };
  const tbl = compound
    ? { 48: [1, 0], 36: [2, 2], 24: [2, 1], 16: [2, 0], 12: [4, 1], 8: [4, 0], 6: [8, 1], 4: [8, 0], 3: [16, 1], 2: [16, 0], 1: [32, 0] }
    : { 48: [1, 0], 42: [2, 2], 36: [2, 1], 24: [2, 0], 18: [4, 1], 12: [4, 0], 9: [8, 1], 6: [8, 0], 3: [16, 0] };
  const v = tbl[ticks] || [4, 0];
  return { base: v[0], dots: v[1] };
}

/** Accidental columns for a chord (top to bottom, a new column when accidentals are closer than a 6th). */
function chordAccCols(e) {
  const withAcc = (e.steps || []).filter((n) => n.showAcc != null).sort((a, b) => b.step - a.step);
  const cols = [];
  withAcc.forEach((n) => { let c = cols.findIndex((last) => last - n.step >= 6); if (c < 0) { cols.push(n.step); c = cols.length - 1; } else cols[c] = n.step; n.col = c; });
  return cols.length;
}
const hasSecond = (e) => { const st = (e.steps || []).map((n) => n.step).sort((a, b) => a - b); return st.some((v, i) => i && v - st[i - 1] === 1); };
const leadW = (e) => (e.steps ? chordAccCols(e) * 1.15 + (hasSecond(e) ? 0.2 : 0) : e.showAcc != null ? ACC_W[e.showAcc] + 0.35 : 0);
const spacing = (ticks) => 1.15 + 0.8 * Math.log2(Math.max(2, ticks));
const fmt = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * opts: {
 *   width, sp, clef: 'treble'|'bass'|'alto'|'tenor'|'perc', key, time: [n, d], compound,
 *   measures: [[{ticks, rest, step, showAcc, tuplet, color, lyric, lyric2, placeholder}]],
 *   barlines (default true), highlight (global event index), endBar: 'final'|'single'|'none',
 *   partner: another staff that sounds at the same time, or a list of them (see engraveGrand, engraveOpen),
 *   tempo: { text, bpm, dotted }, measureNumbers (default true), title
 * }
 */
export function engrave(opts) {
  return stack(opts, [layOut(opts)]);
}

/** Two staves that sound together: upper and lower are option objects as for engrave(). */
export function engraveGrand(upper, lower) {
  const a = layOut({ ...upper, partner: lower }), b = layOut({ ...lower, partner: upper, tempo: null, measureNumbers: false });
  return stack(upper, [a, b]);
}

/** Any number of staves that sound together (an open score), each an option object as for engrave(). */
export function engraveOpen(staves) {
  return stack(staves[0], staves.map((s, i) => layOut({ ...s, partner: staves.filter((x) => x !== s), ...(i ? { tempo: null, measureNumbers: false } : {}) })));
}

/** Lay out one staff: a list of systems, each with its SVG and vertical extent. */
function layOut(opts) {
  const sp = opts.sp || Math.max(6.6, Math.min(9.5, (opts.width || 600) / 50));
  const clef = CLEF[opts.clef || 'treble'];
  const compound = opts.compound != null ? !!opts.compound : !!(opts.time && opts.time[1] === 8 && opts.time[0] % 3 === 0);
  const width = opts.width || 600;
  const barlines = opts.barlines !== false;
  const mid = clef.top - 4;
  const lineCount = clef.lines;

  // ---- flatten
  const flatten = (ms) => {
    let gi = 0;
    return ms.map((m, mi) => {
      let t = 0;
      return m.map((e) => { const ev = { ...e, mi, start: t, gi: gi++ }; t += e.ticks; ev.nv = noteValue(e.ticks, compound, e.tuplet); return ev; });
    });
  };
  const measures = flatten(opts.measures);

  // ---- header widths
  const partners = opts.partner ? [opts.partner].flat() : [];
  const ks = opts.key ? keySignature(opts.key) : { count: 0 };
  const sigW = (k) => (k.count ? k.count * (k.type === 'sharp' ? 1.05 : 0.95) + 0.6 : 0);
  // transposing instruments carry other signatures: leave room for the widest, so that the notes stay aligned
  const keyW = Math.max(sigW(ks), ...partners.map((p) => (p.key ? sigW(keySignature(p.key)) : 0)));
  const timeDigits = opts.time ? [String(opts.time[0]), String(opts.time[1])] : null;
  const timeW = timeDigits ? Math.max(...timeDigits.map((d) => [...d].reduce((a, c) => a + TS_W[+c], 0))) + 0.9 : 0;
  const clefW = Math.max(clef.w, ...partners.map((p) => CLEF[p.clef || 'treble'].w));
  const headerW = (first) => 0.7 + (clef.glyph ? clefW + 0.9 : 0.3) + keyW + (first ? timeW : 0) + 0.9;

  const evW = (e) => leadW(e) + spacing(e.ticks) + (e.nv.dots ? 0.7 * e.nv.dots : 0) + (e.steps && hasSecond(e) ? 1.2 : 0);
  // with a second staff, both are spaced on one grid of the moments at which either has a note
  const extraW = (e) => (e.nv.dots ? 0.7 * e.nv.dots : 0) + (e.steps && hasSecond(e) ? 1.2 : 0);
  const partner = partners.length ? partners.map((p) => flatten(p.measures)) : null;
  const slotsOf = (m, mi) => {
    const both = [...m, ...partner.flatMap((p) => p[mi] || [])];
    const end = Math.max(...both.map((e) => e.start + e.ticks));
    const at = [...new Set(both.map((e) => e.start))].sort((a, b) => a - b);
    return at.map((t, i) => { const here = both.filter((e) => e.start === t); return { t, ticks: (at[i + 1] ?? end) - t, lead: Math.max(...here.map(leadW)), extra: Math.max(...here.map(extraW)) }; });
  };
  const units = partner
    ? measures.map((m, mi) => { const slots = slotsOf(m, mi); return { evs: m, slots, nat: slots.reduce((a, s) => a + s.lead + spacing(s.ticks) + s.extra, 0) + 1.2 }; })
    : barlines ? measures.map((m) => ({ evs: m, nat: m.reduce((a, e) => a + evW(e), 0) + 1.2 })) : measures.flat().map((e) => ({ evs: [e], nat: evW(e) }));

  // ---- break into systems
  const systems = [];
  let cur = null;
  units.forEach((u) => {
    if (!cur) cur = { units: [], nat: 0, first: systems.length === 0 };
    const availCur = width / sp - headerW(cur.first) - 1.2;
    if (cur.units.length && cur.nat + u.nat > availCur) { systems.push(cur); cur = { units: [], nat: 0, first: false }; }
    cur.units.push(u); cur.nat += u.nat;
  });
  if (cur) systems.push(cur);

  // ---- vertical helper
  const yOf = (step) => (clef.top - step) * (sp / 2);
  const staffBottom = (lineCount - 1) * sp;
  const lineYs = lineCount === 5 ? [0, 1, 2, 3, 4].map((i) => i * sp) : [0];

  const out = [];
  let tempoDrawn = false;
  let measureNo = 1;
  let maxEnd = 0;

  systems.forEach((sys, si) => {
    const g = [];
    let minY = -2 * sp, maxY = staffBottom + 2 * sp;
    const track = (y) => { if (y < minY) minY = y; if (y > maxY) maxY = y; };
    const glyph = (ch, x, y, cls = 'm', color, size = 4 * sp) => g.push(`<text x="${fmt(x)}" y="${fmt(y)}" class="${cls}" font-size="${fmt(size)}"${color ? ` style="fill:${color}"` : ''}>${ch}</text>`);
    const line = (x1, y1, x2, y2, w, color) => g.push(`<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" stroke-width="${fmt(w * sp)}"${color ? ` style="stroke:${color}"` : ' class="ink"'}/>`);

    // header
    let x = 0.7 * sp;
    if (clef.glyph) { glyph(clef.glyph, x, yOf(clef.line)); x += (clefW + 0.9) * sp; track(yOf(clef.line) - 4.4 * sp); track(yOf(clef.line) + 2.7 * sp); } else x += 0.3 * sp;
    if (!sys.first && opts.measureNumbers !== false && barlines) g.push(`<text x="${fmt(0.3 * sp)}" y="${fmt(-2.2 * sp)}" class="mno" font-size="${fmt(1.3 * sp)}">${measureNo}</text>`);
    if (ks.count) {
      const pos = ks.type === 'sharp' ? (opts.clef === 'tenor' ? TENOR_SHARPS : SHARP_POS) : FLAT_POS;
      const off = SIG_SHIFT[opts.clef] || 0;
      for (let i = 0; i < ks.count; i++) { glyph(G.acc[ks.type === 'sharp' ? 1 : -1], x, yOf(pos[i] + off)); x += (ks.type === 'sharp' ? 1.05 : 0.95) * sp; }
      x += 0.6 * sp;
    }
    x += (keyW - sigW(ks)) * sp;
    if (sys.first && timeDigits) {
      const tw = timeW - 0.9;
      const [num, den] = timeDigits;
      const drawNum = (str, baseline) => {
        const w = [...str].reduce((a, c) => a + TS_W[+c], 0);
        let tx = x + ((tw - w) / 2) * sp;
        for (const c of str) { glyph(String.fromCharCode(0xE080 + +c), tx, baseline); tx += TS_W[+c] * sp; }
      };
      if (lineCount === 5) { drawNum(num, sp); drawNum(den, 3 * sp); } else { drawNum(num, -1 * sp); drawNum(den, 1 * sp); }
      x += timeW * sp;
    }
    x += 0.9 * sp;

    // tempo marking over the first system
    if (!tempoDrawn && opts.tempo) {
      tempoDrawn = true;
      const ty = -4.6 * sp;
      const t = opts.tempo;
      let tx = 0.4 * sp;
      if (t.text) { g.push(`<text x="${fmt(tx)}" y="${fmt(ty)}" class="tempo" font-size="${fmt(1.75 * sp)}">${esc(t.text)}</text>`); tx += (t.text.length * 1.02 + 0.9) * sp; }
      if (t.bpm) {
        glyph(G.metQ, tx, ty, 'm', null, 2.6 * sp);
        let mx = tx + 0.9 * sp;
        if (t.dotted) { glyph(G.metDot, mx + 0.05 * sp, ty, 'm', null, 2.6 * sp); mx += 0.35 * sp; }
        g.push(`<text x="${fmt(mx + 0.3 * sp)}" y="${fmt(ty)}" class="tempo-n" font-size="${fmt(1.5 * sp)}">= ${t.bpm}</text>`);
      }
      track(ty - 2 * sp);
    }

    // justification
    const avail = width - x - 1.2 * sp;
    const natSpacing = sys.units.reduce((a, u) => a + (u.slots || u.evs).reduce((b, e) => b + spacing(e.ticks), 0), 0) * sp;
    const fixed = sys.nat * sp - natSpacing;
    const isLast = si === systems.length - 1;
    let stretch = (avail - fixed) / natSpacing;
    if (isLast && stretch > 1.6 && systems.length > 1) stretch = 1.25;
    if (systems.length === 1 && stretch > 2.2) stretch = 2.2;
    stretch = Math.max(0.6, stretch);
    if (opts.justify === false) stretch = 1;

    const placed = [];
    sys.units.forEach((u, ui) => {
      if (barlines) x += 0.6 * sp;
      if (u.slots) for (const s of u.slots) {
        const slotStart = x;
        x += s.lead * sp;
        const nx = x;
        x += (spacing(s.ticks) * stretch + s.extra) * sp;
        const e = u.evs.find((v) => v.start === s.t);
        if (e) placed.push({ e, nx, slotStart, slotEnd: x, accW: leadW(e) * sp });
      } else for (const e of u.evs) {
        const accW = leadW(e) * sp;
        const slotStart = x;
        x += accW;
        const nx = x;
        x += spacing(e.ticks) * sp * stretch + (e.nv.dots ? 0.7 * e.nv.dots * sp : 0) + (e.steps && hasSecond(e) ? 1.2 * sp : 0);
        placed.push({ e, nx, slotStart, slotEnd: x, accW });
      }
      if (barlines) {
        x += 0.6 * sp;
        const lastUnit = isLast && ui === sys.units.length - 1;
        const sysEnd = ui === sys.units.length - 1;
        if (!lastUnit && !sysEnd) { if (lineCount === 5) line(x, 0, x, staffBottom, T.thin); else line(x, -1.5 * sp, x, 1.5 * sp, T.thin); }
        measureNo++;
      }
    });
    if (!barlines && isLast) measureNo++;
    const endX = isLast && systems.length > 1 && stretch === 1.25 ? x + 1.2 * sp : width - 0.2 * sp;
    const staffEnd = isLast ? (systems.length === 1 ? Math.min(width - 0.2 * sp, Math.max(x + 1.2 * sp, x)) : endX) : width - 0.2 * sp;

    if (staffEnd > maxEnd) maxEnd = staffEnd;
    // staff lines
    lineYs.forEach((ly) => line(0, ly, staffEnd, ly, T.staff));
    // end barline
    if (isLast && opts.endBar !== 'none') {
      const y1 = lineCount === 5 ? 0 : -1.5 * sp, y2 = lineCount === 5 ? staffBottom : 1.5 * sp;
      if (opts.endBar === 'single') line(staffEnd - T.thin * sp / 2, y1, staffEnd - T.thin * sp / 2, y2, T.thin);
      else { line(staffEnd - (T.thick / 2) * sp, y1, staffEnd - (T.thick / 2) * sp, y2, T.thick); line(staffEnd - (T.thick + 0.4 + T.thin / 2) * sp, y1, staffEnd - (T.thick + 0.4 + T.thin / 2) * sp, y2, T.thin); }
    } else if (!isLast && barlines) {
      line(staffEnd - (T.thin / 2) * sp, lineCount === 5 ? 0 : -1.5 * sp, staffEnd - (T.thin / 2) * sp, lineCount === 5 ? staffBottom : 1.5 * sp, T.thin);
    }

    // ---- notes
    const W = 1.18 * sp;
    const noteY = (e) => (clef.lines === 1 ? 0 : yOf(e.step));
    // highlight
    placed.forEach((p) => {
      if (opts.highlight === p.e.gi) g.unshift(`<rect x="${fmt(p.slotStart - 0.3 * sp)}" y="${fmt(-3 * sp)}" width="${fmt(p.accW + W + 1.6 * sp)}" height="${fmt(staffBottom + 6 * sp)}" class="hl"/>`);
    });

    // stem direction & beam groups
    const groups = [];
    let curG = null;
    placed.forEach((p) => {
      const e = p.e;
      const beamable = !e.rest && !e.placeholder && !e.steps && e.nv.base >= 8;
      const beat = `${e.mi}:${Math.floor(e.start / 12)}`;
      if (beamable && curG && curG.beat === beat) curG.notes.push(p);
      else { curG = beamable ? { beat, notes: [p] } : null; if (curG) groups.push(curG); }
    });
    const dirFor = (ps) => {
      if (clef.lines === 1) return 'up';
      let above = 0, below = 0;
      ps.forEach((p) => { above = Math.max(above, p.e.step - mid); below = Math.max(below, mid - p.e.step); });
      return above >= below && above > 0 ? 'down' : (above === 0 && below === 0 ? 'down' : 'up');
    };
    const stemInfo = new Map();
    groups.forEach((gr) => { const d = dirFor(gr.notes); gr.notes.forEach((p) => stemInfo.set(p, { dir: d, group: gr.notes.length > 1 ? gr : null })); });
    placed.forEach((p) => { if (!stemInfo.has(p) && !p.e.rest && !p.e.placeholder && !p.e.steps && p.e.nv.base > 1) stemInfo.set(p, { dir: dirFor([p]), group: null }); });

    // chords: several noteheads on one stem
    function drawChord(p, col) {
      const e = p.e;
      const notes = e.steps.slice().sort((a, b) => a.step - b.step);
      const avg = notes.reduce((a, n) => a + n.step, 0) / notes.length;
      const up = avg < mid;
      const off = new Map();
      if (up) { for (let i = 1; i < notes.length; i++) if (notes[i].step - notes[i - 1].step === 1 && !off.get(notes[i - 1])) off.set(notes[i], W); }
      else { for (let i = notes.length - 2; i >= 0; i--) if (notes[i + 1].step - notes[i].step === 1 && !off.get(notes[i + 1])) off.set(notes[i], -W); }
      const lo = notes[0].step, hi = notes[notes.length - 1].step;
      const anyR = [...off.values()].some((v) => v > 0), anyL = [...off.values()].some((v) => v < 0);
      const lx1 = p.nx - T.ledgerExt * sp - (anyL ? W : 0), lx2 = p.nx + W + T.ledgerExt * sp + (anyR ? W : 0);
      for (let st = clef.top - 10; st >= lo; st -= 2) line(lx1, yOf(st), lx2, yOf(st), T.ledger);
      for (let st = clef.top + 2; st <= hi; st += 2) line(lx1, yOf(st), lx2, yOf(st), T.ledger);
      const head = e.nv.base === 1 ? G.whole : e.nv.base === 2 ? G.half : G.black;
      const accBase = p.nx - (anyL ? W : 0) - 0.25 * sp;
      notes.forEach((n) => {
        const y = yOf(n.step);
        glyph(head, p.nx + (off.get(n) || 0), y, 'm', col);
        if (n.showAcc != null) glyph(G.acc[n.showAcc], accBase - ((n.col || 0) + 1) * 1.15 * sp + 0.15 * sp, y, 'm', col);
        if (e.nv.dots) { const onLine = (clef.top - n.step) % 2 === 0; glyph(G.dot, p.nx + W + (anyR ? W : 0) + 0.45 * sp, y - (onLine ? 0.5 * sp : 0), 'm', col); }
        track(y - sp); track(y + sp);
      });
      if (e.nv.base > 1) {
        const sx = up ? p.nx + W - (T.stem / 2) * sp : p.nx + (T.stem / 2) * sp;
        const y1 = up ? yOf(lo) - 0.168 * sp : yOf(hi) + 0.168 * sp;
        let y2 = up ? yOf(hi) - 3.5 * sp : yOf(lo) + 3.5 * sp;
        if (up && y2 > yOf(mid)) y2 = Math.min(y2, yOf(mid)); if (!up && y2 < yOf(mid)) y2 = Math.max(y2, yOf(mid));
        line(sx, y1, sx, y2, T.stem, col);
        track(y2);
        if (e.nv.base >= 8) glyph(up ? G.flagUp[e.nv.base] : G.flagDown[e.nv.base], sx - (T.stem / 2) * sp, y2, 'm', col);
      }
      if (e.lyric != null || e.lyric2 != null) lyricsAt.push({ x: p.nx + 0.59 * sp, l1: e.lyric, l2: e.lyric2, col });
    }

    // draw each event
    const lyricsAt = [];
    const aboveAt = [];
    placed.forEach((p) => {
      const e = p.e;
      const col = e.color || null;
      if (e.above != null) aboveAt.push({ x: p.slotStart, text: e.above, col: e.aboveColor || null });
      if (e.placeholder) {
        g.push(`<rect x="${fmt(p.slotStart + 0.2 * sp)}" y="${fmt(lineCount === 5 ? 0.4 * sp : -1.6 * sp)}" width="${fmt(p.slotEnd - p.slotStart - 0.8 * sp)}" height="${fmt(lineCount === 5 ? 3.2 * sp : 3.2 * sp)}" rx="${fmt(0.3 * sp)}" class="ph${e.current ? ' cur' : ''}"/>`);
        return;
      }
      if (e.rest) {
        const b = e.nv.base;
        let ry = lineCount === 5 ? 2 * sp : 0;
        if (b === 1) ry = lineCount === 5 ? sp : 0;
        glyph(G.rest[b] || G.rest[4], p.nx, ry, 'm', col);
        if (e.nv.dots) glyph(G.dot, p.nx + 1.5 * sp, ry - 0.5 * sp, 'm', col);
        return;
      }
      if (e.steps) { drawChord(p, col); return; }
      const y = noteY(e);
      track(y - sp); track(y + sp);
      // ledger lines
      if (lineCount === 5) {
        for (let s = clef.top - 10; s >= e.step; s -= 2) { line(p.nx - T.ledgerExt * sp, yOf(s), p.nx + W + T.ledgerExt * sp, yOf(s), T.ledger); track(yOf(s)); }
        for (let s = clef.top + 2; s <= e.step; s += 2) { line(p.nx - T.ledgerExt * sp, yOf(s), p.nx + W + T.ledgerExt * sp, yOf(s), T.ledger); track(yOf(s)); }
      }
      if (e.showAcc != null) glyph(G.acc[e.showAcc], p.nx - p.accW, y, 'm', col);
      const head = e.nv.base === 1 ? G.whole : e.nv.base === 2 ? G.half : G.black;
      glyph(head, p.nx, y, 'm', col);
      if (e.nv.dots) {
        const onLine = lineCount === 5 ? (clef.top - e.step) % 2 === 0 : true;
        for (let d = 0; d < e.nv.dots; d++) glyph(G.dot, p.nx + (e.nv.base === 1 ? 1.69 : 1.18) * sp + (0.45 + 0.6 * d) * sp, y - (onLine ? 0.5 * sp : 0), 'm', col);
      }
      if (e.lyric != null || e.lyric2 != null) lyricsAt.push({ x: p.nx + (e.nv.base === 1 ? 0.84 : 0.59) * sp, l1: e.lyric, l2: e.lyric2, col });
    });

    // stems + flags for unbeamed notes
    stemInfo.forEach((si2, p) => {
      if (si2.group) return;
      const e = p.e;
      const y = noteY(e);
      const up = si2.dir === 'up';
      let len = 3.5 * sp + (e.nv.base >= 16 ? 0.5 * sp : 0);
      // extend to the middle line for notes far from the staff
      if (lineCount === 5) { const toMid = Math.abs(y - yOf(mid)); if (toMid > len) len = toMid; }
      const sx = up ? p.nx + W - (T.stem / 2) * sp : p.nx + (T.stem / 2) * sp;
      const y0 = y + (up ? -0.168 : 0.168) * sp;
      const yEnd = up ? y - len : y + len;
      line(sx, y0, sx, yEnd, T.stem, e.color);
      track(yEnd);
      if (e.nv.base >= 8) glyph(up ? G.flagUp[e.nv.base] : G.flagDown[e.nv.base], sx - (T.stem / 2) * sp, yEnd, 'm', e.color);
    });

    // beams
    const tupletMarks = [];
    groups.filter((gr) => gr.notes.length > 1).forEach((gr) => {
      const ns = gr.notes;
      const up = stemInfo.get(ns[0]).dir === 'up';
      const sxOf = (p) => (up ? p.nx + W - (T.stem / 2) * sp : p.nx + (T.stem / 2) * sp);
      const xs = ns.map(sxOf);
      const ys = ns.map((p) => noteY(p.e));
      const maxBeams = Math.max(...ns.map((p) => (p.e.nv.base >= 32 ? 3 : p.e.nv.base >= 16 ? 2 : 1)));
      const minLen = (2.75 + (maxBeams - 1) * 0.75) * sp;
      const ideal = 3.5 * sp;
      let y1 = up ? ys[0] - ideal : ys[0] + ideal;
      let y2 = up ? ys[ys.length - 1] - ideal : ys[ys.length - 1] + ideal;
      let dy = Math.max(-sp, Math.min(sp, y2 - y1));
      if (ys[0] === ys[ys.length - 1]) dy = 0;
      const slope = dy / (xs[xs.length - 1] - xs[0] || 1);
      y2 = y1 + dy;
      const beamY = (xx) => y1 + slope * (xx - xs[0]);
      let shift = 0;
      ns.forEach((p, i) => {
        const by = beamY(xs[i]);
        if (up) shift = Math.min(shift, ys[i] - minLen - by);
        else shift = Math.max(shift, ys[i] + minLen - by);
      });
      if (lineCount === 5) {
        // beams reach toward the middle line when notes are far outside the staff
        ns.forEach((p, i) => { const by = beamY(xs[i]) + shift; if (up && by > yOf(mid) && ys[i] > yOf(mid - 6)) shift = Math.min(shift, yOf(mid) - beamY(xs[i])); if (!up && by < yOf(mid) && ys[i] < yOf(mid + 6)) shift = Math.max(shift, yOf(mid) - beamY(xs[i])); });
      }
      const by = (xx) => beamY(xx) + shift;
      const colAll = ns.every((p) => p.e.color === ns[0].e.color) ? ns[0].e.color : null;
      const th = T.beam * sp;
      const poly = (xa, xb, level) => {
        const off = level * (T.beam + T.beamGap) * sp * (up ? 1 : -1);
        const ya = by(xa) + off, yb = by(xb) + off;
        const t2 = up ? th : -th;
        g.push(`<polygon points="${fmt(xa)},${fmt(ya)} ${fmt(xb)},${fmt(yb)} ${fmt(xb)},${fmt(yb + t2)} ${fmt(xa)},${fmt(ya + t2)}"${colAll ? ` style="fill:${colAll}"` : ' class="inkf"'}/>`);
      };
      const half = (T.stem / 2) * sp;
      poly(xs[0] - half, xs[xs.length - 1] + half, 0);
      for (let lvl = 1; lvl < maxBeams; lvl++) {
        const need = (p) => p.e.nv.base >= (lvl === 1 ? 16 : 32);
        for (let i = 0; i < ns.length; i++) {
          if (!need(ns[i])) continue;
          if (i + 1 < ns.length && need(ns[i + 1])) { poly(xs[i] - half, xs[i + 1] + half, lvl); continue; }
          if (i > 0 && need(ns[i - 1])) continue;
          // fractional beam (hook) – toward the neighbour inside the beat
          const toLeft = i === ns.length - 1 || (i > 0 && ns[i - 1].e.nv.dots);
          if (toLeft) poly(xs[i] - 1.1 * sp, xs[i] + half, lvl); else poly(xs[i] - half, xs[i] + 1.1 * sp, lvl);
        }
      }
      ns.forEach((p, i) => {
        const y0 = ys[i] + (up ? -0.168 : 0.168) * sp;
        line(xs[i], y0, xs[i], by(xs[i]), T.stem, p.e.color);
        track(by(xs[i]));
      });
      if (ns.some((p) => p.e.tuplet)) tupletMarks.push({ x: (xs[0] + xs[xs.length - 1]) / 2, y: up ? by((xs[0] + xs[xs.length - 1]) / 2) - 0.7 * sp : by((xs[0] + xs[xs.length - 1]) / 2) + 2.2 * sp });
    });

    // tuplet numbers / brackets for unbeamed triplets
    const tupBeats = new Map();
    placed.forEach((p) => { if (p.e.tuplet) { const k = `${p.e.mi}:${Math.floor(p.e.start / 12)}`; (tupBeats.get(k) || tupBeats.set(k, []).get(k)).push(p); } });
    tupBeats.forEach((ps) => {
      const beamed = groups.some((gr) => gr.notes.length > 1 && gr.notes.includes(ps[0]) && gr.notes.length === ps.length);
      if (beamed) return;
      const x1 = ps[0].nx, x2 = ps[ps.length - 1].nx + W;
      const top = Math.min(-1.5 * sp, ...ps.filter((p) => !p.e.rest).map((p) => noteY(p.e) - 4 * sp));
      const cx = (x1 + x2) / 2;
      line(x1, top + 0.5 * sp, x1, top, T.thin); line(x1, top, cx - 0.9 * sp, top, T.thin);
      line(cx + 0.9 * sp, top, x2, top, T.thin); line(x2, top, x2, top + 0.5 * sp, T.thin);
      tupletMarks.push({ x: cx, y: top + 0.6 * sp });
    });
    tupletMarks.forEach((t) => { glyph(G.tuplet3, t.x - 0.6 * sp, t.y, 'm', null, 3 * sp); track(t.y - 1.6 * sp); });

    // lyrics (solfège / counting syllables) under the staff
    if (lyricsAt.length) {
      const ly = Math.max(staffBottom + 3 * sp, maxY + 2 * sp);
      lyricsAt.forEach((l) => {
        if (l.l1 != null) g.push(`<text x="${fmt(l.x)}" y="${fmt(ly)}" class="lyric" font-size="${fmt(1.6 * sp)}" text-anchor="middle"${l.col ? ` style="fill:${l.col}"` : ''}>${esc(l.l1)}</text>`);
        if (l.l2 != null) g.push(`<text x="${fmt(l.x)}" y="${fmt(ly + 1.9 * sp)}" class="lyric2" font-size="${fmt(1.35 * sp)}" text-anchor="middle">${esc(l.l2)}</text>`);
      });
      maxY = ly + (lyricsAt.some((l) => l.l2 != null) ? 2.5 : 0.7) * sp;
    }

    // text above the staff (chord symbols, roman numerals)
    if (aboveAt.length) {
      const ay = Math.min(-3 * sp, minY - 1 * sp);
      aboveAt.forEach((a) => g.push(`<text x="${fmt(a.x)}" y="${fmt(ay)}" class="above" font-size="${fmt(1.75 * sp)}"${a.col ? ` style="fill:${a.col}"` : ''}>${esc(a.text)}</text>`));
      track(ay - 1.8 * sp);
    }
    // tap targets
    if (opts.clickable) {
      placed.forEach((p) => {
        if (p.e.placeholder || (p.e.rest && opts.clickable !== 'all')) return;
        g.push(`<rect class="hit" data-gi="${p.e.gi}" x="${fmt(p.slotStart - 0.4 * sp)}" y="${fmt(minY)}" width="${fmt(Math.max(2.4 * sp, p.slotEnd - p.slotStart))}" height="${fmt(maxY - minY)}"/>`);
      });
    }

    const top = minY - 0.5 * sp;
    out.push({ g, top, bottom: maxY + 0.5 * sp, staffBottom });
  });
  return { systems: out, sp, width, maxEnd };
}

/** Stack the systems of one staff, or of two staves joined by a line at the left, into one SVG. */
function stack(opts, staves) {
  const { sp, width } = staves[0];
  const maxEnd = Math.max(...staves.map((s) => s.maxEnd));
  let svgBody = '', yCursor = 0;
  staves[0].systems.forEach((_, i) => {
    let y0 = 0, y1 = 0;
    staves.forEach((st, k) => {
      const s = st.systems[i];
      const dy = yCursor - s.top;
      svgBody += `<g transform="translate(0 ${fmt(dy)})">${s.g.join('')}</g>`;
      if (!k) y0 = dy;
      y1 = dy + s.staffBottom;
      yCursor = dy + s.bottom + (k < staves.length - 1 ? 0 : 1.2 * sp);
    });
    if (staves.length > 1) svgBody += `<line x1="0.6" y1="${fmt(y0)}" x2="0.6" y2="${fmt(y1)}" stroke-width="${fmt(T.thin * sp)}" class="ink"/>`;
  });
  const height = yCursor - 1.2 * sp;
  const W = opts.justify === false ? Math.ceil(maxEnd + 2) : width;
  return `<svg class="engraving" viewBox="0 0 ${fmt(W)} ${fmt(height)}" width="${fmt(W)}" height="${fmt(height)}" xmlns="http://www.w3.org/2000/svg">${svgBody}</svg>`;
}

/** Width available for a score inside the page. */
export function pageWidth() {
  const page = document.querySelector('.page');
  const w = page ? page.clientWidth : Math.min(window.innerWidth, 760);
  const cs = page ? getComputedStyle(page) : null;
  const pad = cs ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) : 32;
  return Math.max(260, Math.floor(w - pad - 4));
}

export function scoreEl(opts) {
  const d = document.createElement('div');
  d.className = 'score-wrap';
  const width = pageWidth();
  d.innerHTML = opts.staves ? engraveOpen(opts.staves.map((s) => ({ width, ...opts, ...s }))) : opts.lower ? engraveGrand({ width, ...opts }, { width, ...opts, ...opts.lower }) : engrave({ width, ...opts });
  if (opts.onTap) d.addEventListener('click', (ev) => { const r = ev.target.closest('[data-gi]'); if (r) opts.onTap(Number(r.dataset.gi)); });
  return d;
}

/** Convert a flat list of pitched quarter notes to engraving events (no meter). */
export function melodyEvents(notes) {
  return [notes.map((n) => ({ ticks: n.ticks || 12, ...n }))];
}
