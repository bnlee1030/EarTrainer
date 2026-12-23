// Keyboard Harmony: play numerals, progressions, figured bass, melodies and lead sheets on a real or on-screen piano.
import { h, clear, scoreBar, timers } from '../ui.js';
import { CHORDS, KEY_NAMES, LETTERS, LETTER_PC, chordLabel, keySigAccFor, keySignature, makeKey, mod, parseChord, pick, spellInKey, voiceSequence } from '../theory.js';
import { playChord, now, stopAll } from '../audio.js';
import { record } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { withDisplayAccidentals } from '../staff.js';
import { above, SHAPES } from './written.js';
import { pianoInput } from '../piano-input.js';

const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const SHAPE = { maj: 'major', min: 'minor', dim: 'diminished', dom7: 'dominant 7th', maj7: 'major 7th', min7: 'minor 7th', m7b5: 'half-diminished 7th', dim7: 'diminished 7th' };
const nameOf = (n) => LETTERS[n.letter] + ACC[n.acc];
const pcOf = (n) => mod(LETTER_PC[n.letter] + n.acc, 12);

export const NUMERAL_POOL = {
  primary: { major: ['I', 'IV', 'V', 'vi', 'ii'], minor: ['i', 'iv', 'V', 'VI', 'III'] },
  inversions: { major: ['I6', 'I64', 'IV6', 'V6', 'ii6', 'V7', 'V65', 'V43', 'V42', 'vii°6'], minor: ['i6', 'i64', 'iv6', 'V6', 'ii°6', 'V7', 'V65', 'V42', 'vii°7'] },
  chromatic: { major: ['V7/V', 'V7/vi', 'V7/ii', 'V7/IV', 'iv', '♭VI', '♭II6', 'ii7', 'IVmaj7'], minor: ['♭II6', 'iiø7', 'iiø65', 'vii°7', 'VII', 'iv7'] },
};
export const PROGRESSIONS = {
  basic: { major: ['I IV V I', 'I IV I64 V I', 'I vi ii6 V I', 'I V6 I V7 I', 'I ii6 V7 I'], minor: ['i iv V i', 'i iv i64 V i', 'i VI iv V i', 'i ii°6 V7 i', 'i iv6 V i'] },
  full: { major: ['I V43 I6 ii65 V7 I', 'I V7/V V7 I', 'I V7/IV IV iv I', 'I IV V42 I6 ii6 V7 I', 'I V7/vi vi ii65 V7 I', 'I ♭II6 V7 I', 'I vii°6 I6 IV V7 I'], minor: ['i V42 i6 iiø65 V7 i', 'i ♭II6 V7 i', 'i vii°7 i iv V7 i', 'i VI iiø65 V7 i', 'i V65 i iv i64 V7 i'] },
};
export const EASY = { major: ['C', 'G', 'D', 'F', 'B♭', 'E♭', 'A'], minor: ['A', 'E', 'D', 'B', 'G', 'C'] };

/** The chord as spelled tones from the root up, with its inversion. */
export function spellChord(key, id) {
  const c = parseChord(key.mode, id), r = spellInKey(key, 60 + mod(key.tonicPc + c.root, 12));
  const root = { letter: r.letter, acc: r.acc, oct: 4 };
  return { tones: SHAPES[SHAPE[c.q]].map(([a, b]) => above(root, a, b)), inv: c.inv, seventh: CHORDS[c.q].iv.length > 3 };
}

/** Figures under a bass note, top to bottom, in the usual shorthand; accidentals against the key signature are shown. */
export function figures(key, id) {
  const { tones, inv, seventh } = spellChord(key, id), bass = tones[inv];
  const base = seventh ? [[7], [6, 5], [4, 3], [4, 2]][inv] : [[], [6], [6, 4]][inv];
  const alt = {};
  tones.forEach((t, i) => { if (i !== inv && t.acc !== keySigAccFor(key, t.letter)) alt[mod(t.letter - bass.letter, 7) + 1] = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' }[t.acc]; });
  // a third needs no number: the accidental alone means "raise (or lower) the third"
  return [...new Set([...base, ...Object.keys(alt).map(Number)])].sort((a, b) => b - a).map((n) => (alt[n] ? alt[n] + (n === 3 && !base.includes(3) ? '' : n) : String(n)));
}

/** What a chord must contain: { label, pcs, need, bass, top } in pitch classes. In a 7th chord the fifth may be left out. */
export function stepFor(key, id, top = null) {
  const { tones, inv, seventh } = spellChord(key, id), pcs = tones.map(pcOf);
  return { label: chordLabel(id), names: tones.map(nameOf), pcs, need: seventh && inv !== 2 && CHORDS[parseChord(key.mode, id).q].iv[2] === 7 ? pcs.filter((_, i) => i !== 2) : pcs, bass: pcs[inv], bassName: nameOf(tones[inv]), top };
}

const LEAD = { maj7: ['maj7', 'major 7th', [2]], m7: ['m7', 'minor 7th', [2, 5]], 7: ['7', 'dominant 7th', [2, 9]], 'm7♭5': ['m7♭5', 'half-diminished 7th', []], '7♭9': ['7♭9', 'dominant 7th', [1]] };
/** A jazz chord: root in the bass, third and seventh; the fifth is optional and the usual extensions are allowed. */
export function leadStep(root, q) {
  const [txt, shape, extra] = LEAD[q], tones = SHAPES[shape].map(([a, b]) => above(root, a, b)), pcs = tones.map(pcOf);
  const color = extra.map((x) => mod(pcs[0] + x, 12));
  return { label: nameOf(root) + txt, names: tones.map(nameOf), pcs: [...pcs, ...color], need: [pcs[0], pcs[1], pcs[3], ...(q === '7♭9' ? color : []), ...(q === 'm7♭5' ? [pcs[2]] : [])], bass: pcs[0], bassName: nameOf(root), top: null };
}

/** Judge the notes played: null if right, otherwise what to put right. */
export function judge(step, midis) {
  const notes = [...midis].sort((a, b) => a - b), pcs = notes.map((m) => mod(m, 12));
  if (!notes.length) return 'Play the chord first.';
  const out = [];
  if (pcs.some((p) => !step.pcs.includes(p))) out.push('one note does not belong to the chord');
  if (step.need.some((p) => !pcs.includes(p))) out.push('a chord tone is missing');
  if (pcs[0] !== step.bass) out.push(`the bass should be ${step.bassName}`);
  if (step.top != null && pcs[pcs.length - 1] !== step.top) out.push('the melody note should be on top');
  return out.length ? out.join('; ') : null;
}

/** Parallel fifths and octaves between chords of equal size: [{ from, to, kind }]. */
export function parallels(chords) {
  const out = [];
  for (let k = 1; k < chords.length; k++) {
    const a = [...chords[k - 1]].sort((x, y) => x - y), b = [...chords[k]].sort((x, y) => x - y);
    if (a.length !== b.length) continue;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const d = mod(a[j] - a[i], 12), up = b[i] - a[i];
      if ((d === 0 || d === 7) && mod(b[j] - b[i], 12) === d && up && Math.sign(up) === Math.sign(b[j] - a[j])) out.push({ from: k - 1, to: k, kind: d ? 'fifths' : 'octaves' });
    }
  }
  return out.filter((p, i) => out.findIndex((q) => q.to === p.to && q.kind === p.kind) === i);
}

const newKey = (s) => {
  const mode = s.mode === 'mixed' ? pick(['major', 'minor']) : s.mode;
  return makeKey(pick(s.keys === 'easy' ? EASY[mode] : KEY_NAMES[mode].filter((k) => keySignature(makeKey(k, mode)).count <= 6)), mode);
};
const lineOf = (key, midis, lyrics) => [withDisplayAccidentals(key, midis.map((m, i) => ({ ...spellInKey(key, m), ticks: 24, mi: 0, ...lyrics(i) })))];

/** Make a question: { prompt, steps, key, score(at) }. */
export function make(s) {
  if (s.task === 'lead') {
    const minor = s.mode === 'minor' || (s.mode === 'mixed' && Math.random() < 0.4), k = makeKey(pick((s.keys === 'easy' ? EASY : KEY_NAMES).major));
    const t = { letter: k.letter, acc: spellInKey(k, 60 + k.tonicPc).acc, oct: 4 };
    const seq = [[above(t, 1, 2), minor ? 'm7♭5' : 'm7'], [above(t, 4, 7), minor ? '7♭9' : '7'], [t, minor ? 'm7' : 'maj7']];
    if (seq.some(([r]) => Math.abs(r.acc) > 1)) return make(s);
    return { prompt: `ii–V–I in ${nameOf(t)} ${minor ? 'minor' : 'major'}: play the chords`, steps: seq.map(([r, q]) => leadStep(r, q)), item: (st, i) => `lead:${(minor ? ['iiø7', 'V7♭9', 'i7'] : ['ii7', 'V7', 'Imaj7'])[i]}`, show: true };
  }
  const key = newKey(s);
  if (s.task === 'numerals') {
    const id = pick(NUMERAL_POOL[s.pool][key.mode]);
    return { prompt: `${key.label}: play ${chordLabel(id)}`, steps: [stepFor(key, id)], item: () => `num:${id}`, show: false, ids: [id], key };
  }
  const ids = pick(PROGRESSIONS[s.bank][key.mode]).split(' ');
  const v = voiceSequence(ids.map((id) => ({ key, id })));
  if (s.task === 'figured') {
    const figs = ids.map((id) => figures(key, id));
    return { prompt: `${key.label}: realise the figured bass`, steps: ids.map((id) => ({ ...stepFor(key, id) })), item: (_, i) => `fig:${figs[i].join('/') || '5/3'}`, key, ids, hide: true,
      score: (at) => scoreEl({ key, clef: 'bass', measures: lineOf(key, v.map((x) => x.bass), (i) => ({ lyric: figs[i][0] || '', lyric2: figs[i][1] || '' })), barlines: false, endBar: 'none', highlight: at }) };
  }
  if (s.task === 'melody') return { prompt: `${key.label}: play these chords with the melody on top`, steps: ids.map((id, i) => stepFor(key, id, mod(v[i].soprano, 12))), item: (_, i) => `mel:${ids[i]}`, key, ids, hide: true,
    score: (at) => scoreEl({ key, measures: lineOf(key, v.map((x) => x.soprano), (i) => ({ lyric: chordLabel(ids[i]) })), barlines: false, endBar: 'none', highlight: at }) };
  return { prompt: `${key.label}: play the progression`, steps: ids.map((id) => stepFor(key, id)), item: (_, i) => `num:${ids[i]}`, show: true, key, ids };
}

const ex = {
  id: 'keyharmony',
  title: 'Keyboard Harmony',
  icon: '',
  category: 'Keyboard',
  desc: 'Play numerals, progressions, figured bass, harmonised melodies and ii–V–I chords on your MIDI piano or the on-screen keys; the app checks every chord.',
  defaults: { task: 'numerals', pool: 'primary', bank: 'basic', mode: 'mixed', keys: 'easy', sound: false },
  settings: [
    { key: 'task', label: 'Task', type: 'select', options: [['numerals', 'One chord from its numeral'], ['progression', 'A progression'], ['figured', 'Figured bass'], ['melody', 'Harmonise a melody'], ['lead', 'Lead sheet: ii–V–I']] },
    { key: 'pool', label: 'Chords', type: 'seg', options: [['primary', 'Root position'], ['inversions', 'Inversions'], ['chromatic', 'Chromatic & 7ths']], when: (s) => s.task === 'numerals' },
    { key: 'bank', label: 'Progressions', type: 'seg', options: [['basic', 'Diatonic'], ['full', 'Sevenths & chromatic']], when: (s) => ['progression', 'figured', 'melody'].includes(s.task) },
    { key: 'mode', label: 'Mode', type: 'seg', options: [['major', 'Major'], ['minor', 'Minor'], ['mixed', 'Both']] },
    { key: 'keys', label: 'Keys', type: 'seg', options: [['easy', 'Up to three sharps or flats'], ['all', 'All keys']] },
    { key: 'sound', label: 'Sound the notes of the MIDI piano here too', type: 'toggle' },
  ],
  mount(root, s) {
    const T = timers(), score = scoreBar();
    let q, at, missed, played, chosen = new Set(), peak = [], waitUp = false, settle = 0;
    const promptEl = h('div', { class: 'prompt' }), stepsEl = h('div', { class: 'slots' }), staffBox = h('div', { class: 'visual' }), fb = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
    const done = () => at >= q.steps.length;
    const draw = () => {
      clear(stepsEl); clear(staffBox);
      if (!q.hide && q.steps.length > 1) q.steps.forEach((st, i) => stepsEl.append(h('span', { class: 'slot ' + (i < at ? (played[i].ok ? 'ok' : 'fixed') : i === at ? 'cur' : '') }, st.label)));
      if (q.score) staffBox.append(q.score(done() ? -1 : at));
    };
    const drop = () => { chosen.clear(); input.kb.unmark('sel'); };
    const say = (t, cls = '') => { fb.textContent = t; fb.className = 'feedback ' + cls; };
    function next() {
      T.clear(); stopAll(); drop(); peak = []; waitUp = false;
      q = make(s); at = 0; missed = false; played = [];
      promptEl.textContent = q.prompt; say('Bass note lowest; any spacing above it.'); draw();
    }
    const miss = (why) => {
      if (!missed) { missed = true; record(ex.id, q.item(q.steps[at], at), false); score.add(false); }
      say(why, 'bad');
    };
    function attempt(midis, strict) {
      if (done()) return false;
      const why = judge(q.steps[at], midis);
      if (why) { if (strict) miss(why[0].toUpperCase() + why.slice(1) + '.'); return false; }
      if (!missed) { record(ex.id, q.item(q.steps[at], at), true); score.add(true); }
      played.push({ ok: !missed, midis: [...midis].sort((a, b) => a - b) });
      const names = q.steps[at].names.join(' ');
      at++; missed = false; drop();
      if (done()) finish(names); else { say(`Yes: ${names}.`, 'good'); draw(); }
      return true;
    }
    function finish(names) {
      draw();
      const par = parallels(played.map((p) => p.midis)), lab = (i) => q.steps[i].label;
      if (par.length) say(`Right chords. Parallel ${par[0].kind} from ${lab(par[0].from)} to ${lab(par[0].to)}${par.length > 1 ? ` (and ${par.length - 1} more)` : ''}: intended doubling, or a slip in the voice leading?`, 'good');
      else say(q.steps.length > 1 ? 'All right, and no parallel fifths or octaves found.' : `Yes: ${names}.`, 'good');
      T.set(next, q.steps.length > 1 ? 4500 : 1300);
    }
    const input = pianoInput({
      lo: 36, hi: 84, sound: s.sound,
      onKey(m) {
        if (done()) return;
        if (chosen.has(m)) { chosen.delete(m); input.kb.unmark('sel'); chosen.forEach((x) => input.kb.mark(x, 'sel')); } else { chosen.add(m); input.kb.mark(m, 'sel'); }
        // accept a right chord once no more keys are being added
        clearTimeout(settle); settle = T.set(() => attempt(chosen, false), 900);
      },
      onMidi(e, held) {
        if (waitUp) { if (!held.length) { waitUp = false; peak = []; } return; }
        if (held.length >= peak.length) peak = held.slice();
        clearTimeout(settle);
        // the notes of a chord never arrive together: judge once the hand has settled
        if (e.on) { const chord = held.slice(); settle = T.set(() => { if (attempt(chord, false)) waitUp = true; }, 160); return; }
        // every key is up again: judge the fullest chord that was held
        if (!held.length && peak.length) { if (!done() && peak.length >= Math.min(3, q.steps[at].need.length)) attempt(peak, true); peak = []; }
      },
    });
    const solve = () => {
      if (done()) return;
      const st = q.steps[at];
      const low = 48 + st.bass, up = st.need.map((p) => { let m = 60 + p; while (m <= low) m += 12; return m; });
      if (st.top != null) up.push(72 + st.top);
      stopAll(); playChord([low, ...up], now(), 1.6);
      miss(`${st.label}: ${st.names.join(' ')}, with ${st.bassName} in the bass.`);
    };
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, stepsEl, staffBox,
      h('div', { class: 'controls' }, h('button', { class: 'btn', onclick: () => { clearTimeout(settle); attempt(chosen, true); } }, 'Check'), h('button', { class: 'btn', onclick: drop }, 'Clear'), h('button', { class: 'btn', onclick: solve }, 'Show me'), h('button', { class: 'btn primary', onclick: next }, 'Next')),
      fb, input.el));
    next();
    return () => { T.clear(); stopAll(); input.stop(); };
  },
};
export default ex;
