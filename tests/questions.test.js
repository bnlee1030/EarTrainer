// Generates many questions for each exercise and checks that they can be answered, and that the right answer is accepted.
import './browser-stubs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORDS, KEY_NAMES, MODES, makeKey, keySignature, mod, parseChord, pick, spellInKey, tonicNear, voiceSequence } from '../js/theory.js';
import { METERS, generateRhythm } from '../js/rhythm.js';
import { TUNES, prepareTune } from '../js/tunes.js';
import { invert, midiOf, nameOf, chordNotes } from '../js/spell.js';
import { compareRhythmic } from '../js/entry.js';
import { Reattack } from '../js/pitch.js';
import { build } from '../js/exercises/voicing.js';
import { invertIv, voicing } from '../js/exercises/chords.js';
import { generateProgression } from '../js/exercises/harmony.js';
import harmony from '../js/exercises/harmony.js';
import { modeMelody } from '../js/exercises/form.js';
import { rhythmicMelody } from '../js/exercises/dictation.js';
import { closesHome, judge, openingOf, segmentsOf, suggest } from '../js/exercises/harmonize.js';
import { sessionKey } from '../js/exercises/common.js';

const times = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };

test('close voicings span an octave at most, open ones more, with the right notes', () => {
  for (const type of ['maj', 'min', 'maj7', 'dom7', 'min7', 'm7b5']) CHORDS[type].iv.forEach((_, topIdx) => {
    for (const open of [false, true]) {
      const [bass, ...up] = build(type, 60, { bassIdx: 0, topIdx, open }), what = `${type}, member ${topIdx} on top, ${open ? 'open' : 'close'}`;
      assert.equal(up.at(-1) - up[0] > 12, open, `${what}: ${up}`);
      assert.deepEqual([...new Set(up.map((m) => mod(m, 12)))].sort((a, b) => a - b), CHORDS[type].iv, what);
      assert.ok(up[0] > bass && up.length === CHORDS[type].iv.length, what);
    }
  });
});

test('the k-th inversion has member k in the bass', () => {
  for (const [id, { iv }] of Object.entries(CHORDS)) if (iv.length <= 4) iv.forEach((x, k) => {
    assert.equal(mod(Math.min(...voicing(id, 60, k)), 12), mod(x, 12), `${id}, inversion ${k}`);
    const root = { letter: 0, oct: 4, acc: 0 }, notes = chordNotes(root, id), inv = invert(notes, k), low = inv.reduce((a, b) => (midiOf(b) < midiOf(a) ? b : a));
    assert.equal(nameOf(low), nameOf(notes[k]), `${id}, inversion ${k}`);
    assert.equal(inv[0], low);
    assert.deepEqual(inv.map((n) => midiOf(n) - 60), invertIv(iv, k), `${id}, inversion ${k}`);
  });
});

test('a progression uses only the chords that can be chosen', () => {
  const all = Object.fromEntries(harmony.settings.filter((f) => /^pool/.test(f.key)).map((f) => [f.key === 'poolMajor' ? 'major' : 'minor', f.options.map(([v]) => v)]));
  for (const mode of ['major', 'minor']) times(3000, () => {
    const pool = all[mode].slice().sort(() => Math.random() - 0.5).slice(0, 3 + Math.floor(Math.random() * 5)), len = 3 + Math.floor(Math.random() * 6);
    const seq = generateProgression(mode, pool, len);
    assert.equal(seq.length, len);
    assert.ok(seq.every((id) => pool.includes(id) && parseChord(mode, id)), `${seq} from ${pool}`);
  });
  assert.equal(generateProgression('major', ['I', 'IV', 'V'], 5)[0], 'I');
  voiceSequence(generateProgression('major', ['IV', 'V', 'vi'], 5).map((id) => ({ key: makeKey('C'), id })));
});

test('every tune can be harmonized without a clash, and the suggestion is right', () => {
  const all = { major: ['I', 'ii', 'iii', 'IV', 'V', 'V7', 'vi'] };
  for (const t of TUNES.filter((x) => x.mode === 'major')) for (const perBar of [1, 2]) for (const pool of [all.major, ['I', 'IV', 'V']]) {
    const tune = openingOf(prepareTune(t, null, 67)), segs = segmentsOf(tune, perBar), notes = segs.map((x) => x.notes), what = `${t.title}, ${perBar} a bar`;
    const home = closesHome(tune.key, notes.at(-1));
    const best = notes.map((_, i) => pool.find((c) => (i < notes.length - 1 || !home || c === 'I') && judge(tune.key, notes, notes.map((__, j) => (i === j ? c : 'I')), pool)[i] !== 'clash'));
    assert.ok(best.every(Boolean), `${what}: ${best}`);
    assert.ok(segs.every((x) => x.anchor && x.anchor.start < x.offset + x.ticks && x.anchor.start + x.anchor.ticks > x.offset), `${what}: a chord has no place on the staff`);
    const s = suggest(tune.key, notes, pool);
    if (home) assert.equal(s.at(-1), 'I', what);
    assert.notEqual(judge(tune.key, notes, s, pool).at(-1), 'clash', `${what}: ${s}`);
  }
});

test('a mode melody rules out every other mode on offer', () => {
  const modes = ['major', 'minor', 'dorian', 'mixolydian', 'lydian', 'phrygian'];
  for (const mode of modes) times(150, () => {
    const key = makeKey(pick(KEY_NAMES.major), mode), r = modeMelody(key, tonicNear(key, 64), pick(['3/4', '4/4']), modes);
    const used = r.events.filter((e) => e.midi != null).map((e) => mod(e.midi - key.tonicPc, 12));
    assert.ok(used.every((x) => key.scale.includes(x)), `${mode}: ${used}`);
    for (const m of modes) if (m !== mode) assert.ok(used.some((x) => !MODES[m].scale.includes(x)), `${mode} could be ${m}: ${used}`);
  });
});

test('dictated triplets are marked as triplets and fill whole beats', () => {
  const key = makeKey('C');
  times(200, () => {
    const { events } = rhythmicMelody(key, 60, '4/4', 6, 3, {});
    let t = 0;
    for (const e of events) {
      assert.equal(!!e.tuplet, e.ticks === 4 || e.ticks === 8);
      if (e.tuplet) assert.ok((t % 12) + e.ticks <= 12 && t % 4 === 0);
      t += e.ticks;
    }
  });
  times(50, () => assert.ok(rhythmicMelody(key, 60, '6/8', 3, 3, {}).events.every((e) => !e.tuplet)));
});

test('dictation: extra notes are wrong, and rests may be written in any values', () => {
  const N = (midi, ticks) => ({ midi, ticks }), target = [N(60, 12), N(null, 12), N(null, 12), N(62, 12)];
  const all = (a) => { const r = compareRhythmic(target, a); return r.right === r.notes && !r.extra; };
  assert.ok(all(target));
  assert.ok(all([N(60, 12), N(null, 24), N(62, 12)]));
  assert.ok(!all([N(60, 12), N(64, 12), N(null, 12), N(62, 12)]));
  assert.ok(!all([N(60, 12), N(null, 6), N(64, 18), N(62, 12)]));
  assert.ok(!all([N(60, 24), N(null, 12), N(62, 12)]));
  assert.deepEqual(compareRhythmic(target, [N(60, 12), N(null, 24), N(62, 12)]).colors, [null, null, null, null].slice(0, 3));
});

test('every key a study can choose has a signature that can be written', () => {
  for (const mode of Object.keys(MODES)) for (const name of new Set([...KEY_NAMES.major, ...KEY_NAMES.minor])) {
    const key = makeKey(name, mode);
    assert.ok(keySignature(key).count <= 7, key.label);
    assert.equal(key.tonicPc, makeKey(name).tonicPc);
  }
  assert.equal(makeKey('D♭', 'minor').label, 'C♯ minor');
  assert.equal(makeKey('A♭', 'minor').label, 'A♭ minor');
});

test('chromatic notes in the modes take their usual spelling', () => {
  const at = (name, mode, midi) => spellInKey(makeKey(name, mode), midi).name;
  assert.equal(at('D', 'dorian', 61), 'C♯4');
  assert.equal(at('G', 'dorian', 66), 'F♯4');
  assert.equal(at('E', 'phrygian', 66), 'F♯4');
  assert.equal(at('G', 'mixolydian', 66), 'F♯4');
  assert.equal(at('F', 'lydian', 70), 'B♭4');
});

test('a fixed key with both modes gives both', () => {
  const session = { data: {}, count: 0 }, seen = new Set();
  times(60, (i) => { session.count = i; seen.add(sessionKey({ mode: 'mixed', keyChoice: 'C' }, session).key.mode); });
  assert.deepEqual([...seen].sort(), ['major', 'minor']);
});

test('one held note does not count twice, even for an octave leap', () => {
  const r = new Reattack();
  r.after(60, 72, true, 60);
  assert.ok(r.blocks(60.1, true)); assert.ok(r.blocks(59.9, true));
  assert.ok(!r.blocks(72, true), 'singing the octave is a new note');
  r.after(60, 60, true, 60); assert.ok(r.blocks(60, true)); assert.ok(!r.blocks(null, false)); assert.ok(!r.blocks(60, true));
  r.after(60, 72, false, 60); assert.ok(!r.blocks(60, false));
  r.after(60, 62, true, 60); assert.ok(!r.blocks(62, true));
});

test('rhythms fill their bars', () => {
  for (const meter of Object.keys(METERS)) for (let level = 1; level <= 6; level++) for (const bar of generateRhythm(meter, level, 8)) assert.equal(bar.flatMap((c) => c.d).reduce((a, d) => a + Math.abs(d), 0), METERS[meter].beats * 12);
});
