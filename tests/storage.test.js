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

test('cards answered again before they are due stay where they are', () => {
  const first = st.srsAnswer('a', true, T0);
  for (let i = 1; i < 7; i++) assert.deepEqual(st.srsAnswer('a', true, T0 + i * 1000), first);
  assert.equal(st.srsAnswer('a', true, T0 + DAY).b, 2);
  assert.equal(st.srsAnswer('a', false, T0 + DAY + 1).b, 0);
});

test('answers saved by another tab are kept', () => {
  st.record('intervals', 'P4', true);
  const other = JSON.parse(localStorage.getItem('eartrainer.stats'));
  other.ex.intervals.n = 5; other.ex.scales = { n: 1, c: 1, items: {}, recent: [1] };
  localStorage.setItem('eartrainer.stats', JSON.stringify(other));
  st.record('intervals', 'P4', true);
  assert.equal(st.getStats().ex.intervals.n, 6);
  assert.equal(st.getStats().ex.scales.n, 1);
});

test('when storage is full, answers are still counted while the app is open', () => {
  const set = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('full'); };
  try { st.record('intervals', 'P4', true); st.record('intervals', 'P4', true); assert.equal(st.getStats().ex.intervals.n, 2); } finally { localStorage.setItem = set; }
  st.record('intervals', 'P4', true);
  assert.equal(JSON.parse(localStorage.getItem('eartrainer.stats')).ex.intervals.n, 3);
});

test('erasing all progress leaves only settings and notes', () => {
  st.record('intervals', 'P4', true); st.markRead('h1'); st.saveExam('x', 90); st.srsAnswer('a', true); st.saveToday({ d: 1 }); st.saveNote('h1', 'mine'); st.saveSettings({ volume: 0.5 });
  st.resetStats();
  assert.deepEqual(st.getStats(), { ex: {}, days: {} });
  assert.deepEqual(st.getProgress(), { read: {}, exams: {} });
  assert.deepEqual(st.getSrs(), {});
  assert.equal(st.getToday(), null);
  assert.equal(st.getNote('h1'), 'mine');
  assert.equal(st.getSettings().volume, 0.5);
});
