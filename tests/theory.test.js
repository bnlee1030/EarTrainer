import './browser-stubs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CHORDS, SCALES, KEY_NAMES, makeKey, parseName } from '../js/theory.js';
import { above as spellAbove, nameOf as spellName, midiOf as spellMidi, scaleNotes, chordNotes, intervalBetween, SPELLED_INTERVALS, diatonicChords, numeralOf, secondaryOf, matrixOf } from '../js/spell.js';
import drill, { TASKS, make as makeDrill } from '../js/exercises/drill.js';
import * as why from '../js/explain.js';
import notenames from '../js/exercises/notenames.js';
import pitchdiff from '../js/exercises/pitchdiff.js';
import earplay, { transpose } from '../js/exercises/earplay.js';
import harmonize from '../js/exercises/harmonize.js';
import themesEx from '../js/exercises/themes.js';
import singing from '../js/exercises/singing.js';
import intonation from '../js/exercises/intonation.js';
import { SAMPLED, sampledFor } from '../js/instruments.js';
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

test('spelled intervals, scales and chords', () => {
  const n = (name, oct = 4) => ({ ...parseName(name), oct }), names = (l) => l.map(spellName).join(' ');
  assert.equal(spellName(spellAbove(n('F♯'), 4, 7)), 'C♯'); assert.equal(spellName(spellAbove(n('C'), -2, -3)), 'A');
  assert.equal(names(scaleNotes(n('E♭'), 'major')), 'E♭ F G A♭ B♭ C D E♭');
  assert.equal(names(scaleNotes(n('C'), 'altered')), 'C D♭ E♭ F♭ G♭ A♭ B♭ C');
  assert.equal(names(chordNotes(n('C'), 'dim7')), 'C E♭ G♭ B𝄫'); assert.equal(names(chordNotes(n('G'), 'dom13')), 'G B F A E');
  for (const l of 'CDEFGAB') for (const a of ['♭', '', '♯']) {
    const r = n(l + a);
    for (const k of Object.keys(SCALES)) { const s = scaleNotes(r, k); assert.deepEqual(s.map((x) => spellMidi(x) - spellMidi(r)), [...SCALES[k].iv, 12], k); }
    for (const k of Object.keys(CHORDS)) assert.deepEqual(chordNotes(r, k).map((x) => spellMidi(x) - spellMidi(r)), CHORDS[k].iv, k);
    for (const [name, st, se] of SPELLED_INTERVALS) if (st < 7) assert.equal(intervalBetween(r, spellAbove(r, st, se)), name);
  }
});
test('analysis: numerals of the chords of a key, and outside it', () => {
  const C = makeKey('C'), a = makeKey('A', 'minor'), n = (x) => ({ ...parseName(x), oct: 4 });
  assert.equal(diatonicChords(C).map((c) => c.numeral).join(' '), 'I ii iii IV V vi vii°');
  assert.equal(diatonicChords(C, 4).map((c) => c.numeral).join(' '), 'Iᵐᵃʲ⁷ ii⁷ iii⁷ IVᵐᵃʲ⁷ V⁷ vi⁷ viiø⁷');
  assert.equal(diatonicChords(a).map((c) => c.numeral).join(' '), 'i ii° III iv V VI vii°');
  assert.equal(numeralOf(C, n('G'), 'dom7', 1), 'V⁶₅'); assert.equal(numeralOf(C, n('A♭'), 'maj'), '♭VI'); assert.equal(numeralOf(C, n('B'), 'm7b5', 2), 'viiø⁴₃');
  assert.equal(secondaryOf(C, n('D'), 'dom7'), 'V⁷/V'); assert.equal(secondaryOf(C, n('G'), 'dom7'), null); assert.equal(secondaryOf(C, n('C'), 'dom7'), 'V⁷/IV'); assert.equal(secondaryOf(C, n('F'), 'maj'), null);
});
test('twelve-tone matrix: rows and columns are the forms of the row', () => {
  const row = [4, 5, 7, 1, 6, 3, 8, 2, 11, 0, 9, 10], m = matrixOf(row);
  m.forEach((r) => { assert.deepEqual(r, rowForm(row, 'P', r[0])); assert.equal(new Set(r).size, 12); });
  row.forEach((n, j) => assert.deepEqual(m.map((r) => r[j]), rowForm(row, 'I', n)));
});
test('every drill asks answerable questions', () => {
  for (const { id } of TASKS) for (const over of [{}, { accidentals: true, ledger: 3, keyMode: 'both', clefs: ['alto', 'tenor'], inversions: true, chords: Object.keys(CHORDS), scales: Object.keys(SCALES), intervals: SPELLED_INTERVALS.map((x) => x[0]) }]) for (let i = 0; i < 150; i++) {
    const g = makeDrill({ ...drill.defaults, ...over, task: id });
    assert.ok(g.prompt && g.text && g.item.startsWith(id + ':') && !/undefined|NaN/.test(g.prompt + g.text + g.item + (g.why || '')), id);
    if (g.choices) g.parts.forEach((p, k) => assert.equal(g.choices(k).filter((c) => c.value === p).length, 1, `${id} ${p}`));
    else if (g.build && g.build.key == null) assert.ok(g.build.ok(g.build.solution), id);
    else assert.ok(g.press != null || Math.abs(g.build.key) <= 7);
  }
});
test('every instrument sample exists, and notes out of reach go to the piano', () => {
  for (const [k, v] of Object.entries(SAMPLED)) { assert.ok(v.notes.every((n, i) => !i || n.midi > v.notes[i - 1].midi), k); for (const n of v.notes) assert.ok(existsSync(new URL(`../audio/${n.id}.mp3`, import.meta.url)), n.id); }
  assert.equal(sampledFor('flute', 45), 'piano'); assert.equal(sampledFor('flute', 72), 'flute');
});

test('every wrong answer is explained, without naming the right one', () => {
  const bad = /undefined|NaN|null|Compared with [^,]*, \./, ok = (t, id) => { assert.ok(t.length > 15 && t.length < 230 && !bad.test(t), `${id}: ${t}`); return t; };
  const pairs = (list, fn) => list.forEach((a) => list.forEach((b) => a !== b && fn(a, b)));
  for (const mode of ['major', 'minor']) {
    pairs([...Array(12).keys()], (a, b) => ok(why.degree(a, b, mode), 'degree'));
    const ids = mode === 'major' ? ['I', 'I6', 'ii6', 'IV', 'I64', 'V', 'V7', 'V65', 'V42', 'vi', 'vii°6', 'V7/V', '♭VI'] : ['i', 'i6', 'ii°6', 'iv', 'i64', 'V', 'V7', 'VI', 'vii°7'];
    pairs(ids, (a, b) => ok(why.numeral(mode, a, b), 'numeral'));
  }
  pairs([...Array(24).keys()].map((x) => x + 1), (a, b) => ok(why.interval(a, b), 'interval'));
  pairs(Object.keys(CHORDS), (a, b) => ok(why.chord(a, b), `${a}/${b}`)); pairs(Object.keys(SCALES), (a, b) => ok(why.scale(a, b), `${a}/${b}`));
  assert.equal(why.chord('maj', 'min'), 'Compared with major, the 3rd is a half step lower.');
  assert.equal(why.scale('natMinor', 'harmMinor'), 'Compared with Natural minor (Aeolian), this scale has 7 and not ♭7.');
  pairs(['PAC', 'IAC', 'HC', 'PC', 'DC'], (a, b) => ok(why.cadence('Half', a, b), 'cadence')); pairs(['none', 'V', 'IV', 'vi'], (a, b) => ok(why.modulation(a, b), 'modulation'));
  pairs(['AABA', 'AABB', 'ABAB', 'ABAC', 'AAAB'], (a, b) => ok(why.phrases(a, b), 'form')); assert.match(why.phrases('AABA', 'AABB'), /phrase 4.*repeats phrase 1|phrase 4: in AABA it repeats phrase 2/);
  pairs(['2/4', '3/4', '4/4', '6/8'], (a, b) => ok(why.meter(a, b), 'meter')); pairs(['♭9', '9', '♯9', '♯11', '♭13', '13'], (a, b) => ok(why.tension(a, b), 'tension'));
  for (const { id } of TASKS) for (let i = 0; i < 80; i++) {
    const g = makeDrill({ ...drill.defaults, accidentals: true, task: id });
    if (g.choices) g.parts.forEach((p, k) => g.choices(k).forEach((c) => c.value !== p && ok(g.explain(c.value, k), id)));
    else if (g.press != null) [1, 5, 11].forEach((d) => ok(g.explain((g.press + d) % 12, 0), id));
    else if (g.build.key == null) ok(g.build.hint(g.build.solution.map((n) => ({ ...n, acc: n.acc + 1 }))), id);
  }
});
test('levels only use settings that their exercise has', () => {
  const all = { drill, notenames, pitchdiff, earplay, transpose, harmonize, themes: themesEx, singing, intonation };
  for (const [id, ex] of Object.entries(all)) for (const [name, patch] of LEVELS[id]) for (const [k, v] of Object.entries(patch)) {
    assert.ok(k in ex.defaults, `${id}, ${name}: ${k}`);
    const f = ex.settings.find((x) => x.key === k), s = { ...ex.defaults, ...patch };
    if (f && ['seg', 'select', 'multi'].includes(f.type)) { const o = (typeof f.options === 'function' ? f.options(s) : f.options).map((x) => x[0]); [].concat(v).forEach((x) => assert.ok(o.includes(x), `${id}, ${name}: ${k} ${x}`)); }
    if (f?.type === 'number') assert.ok(v >= f.min && v <= f.max, `${id} ${k}`);
  }
});
