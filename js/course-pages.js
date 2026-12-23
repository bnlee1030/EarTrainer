// Pages for the courses: catalogue, course contents, chapters, exams and the degree plan with its transcript.
import { h, clear, toast } from './ui.js';
import { COURSES, CHAPTERS, courseById, TERMS, termChapters, relatedTo } from './courses.js';
import { loadCourse, loadCards, wordCount } from './content.js';
import { renderLesson, markup } from './lesson.js';
import { getProgress, markRead, saveExam, bestExam, srsAnswer } from './storage.js';
import { LEVELS, passed } from './levels.js';
import { UNITS } from './curriculum.js';
import { shuffle } from './theory.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX'];
export const PASS_MARK = 70;
export const gradeOf = (pct) => (pct >= 93 ? 'A' : pct >= 90 ? 'A−' : pct >= 87 ? 'B+' : pct >= 83 ? 'B' : pct >= 80 ? 'B−' : pct >= 77 ? 'C+' : pct >= 73 ? 'C' : pct >= PASS_MARK ? 'C−' : 'F');
const readCount = (chapters) => { const r = getProgress().read; return chapters.filter(([id]) => r[id]).length; };

const tocRow = (href, num, title, desc, right = '') => h('a', { href }, h('div', { class: 'toc-line' }, h('span', { class: 'toc-num' }, num), h('span', { class: 'toc-title' }, title), h('span', { class: 'toc-dots' }), h('span', { class: 'toc-pct' }, right)), desc ? h('div', { class: 'toc-desc' }, desc) : null);

export function catalogue(group = null) {
  const wrap = h('div');
  for (const g of [...new Set(COURSES.map((c) => c.group))]) {
    if (group && g !== group) continue;
    const toc = h('div', { class: 'toc' });
    COURSES.filter((c) => c.group === g).forEach((c, i) => { const best = bestExam(c.id); toc.append(tocRow('#/course/' + c.id, ROMAN[i] + '.', c.title, `${c.sub} · ${readCount(c.chapters)} of ${c.chapters.length} chapters read`, best >= 0 ? gradeOf(best) : '')); });
    wrap.append(h('div', { class: 'part' }, h('div', { class: 'part-h' }, g), toc));
  }
  return wrap;
}

// Names filed under something other than their last word.
const FILED = { 'c-josquin': 'Josquin', 'c-hildegard': 'Hildegard', 'c-dufay': 'Du Fay', 'c-vaughan-williams': 'Vaughan Williams' };
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').toLowerCase();
const fileName = (c) => fold(FILED[c.id] || c.title.split(' ').pop());
const firstYear = (c) => +c.era.match(/\d{4}/)[0];

/** Every composer on one page: by importance within the period, by date of birth, or A to Z. */
export function composersPage(app, titleBlock) {
  const courses = COURSES.filter((c) => c.group === 'Composers'), all = courses.flatMap((c) => c.chapters.map(([id]) => CHAPTERS[id]));
  app.append(titleBlock('', 'Composers', `${all.length} lives, with their music, style and influence`));
  let order = 'rank';
  const list = h('div'), note = h('p', { class: 'caption center' });
  const find = h('input', { type: 'search', placeholder: 'Find a composer', 'aria-label': 'Find a composer', oninput: () => draw() });
  const modes = [['rank', 'By importance'], ['born', 'By birth'], ['az', 'A–Z']];
  const seg = h('div', { class: 'seg' }, modes.map(([k, label]) => h('button', { class: 'seg-btn', onclick: () => { order = k; draw(); } }, label)));
  const row = (c, num) => tocRow('#/learn/' + c.id, num, c.title, `${c.era} · ${c.subtitle}`, getProgress().read[c.id] ? '✓' : '');
  const draw = () => {
    [...seg.children].forEach((b, i) => { b.classList.toggle('on', modes[i][0] === order); b.setAttribute('aria-pressed', modes[i][0] === order); });
    const q = fold(find.value.trim()), hit = (c) => fold(`${c.title} ${c.subtitle} ${c.era}`).includes(q);
    clear(list);
    if (order === 'rank') {
      for (const course of courses) {
        const rows = course.chapters.map(([id]) => CHAPTERS[id]).filter(hit);
        if (rows.length) list.append(h('div', { class: 'part' }, h('a', { class: 'part-h part-link', href: '#/course/' + course.id }, course.title), h('div', { class: 'toc' }, rows.map((c) => row(c, c.index + 1 + '.')))));
      }
    } else {
      const rows = all.filter(hit).sort(order === 'born' ? (a, b) => firstYear(a) - firstYear(b) : (a, b) => fileName(a).localeCompare(fileName(b)) || a.title.localeCompare(b.title));
      if (rows.length) list.append(h('div', { class: 'toc' }, rows.map((c) => row(c, ''))));
    }
    if (!list.childNodes.length) list.append(h('p', { class: 'caption center' }, 'No composer here matches that.'));
    note.textContent = order === 'rank' ? 'Most important first within each period. The order follows the usual weight given in surveys and concert life; it is a matter of judgement, and a good thing to argue with.' : '';
    note.hidden = !note.textContent;
  };
  app.append(find, seg, note, list);
  draw();
}

export function coursePage(app, id, titleBlock) {
  const c = courseById[id], best = bestExam(id);
  app.append(titleBlock('', c.title, c.sub, best >= 0 ? `(best exam ${best}% · ${gradeOf(best)})` : null));
  const next = c.chapters.find(([x]) => !getProgress().read[x]);
  app.append(h('div', { class: 'controls center' }, next ? h('a', { class: 'btn primary', href: '#/learn/' + next[0] }, readCount(c.chapters) ? 'Continue reading' : 'Begin reading') : null, h('a', { class: 'btn', href: '#/exam/' + id }, 'Take the exam')));
  const toc = h('div', { class: 'toc', style: { marginTop: '16px' } });
  c.chapters.forEach(([x, title, sub, era], i) => toc.append(tocRow('#/learn/' + x, ROMAN[i] + '.', title, [era, sub].filter(Boolean).join(' · '), getProgress().read[x] ? '✓' : '')));
  app.append(toc);
}

/** Render a chapter; `alive()` says whether this page is still the one on screen. */
export async function chapterPage(app, id, titleBlock, alive) {
  const c = CHAPTERS[id], list = c.course.chapters;
  app.append(titleBlock(`${c.course.title} · ${ROMAN[c.index]}.`, c.title, c.subtitle, h('a', { href: '#/course/' + c.course.id }, 'All chapters ›')));
  const meta = h('p', { class: 'era' }, c.era);
  const body = h('div', { class: 'lesson' }, h('p', { class: 'caption' }, 'Loading…'));
  app.append(meta, body);
  let chapters;
  try { chapters = await loadCourse(c.course.id); } catch (e) { if (alive()) clear(body).append(h('p', { class: 'caption bad' }, `This chapter could not be loaded (${e.message}). Open it once while online and it will be kept for offline reading.`)); return; }
  if (!alive()) return;
  const blocks = chapters[id];
  meta.textContent = [c.era, `about ${Math.max(1, Math.round(wordCount(blocks) / 200))} minutes`].filter(Boolean).join(' — ');
  renderLesson(clear(body), blocks, { chapter: id });
  const done = h('button', { class: 'btn', onclick: () => { const on = !getProgress().read[id]; markRead(id, on); draw(); if (on) toast('Marked as read. Its cards now appear in Course Review.'); } });
  const draw = () => { const on = !!getProgress().read[id]; done.textContent = on ? 'Read ✓' : 'Mark as read'; done.classList.toggle('on', on); };
  draw();
  const prev = list[c.index - 1], next = list[c.index + 1];
  const related = relatedTo(id);
  if (related.length) app.append(h('p', { class: 'related' }, h('i', {}, c.course.group === 'Composers' ? 'Background in the history courses: ' : 'Composers in depth: '), related.flatMap((x, i) => [i ? ' · ' : '', h('a', { href: '#/learn/' + x }, CHAPTERS[x].title)])));
  app.append(h('div', { class: 'controls center' }, done, h('a', { class: 'btn', href: '#/ex/histreview' }, 'Review cards')),
    h('div', { class: 'lesson-nav' }, prev ? h('a', { href: '#/learn/' + prev[0] }, `‹ ${ROMAN[c.index - 1]}. ${prev[1]}`) : h('span'), h('a', { class: 'up', href: '#/course/' + c.course.id }, 'All chapters'), next ? h('a', { href: '#/learn/' + next[0] }, `${ROMAN[c.index + 1]}. ${next[1]} ›`) : h('a', { href: '#/exam/' + c.course.id }, 'Take the exam ›')));
}

export const EXAM_LENGTH = 40;
/** Choose exam questions: spread evenly over the chapters, written questions before glossary cards. */
export function examPaper(cards, n = EXAM_LENGTH) {
  const by = {};
  cards.forEach((c) => (by[c.chapter] ||= []).push(c));
  const piles = shuffle(Object.values(by)).map((p) => [...shuffle(p.filter((c) => !c.term)), ...shuffle(p.filter((c) => c.term))]);
  const out = [];
  while (out.length < n && piles.some((p) => p.length)) for (const p of piles) if (p.length && out.length < n) out.push(p.shift());
  return shuffle(out);
}

export async function examPage(app, id, titleBlock, alive) {
  const c = courseById[id];
  app.append(titleBlock('', `Examination: ${c.title}`, `${EXAM_LENGTH} questions from the whole course; no feedback until the end; ${PASS_MARK}% passes`));
  const host = h('div', { class: 'quiz' }, h('p', { class: 'caption' }, 'Loading…'));
  app.append(host);
  let cards;
  try { cards = await loadCards([id]); } catch (e) { if (alive()) clear(host).append(h('p', { class: 'caption bad' }, `The exam could not be loaded (${e.message}).`)); return; }
  if (!alive()) return;
  const paper = examPaper(cards).map((q) => ({ ...q, order: shuffle(q.o.map((_, i) => i)) }));
  const ans = paper.map(() => null);
  let i = 0;
  const draw = () => {
    const q = paper[i];
    clear(host).append(
      h('p', { class: 'score' }, `Question ${i + 1} of ${paper.length} · ${ans.filter((a) => a != null).length} answered`),
      h('p', { class: 'hist-q-text', html: markup(q.q) }),
      h('div', { class: 'quiz-opts' }, q.order.map((k) => h('button', { class: 'quiz-opt' + (ans[i] === k ? ' right' : ''), 'aria-pressed': String(ans[i] === k), onclick: () => { ans[i] = k; draw(); } }, h('span', { html: markup(q.o[k]) })))),
      h('div', { class: 'controls center' }, h('button', { class: 'btn', disabled: i === 0, onclick: () => { i--; draw(); } }, 'Back'),
        i < paper.length - 1 ? h('button', { class: 'btn primary', onclick: () => { i++; draw(); } }, 'Next') : null,
        h('button', { class: 'btn' + (i === paper.length - 1 ? ' primary' : ''), onclick: () => { const left = ans.filter((a) => a == null).length; if (!left || confirm(`${left} question${left > 1 ? 's are' : ' is'} unanswered and will be marked wrong. Hand in anyway?`)) finish(); } }, 'Hand in')));
  };
  const finish = () => {
    const right = paper.filter((q, k) => ans[k] === q.a).length, pct = Math.round((100 * right) / paper.length);
    saveExam(id, pct);
    paper.forEach((q, k) => srsAnswer(q.key, ans[k] === q.a));
    const missed = paper.map((q, k) => [q, ans[k]]).filter(([q, a]) => a !== q.a);
    clear(host).append(h('p', { class: 'exam-grade' }, `${gradeOf(pct)}`), h('p', { class: 'center' }, `${right} of ${paper.length} (${pct}%) — ${pct >= PASS_MARK ? 'passed' : `not yet a pass; ${PASS_MARK}% is needed`}`),
      missed.length ? h('p', { class: 'caption center' }, 'The questions you missed have been added to Course Review.') : null,
      ...missed.map(([q, a]) => h('div', { class: 'quiz-q' }, h('p', { html: markup(q.q) }), h('p', { class: 'small', html: `${a == null ? 'Not answered' : 'You answered: ' + markup(q.o[a])}. <b>Answer: ${markup(q.o[q.a])}.</b> ${markup(q.why || '')}` }), h('p', { class: 'caption' }, h('a', { class: 'xref', href: '#/learn/' + q.chapter }, CHAPTERS[q.chapter].title)))),
      h('div', { class: 'controls center' }, h('a', { class: 'btn', href: '#/course/' + id }, 'Back to the course'), h('a', { class: 'btn', href: '#/learn/curriculum' }, 'Transcript')));
    window.scrollTo(0, 0);
  };
  clear(host).append(h('p', {}, `The paper is drawn afresh each time from ${cards.length} questions. You can go back and change answers until you hand it in. Your best result goes on your transcript.`), h('div', { class: 'controls center' }, h('button', { class: 'btn primary big', onclick: draw }, 'Begin')));
}

// ---------- the degree ----------
export function skillDone([ex, n]) { return Array.from({ length: n }, (_, k) => passed(ex, k)).filter(Boolean).length; }
export function termStatus(t) {
  let done = 0, total = 0;
  t.courses.forEach((id) => { const ch = termChapters(id, t.half); done += readCount(ch); total += ch.length; if (t.half !== 'first') { total += 3; if (bestExam(id) >= PASS_MARK) done += 3; } });
  t.skills.forEach((s) => { done += skillDone(s); total += s[1]; });
  return { done, total, pct: Math.floor((100 * done) / total) };
}
/** The first term with work outstanding. */
export const currentTerm = () => TERMS.find((t) => termStatus(t).pct < 100) || TERMS[TERMS.length - 1];

export function degreePage(app, titleBlock, exById) {
  const st = TERMS.map(termStatus), pct = Math.floor((100 * st.reduce((a, x) => a + x.done, 0)) / st.reduce((a, x) => a + x.total, 0));
  app.append(titleBlock('', 'Course of Study', 'a four-year undergraduate sequence', `(${pct}% complete)`));
  app.append(h('div', { class: 'lesson' }, h('p', { class: 'lesson-p', html: markup('Each term pairs **academic courses** (read the chapters, then pass the exam at 70%) with **skills** (reach the named level of each study, at 85% over 20 answers). Four to six hours a week is a realistic pace. Work through the terms in order, or go straight to what you need.') })));
  TERMS.forEach((t, k) => {
    const cur = currentTerm() === t;
    const box = h('details', { class: 'term', open: cur }, h('summary', {}, h('span', {}, t.name), h('span', { class: 'toc-pct' }, st[k].pct + '%')), h('div', { class: 'term-bar' }, h('div', { style: { width: st[k].pct + '%' } })));
    t.courses.forEach((id) => {
      const c = courseById[id], ch = termChapters(id, t.half), best = bestExam(id);
      const range = t.half === 'all' ? '' : `, chapters ${ROMAN[c.chapters.indexOf(ch[0])]}–${ROMAN[c.chapters.indexOf(ch[ch.length - 1])]}`;
      box.append(h('p', { class: 'term-row' }, h('a', { class: 'xref', href: '#/course/' + id }, c.title + range), h('span', {}, `${readCount(ch)}/${ch.length} read${t.half === 'first' ? '' : best >= 0 ? ` · exam ${best}% (${gradeOf(best)})` : ' · exam to take'}`)));
    });
    t.skills.forEach(([ex, n]) => {
      const goal = ex === 'progressive' ? `through unit ${ROMAN[n - 1]}, ${UNITS[n - 1].title}` : `to level ${n}, “${LEVELS[ex][n - 1][0]}”`;
      box.append(h('p', { class: 'term-row' }, h('a', { class: 'xref', href: '#/ex/' + ex }, exById[ex].title), h('span', {}, `${goal} · ${skillDone([ex, n])}/${n}`)));
    });
    app.append(box);
  });
  const taken = COURSES.filter((c) => bestExam(c.id) >= 0);
  app.append(h('h2', { class: 'lesson-h' }, 'Transcript'));
  app.append(taken.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'lesson-table' }, h('thead', {}, h('tr', {}, ['Course', 'Best', 'Grade', 'Attempts'].map((x) => h('th', {}, x)))),
    h('tbody', {}, taken.map((c) => h('tr', {}, [c.title, bestExam(c.id) + '%', gradeOf(bestExam(c.id)), getProgress().exams[c.id].length].map((x) => h('td', {}, x))))))) : h('p', { class: 'caption' }, 'No examinations taken yet.'));
  app.append(h('h2', { class: 'lesson-h' }, 'What an app cannot give you'), h('div', { class: 'lesson' }, h('p', { class: 'lesson-p', html: markup('This covers the academic and aural core of a degree. It does not replace **lessons with a teacher**, **ensemble playing**, **recitals**, or having your essays and compositions **read by someone who will argue with you**, and it awards no credential. Seek those out alongside it: join a choir or orchestra, take lessons, and show your written assignments to a knowledgeable friend.') })));
}
export { ROMAN };
