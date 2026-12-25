import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { CHORDS, randInt, rand } from '../theory.js';
import { playChord, playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';

const INV_NAMES = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'];

/** Can the ear tell this chord's inversions apart, given the other chords it might be?
 *  'symmetric': every inversion is the same shape (augmented, °7). 'twin': inverted, it becomes another chord in the set (sus2/sus4, 6/m7). */
export function inversionIssue(type, set) {
  const shape = (iv, k) => iv.map((x) => (x - iv[k] + 12) % 12).sort((a, b) => a - b).join();
  const iv = CHORDS[type].iv;
  const mine = iv.map((_, k) => shape(iv, k));
  if (new Set(mine).size < iv.length) return 'symmetric';
  const twin = set.some((o) => o !== type && CHORDS[o].iv.length === iv.length && CHORDS[o].iv.some((_, k) => mine.includes(shape(CHORDS[o].iv, k))));
  return twin ? 'twin' : null;
}

/** Semitones above the root for the k-th inversion: member k is lowest, within the octave above the root, and the others lie above it. */
export function invertIv(iv, k) {
  if (!k) return iv.slice();
  const bass = iv[k] % 12;
  return [bass, ...iv.filter((_, i) => i !== k).map((x) => { let y = x % 12; while (y < bass) y += 12; return y; })].sort((a, b) => a - b);
}

export function voicing(q, rootMidi, inv) {
  let notes = CHORDS[q].iv.map((i) => rootMidi + i);
  if (notes.length <= 4) {
    notes = invertIv(CHORDS[q].iv, inv).map((i) => rootMidi + i);
  } else {
    // extended chords: root in the bass, upper structure an octave up
    notes = [rootMidi - 12, ...notes.slice(1)];
  }
  return notes;
}

const ex = {
  id: 'chords',
  title: 'Chord Qualities',
  icon: '🎹',
  category: 'Intervals & chords',
  desc: 'Triads, 7ths, extensions & inversions — block or arpeggiated.',
  defaults: { set: ['maj', 'min', 'dim', 'aug'], inversions: 'root', style: 'block', onWrong: 'retry', adaptive: true },
  settings: [
    { key: 'set', label: 'Chord types', type: 'multi', min: 2, options: Object.entries(CHORDS).map(([k, c]) => [k, c.name]),
      presets: {
        'Maj/min': ['maj', 'min'], 'Triads': ['maj', 'min', 'dim', 'aug'], 'Sus': ['maj', 'sus2', 'sus4'],
        '7ths': ['maj7', 'dom7', 'min7', 'm7b5', 'dim7'], 'All 7ths': ['maj7', 'dom7', 'min7', 'm7b5', 'dim7', 'mMaj7', 'aug7', 'augMaj7', '7sus4'],
        '6ths & add9': ['maj6', 'min6', 'add9', 'madd9'], 'Extensions': ['dom9', 'maj9', 'min9', '7b9', '7s9', '7s11', '7b13', 'dom13', 'maj13', 'min11'],
      } },
    { key: 'inversions', label: 'Inversions', type: 'seg', options: [['root', 'Root only'], ['random', 'Random'], ['identify', 'Random + name it']], help: 'Inversions apply to triads and 7th chords. Augmented and °7 chords sound the same in every inversion, and sus2/sus4 or 6/m7 turn into each other, so those stay in root position.' },
    { key: 'style', label: 'Playback', type: 'seg', options: [['block', 'Block'], ['arp', 'Arpeggio'], ['both', 'Arp → block']] },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id, perPart: true,
      cols: (s, c) => Math.min(4, c.length),
      choices: (s, q, part) => {
        if (part === 1) return INV_NAMES.slice(0, q.nNotes).map((n, i) => ({ value: 'inv' + i, label: n }));
        return s.set.map((k) => ({ value: k, label: CHORDS[k].name, sub: 'C' + CHORDS[k].sym }));
      },
      makeQuestion(s) {
        const type = adaptivePick(ex.id, s.set, String, s.adaptive);
        const nNotes = CHORDS[type].iv.length;
        const issue = inversionIssue(type, s.set);
        const inv = s.inversions !== 'root' && nNotes <= 4 && !issue ? rand(nNotes) : 0;
        const rootMidi = randInt(50, 60);
        const play = (t0 = type, inv0 = inv) => {
          stopAll();
          const v = voicing(t0, rootMidi, CHORDS[t0].iv.length <= 4 ? Math.min(inv0, CHORDS[t0].iv.length - 1) : 0);
          const t = now();
          if (s.style === 'block') playChord(v, t, 2);
          else if (s.style === 'arp') playSeq(v, t, 0.32, 1.8 - 0.0);
          else { const e = playSeq(v, t, 0.28, 0.5); playChord(v, e + 0.1, 1.8); }
        };
        const identifyInv = s.inversions === 'identify' && nNotes <= 4 && !issue;
        return {
          nNotes, parts: identifyInv ? 2 : 1,
          prompt: identifyInv ? 'Name the chord quality, then its inversion' : 'Name the chord quality',
          answer: (i) => (i === 0 ? type : 'inv' + inv),
          label: (i) => (i === 0 ? CHORDS[type].name : INV_NAMES[inv]),
          item: (i) => (i === 0 ? type : 'inv' + inv), itemFor: (v) => v,
          why: (v, r, i) => (i === 0 ? why.chord(v, r) : why.inversion(Number(v.slice(3)), inv)),
          play: () => play(),
          playChoice: (v, i) => (i === 0 ? play(v, inv) : play(type, Number(v.slice(3)))),
        };
      },
    }, s);
  },
};
export default ex;
