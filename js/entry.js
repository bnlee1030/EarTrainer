// Melody entry: on-screen keyboard for pitch, a palette of note values for rhythm,
// engraved live with barlines and placeholders for the beats still to fill.
import { h, clear, toast } from './ui.js';
import { spellInKey, mod } from './theory.js';
import { playNote, now } from './audio.js';
import { keyboard } from './keyboard.js';
import { scoreEl } from './engrave.js';
import { withDisplayAccidentals } from './staff.js';
import { METERS } from './rhythm.js';

// Bravura metronome-mark glyphs for the palette
const MET = { w: '\uECA2', h: '\uECA3', q: '\uECA5', e: '\uECA7', s: '\uECA9', dot: '\uECB7' };
const SIMPLE_VALUES = [[48, MET.w, 'whole'], [36, MET.h + MET.dot, 'dotted half'], [24, MET.h, 'half'], [18, MET.q + MET.dot, 'dotted quarter'], [12, MET.q, 'quarter'], [9, MET.e + MET.dot, 'dotted eighth'], [6, MET.e, 'eighth'], [3, MET.s, 'sixteenth']];
// entered three to a beat, always from the start of a beat
const TRIPLET_VALUES = [[8, MET.q + '³', 'triplet quarter'], [4, MET.e + '³', 'triplet eighth']];
const COMPOUND_VALUES = [[24, MET.h + MET.dot, 'dotted half'], [16, MET.h, 'half'], [12, MET.q + MET.dot, 'dotted quarter'], [8, MET.q, 'quarter'], [6, MET.e + MET.dot, 'dotted eighth'], [4, MET.e, 'eighth'], [2, MET.s, 'sixteenth']];

export function keyboardRange(midis, tonic) {
  const loM = Math.min(tonic, ...midis);
  const hiM = Math.max(tonic + 12, ...midis);
  return [loM - mod(loM, 12) + (mod(loM, 12) >= 5 ? 5 : 0), hiM - mod(hiM, 12) + (mod(hiM, 12) >= 5 ? 12 : 4)];
}

/**
 * opts: { key, tonic, clef, meter (e.g. '4/4') or null for unmetered quarter notes, caps: ticks per measure,
 *         triplets: offer triplet values (simple meters),
 *         count (unmetered: number of notes), given: [{midi, ticks}] (fixed), initial: [{midi, ticks}] (a line to go on with; can be changed),
 *         editable: tap a note on the staff, then a key, to change its pitch, range: [lo, hi], lyric(midi) -> text,
 *         onChange(), transposeNote: string shown in header }
 */
export function melodyEntry(opts) {
  const metered = !!opts.meter;
  const m = metered ? METERS[opts.meter] : null;
  const caps = metered ? opts.caps : null;
  const total = metered ? caps.reduce((a, b) => a + b, 0) : opts.count;
  const values = metered ? (m.compound ? COMPOUND_VALUES : opts.triplets ? [...SIMPLE_VALUES, ...TRIPLET_VALUES] : SIMPLE_VALUES) : [];
  let dur = metered ? 12 : 12;
  let events = (opts.given || []).map((e) => ({ ...e }));
  const givenCount = events.length;
  events.push(...(opts.initial || []).map((e) => ({ ...e })));
  let sel = -1; // the note chosen to be changed
  const isTriplet = (ticks) => metered && !m.compound && (ticks === 4 || ticks === 8);
  let locked = false;
  let colors = null;

  const staffBox = h('div', { class: 'visual' });
  const palette = h('div', { class: 'durs' });
  const kbBox = h('div', { class: 'kbd-box' });
  const tools = h('div', { class: 'controls center' });
  const el = h('div', { class: 'entry' }, staffBox, metered ? palette : null, kbBox, tools);

  const used = () => (metered ? events.reduce((a, e) => a + e.ticks, 0) : events.length);
  const complete = () => used() >= total;

  function measureOf(tick) { let acc = 0; for (let i = 0; i < caps.length; i++) { if (tick < acc + caps[i]) return { i, start: acc, end: acc + caps[i] }; acc += caps[i]; } return null; }

  function add(midi) {
    if (locked) return;
    if (sel >= 0) { if (midi != null) events[sel].midi = midi; sel = -1; render(); opts.onChange && opts.onChange(); return; }
    if (complete()) return;
    if (metered) {
      const u = used();
      const ms = measureOf(u);
      if (u + dur > ms.end) { toast(`That value doesn’t fit — ${ms.end - u === 0 ? 'the bar is full' : 'choose a shorter note'}.`); return; }
      const at = (u - ms.start) % 12;
      if (isTriplet(dur) ? ![0, 4, 8].includes(at) || at + dur > 12 : at === 4 || at === 8) { toast(isTriplet(dur) ? 'A triplet fills one beat, from its start.' : 'Finish the triplet first.'); return; }
    }
    events.push({ midi, ticks: metered ? dur : 12 });
    render(); opts.onChange && opts.onChange();
  }

  function render() {
    const lab = (midi) => (opts.lyric && midi != null ? opts.lyric(midi) : null);
    const toEv = (e, i) => (e.midi == null ? { rest: true, ticks: e.ticks, tuplet: isTriplet(e.ticks), color: colors?.[i] || null } : { ...spellInKey(opts.key, e.midi), ticks: e.ticks, tuplet: isTriplet(e.ticks), color: colors?.[i] || null, lyric: lab(e.midi) });
    let measures;
    if (!metered) {
      const evs = events.map(toEv).map((e) => ({ ...e, mi: 0 }));
      for (let i = events.length; i < total; i++) evs.push({ ticks: 12, placeholder: true, current: i === events.length && !locked });
      measures = [withDisplayAccidentals(opts.key, evs)];
    } else {
      measures = caps.map(() => []);
      let t = 0;
      events.forEach((e, i) => { const ms = measureOf(t); measures[ms.i].push({ ...toEv(e, i), mi: ms.i }); t += e.ticks; });
      // placeholders: up to the next beat, then whole beats
      let first = true;
      while (t < total) {
        const ms = measureOf(t);
        const nextBeat = Math.min(ms.end, (Math.floor((t - ms.start) / 12) + 1) * 12 + ms.start);
        measures[ms.i].push({ ticks: nextBeat - t, tuplet: isTriplet(nextBeat - t), placeholder: true, current: first && !locked, mi: ms.i });
        first = false; t = nextBeat;
      }
      measures = measures.map((mm) => withDisplayAccidentals(opts.key, mm));
    }
    clear(staffBox).append(scoreEl({ key: opts.key, clef: opts.clef || 'treble', time: metered ? m.sig : null, measures, barlines: metered, endBar: complete() ? 'final' : 'none',
      ...(opts.editable && !locked ? { clickable: true, highlight: sel, onTap: (i) => { if (locked || i < givenCount || i >= events.length) return; sel = sel === i ? -1 : i; render(); } } : {}) }));
    if (metered) {
      clear(palette);
      values.forEach(([ticks, glyph, name]) => palette.append(h('button', { class: 'dur' + (dur === ticks ? ' on' : ''), title: name, 'aria-label': name, disabled: locked, onclick: () => { dur = ticks; render(); } }, h('span', { class: 'mglyph' }, glyph))));
      palette.append(h('button', { class: 'dur rest', disabled: locked, title: 'rest', onclick: () => add(null) }, 'rest'));
    }
    clear(tools).append(
      h('button', { class: 'btn', disabled: locked || events.length <= givenCount, onclick: () => { sel = -1; events.pop(); render(); opts.onChange && opts.onChange(); } }, 'Undo'),
      h('button', { class: 'btn', disabled: locked || events.length <= givenCount, onclick: () => { sel = -1; events = events.slice(0, givenCount); render(); opts.onChange && opts.onChange(); } }, 'Clear'),
    );
  }

  const [lo, hi] = opts.range;
  const marks = {};
  for (let x = lo; x <= hi; x++) if (mod(x - opts.tonic, 12) === 0) marks[x] = 'tonic';
  const kb = keyboard({ lo, hi, marks, onPress: (midi) => { playNote(midi, now(), 0.6); add(midi); } });
  kbBox.append(kb.el);
  render();

  return {
    el,
    events: () => events.slice(),
    complete,
    lock(c) { locked = true; sel = -1; colors = c || null; render(); },
    flash: (midi, cls) => kb.flash(midi, cls),
  };
}

/** Onset-aligned comparison of a target and an answer, both [{midi|null, ticks}]. extra: notes written where the target starts none. */
export function compareRhythmic(target, answer) {
  const at = (list) => { const map = new Map(); let t = 0; list.forEach((e, i) => { map.set(t, { ...e, i }); t += e.ticks; }); return map; };
  const tMap = at(target), aMap = at(answer);
  let notes = 0, right = 0, pitchRight = 0, rhythmRight = 0;
  const perTarget = [];
  tMap.forEach((te, t) => {
    if (te.midi == null) return;
    notes++;
    const ae = aMap.get(t);
    const p = !!ae && ae.midi === te.midi;
    const r = !!ae && ae.midi != null && ae.ticks === te.ticks;
    if (p) pitchRight++;
    if (r) rhythmRight++;
    if (p && r) right++;
    perTarget[te.i] = p && r;
  });
  // rests may be written in any values, as long as nothing sounds during them
  const silent = (t, ticks) => ![...tMap].some(([s, te]) => te.midi != null && s < t + ticks && s + te.ticks > t);
  const colors = [];
  let extra = 0;
  aMap.forEach((ae, t) => {
    const te = tMap.get(t);
    if (ae.midi != null && te?.midi == null) extra++;
    if (ae.midi == null) colors[ae.i] = silent(t, ae.ticks) ? null : 'var(--bad)';
    else if (te && te.midi === ae.midi && te.ticks === ae.ticks) colors[ae.i] = null;
    else if (te && te.midi === ae.midi) colors[ae.i] = 'var(--warn)';
    else colors[ae.i] = 'var(--bad)';
  });
  return { notes, right, pitchRight, rhythmRight, extra, colors, perTarget };
}
