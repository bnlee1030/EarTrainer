// Harmonic dictation: roman numerals with inversions, bass line, outer voices, cadences, modulation.
import * as why from '../explain.js';
import { h, clear, scoreBar, timers, runQuiz } from '../ui.js';
import { makeKey, parseChord, chordLabel, voiceSequence, spellInKey, mod, pick, shuffle, KEY_NAMES } from '../theory.js';
import { playChord, playNote, now, stopAll, ac } from '../audio.js';
import { record, getSettings } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { withDisplayAccidentals } from '../staff.js';
import { melodyEntry } from '../entry.js';
import { KEY_FIELDS, sessionKey, playCadence } from './common.js';

const POOLS = {
  major: ['I', 'I6', 'ii', 'ii6', 'ii65', 'iii', 'IV', 'IV6', 'I64', 'V', 'V6', 'V7', 'V65', 'V43', 'V42', 'vi', 'vii°6'],
  minor: ['i', 'i6', 'ii°6', 'III', 'iv', 'iv6', 'i64', 'V', 'V6', 'V7', 'V65', 'V43', 'V42', 'VI', 'vii°7'],
};
const NEXT = { I64: ['V', 'V7'], i64: ['V', 'V7'], V42: ['I6', 'i6'], 'vii°6': ['I', 'I6'], 'vii°7': ['i', 'i6'] };
const W = { T: { T: 0.8, PD: 3, D: 2, SD: 1 }, PD: { T: 0.6, PD: 1, D: 4, SD: 0.8 }, D: { T: 5, PD: 0.3, D: 0.9, SD: 0.5 } };

function fnOf(mode, id) { const c = parseChord(mode, id); if (id === 'I64' || id === 'i64') return 'D'; return c.fn === 'SD' ? 'D' : c.fn; }

export function generateProgression(mode, pool, len, { endCadence = true } = {}) {
  const tonic = mode === 'major' ? 'I' : 'i';
  const tonics = [tonic, tonic + '6'];
  const has = (id) => pool.includes(id);
  const dom = ['V7', 'V'].filter(has);
  const cadence = endCadence && dom.length && has(tonic);
  const bodyLen = cadence ? len - 2 : len;
  // open on the tonic chord, or without one in the pool on whatever comes nearest to it
  const free = pool.filter((id) => !NEXT[id]), stable = free.filter((id) => fnOf(mode, id) === 'T');
  const seq = [has(tonic) ? tonic : has(tonic + '6') ? tonic + '6' : pick(stable.length ? stable : free.length ? free : pool)];
  while (seq.length < bodyLen) {
    const prev = seq[seq.length - 1];
    const last = seq.length === bodyLen - 1;
    let cands = pool.filter((id) => id !== prev);
    if (NEXT[prev]) cands = cands.filter((id) => NEXT[prev].includes(id));
    // a chord that needs a particular successor must have room (or be followed by the cadence's V)
    cands = cands.filter((id) => !NEXT[id] || (last ? cadence && NEXT[id].some((n) => dom.includes(n)) : NEXT[id].some(has)));
    if (tonics.includes(prev) || fnOf(mode, prev) === 'D') cands = cands.filter((id) => !id.endsWith('64'));
    if (prev === 'V7') cands = cands.filter((id) => id !== 'V');
    if (cadence && seq.length === bodyLen - 2) cands = cands.filter((id) => !NEXT[id]);
    if (last && cadence) { const f = cands.filter((id) => !tonics.includes(id) && (fnOf(mode, id) !== 'D' || id.endsWith('64'))); if (f.length) cands = f; }
    if (!cands.length) cands = pool.filter((id) => !NEXT[id] && id !== prev);
    if (!cands.length) cands = pool.filter((id) => id !== prev);
    const pf = fnOf(mode, prev);
    const w = cands.map((id) => W[pf][fnOf(mode, id)] || 0.5);
    let r = Math.random() * w.reduce((a2, b2) => a2 + b2, 0);
    let c = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) { c = cands[i]; break; } }
    seq.push(c);
  }
  if (cadence) {
    const prev = seq[seq.length - 1];
    const d = NEXT[prev] ? NEXT[prev].filter((n) => dom.includes(n)) : dom.filter((x) => !(prev === 'V7' && x === 'V'));
    seq.push(d.length ? pick(d) : dom[0], tonic);
  }
  return seq.slice(0, len);
}

const playVoiced = (voiced, step, t = now()) => { voiced.forEach((c, i) => playChord([c.bass, ...c.upper], t + i * step, step * 0.96, 0.7)); return t + voiced.length * step; };

// ---- cadences ----
const CADENCE_TYPES = [
  ['PAC', 'Perfect authentic', 'V–I, both in root position, melody ends on do'],
  ['IAC', 'Imperfect authentic', 'V–I, but the melody ends on mi or sol (or a chord is inverted)'],
  ['HC', 'Half', 'the phrase stops on V'],
  ['PC', 'Plagal', 'IV–I (“amen”)'],
  ['DC', 'Deceptive', 'V–vi: the expected tonic is replaced'],
];
function cadencePhrase(key, type) {
  const T = key.mode === 'major' ? 'I' : 'i', IV = key.mode === 'major' ? 'IV' : 'iv', vi = key.mode === 'major' ? 'vi' : 'VI', ii = key.mode === 'major' ? 'ii6' : 'ii°6';
  const pre = pick([[T, IV], [T, vi, IV], [T, ii], [T, vi, ii], [T, IV, ii]]);
  const ids = { PAC: [...pre, 'V', T], IAC: pick([[...pre, 'V', T], [...pre, 'V6', T], [...pre, 'V7', T]]), HC: pick([[...pre, 'V'], [T, IV, T === 'I' ? 'I64' : 'i64', 'V'], [...pre, 'V']]), PC: [T, 'V', T, IV, T], DC: [...pre, 'V7', vi] }[type];
  const items = ids.map((id) => ({ key, id }));
  const third = mod(key.tonicPc + key.scale[2], 12), fifth = mod(key.tonicPc + 7, 12);
  const top = type === 'PAC' || type === 'PC' ? key.tonicPc : type === 'IAC' ? pick([third, fifth]) : null;
  return voiceSequence(items, { topPcLast: top });
}

// ---- modulation ----
const MOD_TYPES = [
  ['none', 'Stays home', 'no modulation'],
  ['V', 'To the dominant', 'new tonic a 5th above'],
  ['IV', 'To the subdominant', 'new tonic a 4th above'],
  ['vi', 'To the relative minor', 'new tonic on la'],
];
function modulationPhrase(key, type) {
  const home = [['I', 'IV', 'V', 'I'], ['I', 'vi', 'ii', 'V', 'I'], ['I', 'IV', 'I64', 'V', 'I']].map((a) => a.map((id) => ({ key, id })));
  const seq = [...pick(home)];
  const nameOf = (pc) => KEY_NAMES.major.find((n) => mod(makeKey(n).tonicPc - pc, 12) === 0);
  const nameOfMinor = (pc) => KEY_NAMES.minor.find((n) => mod(makeKey(n, 'minor').tonicPc - pc, 12) === 0);
  if (type === 'none') seq.push(...['vi', 'IV', 'V7', 'I'].map((id) => ({ key, id })));
  else if (type === 'V') { const nk = makeKey(nameOf(key.tonicPc + 7)); seq.push({ key, id: 'vi' }, ...['V65', 'I', 'ii6', 'V7', 'I'].map((id) => ({ key: nk, id }))); }
  else if (type === 'IV') { const nk = makeKey(nameOf(key.tonicPc + 5)); seq.push({ key, id: 'I' }, ...['V7', 'I', 'ii6', 'V7', 'I'].map((id) => ({ key: nk, id }))); }
  else { const nk = makeKey(nameOfMinor(key.tonicPc + 9), 'minor'); seq.push({ key, id: 'ii' }, ...['V65', 'i', 'iv6', 'V7', 'i'].map((id) => ({ key: nk, id }))); }
  return voiceSequence(seq);
}

const ex = {
  id: 'harmony',
  title: 'Harmonic Dictation',
  icon: '',
  category: 'Functional hearing',
  desc: 'Progressions with inversions: name the chords, notate the bass or both outer voices, identify cadences and modulations.',
  defaults: { task: 'numerals', mode: 'major', keyChoice: 'random', changeEvery: 1, poolMajor: ['I', 'I6', 'ii6', 'IV', 'I64', 'V', 'V7', 'vi'], poolMinor: ['i', 'i6', 'iv', 'i64', 'V', 'V7', 'VI'], length: 5, tempo: 50, octaveFree: true, onWrong: 'retry' },
  settings: [
    { key: 'task', label: 'Exercise', type: 'select', options: [['numerals', 'Roman numerals & inversions'], ['bass', 'Notate the bass line'], ['outer', 'Notate soprano & bass'], ['cadence', 'Identify the cadence'], ['modulation', 'Identify the modulation']] },
    ...KEY_FIELDS.map((f) => ({ ...f, when: (s) => s.task !== 'modulation' && (!f.when || f.when(s)) })),
    { key: 'poolMajor', label: 'Chords (major keys)', type: 'multi', min: 3, when: (s) => ['numerals', 'bass', 'outer'].includes(s.task) && s.mode !== 'minor', options: POOLS.major.map((id) => [id, chordLabel(id)]),
      presets: { 'Root position': ['I', 'ii', 'IV', 'V', 'V7', 'vi'], 'First inversions': ['I', 'I6', 'ii6', 'IV', 'IV6', 'V', 'V6', 'vi'], 'Cadential ⁶₄': ['I', 'I6', 'ii6', 'IV', 'I64', 'V', 'V7', 'vi'], 'V⁷ inversions': ['I', 'I6', 'IV', 'V7', 'V65', 'V43', 'V42', 'vii°6'], 'Everything': POOLS.major } },
    { key: 'poolMinor', label: 'Chords (minor keys)', type: 'multi', min: 3, when: (s) => ['numerals', 'bass', 'outer'].includes(s.task) && s.mode !== 'major', options: POOLS.minor.map((id) => [id, chordLabel(id)]),
      presets: { 'Root position': ['i', 'iv', 'V', 'V7', 'VI'], 'Inversions': ['i', 'i6', 'ii°6', 'iv', 'iv6', 'i64', 'V', 'V7', 'V65', 'VI'], 'Everything': POOLS.minor } },
    { key: 'length', label: 'Chords per progression', type: 'number', min: 3, max: 8, when: (s) => ['numerals', 'bass', 'outer'].includes(s.task) },
    { key: 'tempo', label: 'Tempo (chords per minute)', type: 'number', min: 24, max: 100, step: 4 },
    { key: 'octaveFree', label: 'Accept notes in any octave', type: 'toggle', when: (s) => s.task === 'bass' || s.task === 'outer' },
    { key: 'onWrong', label: 'On a wrong answer', type: 'seg', options: [['retry', 'Try again'], ['reveal', 'Reveal & move on']], when: (s) => ['numerals', 'cadence', 'modulation'].includes(s.task) },
  ],
  mount(root, s) {
    const step = () => 60 / s.tempo;
    const pool = (mode) => (mode === 'major' ? s.poolMajor : s.poolMinor).filter((id) => parseChord(mode, id));

    if (s.task === 'numerals') {
      return runQuiz(root, {
        id: ex.id, cols: (s2, c) => Math.min(4, c.length),
        choices: (s2, q) => pool(q.key.mode).map((id) => ({ value: id, label: chordLabel(id) })),
        makeQuestion(s2, session) {
          const { key, changed } = sessionKey(s, session);
          const ids = generateProgression(key.mode, pool(key.mode), s.length);
          const voiced = voiceSequence(ids.map((id) => ({ key, id })));
          const play = () => { stopAll(); playVoiced(voiced, step()); };
          return {
            key, parts: ids.length, prompt: `${changed ? 'New key: ' : ''}${key.label} — name each chord, with its inversion`,
            answer: (i) => ids[i], label: (i) => chordLabel(ids[i]), item: (i) => `${key.mode}:${ids[i]}`, itemFor: (v) => `${key.mode}:${v}`,
            why: (v, r) => why.numeral(key.mode, v, r),
            play, refs: [{ label: 'Cadence', fn: () => { stopAll(); playCadence(key); } }, { label: 'Bass only', fn: () => { stopAll(); voiced.forEach((c, i) => playNote(c.bass, now() + i * step(), step() * 0.9)); } }],
            playChoice: (v, i) => { stopAll(); const vv = voiceSequence([...ids.slice(0, i), v].map((id) => ({ key, id }))); const c = vv[vv.length - 1]; playChord([c.bass, ...c.upper], now(), 1.3, 0.7); },
          };
        },
      }, s);
    }

    if (s.task === 'cadence' || s.task === 'modulation') {
      const types = s.task === 'cadence' ? CADENCE_TYPES : MOD_TYPES;
      return runQuiz(root, {
        id: ex.id, cols: () => (s.task === 'cadence' ? 2 : 2),
        choices: () => types.map(([v, l, sub]) => ({ value: v, label: l, sub })),
        makeQuestion(s2, session) {
          const key = s.task === 'cadence' ? sessionKey(s, session).key : makeKey(pick(KEY_NAMES.major));
          const type = pick(types)[0];
          const voiced = s.task === 'cadence' ? cadencePhrase(key, type) : modulationPhrase(key, type);
          const play = () => { stopAll(); playVoiced(voiced, step()); };
          const reveal = () => `(${voiced.map((c) => chordLabel(c.id)).join(' – ')}${s.task === 'modulation' && type !== 'none' ? ` — ends in ${voiced[voiced.length - 1].key.label}` : ''})`;
          return {
            parts: 1, prompt: s.task === 'cadence' ? `${key.label} — how does the phrase end?` : 'Where does the music go?',
            answer: () => type, item: () => type, itemFor: (v) => v, play, reveal,
            why: (v, r) => (s.task === 'cadence' ? why.cadence(types.find(([x]) => x === v)[1], v, r) : why.modulation(v, r)),
            refs: s.task === 'cadence' ? [{ label: 'Cadence', fn: () => { stopAll(); playCadence(key); } }] : [{ label: 'Home tonic', fn: () => { stopAll(); playChord([key.tonicPc + 48, key.tonicPc + 60, key.tonicPc + 64, key.tonicPc + 67], now(), 1.5); } }],
          };
        },
      }, s);
    }

    // ---- bass line / outer voices: notate on the keyboard ----
    const T = timers();
    const score = scoreBar();
    const session = { count: 0, data: {} };
    let key, voiced, ids, entries, active, checked;
    const promptEl = h('div', { class: 'prompt' });
    const controls = h('div', { class: 'controls' });
    const voiceSeg = h('div', { class: 'seg', style: { maxWidth: '300px' } });
    const entryBox = h('div');
    const feedbackEl = h('div', { class: 'feedback' });
    const answerBox = h('div', { class: 'visual' });
    const actions = h('div', { class: 'controls center' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, voiceSeg, entryBox, feedbackEl, answerBox, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
    const voices = s.task === 'outer' ? ['soprano', 'bass'] : ['bass'];

    function newQuestion() {
      T.clear(); stopAll();
      const k = sessionKey(s, session); key = k.key; session.count++;
      ids = generateProgression(key.mode, pool(key.mode), s.length);
      voiced = voiceSequence(ids.map((id) => ({ key, id })));
      checked = false;
      promptEl.innerHTML = '';
      promptEl.append(`${k.changed ? 'New key: ' : ''}${key.label}`, h('small', {}, s.task === 'outer' ? ' — write the soprano and the bass (first notes given)' : ' — write the bass line (first note given)'));
      clear(feedbackEl); feedbackEl.className = 'feedback'; clear(answerBox);
      clear(controls).append(...[
        btn('Progression', () => { stopAll(); playVoiced(voiced, step()); }),
        btn('Bass only', () => { stopAll(); voiced.forEach((c, i) => playNote(c.bass, now() + i * step(), step() * 0.9)); }),
        s.task === 'outer' ? btn('Soprano only', () => { stopAll(); voiced.forEach((c, i) => playNote(c.soprano, now() + i * step(), step() * 0.9)); }) : null,
        btn('Cadence', () => { stopAll(); playCadence(key); }),
      ].filter(Boolean));
      entries = {};
      voices.forEach((v) => {
        const line = voiced.map((c) => (v === 'bass' ? c.bass : c.soprano));
        entries[v] = melodyEntry({
          key, tonic: key.tonicPc + (v === 'bass' ? 48 : 60), clef: v === 'bass' ? 'bass' : 'treble', count: line.length,
          given: [{ midi: line[0], ticks: 12 }], range: v === 'bass' ? [36, 60] : [57, 81], onChange: updateActions,
        });
      });
      active = voices[0];
      drawEntry();
      updateActions();
      playVoiced(voiced, step());
    }
    function drawEntry() {
      clear(voiceSeg);
      if (voices.length > 1) voices.forEach((v) => voiceSeg.append(h('button', { class: 'seg-btn' + (active === v ? ' on' : ''), onclick: () => { active = v; drawEntry(); } }, v === 'bass' ? 'Bass' : 'Soprano')));
      clear(entryBox).append(entries[active].el);
    }
    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Next', newQuestion, 'primary')); return; }
      const ready = voices.every((v) => entries[v].complete());
      actions.append(h('button', { class: 'btn primary', disabled: !ready, onclick: check }, ready ? 'Check' : voices.length > 1 ? 'Fill in both voices' : 'Check'));
    }
    function check() {
      checked = true;
      let right = 0, total = 0;
      const same = (a, b) => (s.octaveFree ? mod(a - b, 12) === 0 : a === b);
      voices.forEach((v) => {
        const line = voiced.map((c) => (v === 'bass' ? c.bass : c.soprano));
        const ans = entries[v].events().map((e) => e.midi);
        const colors = ans.map((m, i) => (same(m, line[i]) ? null : 'var(--bad)'));
        line.forEach((m, i) => { if (i > 0) { total++; const ok = same(ans[i], m); if (ok) right++; record(ex.id, `${v}:${ids[i]}`, ok); } });
        entries[v].lock(colors);
      });
      const all = right === total;
      score.add(all);
      feedbackEl.className = 'feedback ' + (all ? 'good' : 'bad');
      feedbackEl.textContent = all ? 'Every note right.' : `${right} of ${total} notes right. The progression, with its outer voices:`;
      const sop = withDisplayAccidentals(key, voiced.map((c) => ({ ...spellInKey(key, c.soprano), ticks: 12, mi: 0, above: chordLabel(c.id) })));
      const bas = withDisplayAccidentals(key, voiced.map((c) => ({ ...spellInKey(key, c.bass), ticks: 12, mi: 0 })));
      clear(answerBox).append(scoreEl({ key, clef: 'treble', measures: [sop], barlines: false, endBar: 'single' }), scoreEl({ key, clef: 'bass', measures: [bas], barlines: false, endBar: 'single' }));
      updateActions();
      if (all && getSettings().autoAdvance) T.set(newQuestion, 2200);
    }
    const start = btn('Begin', () => { start.remove(); ac(); newQuestion(); }, 'primary big start-btn');
    actions.append(start);
    return () => { T.clear(); stopAll(); };
  },
};
export default ex;
export { shuffle };
