// Species counterpoint: write a line against a cantus firmus; the app checks it against the traditional rules.
import { h, clear, scoreBar, timers } from '../ui.js';
import { makeKey, mod, spellInKey } from '../theory.js';
import { playNote, now, stopAll } from '../audio.js';
import { record } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { withDisplayAccidentals } from '../staff.js';
import { melodyEntry } from '../entry.js';

// [mode, final, notes]. The first is Fux's Dorian cantus from Gradus ad Parnassum (1725); the others are written for this app.
export const CANTI = [
  ['dorian', 'D', [62, 65, 64, 62, 67, 65, 69, 67, 65, 64, 62]],
  ['major', 'C', [60, 62, 64, 65, 64, 69, 67, 64, 62, 60]],
  ['major', 'F', [65, 67, 69, 65, 70, 69, 67, 65]],
  ['minor', 'A', [57, 60, 59, 62, 60, 64, 62, 60, 59, 57]],
  ['major', 'G', [67, 69, 71, 72, 71, 67, 69, 67]],
  ['dorian', 'G', [67, 70, 69, 72, 70, 67, 69, 67]],
];

const CONS = new Set([0, 3, 4, 7, 8, 9]);
const NAMES = ['unison/octave', 'm2', 'M2', 'm3', 'M3', 'P4', 'tritone', 'P5', 'm6', 'M6', 'm7', 'M7'];
export const intervalLabel = (semis) => { const a = Math.abs(semis); return a === 0 ? '1' : { 0: '8', 1: '2', 2: '2', 3: '3', 4: '3', 5: '4', 6: 'tt', 7: '5', 8: '6', 9: '6', 10: '7', 11: '7' }[a % 12]; };

/**
 * Check a counterpoint. cf: midis (one per bar); cp: midis (1:1 for species 1; 2 per bar with a single last note for species 2).
 * Returns [{ i, rule, msg, style }]: i = index in cp; style = advice rather than an error.
 */
export function checkCounterpoint(cf, cp, { species = 1, place = 'above' } = {}) {
  const out = [];
  const err = (i, rule, msg, style = false) => out.push({ i, rule, msg, style });
  const bar = (i) => (species === 1 ? i : Math.floor(i / 2));
  const strong = (i) => species === 1 || i % 2 === 0;
  const iv = (i) => (place === 'above' ? cp[i] - cf[bar(i)] : cf[bar(i)] - cp[i]);
  const last = cp.length - 1;
  const step = (a, b) => Math.abs(a - b) <= 2 && a !== b;
  cp.forEach((n, i) => {
    const v = iv(i), pc = mod(v, 12), where = species === 1 ? `Bar ${bar(i) + 1}` : `Bar ${bar(i) + 1}, ${strong(i) ? 'first' : 'second'} half`;
    if (v < 0) err(i, 'crossing', `${where}: the voices cross.`);
    if (!CONS.has(pc)) {
      const passing = !strong(i) && i > 0 && i < last && step(cp[i - 1], n) && step(n, cp[i + 1]) && Math.sign(n - cp[i - 1]) === Math.sign(cp[i + 1] - n);
      if (!passing) err(i, 'dissonance', `${where}: ${NAMES[pc]} is a dissonance${strong(i) ? '' : ' that is not a passing note'}.`);
    }
    if (v === 0 && i > 0 && i < last && strong(i)) err(i, 'unison', `${where}: save the unison for the beginning and end.`);
    if (Math.abs(v) > 16) err(i, 'spacing', `${where}: more than a tenth between the voices.`, true);
    if (i > 0) {
      const leap = Math.abs(n - cp[i - 1]);
      if (leap === 6 || leap === 10 || leap === 11 || leap > 12) err(i, 'leap', `${where}: avoid the melodic leap of a ${leap === 6 ? 'tritone' : leap > 12 ? 'ninth or more' : 'seventh'}.`);
      if (leap === 0 && species === 2) err(i, 'repeat', `${where}: no repeated notes in second species.`);
      if (i > 1 && Math.abs(cp[i - 1] - cp[i - 2]) > 7 && !(leap <= 4 && Math.sign(n - cp[i - 1]) === -Math.sign(cp[i - 1] - cp[i - 2]))) err(i, 'recovery', `${where}: after a large leap, turn back by step or a small leap.`, true);
    }
  });
  if (![0, 7].includes(mod(iv(0), 12)) || (place === 'below' && mod(iv(0), 12) !== 0)) err(0, 'opening', `Begin on ${place === 'above' ? 'a unison, fifth or octave' : 'a unison or octave'}.`);
  if (mod(iv(last), 12) !== 0) err(last, 'ending', 'End on a unison or octave.');
  const pen = mod(iv(last - 1), 12);
  if (cf[cf.length - 2] > cf[cf.length - 1] && pen !== (place === 'above' ? 9 : 3)) err(last - 1, 'cadence', `Approach the final with the leading tone: a ${place === 'above' ? 'major sixth opening to the octave' : 'minor third closing to the unison'}.`);
  // motion between successive verticals: every note in species 1; note-to-note into each downbeat and downbeat-to-downbeat in species 2
  const pairs = [];
  for (let i = 1; i <= last; i++) if (strong(i)) { pairs.push([i - 1, i, false]); if (species === 2) pairs.push([i - 2, i, true]); }
  for (const [a, b, far] of pairs) {
    if (a < 0) continue;
    const pa = mod(iv(a), 12), pb = mod(iv(b), 12);
    const mc = cp[b] - cp[a], mf = cf[bar(b)] - cf[bar(a)];
    if (![0, 7].includes(pb)) continue;
    const kind = pb === 7 ? 'fifths' : 'octaves';
    if (pa === pb && mc !== 0 && mf !== 0) err(b, 'parallel', `Bar ${bar(b) + 1}: ${far ? 'downbeat' : 'parallel'} ${kind}.`, far);
    else if (!far && mc * mf > 0) { const top = place === 'above' ? mc : mf; if (Math.abs(top) > 2) err(b, 'direct', `Bar ${bar(b) + 1}: direct ${kind} (both voices move the same way into a perfect interval, and the upper one leaps).`); }
  }
  const down = cp.map((_, i) => i).filter(strong);
  for (let k = 3; k < down.length; k++) {
    const g = down.slice(k - 3, k + 1).map((i) => intervalLabel(iv(i)));
    if (['3', '6'].includes(g[0]) && g.every((x) => x === g[0])) err(down[k], 'run', `Bar ${bar(down[k]) + 1}: no more than three ${g[0] === '3' ? 'thirds' : 'sixths'} in a row.`, true);
  }
  const hi = Math.max(...cp);
  if (cp.filter((x) => x === hi).length > 1) err(cp.indexOf(hi), 'climax', 'The line would be stronger with a single highest note.', true);
  return out;
}

/** Diatonic pitches of the key, plus the raised leading tone. */
const palette = (key, lo, hi) => { const r = []; for (let m = lo; m <= hi; m++) { const d = mod(m - key.tonicPc, 12); if (key.scale.includes(d)) r.push(m); } return r; };

/** Depth-first search for an error-free line (fewest stylistic warnings among the first few found). */
export function solve(cantus, opts) {
  const [mode, name, cf] = cantus, key = makeKey(name, mode);
  const { species, place } = opts;
  const n = species === 1 ? cf.length : cf.length * 2 - 1;
  const pal = place === 'above' ? palette(key, Math.min(...cf), Math.max(...cf) + 12) : palette(key, Math.min(...cf) - 12, Math.max(...cf));
  const lead = cf[cf.length - 1] - 1 + (place === 'above' ? 12 : 0);
  let best = null, found = 0, steps = 0;
  const local = new Set(['crossing', 'dissonance', 'unison', 'leap', 'repeat', 'opening', 'parallel', 'direct']);
  const go = (line) => {
    if (found >= 12 || ++steps > 60000) return;
    const i = line.length;
    if (i === n) { const e = checkCounterpoint(cf, line, opts); if (!e.some((x) => !x.style)) { found++; if (!best || e.length < best.e) best = { line: line.slice(), e: e.length }; } return; }
    const prev = line[i - 1];
    const cand = i === n - 1 ? [cf[cf.length - 1], cf[cf.length - 1] + (place === 'above' ? 12 : -12)] : i === n - 2 ? [lead, lead - 12] : pal.slice();
    if (prev != null) cand.sort((a, b) => Math.abs(a - prev) + (a === prev ? 9 : 0) - Math.abs(b - prev) - (b === prev ? 9 : 0));
    for (const c of cand) {
      if (prev != null && Math.abs(c - prev) > 9) continue;
      line.push(c);
      // a weak-beat dissonance can only be judged once its resolution is known, so allow it for now
      const part = checkCounterpoint(cf.concat(cf[cf.length - 1]), line, opts).filter((x) => local.has(x.rule) && !x.style && !(x.rule === 'dissonance' && species === 2 && x.i === i && i % 2 === 1) && !(x.rule === 'unison' && x.i === n - 1));
      if (!part.length) go(line);
      line.pop();
      if (found >= 12) return;
    }
  };
  go([]);
  return best && best.line;
}

const ex = {
  id: 'counterpoint',
  title: 'Species Counterpoint',
  icon: '',
  category: 'Theory',
  desc: 'Write a line above or below a cantus firmus, hear the two together, and have every rule checked: dissonance, parallels, leaps and cadence.',
  defaults: { species: 1, place: 'above', cantus: 'random' },
  settings: [
    { key: 'species', label: 'Species', type: 'seg', options: [[1, 'First (1 : 1)'], [2, 'Second (2 : 1)']] },
    { key: 'place', label: 'Write', type: 'seg', options: [['above', 'Above the cantus'], ['below', 'Below the cantus']] },
    { key: 'cantus', label: 'Cantus firmus', type: 'select', options: [['random', 'Any'], ...CANTI.map(([m, k], i) => [String(i), `${k} ${m}${i === 0 ? ' (Fux)' : ''}`])] },
  ],
  mount(root, s) {
    const T = timers(), score = scoreBar();
    let cantus, key, cf, entry, attempts = 0, lastPick = -1;
    const box = (cls) => h('div', { class: cls });
    const prompt = box('prompt'), cfBox = box('visual'), controls = box('controls'), entryBox = box(''), feedback = h('div', { class: 'feedback', role: 'status' }), list = h('ul', { class: 'lesson-list' }), answer = box('visual'), actions = box('controls center');
    root.append(h('div', { class: 'quiz' }, score.el, prompt, cfBox, controls, entryBox, feedback, list, answer, actions));
    const btn = (l, fn, c = '') => h('button', { class: 'btn ' + c, onclick: fn }, l);
    const unit = 0.85;
    const playBoth = (cp) => { stopAll(); const t = now() + 0.05; cf.forEach((m, i) => playNote(m, t + i * unit, unit * 0.95, 0.6)); cp.forEach((m, i) => playNote(m, t + i * unit / s.species, (unit / s.species) * 0.95, 0.75)); };
    const line = (midis, lyric = null) => scoreEl({ key, clef: Math.min(...midis) < 55 ? 'bass' : 'treble', measures: [withDisplayAccidentals(key, midis.map((m, i) => ({ ...spellInKey(key, m), ticks: 12, mi: 0, lyric: lyric ? lyric(i) : null })))], barlines: false });
    function fresh() {
      stopAll();
      let i; do { i = s.cantus === 'random' ? Math.floor(Math.random() * CANTI.length) : Number(s.cantus); } while (s.cantus === 'random' && i === lastPick);
      lastPick = i; cantus = CANTI[i]; cf = cantus[2]; key = makeKey(cantus[1], cantus[0]); attempts = 0;
      clear(prompt).append(key.label, h('small', {}, ` — write ${s.species === 1 ? 'one note' : 'two notes'} against each, ${s.place} the cantus${s.species === 2 ? '; one note in the last bar' : ''}`));
      clear(cfBox).append(h('p', { class: 'caption' }, 'Cantus firmus'), line(cf));
      start();
    }
    /** initial: the line so far, when revising it */
    function start(initial = []) {
      clear(feedback); feedback.className = 'feedback'; clear(list); clear(answer);
      const lo = Math.min(...cf) - (s.place === 'below' ? 12 : 1), hi = Math.max(...cf) + (s.place === 'above' ? 12 : 0);
      entry = melodyEntry({ key, tonic: cf[cf.length - 1], clef: s.place === 'below' && lo < 55 ? 'bass' : 'treble', meter: null, count: s.species === 1 ? cf.length : cf.length * 2 - 1, range: [lo - (mod(lo, 12) >= 5 ? mod(lo, 12) - 5 : mod(lo, 12)), hi], initial, editable: true, onChange: buttons });
      clear(entryBox).append(entry.el);
      clear(controls).append(btn('Hear cantus', () => { stopAll(); cf.forEach((m, i) => playNote(m, now() + i * unit, unit * 0.95)); }), btn('Hear together', () => playBoth(entry.events().map((e) => e.midi))));
      if (initial.length) feedback.textContent = 'Tap a note on the staff, then a key, to change it.';
      buttons();
    }
    const buttons = () => clear(actions).append(h('button', { class: 'btn primary', disabled: !entry.complete(), onclick: check }, 'Check'), btn('Show a solution', reveal), btn('New cantus', fresh));
    function check() {
      const cp = entry.events().map((e) => e.midi), issues = checkCounterpoint(cf, cp, s);
      const errors = issues.filter((x) => !x.style), ok = !errors.length;
      if (attempts++ === 0) { record(ex.id, `species ${s.species} ${s.place}`, ok); score.add(ok); }
      entry.lock(cp.map((_, i) => (errors.some((x) => x.i === i) ? 'var(--bad)' : issues.some((x) => x.i === i) ? 'var(--warn)' : null)));
      feedback.className = 'feedback ' + (ok ? 'good' : 'bad');
      feedback.textContent = ok ? (issues.length ? 'Correct. A few refinements to consider:' : 'Correct, and well shaped.') : `${errors.length} rule${errors.length > 1 ? 's' : ''} broken:`;
      clear(list).append(...issues.map((x) => h('li', { class: x.style ? 'muted' : '' }, x.msg + (x.style ? ' (style)' : ''))));
      playBoth(cp);
      clear(actions).append(btn('Revise', () => start(entry.events())), btn('Show a solution', reveal), btn('New cantus', fresh, 'primary'));
    }
    function reveal() {
      attempts++;
      const sol = solve(cantus, s);
      if (!sol) { feedback.textContent = 'No solution was found for this cantus; try another.'; return; }
      clear(answer).append(h('p', { class: 'caption' }, 'One solution, with the intervals against the cantus'), line(sol, (i) => intervalLabel(sol[i] - cf[s.species === 1 ? i : Math.floor(i / 2)])));
      playBoth(sol);
    }
    fresh();
    return () => { T.clear(); stopAll(); };
  },
};
export default ex;
