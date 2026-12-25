// Voicing & texture: which chord member is on top or in the bass, close vs open spacing, and jazz tensions.
import * as why from '../explain.js';
import { runQuiz, ON_WRONG } from '../ui.js';
import { CHORDS, randInt, pick, rand } from '../theory.js';
import { playChord, playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';

const MEMBER = ['Root', '3rd', '5th', '7th'];
const TENSIONS = [[13, '♭9'], [14, '9'], [15, '♯9'], [18, '♯11'], [20, '♭13'], [21, '13']];

/** Build a voicing: bass member index, top member index, open/close. Returns midi list low→high. */
export function build(type, rootMidi, { bassIdx = 0, topIdx = null, open = false }) {
  const iv = CHORDS[type].iv;
  const pcs = iv.map((x) => rootMidi + x);
  const bass = pcs[bassIdx] - 12;
  const others = pcs.map((_, i) => i).filter((i) => i !== topIdx);
  const top = topIdx == null ? null : topIdx;
  // upper voices: stack the remaining members under the top note
  let upper;
  if (top != null) {
    let topMidi = pcs[top]; while (topMidi < rootMidi + 7) topMidi += 12;
    const below = others.map((i) => { let m = pcs[i]; while (m >= topMidi) m -= 12; while (m < topMidi - 12) m += 12; return m; }).sort((a, b) => a - b);
    upper = [...below, topMidi];
  } else {
    upper = pcs.slice().sort((a, b) => a - b);
  }
  if (open) {
    // spread: drop the second-highest voice an octave (drop-2), or where that would crowd the bass, raise the second-lowest
    const drop = upper.map((m, i) => (i === upper.length - 2 ? m - 12 : m));
    upper = (Math.min(...drop) - bass >= 7 ? drop : upper.map((m, i) => (i === 1 ? m + 12 : m))).sort((a, b) => a - b);
  }
  return [bass, ...upper.filter((m) => m > bass)];
}

const ex = {
  id: 'voicing',
  title: 'Voicing & Texture',
  icon: '',
  category: 'Intervals & chords',
  desc: 'Hear which chord member is on top or in the bass, close vs open spacing, and the tension on a dominant chord.',
  defaults: { task: 'top', chords: 'triads', play: 'block', onWrong: 'retry', adaptive: true },
  settings: [
    { key: 'task', label: 'Listen for', type: 'select', options: [['top', 'The top note (soprano)'], ['bass', 'The bass note (inversion)'], ['spacing', 'Close or open spacing'], ['tension', 'Tension on a dominant 7th']] },
    { key: 'chords', label: 'Chords', type: 'seg', options: [['triads', 'Triads'], ['sevenths', '7th chords'], ['both', 'Both']], when: (s) => s.task !== 'tension' },
    { key: 'play', label: 'Playback', type: 'seg', options: [['block', 'Block'], ['arp', 'Arpeggio → block']] },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive', type: 'toggle' },
  ],
  mount(root, s) {
    const types = s.chords === 'triads' ? ['maj', 'min'] : s.chords === 'sevenths' ? ['maj7', 'dom7', 'min7', 'm7b5'] : ['maj', 'min', 'maj7', 'dom7', 'min7'];
    return runQuiz(root, {
      id: ex.id,
      cols: (s2, c) => Math.min(c.length, 3),
      choices: (s2, q) => q.options,
      makeQuestion() {
        const rootMidi = randInt(55, 62);
        const play = (notes) => { stopAll(); const t = now(); if (s.play === 'arp') { const e = playSeq(notes, t, 0.22, 0.4); playChord(notes, e + 0.1, 1.8); } else playChord(notes, t, 2.2); };
        if (s.task === 'tension') {
          const [semis, label] = adaptivePick(ex.id, TENSIONS, (x) => `t:${x[1]}`, s.adaptive);
          const shell = (t) => [rootMidi - 12, rootMidi + 4, rootMidi + 10, rootMidi + t];
          return {
            parts: 1, prompt: 'Dominant 7th — which tension is on top?', options: TENSIONS.map(([, l]) => ({ value: l, label: l })),
            answer: () => label, item: () => `t:${label}`,
            why: why.tension, play: () => play(shell(semis)), playChoice: (v) => play(shell(TENSIONS.find((x) => x[1] === v)[0])),
          };
        }
        const type = pick(types);
        const n = CHORDS[type].iv.length;
        if (s.task === 'spacing') {
          const open = Math.random() < 0.5;
          const notes = build(type, rootMidi, { bassIdx: 0, topIdx: rand(n), open });
          return {
            parts: 1, prompt: 'Close position (upper voices within an octave) or open (spread wider)?',
            options: [{ value: 'close', label: 'Close' }, { value: 'open', label: 'Open' }],
            answer: () => (open ? 'open' : 'close'), item: () => (open ? 'open' : 'close'), play: () => play(notes), why: (v, r) => why.spacing(r),
          };
        }
        const members = MEMBER.slice(0, n);
        const opts = members.map((m, i) => ({ value: i, label: m }));
        if (s.task === 'top') {
          const topIdx = adaptivePick(ex.id, members.map((_, i) => i), (i) => `top:${MEMBER[i]}`, s.adaptive);
          const notes = build(type, rootMidi, { bassIdx: 0, topIdx });
          return {
            parts: 1, prompt: `${CHORDS[type].name} chord — which member is on top?`, options: opts,
            answer: () => topIdx, item: () => `top:${MEMBER[topIdx]}`,
            why: why.member, playRight: () => play(notes), play: () => play(notes), playChoice: (v) => play(build(type, rootMidi, { bassIdx: 0, topIdx: v })),
          };
        }
        const bassIdx = adaptivePick(ex.id, members.map((_, i) => i), (i) => `bass:${MEMBER[i]}`, s.adaptive);
        const notes = build(type, rootMidi, { bassIdx, topIdx: rand(n) });
        return {
          parts: 1, prompt: `${CHORDS[type].name} chord — which member is in the bass?`, options: opts.map((o) => ({ ...o, sub: ['root position', '1st inversion', '2nd inversion', '3rd inversion'][o.value] })),
          answer: () => bassIdx, item: () => `bass:${MEMBER[bassIdx]}`,
          why: why.inversion, playRight: () => play(notes), play: () => play(notes), playChoice: (v) => play(build(type, rootMidi, { bassIdx: v, topIdx: rand(n) })),
        };
      },
    }, s);
  },
};
export default ex;
