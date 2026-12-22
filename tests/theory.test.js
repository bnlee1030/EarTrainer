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
    assert.ok(!o.key || KEY_NAMES.major.includes(o.key), `${work}: key ${o.key}`);
    const ms = parseExample(n, { key: o.key ? makeKey(o.key) : null, meter: o.meter });
    if (!o.meter) continue;
    const full = METERS[o.meter].beats * 12;
    ms.forEach((m, i) => { const t = m.reduce((a, e) => a + e.ticks, 0); assert.ok(t === full || (t < full && (i === 0 || i === ms.length - 1)), `${who}, ${work}, bar ${i + 1}: ${t} of ${full}`); });
  }
});
