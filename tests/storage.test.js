import { clearStore } from './browser-stubs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as st from '../js/storage.js';
import { buildPlan, FOUNDATIONS } from '../js/today.js';
import { passed } from '../js/levels.js';

const DAY = 864e5, T0 = Date.UTC(2026, 0, 10);
const reset = () => { clearStore(); st.importAll({ 'eartrainer.srs': '{}', 'eartrainer.stats': '{"ex":{},"days":{}}' }); st.setActiveLevel(null); };
test.beforeEach(reset);

test('the practice day is the local calendar day', () => {
  assert.equal(st.dayKey(new Date(2026, 11, 21, 23, 59)), '2026-12-21');
  assert.equal(st.dayKey(new Date(2026, 11, 22, 0, 1)), '2026-12-22');
});

test('a missed card comes back within the session, a known one after growing intervals', () => {
  assert.equal(st.srsAnswer('a', false, T0).due, T0 + 6e5);
  let now = T0;
  for (const days of st.BOX_DAYS.slice(1)) { const c = st.srsAnswer('a', true, now); assert.equal(c.due, now + days * DAY); now = c.due; }
  assert.equal(st.srsAnswer('a', true, now).b, st.BOX_DAYS.length - 1);
  assert.equal(st.srsAnswer('a', false, now).b, 0);
});

test('the next card is the longest overdue, then an unseen one, and never the last one shown', () => {
  st.srsAnswer('a', false, T0); st.srsAnswer('b', false, T0 + 1000);
  assert.equal(st.srsNext(['a', 'b', 'c'], null, T0 + DAY), 'a');
  assert.equal(st.srsNext(['a', 'b', 'c'], 'a', T0 + DAY), 'b');
  assert.equal(st.srsNext(['a', 'b', 'c'], null, T0 + 2000), 'c');
  assert.deepEqual(st.srsDue(['a', 'b', 'c'], T0 + 6e5), ['a']);
});

test('a level is passed after a full window at the pass mark, and stays passed', () => {
  st.setActiveLevel('intervals', 0);
  for (let i = 0; i < st.LEVEL_WINDOW; i++) { assert.equal(st.levelStatus('intervals', 0).passed, false); st.record('intervals', 'x', i !== 3); }
  assert.equal(st.levelStatus('intervals', 0).passed, true);
  for (let i = 0; i < 20; i++) st.record('intervals', 'x', false);
  assert.equal(st.levelStatus('intervals', 0).passed, true);
  assert.equal(st.levelStatus('intervals', 1).n, 0);
});

test('confusions list what was answered instead', () => {
  st.record('intervals', 'P4', false, 'P5'); st.record('intervals', 'P4', false, 'P5'); st.record('intervals', 'M3', false, 'm3'); st.record('intervals', 'M3', true);
  assert.deepEqual(st.confusions('intervals'), [{ asked: 'P4', given: 'P5', n: 2 }]);
});

test('a damaged or foreign backup is refused and changes nothing', () => {
  st.record('intervals', 'P4', true);
  const before = JSON.stringify(st.exportAll());
  for (const bad of [null, {}, { other: '1' }, { 'eartrainer.stats': '{oops', 'eartrainer.srs': '{}' }]) assert.throws(() => st.importAll(bad));
  assert.equal(JSON.stringify(st.exportAll()), before);
  st.resetStats(); st.importAll(JSON.parse(before));
  assert.equal(st.getStats().ex.intervals.n, 1);
});

test('the daily plan starts with the foundations, then follows weak spots', () => {
  const ids = () => buildPlan().steps.filter((s) => s.kind === 'ex').map((s) => s.id);
  assert.deepEqual(ids(), FOUNDATIONS);
  const pass = (id) => { st.setActiveLevel(id, 0); for (let i = 0; i < 20; i++) st.record(id, 'x', true); st.setActiveLevel(null); };
  pass('degrees'); assert.ok(passed('degrees', 0)); assert.deepEqual(ids(), FOUNDATIONS.slice(1));
  pass('intervals'); pass('rhythmdict'); assert.deepEqual(ids(), ['progressive', 'rhythmtap']);
  for (let i = 0; i < 12; i++) st.record('scales', 'x', i % 2 === 0);
  assert.deepEqual(ids(), ['scales', 'progressive', 'rhythmtap']);
});
