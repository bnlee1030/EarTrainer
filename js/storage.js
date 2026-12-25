// Persistent settings + progress statistics (localStorage).

const PREFIX = 'eartrainer.';
const read = (k, d) => { try { const v = localStorage.getItem(PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const unsaved = new Set(); // what could not be written (storage full or blocked) lives on in memory only
const write = (k, v) => { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); unsaved.delete(k); } catch (e) { unsaved.add(k); } };

export const GLOBAL_DEFAULTS = {
  instrument: 'piano',
  volume: 0.8,
  a4: 440,
  accidentals: 'sharp', // sharp | flat | both
  degreeLabels: 'numbers', // numbers | solfege
  theme: 'auto', // auto | light | dark
  latency: 0, // ms the user hears sound after it is scheduled, beyond what the browser reports
  voiceRange: 'mid', // low | mid | high
  autoAdvance: true,
  sounds: true,
};

let globalCache = null;
export function getSettings() {
  if (!globalCache) globalCache = { ...GLOBAL_DEFAULTS, ...read('settings', {}) };
  return globalCache;
}
export function saveSettings(patch) {
  refresh();
  globalCache = { ...getSettings(), ...patch };
  write('settings', globalCache);
}

export function getExSettings(id, defaults) { return { ...defaults, ...read('ex.' + id, {}) }; }
export const hasExSettings = (id) => read('ex.' + id, null) != null;
export function saveExSettings(id, s) { write('ex.' + id, s); }

// ---------- Stats ----------
let statsCache = null, srsCache = null;
/** Forget the copies in memory: another tab may have saved since. Called before every change, so that no tab overwrites another's work. */
function refresh() {
  if (!unsaved.has('settings')) globalCache = null;
  if (!unsaved.has('stats')) statsCache = null;
  if (!unsaved.has('srs')) srsCache = null;
}
globalThis.addEventListener?.('storage', (e) => { if (e.key == null || e.key.startsWith(PREFIX)) refresh(); });
export function getStats() {
  if (!statsCache) statsCache = read('stats', { ex: {}, days: {} });
  return statsCache;
}
/** Calendar day in the user's own time zone, as YYYY-MM-DD. */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Difficulty levels ----------
// The exercise on screen says which level it is running at; answers are then also filed under that level.
let activeLevel = null; // { exId, level } | null
export function setActiveLevel(exId, level) { activeLevel = level == null ? null : { exId, level }; }
export const LEVEL_WINDOW = 20;
export const LEVEL_PASS = 0.85;
/** {n, acc, passed} for one level of one exercise. */
export function levelStatus(exId, level) {
  const l = getStats().ex[exId]?.levels?.[level];
  if (!l || !l.r.length) return { n: 0, acc: 0, passed: false };
  return { n: l.r.length, acc: l.r.reduce((a, b) => a + b, 0) / l.r.length, passed: !!l.passed };
}

const listeners = new Set();
/** Be told about every recorded answer: fn(exId, item, correct). Returns an unsubscribe function. */
export function onRecord(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Record one answered question. item: key identifying what was asked; given: what was answered instead, if wrong. */
export function record(exId, item, correct, given = null) {
  refresh();
  const s = getStats();
  const e = (s.ex[exId] ||= { n: 0, c: 0, items: {}, recent: [] });
  e.n++; if (correct) e.c++;
  if (item != null) {
    const it = (e.items[item] ||= { n: 0, c: 0, r: [] });
    it.n++; if (correct) it.c++;
    it.r.push(correct ? 1 : 0); if (it.r.length > 20) it.r.shift();
    if (!correct && given != null && given !== item) { const w = (it.w ||= {}); w[given] = (w[given] || 0) + 1; }
  }
  e.recent.push(correct ? 1 : 0); if (e.recent.length > 50) e.recent.shift();
  if (activeLevel && activeLevel.exId === exId) {
    const l = ((e.levels ||= {})[activeLevel.level] ||= { r: [] });
    l.r.push(correct ? 1 : 0); if (l.r.length > LEVEL_WINDOW) l.r.shift();
    if (l.r.length >= LEVEL_WINDOW && l.r.reduce((a, b) => a + b, 0) / l.r.length >= LEVEL_PASS) l.passed = true;
  }
  const d = (s.days[dayKey()] ||= { n: 0, c: 0, ex: {} });
  d.n++; if (correct) d.c++;
  d.ex[exId] = (d.ex[exId] || 0) + 1;
  write('stats', s);
  listeners.forEach((fn) => fn(exId, item, correct));
}

/** Most frequent mix-ups: [{asked, given, n}] sorted by count. */
export function confusions(exId, min = 2) {
  const items = getStats().ex[exId]?.items || {};
  return Object.entries(items).flatMap(([asked, it]) => Object.entries(it.w || {}).map(([given, n]) => ({ asked, given, n })))
    .filter((x) => x.n >= min).sort((a, b) => b.n - a.n);
}

export function itemAccuracy(exId, item) {
  const it = getStats().ex[exId]?.items?.[item];
  if (!it || !it.r.length) return null;
  return it.r.reduce((a, b) => a + b, 0) / it.r.length;
}

/** Pick from items, weighting toward ones you get wrong more (recent window). */
export function adaptivePick(exId, items, keyFn = (x) => String(x), enabled = true) {
  if (!enabled || items.length < 2) return items[Math.floor(Math.random() * items.length)];
  const weights = items.map((x) => {
    const it = getStats().ex[exId]?.items?.[keyFn(x)];
    if (!it || it.r.length < 3) return 1.6;
    const acc = it.r.reduce((a, b) => a + b, 0) / it.r.length;
    return 0.5 + 2.5 * (1 - acc);
  });
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}

export function streakDays() {
  const days = getStats().days;
  let n = 0;
  const d = new Date();
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Forget one exercise's record, or without an id all progress: answers, levels, chapters read, examinations, review cards and today's plan. */
export function resetStats(exId) {
  refresh();
  if (exId) { delete getStats().ex[exId]; write('stats', statsCache); return; }
  statsCache = { ex: {}, days: {} }; srsCache = {};
  write('stats', statsCache); write('srs', srsCache); write('progress', { read: {}, exams: {} }); write('today', null); write('backup', { at: Date.now(), n: 0 });
}

// ---------- Course progress: chapters read, exam results, today's practice ----------
export const getProgress = () => read('progress', { read: {}, exams: {} });
export function markRead(id, on = true) { const p = getProgress(); if (on) p.read[id] = dayKey(); else delete p.read[id]; write('progress', p); }
/** Keep every attempt (date + percentage) so the transcript can show the best one. */
export function saveExam(id, pct) { const p = getProgress(); (p.exams[id] ||= []).push({ d: dayKey(), pct }); write('progress', p); }
export const bestExam = (id) => (getProgress().exams[id] || []).reduce((a, x) => Math.max(a, x.pct), -1);
export const getToday = () => read('today', null);
export const saveToday = (t) => write('today', t);

// ---------- Spaced repetition (Leitner boxes) ----------
export const BOX_DAYS = [0, 1, 3, 7, 16, 35, 90];
export function getSrs() { if (!srsCache) srsCache = read('srs', {}); return srsCache; }
const DAY = 864e5;
export function srsAnswer(key, correct, now = Date.now()) {
  refresh();
  const all = getSrs();
  const c = all[key] || { b: 0, due: 0 };
  // knowing a card again before it is due says nothing about remembering it for longer
  if (correct && c.b > 0 && c.due > now) return c;
  // a miss returns within the session (10 minutes); each success moves the card to a longer interval
  const b = correct ? Math.min(c.b + 1, BOX_DAYS.length - 1) : 0;
  all[key] = { b, due: now + (correct ? BOX_DAYS[b] * DAY : 6e5) };
  write('srs', all);
  return all[key];
}
export const srsDue = (keys, now = Date.now()) => keys.filter((k) => getSrs()[k] && getSrs()[k].due <= now);
/** Next card: overdue first (longest overdue), then unseen (in order), then whichever falls due soonest. */
export function srsNext(keys, last = null, now = Date.now()) {
  const pool = keys.length > 1 ? keys.filter((k) => k !== last) : keys;
  const s = getSrs();
  const due = srsDue(pool, now).sort((a, b) => s[a].due - s[b].due);
  if (due.length) return due[0];
  const fresh = pool.find((k) => !s[k]);
  if (fresh) return fresh;
  return pool.slice().sort((a, b) => s[a].due - s[b].due)[0];
}

const notes = () => read('notes', {});
export const getNote = (id) => notes()[id] || '';
export function saveNote(id, text) { const n = notes(); if (text) n[id] = text; else delete n[id]; write('notes', n); }

// ---------- Backup ----------
/** Days since the last export (or since first use), and whether a reminder is worthwhile. */
export function backupStatus(now = Date.now()) {
  const m = read('backup', null);
  const answers = Object.values(getStats().ex).reduce((a, e) => a + e.n, 0);
  if (!m) { write('backup', { at: now, n: 0 }); return { due: false, days: 0 }; }
  const days = Math.floor((now - m.at) / DAY);
  return { days, due: days >= 14 && answers - m.n >= 150 };
}
export function markBackup(now = Date.now()) { write('backup', { at: now, n: Object.values(getStats().ex).reduce((a, e) => a + e.n, 0) }); }

export function exportAll() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith(PREFIX)) out[k] = localStorage.getItem(k);
  }
  return out;
}
export function importAll(obj) {
  const mine = obj && typeof obj === 'object' ? Object.entries(obj).filter(([k, v]) => k.startsWith(PREFIX) && typeof v === 'string') : [];
  if (!mine.length) throw new Error('Not an Ear Trainer backup');
  mine.forEach(([, v]) => JSON.parse(v)); // refuse a damaged file before changing anything
  mine.forEach(([k, v]) => localStorage.setItem(k, v));
  statsCache = null; globalCache = null; srsCache = null;
}
