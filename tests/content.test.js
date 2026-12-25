import './browser-stubs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readShell } from '../tools/stamp.js';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { COURSES, CHAPTERS, TERMS, RELATED, relatedTo, courseById } from '../js/courses.js';
import { parseContent, wordCount, cardsOf, termsOf } from '../js/content.js';
import { parseExample } from '../js/lesson.js';
import { KEY_NAMES, makeKey } from '../js/theory.js';
import { METERS } from '../js/rhythm.js';
import { LESSONS } from '../js/lessons.js';
import { LEVELS } from '../js/levels.js';
import { basicTerms, courseTerms, mergeTerms, searchTerms, fold } from '../js/glossary.js';
import { backIndex } from '../js/nav.js';

const root = new URL('../', import.meta.url), text = (p) => readFileSync(new URL(p, root), 'utf8');
const raw = Object.fromEntries(COURSES.map((c) => [c.id, text(`content/${c.id}.txt`)]));
const parsed = Object.fromEntries(COURSES.map((c) => [c.id, parseContent(raw[c.id])]));
const chapters = Object.assign({}, ...Object.values(parsed));
const exIds = readdirSync(new URL('js/exercises/', root)).flatMap((f) => [...text('js/exercises/' + f).matchAll(/^\s+id: '([a-z]+)'/gm)].map((m) => m[1]));

test('the catalogue and the content files agree', () => {
  for (const c of COURSES) assert.deepEqual(Object.keys(parsed[c.id]), c.chapters.map(([id]) => id), c.id);
});
test('every chapter has substance, a self-check and an assignment', () => {
  for (const [id, b] of Object.entries(chapters)) {
    assert.ok(wordCount(b) >= 350, `${id}: ${wordCount(b)} words`);
    assert.ok(b.some((x) => x.quiz), `${id}: no questions`);
    assert.ok(b.some((x) => x.essays), `${id}: no assignment`);
  }
});
test('every music history chapter ends its reading with one "Good to know" section', () => {
  for (const c of COURSES.filter((c) => c.group === 'Music History')) for (const [id] of c.chapters) {
    const b = chapters[id], x = b.filter((k) => k.extras);
    assert.equal(x.length, 1, id); assert.ok(x[0].extras.length >= 3, id);
    const bare = b.filter((k) => !k.extras), terms = termsOf(b);
    assert.deepEqual(cardsOf(id, b, terms), cardsOf(id, bare, terms), `${id}: extras must not become review cards`);
  }
});
test('questions have four different answers, one of them right', () => {
  for (const [id, b] of Object.entries(chapters)) for (const q of b.filter((x) => x.quiz).flatMap((x) => x.quiz)) {
    assert.equal(new Set(q.o).size, 4, `${id}: ${q.q}`); assert.ok(q.o[q.a], `${id}: ${q.q}`);
  }
});
test('review cards have unique keys', () => {
  for (const [cid, chs] of Object.entries(parsed)) {
    const terms = Object.values(chs).flatMap(termsOf), keys = Object.entries(chs).flatMap(([id, b]) => cardsOf(id, b, terms)).map((c) => c.key);
    assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], cid);
  }
});
test('tables are rectangular', () => {
  for (const [id, b] of Object.entries(chapters)) for (const { table: t } of b.filter((x) => x.table)) t.rows.forEach((r) => assert.equal(r.length, t.head.length, `${id}: ${r.join(' | ')}`));
});
test('links lead somewhere', () => {
  for (const [cid, t] of Object.entries(raw)) {
    for (const [, k, id] of t.matchAll(/\[\[(ex:|course:)?([a-z0-9-]+)\|/g)) assert.ok(k === 'ex:' ? exIds.includes(id) : k ? courseById[id] : CHAPTERS[id] || LESSONS[id], `${cid}: ${k || ''}${id}`);
    for (const [, id] of t.matchAll(/^! .* > (.+)$/gm)) assert.ok(exIds.includes(id), `${cid}: exercise ${id}`);
  }
});
test('music examples parse, fill their bars and keep both staves together', () => {
  for (const [id, b] of Object.entries(chapters)) for (const { music: m } of b.filter((x) => x.music)) {
    const at = `${id}: ${m.n.slice(0, 50)}`;
    assert.ok(!m.key || m.key === 'G♭' || KEY_NAMES.major.includes(m.key) || KEY_NAMES.minor.includes(m.key), at);
    assert.ok(!m.meter || METERS[m.meter], at);
    const lens = m.n.split(' // ').map((s) => parseExample(s, { key: m.key ? makeKey(m.key, m.mode || 'major') : null, meter: m.meter }).map((x) => x.reduce((a, e) => a + e.ticks, 0)));
    if (lens[1]) assert.deepEqual(lens[1], lens[0], at);
    if (m.meter && m.barlines !== false) { const full = METERS[m.meter].beats * 12; lens[0].forEach((t, i) => assert.ok(t === full || (t < full && (i === 0 || i === lens[0].length - 1)), `${at} bar ${i + 1}: ${t} of ${full}`)); }
  }
});
test('every composer has dates and leads to a history chapter, and back', () => {
  for (const [id] of COURSES.filter((c) => c.group === 'Composers').flatMap((c) => c.chapters)) {
    assert.match(CHAPTERS[id].era, /\d{4}/, id);
    assert.ok(relatedTo(id).length, `${id}: no related chapter`);
    for (const x of relatedTo(id)) { assert.equal(CHAPTERS[x]?.course.group, 'Music History', `${id}: ${x}`); assert.ok(relatedTo(x).includes(id), x); }
  }
  for (const id of Object.keys(RELATED)) assert.ok(CHAPTERS[id], id);
});
test('terms of study point at real courses and levels', () => {
  for (const t of TERMS) { t.courses.forEach((c) => assert.ok(courseById[c], c)); t.skills.forEach(([id, n]) => { assert.ok(exIds.includes(id), id); if (id !== 'progressive') assert.ok(LEVELS[id].length >= n, `${id} has fewer than ${n} levels`); }); }
});

test('the offline list names every file of the app, and nothing that is missing', () => {
  const { SHELL, PIANO } = readShell();
  const files = (d, ext) => readdirSync(new URL(d, root)).filter((f) => f.endsWith(ext)).map((f) => `${d}/${f}`);
  for (const f of [...files('js', '.js'), ...files('js/exercises', '.js'), ...files('content', '.txt'), ...files('css', '.css'), ...files('fonts', '.woff2')]) assert.ok(SHELL.includes(f), `${f} is not cached`);
  assert.deepEqual(files('audio/piano', '.mp3').sort(), PIANO.slice().sort());
  for (const f of SHELL) assert.ok(existsSync(new URL(f, root)), `${f} does not exist`);
});

test('the offline version was raised after the last change', () => {
  const { VERSION, fingerprint } = readShell();
  assert.equal(VERSION.split('-')[1], fingerprint, 'files of the app have changed: run `npm run stamp`');
});

test('every ranked repertoire work has a matching, complete analysis', () => {
  const raw = readFileSync(new URL('../content/r1.txt', import.meta.url), 'utf8');
  for (const ch of raw.split(/^(?=# )/m).filter((c) => c.trim())) {
    const id = ch.split('\n')[0];
    const ranks = [...ch.matchAll(/^\| (\d+) \|/gm)].map((m) => +m[1]);
    assert.deepEqual(ranks, ranks.map((_, i) => i + 1), id + ' ranks run in order');
    const works = ch.split(/^(?=### |## )/m).filter((s) => /^### (\d+\. |Also: )/.test(s));
    const seen = new Set(works.map((w) => +(/^### (\d+)/.exec(w)?.[1] || 0)));
    for (const r of ranks) assert.ok(seen.has(r), `${id} rank ${r} is analysed`);
    for (const w of works) for (const part of ['Context', 'Form', 'Melody', 'Harmony']) assert.ok(w.includes(`- **${part}**: `), `${id} ${w.split('\n')[0]} has ${part}`);
  }
});

test('the glossary holds every course term and every basic term, each leading to a page that exists', () => {
  const list = [...basicTerms(), ...COURSES.flatMap((c) => courseTerms(c, parsed[c.id]))], entries = mergeTerms(list), keys = new Set(entries.map((e) => e.key));
  for (const [id, b] of Object.entries(chapters)) for (const t of termsOf(b)) assert.ok(keys.has(fold(t)), `${id}: ${t}`);
  for (const t of list) {
    const id = t.href.replace('#/learn/', '');
    assert.ok(CHAPTERS[id] || LESSONS[id], t.href);
    assert.ok(t.term && t.def && !/undefined/.test(t.term + t.def), `${t.term}: ${t.def}`);
  }
  assert.equal(new Set(entries.map((e) => e.key)).size, entries.length);
  assert.equal(searchTerms(entries, 'takadimi').named[0].term, 'Takadimi');
  assert.equal(searchTerms(entries, 'rubato').named[0].key.startsWith('rubato'), true);
});

test('back skips the levels of one study and finds the page before it', () => {
  const trail = ['tools', 'ex/harmony', 'ex/harmony/bass', 'ex/harmony/2'].map((path) => ({ path }));
  assert.equal(backIndex(trail, 3), 0);
  assert.equal(backIndex(trail, 0), -1);
});
