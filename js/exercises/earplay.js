// Play by ear (real tunes, phrase by phrase, instant feedback) and transposition.
import { h, clear, scoreBar, timers } from '../ui.js';
import { makeKey, tonicNear, pick, mod, spellInKey, KEY_NAMES, degreeMidi } from '../theory.js';
import { playNote, playChord, now, stopAll, ac } from '../audio.js';
import { record } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { measuresWithAccidentals } from '../staff.js';
import { keyboard } from '../keyboard.js';
import { keyboardRange } from '../entry.js';
import { METERS } from '../rhythm.js';
import { TUNES, prepareTune } from '../tunes.js';
import { rhythmicMelody, toMeasures } from './dictation.js';
import { playCadence } from './common.js';

const tuneOptions = [['random', 'Any tune (by level)'], ...TUNES.map((t, i) => [String(i), t.title])];

/** Pick n bars at a time; a pickup bar stays with the first chunk. */
function chunkBars(measures, meter, size) {
  const full = METERS[meter].beats * 12;
  const len = (m) => m.reduce((a, e) => a + e.ticks, 0);
  const idx = measures.map((_, i) => i);
  const pickup = len(measures[0]) < full ? 1 : 0;
  if (size === 'all') return [idx];
  const n = size === '2' ? 2 : 4;
  const chunks = [];
  for (let i = pickup; i < measures.length; i += n) chunks.push(idx.slice(i, i + n));
  if (pickup) chunks[0] = [0, ...chunks[0]];
  return chunks;
}

/** Shared engine. mode: 'ear' (play back what you hear) or 'transpose' (play it back in another key). */
function runEarPlay(root, s, mode, exId) {
  const T = timers();
  const score = scoreBar();
  let tune, heardTune, chunks, ci, pos, flat, errors, firstTry, kb, done, wrongHere;

  const promptEl = h('div', { class: 'prompt' });
  const titleEl = h('p', { class: 'caption' });
  const controls = h('div', { class: 'controls' });
  const staffBox = h('div', { class: 'visual' });
  const feedbackEl = h('div', { class: 'feedback' });
  const kbBox = h('div', { class: 'kbd-box' });
  const dock = h('div', { class: 'kbd-dock' }, feedbackEl, kbBox); // stays on screen while the music scrolls
  const actions = h('div', { class: 'controls center' });
  root.append(h('div', { class: 'quiz' }, score.el, promptEl, titleEl, controls, staffBox, dock, actions));
  const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
  const bpm = () => s.tempo;

  function pickSource() {
    const keyFor = (t) => (s.keys === 'original' ? null : pick(KEY_NAMES.major));
    if (mode === 'transpose' && s.source === 'generated') {
      const k1 = makeKey(pick(KEY_NAMES.major));
      let k2; do { k2 = makeKey(pick(KEY_NAMES.major)); } while (k2.name === k1.name);
      const build = (key) => {
        const tonic = tonicNear(key, 62);
        return { key, tonic };
      };
      const a = build(k1);
      const r = rhythmicMelody(k1, a.tonic, s.meter || '4/4', s.level || 2, s.measures || 2, { motion: 'small', range: 'octave' });
      const shift = mod(k2.tonicPc - k1.tonicPc, 12) > 6 ? mod(k2.tonicPc - k1.tonicPc, 12) - 12 : mod(k2.tonicPc - k1.tonicPc, 12);
      const mk = (key, sh) => {
        const ev = r.events.map((e) => (e.midi == null ? { ...e } : { ...e, ...spellInKey(key, e.midi + sh) }));
        const measures = toMeasures(ev, r.caps).map((m, mi) => { let st = 0; return m.map((e) => { const o = { ...e, mi, start: st }; st += e.ticks; return o; }); });
        return { title: 'Generated melody', by: '', key, meter: r.meter, compound: METERS[r.meter].compound, measures, notes: measures.flat().filter((e) => !e.rest) };
      };
      return { heard: mk(k1, 0), target: mk(k2, shift) };
    }
    const pool = TUNES.map((t, i) => ({ t, i })).filter(({ t }) => t.level <= s.level);
    const choice = s.tune !== 'random' ? TUNES[Number(s.tune)] : pick(pool.length ? pool : TUNES.map((t, i) => ({ t, i }))).t;
    const heard = prepareTune(choice, keyFor(choice));
    if (mode !== 'transpose') return { heard, target: heard };
    let tk; do { tk = pick(KEY_NAMES.major); } while (makeKey(tk).tonicPc === heard.key.tonicPc);
    return { heard, target: prepareTune(choice, tk) };
  }

  function newTune() {
    T.clear(); stopAll();
    const src = pickSource();
    heardTune = src.heard; tune = src.target;
    chunks = chunkBars(tune.measures, tune.meter, s.chunk);
    ci = 0; errors = 0; firstTry = 0; done = false; wrongHere = 0;
    flat = tune.measures.flat();
    window.__etEar = { get flat() { return flat; }, get pos() { return pos; }, get done() { return done; } }; // test hook
    pos = 0;
    while (pos < flat.length && flat[pos].rest) pos++;
    if (s.firstGiven) { flat[pos].entered = true; pos++; firstTry++; }
    const tonic = tune.notes.length ? tonicNear(tune.key, 62) : 60;
    const tonicHeard = tonicNear(heardTune.key, 62);
    promptEl.innerHTML = '';
    if (mode === 'transpose') {
      const first = tune.notes[0];
      promptEl.append(`Heard in ${heardTune.key.label}; play it in ${tune.key.label}`, h('small', {}, ` — it starts on ${first.name.replace(/\d/, '')}`));
    } else promptEl.append(`${tune.key.label}, ${tune.meter}`, h('small', {}, ' — listen, then play each phrase back'));
    titleEl.textContent = s.hideTitle && tune.title !== 'Generated melody' ? 'Title hidden until you finish.' : `${tune.title}${tune.by ? ` · ${tune.by}` : ''}`;
    clear(feedbackEl); feedbackEl.className = 'feedback';
    clear(controls).append(...[
      btn('Phrase again', () => playChunk()),
      btn(mode === 'transpose' ? 'Original key cadence' : 'Cadence', () => { stopAll(); playCadence(heardTune.key); }),
      mode === 'transpose' ? btn('New key: tonic', () => { stopAll(); playChord([tonic - 12, tonic, tonic + (tune.key.scale[2]), tonic + 7], now(), 1.4); }) : null,
      btn('Hint', hint),
    ].filter(Boolean));
    const range = keyboardRange(tune.notes.map((n) => n.midi), tonic);
    const marks = {};
    for (let m = range[0]; m <= range[1]; m++) if (mod(m - tonic, 12) === 0) marks[m] = 'tonic';
    kb = keyboard({ lo: range[0], hi: range[1], marks, onPress: press });
    clear(kbBox).append(kb.el);
    clear(actions).append(btn('Skip phrase', () => finishChunk(true)), btn('New tune', newTune));
    draw();
    stopAll();
    const t = playCadence(heardTune.key, 'I-IV-V-I', now(), 0.6);
    T.at(t + 0.3, () => playChunk(t + 0.4));
    void tonicHeard;
  }

  // audio for the chunk in the HEARD key (same index range)
  function chunkEvents(src, c) { return c.flatMap((mi) => src.measures[mi]); }
  function playChunk(at = now()) {
    stopAll();
    const tick = 60 / bpm() / 12;
    let t = at;
    chunkEvents(heardTune, chunks[ci]).forEach((e) => { if (!e.rest) playNote(e.midi, t, e.ticks * tick * 0.93); t += e.ticks * tick; });
    return t;
  }

  function draw() {
    const show = new Set(chunks.slice(0, ci + 1).flat());
    const measures = tune.measures.map((m) => m.map((e) => {
      const gi = flat.indexOf(e);
      if (e.rest) return gi <= pos || e.entered ? { ...e } : { ...e, placeholder: true };
      if (e.entered) return { ...e, color: e.miss ? 'var(--bad)' : null };
      return { ticks: e.ticks, placeholder: true, current: gi === pos, mi: e.mi };
    })).filter((_, mi) => show.has(mi) || done);
    staffBox.replaceChildren(scoreEl({ key: tune.key, clef: 'treble', time: METERS[tune.meter].sig, measures: measuresWithAccidentals(tune.key, measures), endBar: done ? 'final' : 'none' }));
    follow();
  }

  /** Scroll only when the note to play next is off screen or behind the docked keyboard. */
  function follow() {
    const cur = staffBox.querySelector('.ph.cur');
    if (!cur || getComputedStyle(dock).position !== 'sticky') return;
    const r = cur.getBoundingClientRect(), bottom = dock.getBoundingClientRect().top, room = 24;
    if (r.top >= room && r.bottom <= bottom - room) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: (r.top + r.bottom - bottom) / 2, behavior: calm ? 'auto' : 'smooth' });
  }

  function press(midi) {
    playNote(midi, now(), 0.5);
    if (done || pos >= flat.length) return;
    const target = flat[pos];
    const ok = s.octaveFree ? mod(midi - target.midi, 12) === 0 : midi === target.midi;
    if (ok) {
      kb.flash(midi, 'hit');
      target.entered = true;
      if (wrongHere === 0) firstTry++; else target.miss = true;
      record(exId, `${tune.title}`, wrongHere === 0);
      wrongHere = 0;
      pos++;
      while (pos < flat.length && flat[pos].rest) pos++;
      const chunkEnd = Math.max(...chunks[ci]);
      if (pos >= flat.length || flat[pos].mi > chunkEnd) finishChunk(false);
      else draw();
    } else {
      kb.flash(midi, 'bad', 500);
      errors++; wrongHere++;
      feedbackEl.className = 'feedback bad';
      feedbackEl.textContent = wrongHere >= 3 ? 'Stuck? Press Hint to hear the next note.' : 'Not that one.';
    }
  }

  function hint() {
    if (pos >= flat.length) return;
    stopAll();
    const tgt = flat[pos];
    const heardMidi = mode === 'transpose' ? tgt.midi : tgt.midi;
    playNote(heardMidi, now(), 0.8);
    kb.flash(tgt.midi, 'hint', 900);
    wrongHere = Math.max(wrongHere, 1);
  }

  function finishChunk(skipped) {
    if (skipped) {
      const chunkEnd = Math.max(...chunks[ci]);
      while (pos < flat.length && flat[pos].mi <= chunkEnd) { if (!flat[pos].rest && !flat[pos].entered) { flat[pos].entered = true; flat[pos].miss = true; record(exId, tune.title, false); } pos++; }
    }
    clear(feedbackEl); feedbackEl.className = 'feedback';
    if (ci < chunks.length - 1) {
      ci++;
      while (pos < flat.length && flat[pos].rest) pos++;
      draw();
      feedbackEl.textContent = skipped ? '' : 'Good — next phrase.';
      T.set(() => playChunk(), 700);
      return;
    }
    done = true;
    draw();
    const total = tune.notes.length - (s.firstGiven ? 1 : 0);
    const clean = Math.max(0, firstTry - (s.firstGiven ? 1 : 0));
    const ok = clean === total;
    score.add(ok);
    titleEl.textContent = `${tune.title}${tune.by ? ` · ${tune.by}` : ''}`;
    feedbackEl.className = 'feedback ' + (ok ? 'good' : 'bad');
    feedbackEl.textContent = `${clean} of ${total} notes found first time${errors ? `, ${errors} wrong key${errors > 1 ? 's' : ''}` : ''}.`;
    clear(actions).append(btn('Play the whole tune', () => {
      stopAll(); const tick = 60 / bpm() / 12; let t = now();
      tune.measures.flat().forEach((e) => { if (!e.rest) playNote(e.midi, t, e.ticks * tick * 0.93); t += e.ticks * tick; });
    }), btn('Next tune', newTune, 'primary'));
  }

  const start = btn('Begin', () => { start.remove(); ac(); newTune(); }, 'primary big start-btn');
  actions.append(start);
  return () => { T.clear(); stopAll(); };
}

const COMMON = [
  { key: 'level', label: 'Tunes up to level', type: 'seg', options: [[1, 'I · easy'], [2, 'II'], [3, 'III · all']], when: (s) => s.tune === 'random' && s.source !== 'generated' },
  { key: 'chunk', label: 'Phrase length', type: 'seg', options: [['2', '2 bars'], ['4', '4 bars'], ['all', 'Whole tune']] },
  { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 40, max: 140, step: 5 },
  { key: 'firstGiven', label: 'Give the first note', type: 'toggle' },
  { key: 'octaveFree', label: 'Accept any octave', type: 'toggle' },
];

const ex = {
  id: 'earplay',
  title: 'Play by Ear',
  icon: '',
  category: 'Playing by ear',
  desc: 'Real (public-domain) tunes, phrase by phrase: hear each phrase and find it on the keyboard, with instant feedback.',
  defaults: { tune: 'random', level: 2, keys: 'original', chunk: '2', tempo: 84, firstGiven: true, octaveFree: true, hideTitle: true },
  settings: [
    { key: 'tune', label: 'Tune', type: 'select', options: tuneOptions },
    { key: 'keys', label: 'Key', type: 'seg', options: [['original', 'Home key'], ['random', 'Any key']] },
    { key: 'hideTitle', label: 'Hide the title until the end (name that tune)', type: 'toggle' },
    ...COMMON,
  ],
  mount(root, s) { return runEarPlay(root, s, 'ear', ex.id); },
};
export default ex;

export const transpose = {
  id: 'transpose',
  title: 'Transposition',
  icon: '',
  category: 'Playing by ear',
  desc: 'Hear a melody in one key, then play it back in another, starting on the note given.',
  defaults: { source: 'tunes', tune: 'random', level: 2, keys: 'random', chunk: '2', tempo: 80, firstGiven: false, octaveFree: true, hideTitle: false, meter: '4/4', measures: 2 },
  settings: [
    { key: 'source', label: 'Melodies', type: 'seg', options: [['tunes', 'Real tunes'], ['generated', 'Generated']] },
    { key: 'tune', label: 'Tune', type: 'select', options: tuneOptions, when: (s) => s.source === 'tunes' },
    { key: 'meter', label: 'Time signature', type: 'seg', options: [['2/4', '2/4'], ['3/4', '3/4'], ['4/4', '4/4'], ['6/8', '6/8']], when: (s) => s.source === 'generated' },
    { key: 'measures', label: 'Measures', type: 'number', min: 2, max: 6, when: (s) => s.source === 'generated' },
    ...COMMON,
  ],
  mount(root, s) { return runEarPlay(root, s, 'transpose', transpose.id); },
};
export { degreeMidi };
