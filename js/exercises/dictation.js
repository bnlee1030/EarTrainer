// Melodic dictation: hear a melody (optionally with rhythm) and write it down.
import { h, clear, scoreBar, timers } from '../ui.js';
import { tonicNear, mod, pick } from '../theory.js';
import { playNote, click, now, stopAll, ac } from '../audio.js';
import { record, getSettings } from '../storage.js';
import { withDisplayAccidentals, measuresWithAccidentals } from '../staff.js';
import { scoreEl } from '../engrave.js';
import { generateMelody } from '../melody.js';
import { METERS, generateRhythm } from '../rhythm.js';
import { melodyEntry, keyboardRange, compareRhythmic } from '../entry.js';
import { LEVELS } from './rhythmdict.js';
import { KEY_FIELDS, sessionKey, playCadence, degLabel } from './common.js';

/** A tonal melody with rhythm: returns target events [{midi|null, ticks, ...spelling}] and bar capacities. */
export function rhythmicMelody(key, tonic, meter, level, nMeasures, pitchOpts) {
  const m = METERS[meter];
  const body = generateRhythm(meter, level, Math.max(1, nMeasures - 1), { restWeight: 0.2 });
  const bars = nMeasures > 1 ? [...body, [{ d: [m.beats * 12] }]] : body;
  const durs = bars.flatMap((b) => b.flatMap((c) => c.d));
  const n = durs.filter((d) => d > 0).length;
  const pitches = generateMelody(key, tonic, { ...pitchOpts, length: n });
  const tuplet = (ticks) => !m.compound && (ticks === 4 || ticks === 8);
  let k = 0;
  const events = durs.map((d) => (d < 0 ? { midi: null, ticks: -d, tuplet: tuplet(-d) } : { ...pitches[k++], ticks: d, tuplet: tuplet(d) }));
  return { events, caps: bars.map(() => m.beats * 12), meter };
}

/** Engraving measures from flat events + bar capacities. */
export function toMeasures(events, caps, extra = () => ({})) {
  const out = caps.map(() => []);
  let t = 0, bi = 0, acc = 0;
  events.forEach((e, i) => {
    while (bi < caps.length - 1 && t >= acc + caps[bi]) { acc += caps[bi]; bi++; }
    out[bi].push({ ...(e.midi == null ? { rest: true } : e), ticks: e.ticks, ...extra(e, i) });
    t += e.ticks;
  });
  return out;
}

/** Schedule a melody with an optional one-bar count-in. Returns end time. */
export function playEvents(events, bpm, { meter = null, countIn = false, at = now() } = {}) {
  const beat = 60 / bpm, tick = beat / 12;
  let t = at;
  if (countIn && meter) { const b = METERS[meter].beats; for (let i = 0; i < b; i++) click(at + i * beat, i === 0, 0.5); t = at + b * beat; }
  events.forEach((e) => { if (e.midi != null) playNote(e.midi, t, e.ticks * tick * 0.93); t += e.ticks * tick; });
  return t;
}

const ex = {
  id: 'dictation',
  title: 'Melodic Dictation',
  icon: '',
  category: 'Dictation',
  desc: 'Hear a melody after a cadence and write it down — pitches only, or pitches and rhythm.',
  defaults: { mode: 'major', keyChoice: 'random', changeEvery: 1, rhythm: false, meter: '4/4', level: 2, measures: 2, length: 5, motion: 'stepwise', range: 'octave', chromatic: false, tempo: 80, firstGiven: true, cadence: true, showDegrees: true },
  settings: [
    ...KEY_FIELDS,
    { key: 'rhythm', label: 'Include rhythm', type: 'toggle', help: 'Write durations, rests and barlines as well as pitches.' },
    { key: 'meter', label: 'Time signature', type: 'seg', options: [['2/4', '2/4'], ['3/4', '3/4'], ['4/4', '4/4'], ['6/8', '6/8'], ['mixed', 'Mixed']], when: (s) => s.rhythm },
    { key: 'level', label: 'Rhythmic difficulty', type: 'select', options: LEVELS, when: (s) => s.rhythm },
    { key: 'measures', label: 'Measures', type: 'number', min: 2, max: 8, when: (s) => s.rhythm },
    { key: 'length', label: 'Notes', type: 'number', min: 3, max: 16, when: (s) => !s.rhythm },
    { key: 'motion', label: 'Motion', type: 'seg', options: [['stepwise', 'Stepwise'], ['small', 'Small leaps'], ['leaps', 'Larger leaps']] },
    { key: 'range', label: 'Range', type: 'seg', options: [['narrow', '1 – 5'], ['octave', 'Octave'], ['wide', 'Wide']] },
    { key: 'chromatic', label: 'Chromatic passing/neighbour notes', type: 'toggle' },
    { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 40, max: 160, step: 5 },
    { key: 'cadence', label: 'Play cadence before melody', type: 'toggle' },
    { key: 'firstGiven', label: 'Give the first note', type: 'toggle' },
    { key: 'showDegrees', label: 'Show scale degrees under your notes', type: 'toggle' },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    const session = { count: 0, data: {} };
    let key, tonic, target, caps, meter, entry, checked;

    const promptEl = h('div', { class: 'prompt' });
    const controls = h('div', { class: 'controls' });
    const entryBox = h('div');
    const feedbackEl = h('div', { class: 'feedback' });
    const answerBox = h('div', { class: 'visual' });
    const actions = h('div', { class: 'controls center' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, entryBox, feedbackEl, answerBox, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
    const play = (evs = target, at) => playEvents(evs, s.tempo, { meter, countIn: s.rhythm, at });

    function newQuestion() {
      T.clear(); stopAll();
      const k = sessionKey(s, session); key = k.key;
      session.count++;
      tonic = tonicNear(key, 62);
      const pitchOpts = { motion: s.motion, range: s.range, chromatic: s.chromatic };
      if (s.rhythm) {
        meter = s.meter === 'mixed' ? pick(['2/4', '3/4', '4/4', '6/8']) : s.meter;
        const r = rhythmicMelody(key, tonic, meter, s.level, s.measures, pitchOpts);
        target = r.events; caps = r.caps;
      } else {
        meter = null; caps = null;
        target = generateMelody(key, tonic, { ...pitchOpts, length: s.length }).map((n) => ({ ...n, ticks: 12 }));
      }
      checked = false;
      promptEl.innerHTML = '';
      promptEl.append(`${k.changed ? 'New key: ' : ''}${key.label}`, h('small', {}, s.rhythm ? ` — ${meter}, ${s.measures} bars; choose a note value, then press a key` : ` — ${s.length} notes`));
      clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(answerBox);
      clear(controls).append(
        btn('Melody', () => { stopAll(); play(); }),
        btn('Cadence', () => { stopAll(); playCadence(key); }),
        btn('Tonic', () => { stopAll(); playNote(tonic, now(), 1); }),
      );
      const notes = target.filter((e) => e.midi != null);
      entry = melodyEntry({
        key, tonic, meter, caps, count: target.length, triplets: s.level >= 6,
        given: s.firstGiven ? [{ midi: target[0].midi ?? null, ticks: target[0].ticks }] : [],
        range: keyboardRange(notes.map((n) => n.midi), tonic),
        lyric: s.showDegrees ? (midi) => degLabel(mod(midi - tonic, 12)) : null,
        onChange: updateActions,
      });
      clear(entryBox).append(entry.el);
      updateActions();
      stopAll();
      if (s.cadence) { const t = playCadence(key); play(target, t + 0.6); } else play();
    }

    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Next', newQuestion, 'primary')); return; }
      actions.append(h('button', { class: 'btn primary', disabled: !entry.complete(), onclick: check }, 'Check'));
    }

    function check() {
      checked = true;
      const answer = entry.events();
      const res = compareRhythmic(target.map((e) => ({ midi: e.midi ?? null, ticks: e.ticks })), answer);
      target.forEach((e, i) => { if (e.midi != null && !(s.firstGiven && i === 0)) record(ex.id, `${key.mode}:${e.semis}`, !!res.perTarget[i]); });
      const all = res.right === res.notes && !res.extra;
      score.add(all);
      entry.lock(res.colors);
      feedbackEl.className = 'feedback ' + (all ? 'good' : 'bad');
      feedbackEl.textContent = all ? 'Perfect.'
        : s.rhythm ? `${res.right} of ${res.notes} notes fully right — pitch ${res.pitchRight}/${res.notes}, rhythm ${res.rhythmRight}/${res.notes}${res.extra ? `, ${res.extra} extra note${res.extra > 1 ? 's' : ''}` : ''}. Brown = right pitch, wrong duration. The melody was:`
          : `${res.right} of ${res.notes} notes correct. The melody was:`;
      if (!all) {
        const lyr = (e) => (e.midi != null ? { lyric: degLabel(e.semis) } : {});
        const measures = s.rhythm ? measuresWithAccidentals(key, toMeasures(target, caps, lyr)) : [withDisplayAccidentals(key, target.map((e) => ({ ...e, mi: 0, ...lyr(e) })))];
        clear(answerBox).append(scoreEl({ key, clef: 'treble', time: s.rhythm ? METERS[meter].sig : null, measures, barlines: !!s.rhythm }));
        clear(controls).append(btn('Hear melody', () => { stopAll(); play(); }), btn('Hear yours', () => { stopAll(); play(answer); }));
      }
      updateActions();
      if (all && getSettings().autoAdvance) T.set(newQuestion, 1800);
    }

    const start = h('button', { class: 'btn primary big start-btn', onclick: () => { start.remove(); ac(); newQuestion(); } }, 'Begin');
    actions.append(start);
    return () => { T.clear(); stopAll(); };
  },
};
export default ex;
