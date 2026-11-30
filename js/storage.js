// Persistent settings + progress statistics (localStorage).

const PREFIX = 'eartrainer.';
const read = (k, d) => { try { const v = localStorage.getItem(PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* ignore */ } };

export const GLOBAL_DEFAULTS = {
  instrument: 'piano',
  volume: 0.8,
  a4: 440,
  accidentals: 'sharp', // sharp | flat | both
  degreeLabels: 'numbers', // numbers | solfege
  theme: 'auto',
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
  globalCache = { ...getSettings(), ...patch };
  write('settings', globalCache);
}

export function getExSettings(id, defaults) { return { ...defaults, ...read('ex.' + id, {}) }; }
export function saveExSettings(id, s) { write('ex.' + id, s); }

// ---------- Stats ----------
let statsCache = null;
export function getStats() {
  if (!statsCache) statsCache = read('stats', { ex: {}, days: {} });
  return statsCache;
}
const today = () => new Date().toISOString().slice(0, 10);

/** Record one answered question. item: key identifying what was asked (e.g. "m3", "♭6"). */
export function record(exId, item, correct) {
  const s = getStats();
  const e = (s.ex[exId] ||= { n: 0, c: 0, items: {}, recent: [] });
  e.n++; if (correct) e.c++;
  if (item != null) {
    const it = (e.items[item] ||= { n: 0, c: 0, r: [] });
    it.n++; if (correct) it.c++;
    it.r.push(correct ? 1 : 0); if (it.r.length > 20) it.r.shift();
  }
  e.recent.push(correct ? 1 : 0); if (e.recent.length > 50) e.recent.shift();
  const d = (s.days[today()] ||= { n: 0, c: 0, ex: {} });
  d.n++; if (correct) d.c++;
  d.ex[exId] = (d.ex[exId] || 0) + 1;
  write('stats', s);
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
  if (!days[d.toISOString().slice(0, 10)]) d.setDate(d.getDate() - 1);
  while (days[d.toISOString().slice(0, 10)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function resetStats(exId) {
  const s = getStats();
  if (exId) delete s.ex[exId]; else { statsCache = { ex: {}, days: {} }; }
  write('stats', exId ? s : statsCache);
}

export function exportAll() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith(PREFIX)) out[k] = localStorage.getItem(k);
  }
  return out;
}
export function importAll(obj) {
  Object.entries(obj).forEach(([k, v]) => { if (k.startsWith(PREFIX)) localStorage.setItem(k, v); });
  statsCache = null; globalCache = null;
}
