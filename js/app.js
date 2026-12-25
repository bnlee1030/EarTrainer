import { h, clear, openExSettings, settingsForm, toast } from './ui.js';
import { getSettings, saveSettings, getExSettings, getStats, streakDays, resetStats, exportAll, importAll, dayKey, setActiveLevel, levelStatus, LEVEL_WINDOW, LEVEL_PASS, onRecord, confusions, backupStatus, markBackup, hasExSettings, saveExSettings } from './storage.js';
import { preloadInstrument, setVolume, unlockAudio, sampleStatus, playChord, playSeq, now } from './audio.js';
import { SOUNDS } from './instruments.js';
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
import histreview from './exercises/histreview.js';
import written from './exercises/written.js';
import counterpoint from './exercises/counterpoint.js';
import themes from './exercises/themes.js';
import style from './exercises/style.js';
import reading from './exercises/reading.js';
import keyharmony from './exercises/keyharmony.js';
import drill, { TASKS, taskName } from './exercises/drill.js';
import { CALCULATORS, calculatorPage } from './calculators.js';
import { CHAPTERS, COURSES, courseById } from './courses.js';
import { catalogue, composersPage, coursePage, chapterPage, examPage, degreePage } from './course-pages.js';
import { LEVELS, levelOf } from './levels.js';
import { STYLES } from './styles.js';
import { CLEFS } from './exercises/reading.js';
import { todayCard, todayBar } from './today.js';
import { glossaryPage } from './glossary.js';
import { norm, arrive, leave, previous, goBack, lastOf, restoreScroll } from './nav.js';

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
  ['Written Theory', [drill, written, counterpoint]],
  ['Score & Keyboard', [reading, keyharmony]],
  ['Courses', [histreview, themes, style]],
];
const EXERCISES = PARTS.flatMap(([, list]) => list);
const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX'];

/** Tiles that each open one task of the drill study. */
const drillTiles = (group) => TASKS.filter((t) => t.group === group).map((t) => [drill, t.hint, null, { title: t.title, task: t.id }]);

// The Tools page: every ear-training study by skill, with direct links to the parts of the larger ones ([task, label]).
const TOOL_GROUPS = [
  ['Dictation', [
    [dictation, 'melodies: write what you hear'],
    [harmony, 'chord progressions by ear', [['numerals', 'Roman numerals'], ['bass', 'Bass line'], ['outer', 'Soprano & bass'], ['cadence', 'Cadences'], ['modulation', 'Modulations']]],
    [rhythmdict, 'rebuild a rhythm beat by beat'],
    [errors, 'find the wrong notes in a score']]],
  ['Intervals, Chords & Scales', [
    [intervals, 'two notes: name the distance'],
    [chords, 'triads, sevenths and extensions'],
    [scales, 'major, minor, modes and more'],
    [voicing, 'what is inside a chord', [['top', 'Top note'], ['bass', 'Bass note'], ['spacing', 'Spacing'], ['tension', 'Tensions']]]]],
  ['Hearing in a Key', [
    [degrees, 'which step of the scale is it?'],
    [progressions, 'name the chords in a key'],
    [harmonize, 'choose chords for a tune'],
    [jazz, 'ii–V–I and jazz colours', [['qualities', 'Chord qualities'], ['cadence', 'ii–V–I'], ['turnaround', 'Turnarounds'], ['swing', 'Swing']]]]],
  ['Singing', [
    [progressive, 'thirteen units, step by step'],
    [singing, 'the microphone checks your pitch', [['melody', 'Read a melody'], ['degree', 'Scale degrees'], ['interval', 'Intervals'], ['match', 'Match a pitch'], ['roots', 'Chord roots']]],
    [intonation, 'sing in tune with a drone']]],
  ['Playing by Ear', [
    [earplay, 'find a tune on the keyboard'],
    [transpose, 'play it back in another key']]],
  ['Rhythm, Form & Style', [
    [rhythmtap, 'read or echo a rhythm'],
    [form, 'what is the shape of the music?', [['meter', 'Meter'], ['phrase', 'Phrase form'], ['mode', 'Mode']]],
    [themes, 'recognise famous openings'],
    [style, 'recognise the period']]],
  ['Pitch', [
    [notenames, 'absolute pitch'],
    [pitchdiff, 'which note is higher?']]],
  ['Identify on the Staff', drillTiles('id')],
  ['Build on the Staff', drillTiles('make')],
  ['On the Keyboard', drillTiles('kb')],
];

const app = document.getElementById('app');
const backBtn = document.getElementById('back');
const gearBtn = document.getElementById('gear');
const lessonBtn = document.getElementById('lessonBtn');
const crumbs = document.getElementById('crumbs');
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
  const today = st.days[dayKey()];
  const streak = streakDays();
  app.append(h('div', { class: 'frontis' },
    h('h1', {}, 'Ear Trainer'),
    h('p', { class: 'sub' }, '(Complete Studies in Aural Skills)'),
    h('div', { class: 'rule' }),
    h('p', { class: 'stats' }, `${streak} day${streak === 1 ? '' : 's'} in a row · today ${today ? today.n : 0} answers${today && today.n ? `, ${Math.round((100 * today.c) / today.n)}% correct` : ''}`)));
  app.append(todayCard(byId));
  if (backupStatus().due) app.append(h('p', { class: 'lesson-nudge' }, `Your progress lives only on this device, and was last backed up ${backupStatus().days} days ago. `, h('a', { href: '#/settings' }, 'Save a backup')));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/curriculum' }, 'Course of Study — a four-year degree plan ›')));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn' }, `Courses — ${COURSES.length} courses, ${Object.keys(CHAPTERS).length} chapters ›`)));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/glossary' }, 'Glossary — every term, A to Z ›')));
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
  app.append(h('p', { class: 'caption center', style: { marginTop: '22px' } }, 'Figures at the right show your recent accuracy in each study.'));
}

function renderExercise(id, level) {
  const ex = byId[id];
  if (!ex) { redirect('#/'); return; }
  const idx = EXERCISES.indexOf(ex);
  pageno.textContent = String(idx + 1);
  gearBtn.hidden = false;
  if (LESSONS[id]) { lessonBtn.hidden = false; lessonBtn.onclick = () => { location.hash = '#/learn/' + id; }; }
  let s = getExSettings(ex.id, ex.defaults);
  const graded = LEVELS[id];
  if (graded && (graded[level] || !hasExSettings(id))) { s = { ...s, ...graded[graded[level] ? level : 0][1] }; saveExSettings(id, s); }
  // a link to one part of a study, such as #/ex/harmony/bass: stay at the current level if it fits, else take the next one of that kind
  if (level && s.task !== level && ex.settings?.find((x) => x.key === 'task')?.options.some(([v]) => v === level)) {
    const of = (graded || []).map((l, i) => i).filter((i) => graded[i][1].task === level), next = of.find((i) => !levelStatus(id, i).passed) ?? of.at(-1);
    s = { ...s, ...(next != null ? graded[next][1] : {}), task: level }; saveExSettings(id, s);
  }
  if (id === 'progressive' && level != null && level !== '') { s = { ...s, unit: Number(level) }; saveExSettings(id, s); }
  const acc = accuracy(ex.id);
  app.append(titleBlock(ROMAN[idx] + '.', ex.title, ex.desc, acc ? `(${acc.n} answered · ${acc.pct}% recently)` : null));
  if (!acc && LESSONS[id]) app.append(h('p', { class: 'lesson-nudge' }, 'New to this study? ', h('a', { href: '#/learn/' + id }, 'Read the lesson first'), ' — it explains the theory, with examples you can hear.'));
  const host = h('div', { class: 'ex-host' });
  // once an exercise has been used, its heading shrinks so that the question and the answers fit on one screen
  app.classList.toggle('compact', !!acc);
  host.addEventListener('click', (e) => {
    if (!e.target.closest('.start-btn')) return;
    app.classList.add('compact');
    requestAnimationFrame(() => { const q = host.querySelector('.quiz'); if (q && q.getBoundingClientRect().bottom > innerHeight - 56) q.scrollIntoView({ block: 'start' }); });
  });
  app.append(host);
  const bar = todayBar('ex', id, byId);
  const levelHost = h('div');
  host.before(bar.el, levelHost);
  let lb = null, unmount = null;
  const offRecord = onRecord(() => setTimeout(() => lb && lb.draw()));
  const quickHost = h('div', { class: 'quick' });
  if (ex.quick) host.before(quickHost);
  const mount = () => {
    // once a level or setting has been changed here, the address must not bring back the level it first named
    if (unmount) { unmount(); history.replaceState(history.state, '', '#/ex/' + id); }
    if (ex.quick) {
      clear(quickHost).append(settingsForm(ex.quick, s, () => { saveExSettings(id, s); mount(); }));
      if (ex.quick.length > 1) quickHost.prepend(quickSummary(ex.quick, s, quickHost));
    }
    clear(host); clear(levelHost);
    const cur = graded ? levelOf(id, s) : null;
    setActiveLevel(id, cur);
    if (graded) { lb = levelBar(ex, cur, (i) => { s = { ...s, ...graded[i][1] }; saveExSettings(id, s); mount(); }); levelHost.append(lb.el); }
    unmount = ex.mount(host, s);
  };
  cleanup = () => { if (unmount) unmount(); bar.stop(); offRecord(); setActiveLevel(id, null); app.classList.remove('compact'); };
  gearBtn.onclick = () => openExSettings(ex, s, (ns) => { s = { ...ex.defaults, ...ns }; mount(); toast('Settings saved'); });
  mount();
}

/** The quick settings in one line, which opens them. */
function quickSummary(fields, s, box) {
  const now = fields.map((f) => { const o = f.options.find(([v]) => v === s[f.key]); return o && (f.type === 'select' ? `${f.label.toLowerCase()} ${o[1].toLowerCase()}` : o[1]); }).filter(Boolean).join(' · ');
  const b = h('button', { class: 'quick-sum', 'aria-expanded': String(box.classList.contains('open')), onclick: () => b.setAttribute('aria-expanded', String(box.classList.toggle('open'))) }, h('span', {}, now), h('u', {}, 'change'));
  return b;
}

function itemLabel(exId, key) {
  const [a, b] = String(key).split(':');
  if (exId === 'intervals') return b != null ? `${INTERVALS[Number(b)]?.name} ${{ asc: '↑', desc: '↓', harm: '(harmonic)' }[a]}` : INTERVALS[Number(key)]?.name || key;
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
  if (exId === 'style') return STYLES[key]?.[0] || key;
  if (exId === 'drill') return `${taskName(a)}: ${b}`;
  if (exId === 'reading') return { clef: `${CLEFS[b]?.name} clef`, play: `Playing in ${CLEFS[b]?.name.toLowerCase()} clef`, inst: b, score: `In score: ${b}` }[a] || key;
  if (exId === 'keyharmony') return { num: 'Chord ', mel: 'Under a melody: ', fig: 'Figures ', lead: 'Lead sheet: ' }[a] + (a === 'num' || a === 'mel' ? chordLabel(b + (key.split(':')[2] || '')) : b);
  if (exId === 'histreview') return CHAPTERS[a]?.title || key;
  if (exId === 'written') return b != null ? `${{ keys: 'Signature', interval: 'Interval', chord: 'Chord', roman: 'Numeral', chromatic: 'Chromatic', set: 'Set classes', row: 'Row form' }[a]}: ${b}` : key;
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
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dayKey(d); days.push({ k, v: st.days[k]?.n || 0, d }); }
  const max = Math.max(10, ...days.map((d) => d.v));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'The last fourteen days'),
    h('div', { class: 'bars' }, days.map((d) => h('div', { class: 'barcol', title: `${d.k}: ${d.v}` }, h('div', { class: 'barfill', style: { height: `${(d.v / max) * 100}%` } })))),
    h('div', { class: 'barlabels' }, days.map((d) => h('span', {}, d.d.getDate())))));
  EXERCISES.forEach((ex, i) => {
    const e = st.ex[ex.id];
    if (!e) return;
    const items = Object.entries(e.items).map(([k, v]) => ({ k, n: v.n, acc: v.r.reduce((a, b) => a + b, 0) / v.r.length })).sort((a, b) => a.acc - b.acc);
    const mix = confusions(ex.id).slice(0, 4);
    app.append(h('section', { class: 'card' },
      h('div', { class: 'row-between' }, h('h3', {}, `${ROMAN[i]}. ${ex.title}`), h('button', { class: 'chip', onclick: () => { if (confirm(`Reset the record for ${ex.title}?`)) { resetStats(ex.id); route(); } } }, 'reset')),
      h('p', { class: 'caption' }, `${e.n} answered · ${Math.round((100 * e.c) / e.n)}% overall · ${accuracy(ex.id)?.pct ?? '–'}% recently`),
      h('div', { class: 'items' }, items.map((it) => h('div', { class: 'item-row' },
        h('span', { class: 'item-name' }, itemLabel(ex.id, it.k)),
        h('div', { class: 'item-bar' }, h('div', { style: { width: `${it.acc * 100}%`, background: it.acc >= 0.6 ? 'var(--ink)' : 'var(--bad)' } })),
        h('span', { class: 'item-pct' }, `${Math.round(it.acc * 100)}%`)))),
      mix.length ? h('p', { class: 'mixups' }, h('b', {}, 'Often confused: '), mix.map((m, k) => `${k ? '; ' : ''}${itemLabel(ex.id, m.asked)} heard as ${itemLabel(ex.id, m.given)} (${m.n}×)`)) : null,
    ));
  });
  if (!Object.keys(st.ex).length) app.append(h('p', { class: 'caption center' }, 'Nothing recorded yet.'));
}

function renderSettings() {
  pageno.textContent = 'C';
  app.append(titleBlock('C.', 'Settings', 'sound, notation and voice'));
  const s = { ...getSettings() };
  const schema = [
    { key: 'instrument', label: 'Instrument', type: 'select', options: SOUNDS, help: 'With a violin, cello or wind instrument, the piano plays the chords and cadences and your instrument plays the notes to name.' },
    { key: 'volume', label: 'Volume', type: 'number', min: 0, max: 1.5, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'a4', label: 'Tuning (A4 in Hz)', type: 'number', min: 415, max: 466, step: 1 },
    { key: 'theme', label: 'Appearance', type: 'seg', options: [['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']] },
    { key: 'latency', label: 'Sound delay (ms)', type: 'number', min: -100, max: 400, step: 5, help: 'Extra delay before you hear a sound, for example with Bluetooth headphones. Measure it with “Timing check” on the Tools page.' },
    { key: 'accidentals', label: 'Note names', type: 'seg', options: [['sharp', 'C♯'], ['flat', 'D♭'], ['both', 'C♯/D♭']] },
    { key: 'degreeLabels', label: 'Scale-degree labels', type: 'seg', options: [['numbers', '1 ♭3 5'], ['solfege', 'Do Me Sol'], ['both', 'Both']] },
    { key: 'voiceRange', label: 'Voice (sets clef and register for singing)', type: 'seg', options: [['low', 'Bass / baritone'], ['mid', 'Tenor / alto'], ['high', 'Soprano']] },
    { key: 'autoAdvance', label: 'Continue automatically after a correct answer', type: 'toggle' },
    { key: 'sounds', label: 'Right / wrong signal tones', type: 'toggle' },
  ];
  app.append(h('section', { class: 'card' }, settingsForm(schema, s, () => { saveSettings(s); setVolume(s.volume); preloadInstrument(); applyTheme(); })));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Sound check'),
    h('p', { class: 'caption' }, 'Recordings: ', sampleStatus()),
    h('div', { class: 'controls', style: { marginTop: '8px' } }, h('button', { class: 'btn', onclick: () => { unlockAudio(); playChord([48, 60, 64, 67, 72], now(), 1.8); } }, 'Play a chord'), h('button', { class: 'btn', onclick: () => { unlockAudio(); playSeq([60, 62, 64, 65, 67], now(), 0.4); } }, 'Play a tune'))));
  app.append(h('section', { class: 'card' }, h('h3', {}, 'Your data'),
    h('div', { class: 'controls' },
      h('button', { class: 'btn', onclick: () => {
        const blob = new Blob([JSON.stringify(exportAll())], { type: 'application/json' });
        h('a', { href: URL.createObjectURL(blob), download: `eartrainer-backup-${dayKey()}.json` }).click();
        markBackup();
      } }, 'Export backup'),
      h('label', { class: 'btn' }, 'Import backup', h('input', { type: 'file', accept: '.json', hidden: true, onchange: async (e) => {
        try { importAll(JSON.parse(await e.target.files[0].text())); toast('Imported'); applyTheme(); setVolume(getSettings().volume); route(); } catch (err) { toast(`Nothing was imported: ${err.message}`); }
      } })),
      h('button', { class: 'btn danger', onclick: () => { if (confirm('Erase ALL progress? This clears your answers, levels, chapters read, examinations and review cards. Your notes and settings stay.')) { resetStats(); toast('Progress erased'); } } }, 'Erase progress'))));
  app.append(h('p', { class: 'caption center small' }, 'Music engraved in Bravura (SIL OFL); text in Old Standard TT (SIL OFL); piano samples from the Salamander Grand Piano, other instruments from tonejs-instruments, adapted (both CC-BY 3.0).'));
}

function renderLessonPage(id) {
  if (id === 'history') { app.append(titleBlock('', 'Music History', 'four semesters, with jazz, popular and world music')); app.append(catalogue('Music History'), catalogue('Composers'), h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/composers' }, 'All composers on one page ›')), catalogue('Genres & Repertoire')); return; }
  if (id === 'composers') { composersPage(app, titleBlock); return; }
  if (id === 'curriculum') { degreePage(app, titleBlock, byId); return; }
  if (CHAPTERS[id]) {
    const token = routeToken;
    const bar = todayBar('read', id, byId);
    cleanup = bar.stop;
    app.append(bar.el);
    chapterPage(app, id, titleBlock, () => token === routeToken).then(() => { if (token === routeToken) app.addEventListener('click', bar.draw); });
    const off = cleanup; cleanup = () => { off(); app.removeEventListener('click', bar.draw); };
    return;
  }
  const ex = byId[id];
  const lesson = LESSONS[id];
  if (!ex || !lesson) { redirect('#/learn'); return; }
  const idx = EXERCISES.indexOf(ex);
  pageno.textContent = String(idx + 1);
  app.append(titleBlock(`${ROMAN[idx]}.`, ex.title, `Lesson — ${lesson.subtitle}`, h('a', { href: '#/ex/' + id }, 'Go to the exercise ›')));
  app.append(renderLesson(h('div', { class: 'lesson' }), lesson.blocks));
  const nav = h('div', { class: 'lesson-nav' });
  const prev = EXERCISES[idx - 1], next = EXERCISES[idx + 1];
  if (prev && LESSONS[prev.id]) nav.append(h('a', { href: '#/learn/' + prev.id }, `‹ ${ROMAN[idx - 1]}. ${prev.title}`)); else nav.append(h('span'));
  if (next && LESSONS[next.id]) nav.append(h('a', { href: '#/learn/' + next.id }, `${ROMAN[idx + 1]}. ${next.title} ›`));
  app.append(nav);
}

function renderLessonIndex() {
  pageno.textContent = 'L';
  app.append(titleBlock('', 'Courses & Lessons', 'reading for the whole degree, with examples to hear'));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/curriculum' }, 'Course of Study — four years, term by term ›')));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/learn/composers' }, 'Composers — lives and works, by period ›')));
  app.append(h('p', { class: 'toc-lesson center-link' }, h('a', { href: '#/glossary' }, 'Glossary — every term, A to Z ›')));
  app.append(h('div', { class: 'contents-h' }, 'Courses'), catalogue());
  app.append(h('div', { class: 'contents-h', style: { marginTop: '34px' } }, 'Lessons for the studies'));
  let n = 0;
  for (const [part, list] of PARTS) {
    const sec = h('div', { class: 'part' }, h('div', { class: 'part-h' }, part));
    const toc = h('div', { class: 'toc' });
    for (const e of list) {
      const num = ROMAN[n++];
      if (!LESSONS[e.id]) continue;
      toc.append(h('a', { href: '#/learn/' + e.id }, h('div', { class: 'toc-line' }, h('span', { class: 'toc-num' }, num + '.'), h('span', { class: 'toc-title' }, e.title), h('span', { class: 'toc-dots' })), h('div', { class: 'toc-desc' }, LESSONS[e.id].subtitle)));
    }
    if (toc.firstChild) { sec.append(toc); app.append(sec); }
  }
}

/** Level picker and progress for a graded exercise. */
function levelBar(ex, current, choose) {
  const el = h('div', { class: 'levels' });
  const draw = () => {
    clear(el);
    const list = LEVELS[ex.id], st = current == null ? null : levelStatus(ex.id, current);
    el.append(h('div', { class: 'level-row' }, h('span', { class: 'sc' }, 'Level'), list.map(([name], i) => h('button', { class: 'lvl' + (i === current ? ' on' : '') + (levelStatus(ex.id, i).passed ? ' passed' : ''), title: name, 'aria-label': `Level ${i + 1}: ${name}${levelStatus(ex.id, i).passed ? ', passed' : ''}`, onclick: () => choose(i) }, i + 1))));
    const need = Math.ceil(LEVEL_WINDOW * LEVEL_PASS);
    el.append(h('p', { class: 'caption' }, current == null ? 'Your own settings (answers here don’t count toward a level).'
      : `${list[current][0]}. ${st.passed ? 'Passed ✓' : `${st.n ? `${Math.round(st.acc * st.n)} of ${st.n < LEVEL_WINDOW ? st.n : `the last ${LEVEL_WINDOW}`} right · ` : ''}goal: ${need} of ${LEVEL_WINDOW}`}`,
      st && st.passed && current < list.length - 1 ? [' ', h('a', { class: 'xref', href: `#/ex/${ex.id}/${current + 1}`, onclick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); choose(current + 1); } }, `Go on to level ${current + 2} ›`)] : null));
  };
  draw();
  return { el, draw };
}

function renderTools() {
  pageno.textContent = 'A';
  app.append(titleBlock('A.', 'Tools', 'exercises, calculators, and a piano, drone, metronome and tuner'));
  const jump = h('p', { class: 'tool-jump' });
  app.append(jump);
  const jumpTo = (el, label) => h('button', { class: 'chip', onclick: () => el.scrollIntoView({ block: 'start' }) }, label);
  for (const [group, list] of TOOL_GROUPS) {
    let col = 0; // a tile with nothing to stand beside it takes the whole row
    const wide = list.map(([, , parts], i) => { const w = !!parts || (col === 0 && (!list[i + 1] || !!list[i + 1][2])); col = w ? 0 : 1 - col; return w; });
    const section = h('section', { class: 'tool-group' }, h('h3', { class: 'part-h' }, group), h('div', { class: 'tool-grid' }, list.map(([e, hint, parts, one], i) => h('div', { class: 'tool-tile' + (wide[i] ? ' wide' : '') },
      h('a', { class: 'tool-link', href: `#/ex/${e.id}${one ? '/' + one.task : ''}` }, h('b', {}, one ? one.title : e.title.replace(' (Absolute Pitch)', '')), h('small', {}, hint)),
      parts ? h('div', { class: 'tool-parts' }, parts.map(([task, label]) => h('a', { href: `#/ex/${e.id}/${task}` }, label))) : null))));
    app.append(section);
    jump.append(jumpTo(section, group));
  }
  const calc = h('section', { class: 'tool-group' }, h('h3', { class: 'part-h' }, 'Calculators'), h('div', { class: 'tool-grid' }, CALCULATORS.map(([id, title, hint]) => h('div', { class: 'tool-tile' }, h('a', { class: 'tool-link', href: '#/calc/' + id }, h('b', {}, title), h('small', {}, hint))))));
  app.append(calc);
  jump.append(jumpTo(calc, 'Calculators'));
  const host = h('div', { class: 'tool-aids' }, h('h3', { class: 'part-h' }, 'Practice Aids'));
  app.append(host);
  cleanup = mountTools(host);
  jump.append(...[...host.querySelectorAll('.tool')].map((c) => jumpTo(c, c.querySelector('h3').textContent)));
}

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = getSettings().theme;
  document.documentElement.dataset.theme = t === 'dark' || (t === 'auto' && darkQuery.matches) ? 'dark' : 'light';
}
darkQuery.addEventListener('change', applyTheme);
applyTheme();

const TABS = { '': 'Contents', learn: 'Lessons', glossary: 'Glossary', tools: 'Tools', stats: 'Progress', settings: 'Settings' };
const LEARN_PAGES = { history: 'Music History', composers: 'Composers', curriculum: 'Course of Study' };
/** What a page is called on the back button and in the path at the top. */
function pageName(path) {
  const [page, arg] = path.split('/');
  if (page === 'ex') return byId[arg]?.title || 'Contents';
  if (page === 'course') return courseById[arg]?.title || 'Contents';
  if (page === 'exam') return courseById[arg] ? 'Examination' : 'Contents';
  if (page === 'calc') return CALCULATORS.find(([id]) => id === arg)?.[1] || 'Tools';
  if (page === 'learn' && arg) return LEARN_PAGES[arg] || CHAPTERS[arg]?.title || (byId[arg] ? `Lesson: ${byId[arg].title}` : 'Lessons');
  return TABS[page] || 'Contents';
}
/** The pages above this one, outermost first. */
function parentsOf(path) {
  const [page, arg] = path.split('/');
  if (page === 'ex') return [lastOf(['', 'tools']) || ''];
  if (page === 'exam') return ['learn', 'course/' + arg];
  if (page === 'course') return ['learn'];
  if (page === 'calc') return ['tools'];
  if (page === 'learn' && arg) return CHAPTERS[arg] ? ['learn', 'course/' + CHAPTERS[arg].course.id] : ['learn'];
  return [];
}

let routeToken = 0;
function route() {
  leave();
  const token = ++routeToken, alive = () => token === routeToken;
  if (cleanup) { cleanup(); cleanup = null; }
  document.querySelectorAll('.modal-wrap .icon-btn').forEach((b) => b.click());
  clear(app);
  gearBtn.hidden = true; lessonBtn.hidden = true; pageno.textContent = '';
  plate.textContent = `E.T. ${String(totalAnswers()).padStart(4, '0')}`;
  const path = norm(location.hash), y = arrive(path);
  const [page, arg, arg2] = path.split('/');
  const parents = parentsOf(path), prev = previous() ?? parents.at(-1);
  backBtn.hidden = prev == null;
  if (prev != null) { backBtn.textContent = '‹ ' + pageName(prev); backBtn.setAttribute('aria-label', 'Back to ' + pageName(prev)); }
  crumbs.hidden = !parents.length;
  clear(crumbs).append(...parents.flatMap((p) => [h('a', { href: '#/' + p }, pageName(p)), ' › ']), h('span', { 'aria-current': 'page' }, pageName(path)));
  document.title = path ? `${pageName(path)} · Ear Trainer` : 'Ear Trainer';
  if (page === 'ex') { setNav(parents[0] || 'home'); renderExercise(arg, arg2); }
  else if (page === 'course' && courseById[arg]) { setNav('learn'); coursePage(app, arg, titleBlock); }
  else if (page === 'exam' && courseById[arg]) { setNav('learn'); examPage(app, arg, titleBlock, alive); }
  else if (page === 'learn') { setNav('learn'); if (arg) renderLessonPage(arg); else renderLessonIndex(); }
  else if (page === 'glossary') { setNav('glossary'); glossaryPage(app, titleBlock, alive); }
  else if (page === 'stats') { setNav('stats'); renderStats(); }
  else if (page === 'settings') { setNav('settings'); renderSettings(); }
  else if (page === 'calc' && CALCULATORS.some(([id]) => id === arg)) { setNav('tools'); cleanup = calculatorPage(app, arg, titleBlock); }
  else if (page === 'tools') { setNav('tools'); renderTools(); }
  else { setNav('home'); renderHome(); }
  if (alive()) restoreScroll(y, alive);
}
/** Show another page in place of this one, for an address that leads nowhere. */
function redirect(hash) { history.replaceState(history.state, '', hash); route(); }

backBtn.onclick = () => { if (!goBack()) location.hash = '#/' + (parentsOf(norm(location.hash)).at(-1) ?? ''); };
// A link to the page you are on (such as the tab already open) goes to its top.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && norm(a.getAttribute('href')) === norm(location.hash)) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
});
history.scrollRestoration = 'manual';
window.addEventListener('pagehide', leave);
window.addEventListener('hashchange', route);
// Ask the browser not to evict saved progress.
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
// The rhythm study used to keep its own latency setting; carry it over once.
{ const old = getExSettings('rhythmtap', {}).offset; if (old && !getSettings().latency) { saveSettings({ latency: old }); const { offset, ...rest } = getExSettings('rhythmtap', {}); saveExSettings('rhythmtap', rest); } }
document.addEventListener('pointerdown', function first() { unlockAudio(); preloadInstrument(); document.removeEventListener('pointerdown', first); }, { once: true });
// Notation is drawn with the music font, so wait for it before the first render.
(document.fonts ? Promise.race([document.fonts.load('40px Bravura'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(route);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
    .then((reg) => setTimeout(() => reg.active?.postMessage('cache-samples'), 15000)).catch(() => {});
}
