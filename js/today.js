// Today's practice: a short daily plan built from due reviews, the current term's skills, weak spots and the next chapter.
import { h, clear, toast } from './ui.js';
import { getStats, getSrs, srsDue, getProgress, getToday, saveToday, dayKey, onRecord } from './storage.js';
import { LEVELS, nextLevel, passed } from './levels.js';
import { UNITS } from './curriculum.js';
import { CHAPTERS, termChapters } from './courses.js';
import { currentTerm } from './course-pages.js';

// answers that make a fair portion of each study (dictation and singing file one answer per note)
const PORTION = { progressive: 30, dictation: 16, rhythmdict: 14, rhythmtap: 5, errors: 6, counterpoint: 1, harmony: 10, earplay: 12, harmonize: 8, singing: 12 };
const portion = (id) => PORTION[id] || 12;

// Everyone starts with these three: notes in a key, distances and rhythm.
export const FOUNDATIONS = ['degrees', 'intervals', 'rhythmdict'];
// after them, studies never tried come up in this order; reading and written work wait until the ear has a start
const ORDER = [...FOUNDATIONS, 'progressive', 'chords', 'progressions', 'rhythmtap', 'dictation', 'scales', 'harmony', 'errors'];
const place = (id) => (ORDER.indexOf(id) + 1 || 99);
const started = (id) => LEVELS[id].some((_, k) => passed(id, k));

/** Days since each exercise was last practised (Infinity if never). */
export function lastPractised(days, today = new Date()) {
  const out = {};
  Object.entries(days).forEach(([d, v]) => { const ago = Math.round((new Date(dayKey(today)) - new Date(d)) / 864e5); Object.keys(v.ex || {}).forEach((id) => { out[id] = Math.min(out[id] ?? Infinity, ago); }); });
  return out;
}

export function buildPlan() {
  const st = getStats(), term = currentTerm(), ago = lastPractised(st.days), steps = [];
  const due = srsDue(Object.keys(getSrs())).length, anyRead = Object.keys(getProgress().read).length > 0;
  if (due || anyRead) steps.push({ kind: 'ex', id: 'histreview', n: due ? Math.min(20, Math.max(5, due)) : 8, why: due ? `${due} card${due > 1 ? 's' : ''} due for review` : 'new cards from your reading' });
  const base = FOUNDATIONS.filter((id) => !started(id));
  // what you keep getting wrong comes first
  const weak = Object.entries(st.ex).map(([id, e]) => [id, e.recent.length, e.recent.reduce((a, b) => a + b, 0) / Math.max(1, e.recent.length)])
    .filter(([id, n, acc]) => n >= 10 && acc < 0.85 && !base.includes(id) && id !== 'histreview').sort((a, b) => a[2] - b[2])[0];
  if (weak) steps.push({ kind: 'ex', id: weak[0], n: portion(weak[0]), why: `a weak spot: ${Math.round(weak[2] * 100)}% recently` });
  const open = term.skills.filter(([id, n]) => id !== weak?.[0] && Array.from({ length: n }, (_, k) => passed(id, k)).some((x) => !x))
    .sort((a, b) => (ago[b[0]] ?? 99) - (ago[a[0]] ?? 99) || place(a[0]) - place(b[0]));
  (base.length ? base.map((id) => [id, 1]) : open.slice(0, 2)).forEach(([id, n]) => {
    if (id === 'progressive') { const u = Array.from({ length: n }, (_, k) => k).find((k) => !passed(id, k)); steps.push({ kind: 'ex', id, n: portion(id), why: `unit ${u + 1}: ${UNITS[u].title}`, level: u }); return; }
    const l = nextLevel(id); steps.push({ kind: 'ex', id, n: portion(id), level: l, why: `level ${l + 1}: ${LEVELS[id][l][0]}` });
  });
  const read = getProgress().read;
  const ch = term.courses.flatMap((c) => termChapters(c, term.half)).filter(([id]) => !read[id]);
  if (ch.length) steps.push({ kind: 'read', id: ch[0][0], n: 1, why: CHAPTERS[ch[0][0]].course.title });
  return { d: dayKey(), steps: steps.map((s) => ({ ...s, done: 0 })) };
}

export function todayPlan() {
  let p = getToday();
  if (!p || p.d !== dayKey()) { p = buildPlan(); saveToday(p); }
  p.steps.forEach((s) => { if (s.kind === 'read') s.done = getProgress().read[s.id] ? 1 : 0; });
  return p;
}
export const stepHref = (s) => (s.kind === 'read' ? '#/learn/' + s.id : `#/ex/${s.id}${s.level != null ? '/' + s.level : ''}`);
const nextStep = (p) => p.steps.find((s) => s.done < s.n);
onRecord((exId) => {
  const p = getToday();
  if (!p || p.d !== dayKey()) return;
  const s = p.steps.find((x) => x.kind === 'ex' && x.id === exId && x.done < x.n);
  if (!s) return;
  s.done++; saveToday(p);
  if (s.done === s.n) toast(nextStep(todayPlan()) ? 'That’s this step done. Go on to the next when you’re ready.' : 'Today’s practice is complete.');
});

const nameOf = (s, exById) => (s.kind === 'read' ? CHAPTERS[s.id].title : exById[s.id].title);

/** The card on the contents page. */
export function todayCard(exById) {
  const p = todayPlan(), n = nextStep(p);
  const fin = p.steps.filter((s) => s.done >= s.n).length;
  return h('section', { class: 'today' }, h('div', { class: 'part-h' }, 'Today’s practice'),
    h('ol', {}, p.steps.map((s) => h('li', { class: s.done >= s.n ? 'done' : '' }, h('a', { href: stepHref(s) }, s.kind === 'read' ? 'Read: ' : '', nameOf(s, exById)), h('small', {}, ` ${s.why}${s.done >= s.n ? ' ✓' : s.done ? ` · ${s.done} of ${s.n}` : ''}`)))),
    h('div', { class: 'controls center' }, n ? h('a', { class: 'btn primary big', href: stepHref(n) }, fin || n.done ? 'Continue' : 'Begin') : h('p', { class: 'it' }, 'All done for today.'),
      h('button', { class: 'chip', onclick: () => { saveToday(null); location.reload(); } }, n ? 'draw up a new plan' : 'another round')));
}

/** A line on an exercise or chapter page showing where it stands in today's plan. Returns { el, stop }. */
export function todayBar(kind, id, exById) {
  const el = h('p', { class: 'today-bar' });
  const draw = () => {
    clear(el);
    const p = getToday();
    if (!p || p.d !== dayKey()) return;
    const plan = todayPlan(), s = plan.steps.find((x) => x.kind === kind && x.id === id);
    if (!s) return;
    const n = nextStep(plan);
    if (s.done < s.n) el.append(`Today’s practice: ${kind === 'read' ? 'read this chapter, then mark it as read below' : `${s.done} of ${s.n}`}`);
    else el.append('Done for today ✓ ', n ? h('a', { class: 'xref', href: stepHref(n) }, `Next: ${nameOf(n, exById)} ›`) : h('a', { class: 'xref', href: '#/' }, 'Everything is complete ›'));
  };
  draw();
  const stop = onRecord(() => setTimeout(draw));
  return { el, stop, draw };
}
