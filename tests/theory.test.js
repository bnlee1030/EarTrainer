import './browser-stubs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORDS, KEY_NAMES, makeKey } from '../js/theory.js';
import { inversionIssue } from '../js/exercises/chords.js';
import { primeForm, rowForm, GEN } from '../js/exercises/written.js';
import { CANTI, checkCounterpoint, solve } from '../js/exercises/counterpoint.js';
import { LEVELS } from '../js/levels.js';
import { THEMES } from '../js/themes.js';
import { parseExample } from '../js/lesson.js';
import { METERS } from '../js/rhythm.js';
import { STYLES, EXCERPTS } from '../js/styles.js';
import { readExcerpt } from '../js/exercises/style.js';
import { make, judge, stepFor, figures, parallels, PROGRESSIONS } from '../js/exercises/keyharmony.js';
import { CLEFS, INSTRUMENTS, GEN as READ, nameOf, midiOf } from '../js/exercises/reading.js';
import { above } from '../js/exercises/written.js';
import { decode } from '../js/midi.js';

test('inversions that cannot be told apart by ear are recognised', () => {
  const all = Object.keys(CHORDS);
  assert.equal(inversionIssue('aug', all), 'symmetric');
  assert.equal(inversionIssue('dim7', all), 'symmetric');
  assert.equal(inversionIssue('sus2', ['sus2', 'sus4']), 'twin');
  assert.ok(!inversionIssue('sus2', ['sus2', 'maj']));
  assert.ok(!inversionIssue('maj', all));
});

test('prime forms', () => {
  for (const [pcs, want] of [[[7, 11, 1], [0, 2, 6]], [[0, 4, 7], [0, 3, 7]], [[0, 4, 5], [0, 1, 5]], [[11, 8, 7], [0, 1, 4]], [[0, 4, 8], [0, 4, 8]], [[0, 2, 4, 5, 7, 9, 11], [0, 1, 3, 5, 6, 8, 10]]]) assert.deepEqual(primeForm(pcs), want);
});

test('row forms', () => {
  const op25 = [4, 5, 7, 1, 6, 3, 8, 2, 11, 0, 9, 10];
  assert.deepEqual(rowForm(op25, 'P', 0), [0, 1, 3, 9, 2, 11, 4, 10, 7, 8, 5, 6]);
  assert.deepEqual(rowForm(op25, 'I', 0), [0, 11, 9, 3, 10, 1, 8, 2, 5, 4, 7, 6]);
  assert.deepEqual(rowForm(op25, 'R', 4), op25.slice().reverse());
  for (const f of ['P', 'I', 'R', 'RI']) for (let n = 0; n < 12; n++) assert.equal(new Set(rowForm(op25, f, n)).size, 12);
});

test('written questions always offer a right answer that is not also among the wrong ones', () => {
  for (const [topic, gen] of Object.entries(GEN)) for (let i = 0; i < 300; i++) {
    const q = gen({ adaptive: false });
    assert.ok(q.right != null && q.prompt, topic);
    assert.ok(new Set(q.wrong.filter((w) => w !== q.right)).size >= 3, `${topic}: ${q.prompt}`);
  }
});

const FUX = CANTI[0][2];
test('the counterpoint checker accepts the textbook solution and names the classic faults', () => {
  const good = [69, 69, 67, 69, 71, 72, 72, 71, 74, 73, 74], hard = (cp, o) => checkCounterpoint(FUX, cp, o).filter((e) => !e.style).map((e) => e.rule);
  assert.deepEqual(hard(good), []);
  assert.ok(hard(FUX.map((x) => x + 7)).includes('parallel'));
  assert.ok(hard([69, 70, ...good.slice(2)]).includes('dissonance'));
  assert.ok(hard([...good.slice(0, 9), 72, 74]).includes('cadence'));
});
test('every cantus has a model answer in both species, above and below', () => {
  for (const c of CANTI) for (const species of [1, 2]) for (const place of ['above', 'below']) {
    const line = solve(c, { species, place });
    assert.ok(line, `${c[0]} ${c[1]} species ${species} ${place}`);
    assert.deepEqual(checkCounterpoint(c[2], line, { species, place }).filter((e) => !e.style), []);
  }
});

test('levels are distinct', () => {
  for (const [id, ls] of Object.entries(LEVELS)) { assert.ok(ls.length > 1, id); assert.equal(new Set(ls.map((l) => JSON.stringify(l[1]))).size, ls.length, id); }
});

test('themes parse and fill their bars', () => {
  for (const [who, work, , o, n] of THEMES) {
    assert.ok(!o.key || o.key === 'G♭' || KEY_NAMES.major.includes(o.key), `${work}: key ${o.key}`);
    const ms = parseExample(n, { key: o.key ? makeKey(o.key) : null, meter: o.meter });
    if (!o.meter) continue;
    const full = METERS[o.meter].beats * 12;
    ms.forEach((m, i) => { const t = m.reduce((a, e) => a + e.ticks, 0); assert.ok(t === full || (t < full && (i === 0 || i === ms.length - 1)), `${who}, ${work}, bar ${i + 1}: ${t} of ${full}`); });
  }
});

test('the staves of every style excerpt agree and fill their bars', () => {
  for (const id of Object.keys(STYLES)) assert.ok(EXCERPTS.filter((e) => e[0] === id).length >= 3, id);
  EXCERPTS.forEach((e, k) => {
    const x = readExcerpt(e), sum = (ms) => ms.map((m) => m.reduce((a, v) => a + v.ticks, 0)), up = sum(x.measures), at = `${e[0]} ${k}`;
    if (x.lower) assert.deepEqual(sum(x.lower), up, at);
    if (x.o.meter) up.forEach((t, i) => assert.ok(t === METERS[x.o.meter].beats * 12 || ((i === 0 || i === up.length - 1) && t < METERS[x.o.meter].beats * 12), `${at} bar ${i + 1}: ${t}`));
  });
});

test('keyboard harmony: every question can be answered, and mistakes are named', () => {
  for (const { [1]: patch } of LEVELS.keyharmony) for (let i = 0; i < 200; i++) {
    const q = make({ mode: 'mixed', keys: 'easy', ...patch });
    for (const st of q.steps) {
      const chord = [36 + st.bass, ...st.need.map((p) => 60 + p), ...(st.top != null ? [72 + st.top] : [])];
      assert.equal(judge(st, chord), null, `${q.prompt}: ${st.label}`);
      assert.ok(judge(st, [36 + ((st.bass + 1) % 12), ...chord.slice(1)]));
    }
  }
  const c = makeKey('C');
  assert.match(judge(stepFor(c, 'V6'), [43, 59, 62]), /bass should be B/);
  assert.match(judge(stepFor(c, 'I'), [48, 55, 60]), /missing/);
  assert.equal(judge(stepFor(c, 'V7'), [43, 53, 59]), null, 'the fifth of a seventh chord is optional');
  assert.deepEqual(stepFor(makeKey('C', 'minor'), '♭II6').names, ['D♭', 'F', 'A♭']);
});

test('figured-bass figures', () => {
  const fig = (k, m, id) => figures(makeKey(k, m), id).join('/');
  for (const [k, m, id, want] of [['C', 'major', 'I', ''], ['C', 'major', 'I6', '6'], ['C', 'major', 'V65', '6/5'], ['A', 'minor', 'V', '♯'], ['C', 'minor', 'V7', '7/♮'], ['A', 'minor', 'V42', '♯4/2'], ['C', 'minor', '♭II6', '♭6']]) assert.equal(fig(k, m, id), want, `${k} ${m} ${id}`);
  for (const bank of Object.values(PROGRESSIONS)) for (const [m, list] of Object.entries(bank)) for (const id of list.join(' ').split(' ')) assert.ok(figures(makeKey('G', m), id).length <= 2, id);
});

test('parallel fifths and octaves are found, and good voice leading is not blamed', () => {
  assert.deepEqual(parallels([[48, 55, 64], [50, 57, 65]]).map((p) => p.kind), ['fifths']);
  assert.deepEqual(parallels([[48, 60, 64, 67], [53, 60, 65, 69]]), []);
  assert.deepEqual(parallels([[48, 60, 64, 67], [48, 60, 64, 67]]), []);
});

test('clefs, transpositions and scores', () => {
  // middle C sits on the middle line of the alto clef and the fourth line of the tenor clef
  assert.equal(CLEFS.alto.lines[0] + 4, 28); assert.equal(CLEFS.tenor.lines[0] + 6, 28);
  const sounds = (name) => { const [, st, se] = INSTRUMENTS.find((x) => x[0] === name), n = above({ letter: 0, oct: 5, acc: 0 }, st, se); return [nameOf(n), midiOf(n)]; };
  assert.deepEqual(sounds('Clarinet in B♭'), ['B♭', 70]); assert.deepEqual(sounds('Horn in F'), ['F', 65]);
  assert.deepEqual(sounds('Alto saxophone (E♭)'), ['E♭', 63]); assert.deepEqual(sounds('Clarinet in E♭'), ['E♭', 75]); assert.deepEqual(sounds('Tenor saxophone (B♭)'), ['B♭', 58]);
  for (const [task, score] of [['clefs'], ['transpose'], ['score', 'quartet'], ['score', 'winds']]) for (let i = 0; i < 300; i++) {
    const g = READ[task]({ clefs: Object.keys(CLEFS), score, adaptive: false }), v = g.choices.map((c) => c.value);
    assert.ok(v.includes(g.right) && new Set(v).size === v.length && v.length >= 4, `${g.prompt}: ${v}`);
  }
});

test('MIDI messages', () => {
  assert.deepEqual(decode([0x90, 60, 80]), { on: true, midi: 60 });
  assert.deepEqual(decode([0x93, 60, 0]), { on: false, midi: 60 });
  assert.deepEqual(decode([0x80, 60, 64]), { on: false, midi: 60 });
  assert.equal(decode([0xb0, 64, 127]), null);
});
