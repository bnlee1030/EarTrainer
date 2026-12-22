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
const COMPOUND_VALUES = [[24, MET.h + MET.dot, 'dotted half'], [16, MET.h, 'half'], [12, MET.q + MET.dot, 'dotted quarter'], [8, MET.q, 'quarter'], [6, MET.e + MET.dot, 'dotted eighth'], [4, MET.e, 'eighth'], [2, MET.s, 'sixteenth']];

export function keyboardRange(midis, tonic) {
  const loM = Math.min(tonic, ...midis);
  const hiM = Math.max(tonic + 12, ...midis);
  return [loM - mod(loM, 12) + (mod(loM, 12) >= 5 ? 5 : 0), hiM - mod(hiM, 12) + (mod(hiM, 12) >= 5 ? 12 : 4)];
}

/**
 * opts: { key, tonic, clef, meter (e.g. '4/4') or null for unmetered quarter notes, caps: ticks per measure,
 *         count (unmetered: number of notes), given: [{midi, ticks}], range: [lo, hi], lyric(midi) -> text,
 *         onChange(), transposeNote: string shown in header }
 */
export function melodyEntry(opts) {
  const metered = !!opts.meter;
  const m = metered ? METERS[opts.meter] : null;
  const caps = metered ? opts.caps : null;
  const total = metered ? caps.reduce((a, b) => a + b, 0) : opts.count;
  const values = metered ? (m.compound ? COMPOUND_VALUES : SIMPLE_VALUES) : [];
  let dur = metered ? 12 : 12;
  let events = (opts.given || []).map((e) => ({ ...e }));
  const givenCount = events.length;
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
    if (locked || complete()) return;
    if (metered) {
      const u = used();
      const ms = measureOf(u);
      if (u + dur > ms.end) { toast(`That value doesn’t fit — ${ms.end - u === 0 ? 'the bar is full' : 'choose a shorter note'}.`); return; }
    }
    events.push({ midi, ticks: metered ? dur : 12 });
    render(); opts.onChange && opts.onChange();
  }

  function render() {
    const lab = (midi) => (opts.lyric && midi != null ? opts.lyric(midi) : null);
    const toEv = (e, i) => (e.midi == null ? { rest: true, ticks: e.ticks, color: colors?.[i] || null } : { ...spellInKey(opts.key, e.midi), ticks: e.ticks, color: colors?.[i] || null, lyric: lab(e.midi) });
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
        measures[ms.i].push({ ticks: nextBeat - t, placeholder: true, current: first && !locked, mi: ms.i });
        first = false; t = nextBeat;
      }
      measures = measures.map((mm) => withDisplayAccidentals(opts.key, mm));
    }
    staffBox.replaceChildren(scoreEl({ key: opts.key, clef: opts.clef || 'treble', time: metered ? m.sig : null, measures, barlines: metered, endBar: complete() ? 'final' : 'none' }));
    if (metered) {
      clear(palette);
      values.forEach(([ticks, glyph, name]) => palette.append(h('button', { class: 'dur' + (dur === ticks ? ' on' : ''), title: name, 'aria-label': name, disabled: locked, onclick: () => { dur = ticks; render(); } }, h('span', { class: 'mglyph' }, glyph))));
      palette.append(h('button', { class: 'dur rest', disabled: locked, title: 'rest', onclick: () => add(null) }, 'rest'));
    }
    clear(tools).append(
      h('button', { class: 'btn', disabled: locked || events.length <= givenCount, onclick: () => { events.pop(); render(); opts.onChange && opts.onChange(); } }, 'Undo'),
      h('button', { class: 'btn', disabled: locked || events.length <= givenCount, onclick: () => { events = events.slice(0, givenCount); render(); opts.onChange && opts.onChange(); } }, 'Clear'),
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
    lock(c) { locked = true; colors = c || null; render(); },
    flash: (midi, cls) => kb.flash(midi, cls),
  };
}

/** Onset-aligned comparison of a target and an answer, both [{midi|null, ticks}]. */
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
  const colors = [];
  aMap.forEach((ae, t) => {
    const te = tMap.get(t);
    if (te && te.midi === ae.midi && te.ticks === ae.ticks) colors[ae.i] = null;
    else if (te && te.midi === ae.midi) colors[ae.i] = 'var(--warn)';
    else colors[ae.i] = 'var(--bad)';
  });
  return { notes, right, pitchRight, rhythmRight, colors, perTarget };
}
