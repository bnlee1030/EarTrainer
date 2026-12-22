import { h, clear, openExSettings, settingsForm, toast } from './ui.js';
import { getSettings, saveSettings, getExSettings, getStats, streakDays, resetStats, exportAll, importAll } from './storage.js';
import { preloadPiano, setVolume, unlockAudio, pianoStatus, playChord, now } from './audio.js';
import { DEGREE_NUM, INTERVALS, CHORDS, SCALES, chordLabel } from './theory.js';
import { mountTools } from './exercises/tools.js';
import { cellLabel } from './rhythm.js';
import { UNITS } from './curriculum.js';
import { LESSONS } from './lessons.js';
import { renderLesson } from './lesson.js';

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
import progressive from './exercises/progressive.js';
import harmony from './exercises/harmony.js';
import harmonize from './exercises/harmonize.js';
import earplay, { transpose } from './exercises/earplay.js';
import voicing from './exercises/voicing.js';
import form from './exercises/form.js';
import intonation from './exercises/intonation.js';
import errors from './exercises/errors.js';
import jazz from './exercises/jazz.js';
import { JAZZ } from './lessons-jazz.js';
import histreview from './exercises/histreview.js';
import { HISTORY, HISTORY_UNITS } from './history.js';
import { renderCurriculum } from './curriculum-page.js';

// Order = numbering in the table of contents.
const PARTS = [
  ['Functional Hearing', [degrees, progressions, harmony, harmonize]],
  ['Sight Singing', [progressive, singing]],
  ['Dictation', [dictation, rhythmdict, errors]],
  ['Playing by Ear', [earplay, transpose]],
  ['Intervals, Chords & Scales', [intervals, chords, voicing, scales]],
  ['Rhythm, Form & Style', [rhythmtap, form]],
  ['Pitch & Intonation', [notenames, pitchdiff, intonation]],
  ['Jazz', [jazz]],
  ['Music History', [histreview]],
];
const EXERCISES = PARTS.flatMap(([, list]) => list);
const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII'];

const app = document.getElementById('app');
const backBtn = document.getElementById('back');
const gearBtn = document.getElementById('gear');
const lessonBtn = document.getElementById('lessonBtn');
const pageno = document.getElementById('pageno');
const plate = document.getElementById('plate');
let cleanup = null;

function setNav(active) {
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === active));
}

function accuracy(id) {
  const e = getStats().ex[id];
  if (!e || !e.n) return null;
  const r = e.recent;
  return { n: e.n, pct: Math.round((100 * r.reduce((a, b) => a + b, 0)) / Math.max(1, r.length)) };
}

function totalAnswers() { return Object.values(getStats().ex).reduce((a, e) => a + e.n, 0); }

function titleBlock(num, title, sub, meta) {
  return h('div', { class: 'title-block' },
    num ? h('div', { class: 'num' }, num) : null,
    h('h1', {}, title),
    sub ? h('div', { class: 'sub' }, h('span', { class: 'sub-l' }, `(${sub})`)) : null,
    meta ? h('div', { class: 'meta' }, meta) : null);
}

function renderHome() {
  pageno.textContent = '';
  const st = getStats();
  const today = st.days[new Date().toISOString().slice(0, 10)];
  const streak = streakDays();
  app.append(h('div', { class: 'frontis' },
    h('h1', {}, 'Ear Trainer'),
    h('p', { class: 'sub' }, '(Complete Studies in Aural Skills)'),
    h('div', { class: 'rule' }),
    h('p', { class: 'stats' }, `${streak} day${streak === 1 ? '' : 's'} in a row · today ${today ? today.n : 0} answers${today && today.n ? `, ${Math.round((100 * today.c) / today.n)}% correct` : ''}`)));
  app.append(h('div', { class: 'contents-h' }, 'Contents'));
  let n = 0;
  for (const [part, list] of PARTS) {
    const sec = h('div', { class: 'part' }, h('div', { class: 'part-h' }, part));
    const toc = h('div', { class: 'toc' });
    for (const e of list) {
      const acc = accuracy(e.id);
      toc.append(h('div', { class: 'toc-entry' },
        h('a', { href: '#/ex/' + e.id },
          h('div', { class: 'toc-line' },
            h('span', { class: 'toc-num' }, ROMAN[n++] + '.'),
            h('span', { class: 'toc-title' }, e.title),
            h('span', { class: 'toc-dots' }),
            h('span', { class: 'toc-pct' + (acc ? (acc.pct >= 85 ? ' good' : acc.pct < 60 ? ' bad' : '') : '') }, acc ? acc.pct + '%' : '—')),
          h('div', { class: 'toc-desc' }, e.desc)),
        LESSONS[e.id] ? h('a', { class: 'toc-lesson', href: '#/learn/' + e.id }, 'Lesson: ' + LESSONS[e.id].subtitle) : null));
    }
    sec.append(toc);
    app.append(sec);
  }
  app.append(h('div', { class: 'contents-h', style: { marginTop: '30px' } }, 'Readings'));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/history' }, `Music History — ${HISTORY.length} chapters, from chant to the present ›`)));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/jazz-symbols' }, `Jazz Theory — ${JAZZ.length} chapters, from chord symbols to improvisation ›`)));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/curriculum' }, 'Course of Study — the whole app as a four-year degree ›')));
  app.append(h('p', { class: 'caption center', style: { marginTop: '22px' } }, 'Figures at the right show your recent accuracy in each study.'));
}

function renderExercise(id) {
  const ex = byId[id];
  if (!ex) { location.hash = '#/'; return; }
  const idx = EXERCISES.indexOf(ex);
  pageno.textContent = String(idx + 1);
  backBtn.hidden = false;
  gearBtn.hidden = false;
  if (LESSONS[id]) { lessonBtn.hidden = false; lessonBtn.onclick = () => { location.hash = '#/learn/' + id; }; }
  let s = getExSettings(ex.id, ex.defaults);
  const acc = accuracy(ex.id);
  app.append(titleBlock(ROMAN[idx] + '.', ex.title, ex.desc, acc ? `(${acc.n} answered · ${acc.pct}% recently)` : null));
  if (!acc && LESSONS[id]) app.append(h('p', { class: 'lesson-nudge' }, 'New to this study? ', h('a', { href: '#/learn/' + id }, 'Read the lesson first'), ' — it explains the theory, with examples you can hear.'));
  const host = h('div', { class: 'ex-host' });
  app.append(host);
  const mount = () => { if (cleanup) cleanup(); clear(host); cleanup = ex.mount(host, s); };
  gearBtn.onclick = () => openExSettings(ex, s, (ns) => { s = { ...ex.defaults, ...ns }; mount(); toast('Settings saved'); });
  mount();
}

function itemLabel(exId, key) {
  const [a, b] = String(key).split(':');
  if (exId === 'intervals') return INTERVALS[Number(key)]?.name || key;
  if (exId === 'chords') return CHORDS[key]?.name || key.replace('inv', 'Inversion ');
  if (exId === 'scales') return SCALES[key]?.name || key;
  if (exId === 'notenames') return ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][Number(key)] || key;
  if (exId === 'progressions' && b != null) return `${b} (${a})`;
  if (exId === 'rhythmdict') return cellLabel(key);
  if (exId === 'rhythmtap') return 'Level ' + String(key).slice(1);
  if ((exId === 'degrees' || exId === 'dictation') && b != null) return `${DEGREE_NUM[Number(b)]} (${a})`;
  if (exId === 'harmony') { if (['PAC', 'IAC', 'HC', 'PC', 'DC'].includes(key)) return { PAC: 'Perfect authentic cadence', IAC: 'Imperfect authentic cadence', HC: 'Half cadence', PC: 'Plagal cadence', DC: 'Deceptive cadence' }[key]; if (['none', 'V', 'IV', 'vi'].includes(key)) return { none: 'No modulation', V: 'Modulation to V', IV: 'Modulation to IV', vi: 'Modulation to vi' }[key]; return `${a === 'bass' || a === 'soprano' ? a + ': ' : ''}${chordLabel(b || a)}${a === 'major' || a === 'minor' ? ` (${a})` : ''}`; }
  if (exId === 'harmonize') return chordLabel(key);
  if (exId === 'intonation') return `Degree ${DEGREE_NUM[Number(b)]}`;
  if (exId === 'voicing' || exId === 'form') return b ? `${{ top: 'Top note', bass: 'Bass note', t: 'Tension', meter: 'Meter', form: 'Form', mode: 'Mode' }[a] || a}: ${b}` : key;
  if (exId === 'jazz') return { q: 'Chord', c: 'Cadence', t: 'Turnaround', s: 'Feel' }[a] + ': ' + b;
  if (exId === 'histreview') { const c = HISTORY.find((x) => x.id === a); return c ? `${c.title}, question ${Number(b) + 1}` : key; }
  if (exId === 'errors') return key === 'pitch' ? 'Pitch mistakes' : 'Pitch & rhythm mistakes';
  if (exId === 'singing' && a === 'root') return `Chord root ${chordLabel(String(key).split(':')[2])}`;
  if (exId === 'progressive') {
    if (a === 'deg') return `Melody note ${DEGREE_NUM[Number(b)]}`;
    if (a === 'unit') return `Unit ${ROMAN[Number(b)]}: ${UNITS[Number(b)]?.title}`;
    return { pattern: 'Tonal patterns', improv: 'Improvisation', rhythm: 'Rhythm reading' }[a] || key;
  }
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
  pageno.textContent = 'B';
  app.append(titleBlock('B.', 'Progress', 'a record of practice'));
  const st = getStats();
  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.toISOString().slice(0, 10); days.push({ k, v: st.days[k]?.n || 0, d }); }
  const max = Math.max(10, ...days.map((d) => d.v));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'The last fourteen days'),
    h('div', { class: 'bars' }, days.map((d) => h('div', { class: 'barcol', title: `${d.k}: ${d.v}` }, h('div', { class: 'barfill', style: { height: `${(d.v / max) * 100}%` } })))),
    h('div', { class: 'barlabels' }, days.map((d) => h('span', {}, d.d.getDate())))));
  EXERCISES.forEach((ex, i) => {
    const e = st.ex[ex.id];
    if (!e) return;
    const items = Object.entries(e.items).map(([k, v]) => ({ k, n: v.n, acc: v.r.reduce((a, b) => a + b, 0) / v.r.length })).sort((a, b) => a.acc - b.acc);
    app.append(h('section', { class: 'card' },
      h('div', { class: 'row-between' }, h('h3', {}, `${ROMAN[i]}. ${ex.title}`), h('button', { class: 'chip', onclick: () => { if (confirm(`Reset the record for ${ex.title}?`)) { resetStats(ex.id); route(); } } }, 'reset')),
      h('p', { class: 'caption' }, `${e.n} answered · ${Math.round((100 * e.c) / e.n)}% overall · ${accuracy(ex.id)?.pct ?? '–'}% recently`),
      h('div', { class: 'items' }, items.map((it) => h('div', { class: 'item-row' },
        h('span', { class: 'item-name' }, itemLabel(ex.id, it.k)),
        h('div', { class: 'item-bar' }, h('div', { style: { width: `${it.acc * 100}%`, background: it.acc >= 0.6 ? 'var(--ink)' : 'var(--bad)' } })),
        h('span', { class: 'item-pct' }, `${Math.round(it.acc * 100)}%`)))),
    ));
  });
  if (!Object.keys(st.ex).length) app.append(h('p', { class: 'caption center' }, 'Nothing recorded yet.'));
}

function renderSettings() {
  pageno.textContent = 'C';
  app.append(titleBlock('C.', 'Settings', 'sound, notation and voice'));
  const s = { ...getSettings() };
  const schema = [
    { key: 'instrument', label: 'Instrument', type: 'select', options: [['piano', 'Grand piano (sampled)'], ['synthpiano', 'Piano (synthesised, offline)'], ['epiano', 'Electric piano'], ['organ', 'Organ'], ['strings', 'Strings'], ['sine', 'Sine tone']] },
    { key: 'volume', label: 'Volume', type: 'number', min: 0, max: 1.5, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'a4', label: 'Tuning (A4 in Hz)', type: 'number', min: 415, max: 466, step: 1 },
    { key: 'accidentals', label: 'Note names', type: 'seg', options: [['sharp', 'C♯'], ['flat', 'D♭'], ['both', 'C♯/D♭']] },
    { key: 'degreeLabels', label: 'Scale-degree labels', type: 'seg', options: [['numbers', '1 ♭3 5'], ['solfege', 'Do Me Sol'], ['both', 'Both']] },
    { key: 'voiceRange', label: 'Voice (sets clef and register for singing)', type: 'seg', options: [['low', 'Bass / baritone'], ['mid', 'Tenor / alto'], ['high', 'Soprano']] },
    { key: 'autoAdvance', label: 'Continue automatically after a correct answer', type: 'toggle' },
    { key: 'sounds', label: 'Right / wrong signal tones', type: 'toggle' },
  ];
  app.append(h('section', { class: 'card' }, settingsForm(schema, s, () => { saveSettings(s); setVolume(s.volume); preloadPiano(); })));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Sound check'),
    h('p', { class: 'caption' }, 'Piano samples: ', pianoStatus()),
    h('div', { class: 'controls', style: { marginTop: '8px' } }, h('button', { class: 'btn', onclick: () => { unlockAudio(); playChord([48, 60, 64, 67, 72], now(), 1.8); } }, 'Play a chord'))));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Your data'),
    h('div', { class: 'controls' },
      h('button', { class: 'btn', onclick: () => {
        const blob = new Blob([JSON.stringify(exportAll())], { type: 'application/json' });
        h('a', { href: URL.createObjectURL(blob), download: 'eartrainer-backup.json' }).click();
      } }, 'Export backup'),
      h('label', { class: 'btn' }, 'Import backup', h('input', { type: 'file', accept: '.json', hidden: true, onchange: async (e) => {
        try { importAll(JSON.parse(await e.target.files[0].text())); toast('Imported'); route(); } catch (err) { toast('Import failed'); }
      } })),
      h('button', { class: 'btn danger', onclick: () => { if (confirm('Erase ALL progress?')) { resetStats(); toast('Progress erased'); } } }, 'Erase progress'))));
  app.append(h('p', { class: 'caption center small' }, 'Music engraved in Bravura (SIL OFL); text in Old Standard TT (SIL OFL); piano samples from the Salamander Grand Piano (CC-BY 3.0).'));
}

function renderJazzChapter(ci) {
  const c = JAZZ[ci];
  pageno.textContent = 'J' + (ci + 1);
  backBtn.hidden = false;
  app.append(titleBlock(`Jazz Theory · ${ROMAN[ci]}.`, c.title, c.subtitle, h('a', { href: '#/learn/jazz' }, 'All jazz chapters ›')));
  app.append(renderLesson(h('div', { class: 'lesson' }), c.blocks));
  const nav = h('div', { class: 'lesson-nav' });
  nav.append(ci > 0 ? h('a', { href: '#/learn/' + JAZZ[ci - 1].id }, `‹ ${ROMAN[ci - 1]}. ${JAZZ[ci - 1].title}`) : h('span'));
  nav.append(ci < JAZZ.length - 1 ? h('a', { href: '#/learn/' + JAZZ[ci + 1].id }, `${ROMAN[ci + 1]}. ${JAZZ[ci + 1].title} ›`) : h('a', { href: '#/ex/jazz' }, 'Practise jazz harmony ›'));
  app.append(nav);
}

function renderHistoryChapter(ci) {
  const c = HISTORY[ci];
  pageno.textContent = 'H' + (ci + 1);
  backBtn.hidden = false;
  const unit = HISTORY_UNITS.find(([, ids]) => ids.includes(c.id))[0];
  app.append(titleBlock(`Music History · ${ROMAN[ci]}.`, c.title, c.subtitle, h('a', { href: '#/learn/history' }, 'All history chapters ›')));
  app.append(h('p', { class: 'era' }, `${unit} — ${c.era}`));
  app.append(renderLesson(h('div', { class: 'lesson' }), c.blocks));
  const nav = h('div', { class: 'lesson-nav' });
  nav.append(ci > 0 ? h('a', { href: '#/learn/' + HISTORY[ci - 1].id }, `‹ ${ROMAN[ci - 1]}. ${HISTORY[ci - 1].title}`) : h('span'));
  nav.append(ci < HISTORY.length - 1 ? h('a', { href: '#/learn/' + HISTORY[ci + 1].id }, `${ROMAN[ci + 1]}. ${HISTORY[ci + 1].title} ›`) : h('a', { href: '#/ex/histreview' }, 'Review all history ›'));
  app.append(nav);
}

function historyToc() {
  const wrap = h('div');
  for (const [unit, ids] of HISTORY_UNITS) {
    const sec = h('div', { class: 'part' }, h('div', { class: 'part-h' }, unit));
    const toc = h('div', { class: 'toc' });
    ids.forEach((id) => {
      const i = HISTORY.findIndex((c) => c.id === id);
      const c = HISTORY[i];
      toc.append(h('a', { href: '#/learn/' + id }, h('div', { class: 'toc-line' }, h('span', { class: 'toc-num' }, ROMAN[i] + '.'), h('span', { class: 'toc-title' }, c.title), h('span', { class: 'toc-dots' }), h('span', { class: 'toc-pct' }, '')), h('div', { class: 'toc-desc' }, `${c.era} · ${c.subtitle}`)));
    });
    sec.append(toc);
    wrap.append(sec);
  }
  return wrap;
}

function renderHistoryIndex() {
  pageno.textContent = 'H';
  backBtn.hidden = false;
  app.append(titleBlock('', 'Music History', 'a survey from antiquity to the present, with listening lists'));
  app.append(h('p', { class: 'lesson-nudge' }, 'Each chapter ends with self-check questions; ', h('a', { href: '#/ex/histreview' }, 'History Review'), ' drills them all with spaced repetition.'));
  app.append(historyToc());
}

function renderLessonPage(id) {
  if (id === 'history') { renderHistoryIndex(); return; }
  if (id === 'curriculum') { pageno.textContent = 'C'; backBtn.hidden = false; renderCurriculum(app, { titleBlock, EXERCISES, ROMAN }); return; }
  const hi = HISTORY.findIndex((c) => c.id === id);
  if (hi >= 0) { renderHistoryChapter(hi); return; }
  const ci = JAZZ.findIndex((c) => c.id === id);
  if (ci >= 0) { renderJazzChapter(ci); return; }
  const ex = byId[id];
  const lesson = LESSONS[id];
  if (!ex || !lesson) { location.hash = '#/learn'; return; }
  const idx = EXERCISES.indexOf(ex);
  pageno.textContent = String(idx + 1);
  backBtn.hidden = false;
  app.append(titleBlock(`${ROMAN[idx]}.`, ex.title, `Lesson — ${lesson.subtitle}`, h('a', { href: '#/ex/' + id }, 'Go to the exercise ›')));
  const body = renderLesson(h('div', { class: 'lesson' }), lesson.blocks);
  app.append(body);
  const nav = h('div', { class: 'lesson-nav' });
  const prev = EXERCISES[idx - 1], next = EXERCISES[idx + 1];
  if (prev && LESSONS[prev.id]) nav.append(h('a', { href: '#/learn/' + prev.id }, `‹ ${ROMAN[idx - 1]}. ${prev.title}`)); else nav.append(h('span'));
  if (next && LESSONS[next.id]) nav.append(h('a', { href: '#/learn/' + next.id }, `${ROMAN[idx + 1]}. ${next.title} ›`));
  app.append(nav);
}

function renderLessonIndex() {
  pageno.textContent = 'L';
  app.append(titleBlock('', 'Lessons', 'the theory behind each study, with examples to hear'));
  let n = 0;
  for (const [part, list] of PARTS) {
    const sec = h('div', { class: 'part' }, h('div', { class: 'part-h' }, part));
    const toc = h('div', { class: 'toc' });
    for (const e of list) {
      const num = ROMAN[n++];
      if (!LESSONS[e.id]) continue;
      toc.append(h('a', { href: '#/learn/' + e.id }, h('div', { class: 'toc-line' }, h('span', { class: 'toc-num' }, num + '.'), h('span', { class: 'toc-title' }, e.title), h('span', { class: 'toc-dots' }), h('span', { class: 'toc-pct' }, '')), h('div', { class: 'toc-desc' }, LESSONS[e.id].subtitle)));
    }
    sec.append(toc);
    app.append(sec);
  }
  app.append(jazzToc());
  app.append(h('div', { class: 'contents-h', style: { marginTop: '34px' } }, 'Music History'));
  app.append(historyToc());
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/curriculum' }, 'Course of Study — a four-year plan through all of this ›')));
}

function jazzToc() {
  const sec = h('div', { class: 'part' }, h('div', { class: 'part-h' }, 'Jazz Theory'));
  const toc = h('div', { class: 'toc' });
  JAZZ.forEach((c, i) => toc.append(h('a', { href: '#/learn/' + c.id }, h('div', { class: 'toc-line' }, h('span', { class: 'toc-num' }, ROMAN[i] + '.'), h('span', { class: 'toc-title' }, c.title), h('span', { class: 'toc-dots' }), h('span', { class: 'toc-pct' }, '')), h('div', { class: 'toc-desc' }, c.subtitle))));
  sec.append(toc);
  return sec;
}

function renderTools() {
  pageno.textContent = 'A';
  app.append(titleBlock('A.', 'Tools', 'piano, drone, metronome and tuner'));
  const host = h('div');
  app.append(host);
  cleanup = mountTools(host);
}

function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  clear(app);
  backBtn.hidden = true; gearBtn.hidden = true; lessonBtn.hidden = true;
  plate.textContent = `E.T. ${String(totalAnswers()).padStart(4, '0')}`;
  window.scrollTo(0, 0);
  const hash = location.hash.replace(/^#\/?/, '');
  const [page, arg] = hash.split('/');
  if (page === 'ex') { setNav('home'); renderExercise(arg); }
  else if (page === 'learn') { setNav('learn'); if (arg) renderLessonPage(arg); else renderLessonIndex(); }
  else if (page === 'stats') { setNav('stats'); renderStats(); }
  else if (page === 'settings') { setNav('settings'); renderSettings(); }
  else if (page === 'tools') { setNav('tools'); renderTools(); }
  else { setNav('home'); renderHome(); }
}

backBtn.onclick = () => { location.hash = '#/'; };
window.addEventListener('hashchange', route);
document.addEventListener('pointerdown', function first() { unlockAudio(); preloadPiano(); document.removeEventListener('pointerdown', first); }, { once: true });
// Notation is drawn with the music font, so wait for it before the first render.
(document.fonts ? Promise.race([document.fonts.load('40px Bravura'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(route);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
