// A progressive sight-singing curriculum: pitch vocabulary and rhythm grow one step at a time,
// following the sequence used in progressive sight-singing method books (do–re–mi first, then the
// pentachord, the full scale, low sol/ti, compound meter, dominant & subdominant skips, subdivision,
// minor, chromatic neighbours, syncopation/triplets, modes).
import { makeKey, pick, mod, degreeMidi, spellDegree, spelledNote, KEY_NAMES } from './theory.js';
import { generateRhythm, METERS } from './rhythm.js';

export const CHORD = { T: [0, 2, 4], D: [4, 6, 1, 3], S: [3, 5, 0] };
const CHORD_NAME = { T: 'tonic', D: 'dominant', S: 'subdominant' };

const SIMPLE = ['2/4', '3/4', '4/4'];
const ALL = ['2/4', '3/4', '4/4', '6/8'];

export const UNITS = [
  { title: 'Do, Re, Mi', blurb: 'Stepwise melodies on the first three degrees. The beat and its division in simple meter (ta, ta-di).', range: [0, 2], chords: [], simple: 2, compound: 2, meters: SIMPLE, mode: 'major' },
  { title: 'Fa and Sol: the pentachord', blurb: 'Steps from do up to sol, and skips within the tonic triad do–mi–sol.', range: [0, 4], chords: ['T'], simple: 2, compound: 2, meters: SIMPLE, mode: 'major' },
  { title: 'La, Ti and high Do: the full scale', blurb: 'The complete major scale; the leading tone ti pulls up to do. Dotted quarter + eighth.', range: [0, 7], chords: ['T'], simple: 3, compound: 2, meters: SIMPLE, mode: 'major' },
  { title: 'Below Do: low Sol and low Ti', blurb: 'Melodies that dip under the tonic; skips between do and low sol. Eighth rests.', range: [-3, 5], chords: ['T'], simple: 3, compound: 2, meters: SIMPLE, mode: 'major' },
  { title: 'Compound meter', blurb: 'The dotted-quarter beat and its three-part division in 6/8 (ta-ki-da).', range: [-3, 5], chords: ['T'], simple: 3, compound: 3, meters: ['6/8'], mode: 'major' },
  { title: 'Skips in the dominant: Sol, Ti, Re, Fa', blurb: 'Leaps within V and V7. Listen for ti resolving to do and fa to mi.', range: [-3, 7], chords: ['T', 'D'], simple: 3, compound: 3, meters: ALL, mode: 'major' },
  { title: 'Skips in the subdominant: Fa, La, Do', blurb: 'Leaps within IV — now all three primary triads.', range: [-3, 7], chords: ['T', 'D', 'S'], simple: 3, compound: 3, meters: ALL, mode: 'major' },
  { title: 'Subdivision of the beat', blurb: 'Sixteenths (ta-ka-di-mi), dotted eighth + sixteenth, and compound subdivision (ta-va-ki-di-da-ma).', range: [-3, 7], chords: ['T', 'D', 'S'], simple: 4, compound: 4, meters: ALL, mode: 'major' },
  { title: 'Minor mode', blurb: 'Natural and harmonic minor: the lowered 3rd, 6th and 7th, and the raised leading tone.', range: [-3, 7], chords: ['T', 'D'], simple: 3, compound: 3, meters: ALL, mode: 'minor' },
  { title: 'Chromatic neighbours: Fi, Si, Di, Te', blurb: 'Chromatic passing and neighbour notes that lean into the next diatonic pitch.', range: [-3, 7], chords: ['T', 'D', 'S'], simple: 4, compound: 3, meters: ALL, mode: 'major', chromatic: true },
  { title: 'Syncopation and triplets', blurb: 'Off-beat rhythms (ta-di-ta), syncopated quarter notes and borrowed triplets.', range: [-3, 7], chords: ['T', 'D', 'S'], simple: 6, compound: 5, meters: ALL, mode: 'major' },
  { title: 'The modes', blurb: 'Dorian, Phrygian, Lydian and Mixolydian: hear each mode’s characteristic degree.', range: [-3, 7], chords: ['T'], simple: 3, compound: 3, meters: ALL, mode: 'modes' },
  { title: 'Synthesis', blurb: 'Everything together, in any key, major or minor.', range: [-3, 9], chords: ['T', 'D', 'S'], simple: 5, compound: 4, meters: ALL, mode: 'mixed', chromatic: true },
];

const EASY = {
  major: ['C', 'G', 'F', 'D', 'B♭'],
  minor: ['A', 'E', 'D'],
  modes: [['D', 'dorian'], ['E', 'phrygian'], ['F', 'lydian'], ['G', 'mixolydian'], ['A', 'dorian'], ['C', 'mixolydian']],
};
const MODE_LIST = ['dorian', 'phrygian', 'lydian', 'mixolydian'];

export function unitKey(unit, allKeys) {
  let mode = unit.mode;
  if (mode === 'mixed') mode = pick(['major', 'major', 'minor']);
  if (mode === 'modes') {
    if (!allKeys) { const [n, m] = pick(EASY.modes); return makeKey(n, m); }
    return makeKey(pick(KEY_NAMES.major), pick(MODE_LIST));
  }
  return makeKey(pick(allKeys || unit.mode === 'mixed' ? KEY_NAMES[mode] : EASY[mode]), mode);
}

/** Possible next scale-degree indices from idx within a unit's vocabulary, with weights. */
export function moves(idx, unit) {
  const [lo, hi] = unit.range;
  const out = new Map();
  const add = (j, w) => out.set(j, (out.get(j) || 0) + w);
  for (const d of [-1, 1]) if (idx + d >= lo && idx + d <= hi) add(idx + d, 5);
  add(idx, 0.5);
  for (const c of unit.chords) {
    const set = CHORD[c];
    if (!set.includes(mod(idx, 7))) continue;
    for (let j = lo; j <= hi; j++) {
      const dist = Math.abs(j - idx);
      if (dist < 2 || dist > 7 || !set.includes(mod(j, 7))) continue;
      if (dist === 7 && ![0, 4].includes(mod(idx, 7))) continue;
      add(j, dist > 4 ? 0.9 : 2.2);
    }
  }
  return [...out.entries()];
}

function weightedPick(pairs) {
  let r = Math.random() * pairs.reduce((a, p) => a + p[1], 0);
  for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; }
  return pairs[pairs.length - 1][0];
}

/** Generate n scale-degree indices for a unit; ends on do (approached by a legal move). */
export function degreePath(n, unit, { endOnDo = true, endOn = null } = {}) {
  const [lo, hi] = unit.range;
  const tonics = [-7, 0, 7].filter((t) => t >= lo && t <= hi);
  const starts = [0, 2, 4, 7, -3].filter((t) => t >= lo && t <= hi && (t === 0 || unit.chords.length || Math.abs(t) <= 2));
  const goals = endOn ? endOn.filter((t) => t >= lo && t <= hi) : tonics;
  for (let attempt = 0; attempt < 200; attempt++) {
    const path = [Math.random() < 0.5 ? 0 : pick(starts)];
    let lastLeap = 0;
    while (path.length < n - (endOnDo || endOn ? 1 : 0)) {
      const cur = path[path.length - 1];
      const opts = moves(cur, unit).map(([j, w]) => {
        const leap = j - cur;
        let ww = w;
        if (Math.abs(lastLeap) >= 2 && Math.abs(leap) >= 2 && Math.sign(leap) === Math.sign(lastLeap)) ww *= 0.25;
        if (Math.abs(lastLeap) >= 2 && Math.abs(leap) === 1 && Math.sign(leap) !== Math.sign(lastLeap)) ww *= 2;
        if (j === cur && path.length > 1 && path[path.length - 2] === cur) ww = 0;
        return [j, ww];
      }).filter((p) => p[1] > 0);
      const nx = weightedPick(opts);
      lastLeap = nx - cur;
      path.push(nx);
    }
    if (!(endOnDo || endOn)) return path;
    if (n === 1) return [goals[0]];
    const cur = path[path.length - 1];
    const legal = moves(cur, unit).map(([j]) => j).filter((j) => goals.includes(j) && j !== cur);
    if (!legal.length) continue;
    // prefer stepwise arrival (re–do, ti–do)
    const step = legal.filter((j) => Math.abs(j - cur) === 1);
    path.push(step.length && Math.random() < 0.8 ? step[0] : pick(legal));
    return path;
  }
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? 0 : Math.min(hi, i % 3)));
}

/** Chromatic alterations for a degree path (minor leading tone, chromatic neighbours). */
export function alterations(path, key, unit) {
  const alts = path.map(() => 0);
  const minor = key.mode === 'minor';
  for (let i = 0; i < path.length; i++) {
    const d = mod(path[i], 7), next = path[i + 1];
    if (minor && d === 6 && next !== path[i] - 1) alts[i] = 1; // si (raised leading tone)
  }
  for (let i = 0; i < path.length - 1; i++) {
    const d = mod(path[i], 7), next = path[i + 1];
    if (minor && d === 5 && next === path[i] + 1 && alts[i + 1] === 1) alts[i] = 1; // melodic minor ascent
  }
  if (unit.chromatic && key.mode === 'major') {
    for (let i = 1; i < path.length - 1; i++) {
      const d = mod(path[i], 7), next = path[i + 1];
      if (d === 3 && next === path[i] + 1 && Math.random() < 0.5) alts[i] = 1; // fi → sol
      else if (d === 4 && next === path[i] + 1 && Math.random() < 0.35) alts[i] = 1; // si → la
      else if (d === 0 && next === path[i] + 1 && Math.random() < 0.3) alts[i] = 1; // di → re
      else if (d === 6 && next === path[i] - 1 && Math.random() < 0.5) alts[i] = -1; // te → la
    }
  }
  return alts;
}

export function pitchesFor(path, alts, key, tonicMidi) {
  return path.map((idx, i) => {
    const midi = degreeMidi(key, tonicMidi, idx, alts[i]);
    const sp = spellDegree(key, idx, alts[i]);
    return { ...spelledNote(midi, sp.letter, sp.acc), idx, alt: alts[i], semis: mod(midi - tonicMidi, 12) };
  });
}

/** Build a rhythmic melody for a unit: measures of events with pitches. */
export function buildMelody(unit, key, tonicMidi, meter, nMeasures, pathOpts = {}) {
  const m = METERS[meter];
  const level = m.compound ? unit.compound : unit.simple;
  const body = generateRhythm(meter, level, Math.max(1, nMeasures - 1), { restWeight: 0.15 });
  const finalTicks = m.beats * 12;
  const rhythm = nMeasures > 1 ? [...body, [{ d: [finalTicks] }]] : body;
  const events = [];
  rhythm.forEach((bar, mi) => {
    let t = 0;
    bar.forEach((cell) => cell.d.forEach((d) => {
      const ticks = Math.abs(d);
      const tuplet = !m.compound && (ticks === 4 || ticks === 8);
      events.push({ mi, start: t, ticks, rest: d < 0, tuplet });
      t += ticks;
    }));
  });
  const noteEvents = events.filter((e) => !e.rest);
  const path = degreePath(noteEvents.length, unit, pathOpts);
  const notes = pitchesFor(path, alterations(path, key, unit), key, tonicMidi);
  noteEvents.forEach((e, i) => Object.assign(e, notes[i]));
  const measures = rhythm.map((_, mi) => events.filter((e) => e.mi === mi));
  return { measures, notes: noteEvents, meter, compound: m.compound };
}

/** Describe skips in a melody for the "scan for patterns" step. */
export function describeLeaps(notes, label) {
  const out = [];
  for (let i = 0; i < notes.length - 1; i++) {
    const a = notes[i], b = notes[i + 1];
    if (Math.abs(b.idx - a.idx) < 2) continue;
    const kind = Object.keys(CHORD).find((c) => CHORD[c].includes(mod(a.idx, 7)) && CHORD[c].includes(mod(b.idx, 7)));
    out.push(`m. ${a.mi + 1}: ${label(a)} ${b.idx > a.idx ? '↗' : '↘'} ${label(b)}${kind ? ` (${CHORD_NAME[kind]})` : ''}`);
  }
  return out;
}
