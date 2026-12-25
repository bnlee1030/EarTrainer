// Form & style by ear: meter, phrase form, and mode/tonality — with generated music and accompaniment.
import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { makeKey, tonicNear, pick, voiceSequence, KEY_NAMES, MODES, mod, degreeMidi } from '../theory.js';
import { playNote, click, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';
import { METERS, generateRhythm } from '../rhythm.js';
import { generateMelody } from '../melody.js';
import { rhythmicMelody } from './dictation.js';
import { suggest } from './harmonize.js';

const METER_ANS = [['2/4', 'Duple', 'two beats (2/4)'], ['3/4', 'Triple', 'three beats (3/4)'], ['4/4', 'Quadruple', 'four beats (4/4)'], ['6/8', 'Compound duple', 'two beats, each divided in three (6/8)']];
const FORMS = ['AABA', 'AABB', 'ABAB', 'ABAC', 'AAAB'];
const MODE_ANS = [['major', 'Major'], ['minor', 'Minor (natural)'], ['dorian', 'Dorian'], ['mixolydian', 'Mixolydian'], ['lydian', 'Lydian'], ['phrygian', 'Phrygian']];

/** Melody events [{midi|null, ticks}] split into bars, with a chord per bar. Plays melody + oom-pah accompaniment. */
function perform(key, meter, events, bpm, { chords = null, accompany = true, at = now() } = {}) {
  const m = METERS[meter];
  const beat = 60 / bpm, tick = beat / 12, bar = m.beats * 12;
  // melody
  let t = 0;
  events.forEach((e) => { if (e.midi != null) playNote(e.midi, at + t * tick, e.ticks * tick * 0.92, 0.85); t += e.ticks; });
  const nBars = Math.ceil(t / bar);
  if (!accompany) return at + t * tick;
  // bars of melody notes for chord choice
  const segs = Array.from({ length: nBars }, () => []);
  let tt = 0;
  events.forEach((e) => { if (e.midi != null) segs[Math.min(nBars - 1, Math.floor(tt / bar))].push({ midi: e.midi, ticks: e.ticks, start: tt % bar }); tt += e.ticks; });
  const ids = chords || suggest(key.mode === 'major' || key.mode === 'minor' ? key : makeKey(key.name, key.scale[2] === 3 ? 'minor' : 'major'), segs.map((s) => (s.length ? s : [{ midi: key.tonicPc + 60, ticks: 12, start: 0 }])));
  const k2 = key.mode === 'major' || key.mode === 'minor' ? key : makeKey(key.name, key.scale[2] === 3 ? 'minor' : 'major');
  const voiced = voiceSequence(ids.map((id) => ({ key: k2, id })));
  voiced.forEach((v, b) => {
    const b0 = at + b * bar * tick;
    const up = v.upper.map((x) => x - 12);
    const fifth = v.bass + 7 > 57 ? v.bass - 5 : v.bass + 7;
    if (m.compound) {
      for (let g = 0; g < m.beats; g++) {
        const gt = b0 + g * 12 * tick;
        playNote(g % 2 ? fifth : v.bass, gt, 10 * tick, g === 0 ? 0.75 : 0.55);
        up.forEach((x) => { playNote(x, gt + 4 * tick, 3 * tick, 0.25); playNote(x, gt + 8 * tick, 3 * tick, 0.25); });
      }
    } else {
      for (let g = 0; g < m.beats; g++) {
        const gt = b0 + g * 12 * tick;
        if (g === 0) playNote(v.bass, gt, 10 * tick, 0.8);
        else if (m.beats === 4 && g === 2) playNote(fifth, gt, 10 * tick, 0.6);
        else up.forEach((x) => playNote(x, gt, 6 * tick, 0.28));
      }
    }
  });
  return at + nBars * bar * tick;
}

/** A melody in a mode with, for each of the other modes it might be, at least one note that rules that mode out. */
export function modeMelody(key, tonic, meter, modes) {
  let r;
  for (let i = 0; i < 500; i++) {
    r = rhythmicMelody(key, tonic, meter, 2, 4, { motion: 'small', range: 'octave', leadingTone: false });
    const used = r.events.filter((e) => e.midi != null).map((e) => mod(e.midi - key.tonicPc, 12));
    if (modes.every((m) => m === key.mode || used.some((x) => !MODES[m].scale.includes(x)))) break;
  }
  return r;
}

const ex = {
  id: 'form',
  title: 'Form & Meter',
  icon: '',
  category: 'Form & style',
  desc: 'Listen to short pieces and name the meter, the phrase form (AABA, ABAC…) or the mode.',
  defaults: { task: 'meter', modes: ['major', 'minor', 'dorian', 'mixolydian'], tempo: 92, onWrong: 'reveal', adaptive: true },
  settings: [
    { key: 'task', label: 'Listen for', type: 'seg', options: [['meter', 'Meter'], ['phrase', 'Phrase form'], ['mode', 'Mode']] },
    { key: 'modes', label: 'Modes to include', type: 'multi', min: 2, options: MODE_ANS, when: (s) => s.task === 'mode' },
    { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 60, max: 140, step: 4 },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id,
      cols: (s2, c) => (c.length > 4 ? 3 : 2),
      choices: () => (s.task === 'meter' ? METER_ANS.map(([v, l, sub]) => ({ value: v, label: l, sub }))
        : s.task === 'phrase' ? FORMS.map((f) => ({ value: f, label: f }))
          : MODE_ANS.filter(([v]) => s.modes.includes(v)).map(([v, l]) => ({ value: v, label: l }))),
      makeQuestion() {
        const key = makeKey(pick(['C', 'D', 'F', 'G', 'A', 'B♭', 'E♭']));
        if (s.task === 'meter') {
          const meter = adaptivePick(ex.id, METER_ANS.map((x) => x[0]), (x) => `meter:${x}`, s.adaptive);
          const r = rhythmicMelody(key, tonicNear(key, 67), meter, 2, 4, { motion: 'small', range: 'octave' });
          const play = () => { stopAll(); perform(key, meter, r.events, s.tempo); };
          return { parts: 1, prompt: 'What is the meter? Feel for the strong beats.', answer: () => meter, item: () => `meter:${meter}`, itemFor: (v) => `meter:${v}`, why: why.meter, play, refs: [{ label: 'Tap along', fn: () => { stopAll(); const b = 60 / s.tempo; for (let i = 0; i < 8; i++) click(now() + i * b * (METERS[meter].compound ? 1 : 1), false, 0.3); perform(key, meter, r.events, s.tempo); } }] };
        }
        if (s.task === 'phrase') {
          const form = adaptivePick(ex.id, FORMS, (x) => `form:${x}`, s.adaptive);
          const meter = pick(['3/4', '4/4']);
          const tonic = tonicNear(key, 67);
          const phraseOf = (lift) => {
            const body = generateRhythm(meter, 2, 1, { restWeight: 0 });
            const bars = [...body, [{ d: [METERS[meter].beats * 12] }]];
            const durs = bars.flatMap((b2) => b2.flatMap((c) => c.d));
            const pitches = generateMelody(key, tonic, { length: durs.length, motion: 'small', range: 'narrow', endTonic: true });
            // contrasting phrases sit a diatonic third or fifth higher, still in the key, and still end on do
            return durs.map((d, i) => ({ midi: i === durs.length - 1 ? pitches[i].midi : degreeMidi(key, tonic, pitches[i].idx + lift), ticks: d }));
          };
          const lib = {};
          [...new Set(form.split(''))].forEach((l, i) => { lib[l] = phraseOf(i === 0 ? 0 : i === 1 ? 2 : 4); });
          const events = form.split('').flatMap((l) => lib[l]);
          const play = () => { stopAll(); perform(key, meter, events, s.tempo); };
          return { parts: 1, prompt: 'Four two-bar phrases. Which are the same and which are new?', answer: () => form, item: () => `form:${form}`, itemFor: (v) => `form:${v}`, why: why.phrases, play };
        }
        const mode = adaptivePick(ex.id, s.modes, (x) => `mode:${x}`, s.adaptive);
        const mk = makeKey(pick(KEY_NAMES.major), mode);
        const meter = pick(['3/4', '4/4']);
        const tonic = tonicNear(mk, 64);
        const r = modeMelody(mk, tonic, meter, s.modes);
        const play = () => {
          stopAll();
          // tonic drone (root + fifth) anchors the mode; the melody colours it
          const beat = 60 / s.tempo;
          const len = r.events.reduce((a, e) => a + e.ticks, 0) / 12 * beat;
          playNote(tonic - 12, now(), len, 0.45, 'organ'); playNote(tonic - 5, now(), len, 0.3, 'organ');
          perform(mk, meter, r.events, s.tempo, { accompany: false });
        };
        return { parts: 1, prompt: 'Over a tonic drone: which mode is the melody in?', answer: () => mode, item: () => `mode:${mode}`, itemFor: (v) => `mode:${v}`, why: (v, r) => why.scaleOf(MODE_ANS.find(([x]) => x === v)[1].toLowerCase(), makeKey('C', v).scale, makeKey('C', r).scale), play, reveal: () => `(${mk.label})` };
      },
    }, s);
  },
};
export default ex;
export { MODES, mod };
