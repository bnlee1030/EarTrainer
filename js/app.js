import { h, clear, openExSettings, settingsForm, modal, toast } from './ui.js';
import { getSettings, saveSettings, getExSettings, getStats, streakDays, resetStats, exportAll, importAll } from './storage.js';
import { preloadPiano, setVolume, unlockAudio, pianoStatus, playChord, now } from './audio.js';
import { DEGREE_NUM, INTERVALS, CHORDS, SCALES } from './theory.js';
import { mountTools } from './exercises/tools.js';
import { cellLabel } from './rhythm.js';

import degrees from './exercises/degrees.js';
import progressions from './exercises/progressions.js';
import dictation from './exercises/dictation.js';
import intervals from './exercises/intervals.js';
import chords from './exercises/chords.js';
import scales from './exercises/scales.js';
import notenames from './exercises/notenames.js';
import pitchdiff from './exercises/pitchdiff.js';
import rhythmdict from './exercises/rhythmdict.js';
import rhythmtap from './exercises/rhythmtap.js';
import singing from './exercises/singing.js';

const EXERCISES = [degrees, progressions, dictation, intervals, chords, scales, rhythmdict, rhythmtap, singing, notenames, pitchdiff];
const CATEGORIES = ['Functional hearing', 'Dictation', 'Intervals & chords', 'Rhythm', 'Singing', 'Pitch'];
const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

const app = document.getElementById('app');
const titleEl = document.getElementById('title');
const backBtn = document.getElementById('back');
const gearBtn = document.getElementById('gear');
let cleanup = null;

function applyTheme() {
  const t = getSettings().theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

function setNav(active) {
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === active));
}

function accuracy(id) {
  const e = getStats().ex[id];
  if (!e || !e.n) return null;
  const r = e.recent.length ? e.recent : [];
  return { n: e.n, pct: Math.round((100 * r.reduce((a, b) => a + b, 0)) / Math.max(1, r.length)) };
}

function renderHome() {
  titleEl.textContent = 'Ear Trainer';
  const st = getStats();
  const today = st.days[new Date().toISOString().slice(0, 10)];
  app.append(h('div', { class: 'hero' },
    h('div', { class: 'hero-stat' }, h('b', {}, streakDays()), h('span', {}, 'day streak')),
    h('div', { class: 'hero-stat' }, h('b', {}, today ? today.n : 0), h('span', {}, 'answers today')),
    h('div', { class: 'hero-stat' }, h('b', {}, today && today.n ? Math.round((100 * today.c) / today.n) + '%' : '–'), h('span', {}, 'today’s accuracy')),
  ));
  for (const cat of CATEGORIES) {
    const list = EXERCISES.filter((e) => e.category === cat);
    app.append(h('h2', { class: 'cat' }, cat));
    app.append(h('div', { class: 'grid' }, list.map((e) => {
      const acc = accuracy(e.id);
      return h('a', { class: 'card ex-card', href: '#/ex/' + e.id },
        h('div', { class: 'ex-icon' }, e.icon),
        h('div', { class: 'ex-text' }, h('h3', {}, e.title), h('p', {}, e.desc)),
        acc ? h('span', { class: 'badge' + (acc.pct >= 85 ? ' good' : acc.pct < 60 ? ' bad' : '') }, acc.pct + '%') : null);
    })));
  }
}

function renderExercise(id) {
  const ex = byId[id];
  if (!ex) { location.hash = '#/'; return; }
  titleEl.textContent = ex.title;
  backBtn.hidden = false;
  gearBtn.hidden = false;
  let s = getExSettings(ex.id, ex.defaults);
  const host = h('div', { class: 'ex-host' });
  app.append(host);
  const mount = () => { if (cleanup) cleanup(); clear(host); cleanup = ex.mount(host, s); };
  gearBtn.onclick = () => openExSettings(ex, s, (ns) => { s = { ...ex.defaults, ...ns }; mount(); toast('Settings saved'); });
  mount();
}

function itemLabel(exId, key) {
  const [a, b] = String(key).split(':');
  if (exId === 'intervals') return INTERVALS[Number(key)]?.short || key;
  if (exId === 'chords') return CHORDS[key]?.name || key.replace('inv', 'Inversion ');
  if (exId === 'scales') return SCALES[key]?.name || key;
  if (exId === 'progressions' && b != null) return `${b} (${a})`;
  if (exId === 'rhythmdict') return cellLabel(key);
  if (exId === 'rhythmtap') return 'Level ' + String(key).slice(1);
  if (exId === 'notenames') return ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][Number(key)] || key;
  if ((exId === 'degrees' || exId === 'dictation') && b != null) return `${DEGREE_NUM[Number(b)]} (${a})`;
  if (exId === 'singing') {
    const p = String(key).split(':');
    if (p[0] === 'deg') return `Degree ${DEGREE_NUM[Number(p[2])]} (${p[1]})`;
    if (p[0] === 'iv') return `Interval ${INTERVALS[Number(p[1])]?.short}`;
    if (p[0] === 'match') return 'Pitch match';
    return `Melody note ${DEGREE_NUM[Number(p[1])]} (${p[0]})`;
  }
  return key;
}

function renderStats() {
  titleEl.textContent = 'Progress';
  const st = getStats();
  // last 14 days activity
  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.toISOString().slice(0, 10); days.push({ k, v: st.days[k]?.n || 0, d }); }
  const max = Math.max(10, ...days.map((d) => d.v));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Last 14 days'),
    h('div', { class: 'bars' }, days.map((d) => h('div', { class: 'barcol', title: `${d.k}: ${d.v}` }, h('div', { class: 'barfill', style: { height: `${(d.v / max) * 100}%` } }), h('span', {}, d.d.getDate()))))));
  for (const ex of EXERCISES) {
    const e = st.ex[ex.id];
    if (!e) continue;
    const items = Object.entries(e.items).map(([k, v]) => ({ k, n: v.n, acc: v.r.reduce((a, b) => a + b, 0) / v.r.length })).sort((a, b) => a.acc - b.acc);
    app.append(h('section', { class: 'card' },
      h('div', { class: 'row-between' }, h('h3', {}, `${ex.icon} ${ex.title}`), h('button', { class: 'chip', onclick: () => { if (confirm(`Reset stats for ${ex.title}?`)) { resetStats(ex.id); route(); } } }, 'Reset')),
      h('p', { class: 'muted' }, `${e.n} answered · ${Math.round((100 * e.c) / e.n)}% all-time · ${accuracy(ex.id)?.pct ?? '–'}% recent`),
      h('div', { class: 'items' }, items.map((it) => h('div', { class: 'item-row' },
        h('span', { class: 'item-name' }, itemLabel(ex.id, it.k)),
        h('div', { class: 'item-bar' }, h('div', { style: { width: `${it.acc * 100}%`, background: it.acc >= 0.85 ? 'var(--good)' : it.acc >= 0.6 ? 'var(--warn)' : 'var(--bad)' } })),
        h('span', { class: 'item-pct' }, `${Math.round(it.acc * 100)}%`)))),
    ));
  }
  if (!Object.keys(st.ex).length) app.append(h('p', { class: 'muted center' }, 'No answers yet — go practise!'));
}

function renderSettings() {
  titleEl.textContent = 'Settings';
  const s = { ...getSettings() };
  const schema = [
    { key: 'instrument', label: 'Instrument', type: 'select', options: [['piano', 'Grand piano (samples)'], ['synthpiano', 'Piano (synth, offline)'], ['epiano', 'Electric piano'], ['organ', 'Organ'], ['strings', 'Strings'], ['sine', 'Sine wave']] },
    { key: 'volume', label: 'Volume', type: 'number', min: 0, max: 1.5, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'a4', label: 'Tuning (A4 Hz)', type: 'number', min: 415, max: 466, step: 1 },
    { key: 'accidentals', label: 'Note names', type: 'seg', options: [['sharp', 'C♯'], ['flat', 'D♭'], ['both', 'C♯/D♭']] },
    { key: 'degreeLabels', label: 'Scale degree labels', type: 'seg', options: [['numbers', '1 ♭3 5'], ['solfege', 'Do Me Sol'], ['both', 'Both']] },
    { key: 'voiceRange', label: 'Voice range (singing)', type: 'seg', options: [['low', 'Low (bass/bari)'], ['mid', 'Mid (tenor/alto)'], ['high', 'High (soprano)']] },
    { key: 'autoAdvance', label: 'Auto-advance after a correct answer', type: 'toggle' },
    { key: 'sounds', label: 'Right/wrong feedback sounds', type: 'toggle' },
    { key: 'theme', label: 'Theme', type: 'seg', options: [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']] },
  ];
  app.append(h('section', { class: 'card' }, settingsForm(schema, s, () => { saveSettings(s); setVolume(s.volume); applyTheme(); preloadPiano(); })));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Sound check'),
    h('p', { class: 'muted' }, 'Piano samples: ', pianoStatus()),
    h('button', { class: 'btn', onclick: () => { unlockAudio(); playChord([60, 64, 67, 72], now(), 1.5); } }, '▶ Play test chord')));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Data'),
    h('div', { class: 'controls' },
      h('button', { class: 'btn', onclick: () => {
        const blob = new Blob([JSON.stringify(exportAll())], { type: 'application/json' });
        const a = h('a', { href: URL.createObjectURL(blob), download: 'eartrainer-backup.json' }); a.click();
      } }, 'Export backup'),
      h('label', { class: 'btn' }, 'Import backup', h('input', { type: 'file', accept: '.json', hidden: true, onchange: async (e) => {
        try { importAll(JSON.parse(await e.target.files[0].text())); toast('Imported'); route(); } catch (err) { toast('Import failed'); }
      } })),
      h('button', { class: 'btn danger', onclick: () => { if (confirm('Erase ALL progress?')) { resetStats(); toast('Progress erased'); } } }, 'Reset all progress'))));
  app.append(h('p', { class: 'muted center small' }, 'Piano samples: Salamander Grand Piano (CC-BY 3.0, Alexander Holm).'));
}

function renderTools() {
  titleEl.textContent = 'Tools';
  cleanup = mountTools(app);
}

function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  clear(app);
  backBtn.hidden = true; gearBtn.hidden = true;
  window.scrollTo(0, 0);
  const hash = location.hash.replace(/^#\/?/, '');
  const [page, arg] = hash.split('/');
  if (page === 'ex') { setNav('home'); renderExercise(arg); }
  else if (page === 'stats') { setNav('stats'); renderStats(); }
  else if (page === 'settings') { setNav('settings'); renderSettings(); }
  else if (page === 'tools') { setNav('tools'); renderTools(); }
  else { setNav('home'); renderHome(); }
}

backBtn.onclick = () => { location.hash = '#/'; };
window.addEventListener('hashchange', route);
document.addEventListener('pointerdown', function first() { unlockAudio(); preloadPiano(); document.removeEventListener('pointerdown', first); }, { once: true });
applyTheme();
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

export { modal };
