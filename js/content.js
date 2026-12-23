// Course content: a small line-based text format (content/*.txt), parsed into lesson blocks and review cards.
//
//   # chapter-id            start of a chapter
//   ## Heading  ### Sub     headings
//   text                    a paragraph (inline markup as in lesson.js: **bold**, *italic*, [[id|link]])
//   - item  /  1. item      lists
//   > tip                   practice tip
//   * item                  optional extra ("Good to know"): shown folded apart, never on a review card
//   | a | b                 table row; the first row is the head
//   @ key=C meter=4/4 …     music example: options, then the notes on the following line(s)
//                          two staves: "upper | upper // lower | lower" (lower=treble changes its clef)
//   ^ caption               caption for the table or example above
//   T term :: definition    glossary entry (also becomes a review card)
//   L work | date | what    listening-list entry
//   ? question              then "+ right answer", "- wrong answer" ×n, "= explanation"
//   % prompt                written assignment
//   ! label > exercise-id   link button to an exercise

const NUM = new Set(['tempo']);
const FLAGS = { nobar: ['barlines', false], notime: ['time', false], swing: ['swing', true], arp: ['arpeggiate', true], count: ['countIn', true] };

export function parseContent(text) {
  const chapters = {};
  let blocks = null, prev = null, state = null; // state: 'q' inside a question, 'music' expecting notes
  const add = (b) => { blocks.push(b); prev = b; return b; };
  const last = (k) => (prev && k in prev ? prev : null);
  text.split(/\r?\n/).forEach((raw, ln) => {
    const line = raw.trim();
    const fail = (m) => { throw new Error(`line ${ln + 1}: ${m}: ${line.slice(0, 60)}`); };
    if (!line) { state = null; if (prev && !prev.quiz && !prev.terms && !prev.listen) prev = prev.music || prev.table ? prev : null; return; }
    if (line.startsWith('# ')) { const id = line.slice(2).trim(); if (chapters[id]) fail('duplicate chapter'); blocks = chapters[id] = []; prev = null; state = null; return; }
    if (!blocks) fail('text before the first chapter');
    if (state === 'music') { const mu = prev.music; mu.n = mu.n ? `${mu.n} ${line}` : line; state = 'notes'; return; }
    const tag = line[0], rest = line.slice(1).trim();
    if (state === 'q') {
      const q = prev.quiz[prev.quiz.length - 1];
      if (tag === '+') { q.a = q.o.length; q.o.push(rest); return; }
      if (tag === '-') { q.o.push(rest); return; }
      if (tag === '=') { q.why = rest; return; }
    }
    if (line.startsWith('### ')) add({ h3: line.slice(4) });
    else if (line.startsWith('## ')) add({ h: line.slice(3) });
    else if (line.startsWith('- ')) (last('list') && !prev.ordered ? prev : add({ list: [] })).list.push(rest);
    else if (/^\d+\. /.test(line)) (last('list') && prev.ordered ? prev : add({ list: [], ordered: true })).list.push(line.replace(/^\d+\. /, ''));
    else if (line.startsWith('> ')) add({ tip: rest });
    else if (line.startsWith('* ')) (last('extras') ? prev : add({ extras: [] })).extras.push(rest);
    else if (tag === '|') { const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()); if (last('table')) prev.table.rows.push(cells); else add({ table: { head: cells, rows: [] } }); }
    else if (tag === '^') { if (last('music')) prev.music.caption = rest; else if (last('table')) prev.caption = rest; else fail('caption without example'); }
    else if (line.startsWith('@')) {
      const mu = { n: '' };
      rest.split(/\s+/).filter(Boolean).forEach((o) => {
        if (FLAGS[o]) { mu[FLAGS[o][0]] = FLAGS[o][1]; return; }
        const [k, v] = o.split('=');
        if (!v) fail('unknown option ' + o);
        mu[k] = k === 'bass' ? v.split(',').map((x) => (x === '_' ? null : x)) : NUM.has(k) ? Number(v) : v;
      });
      add({ music: mu }); state = 'music';
    } else if (line.startsWith('T ')) { const [t, d] = rest.split(' :: '); if (!d) fail('term needs " :: "'); (last('terms') ? prev : add({ terms: [] })).terms.push([t.trim(), d.trim()]); }
    else if (line.startsWith('L ')) { const c = rest.split(' | ').map((x) => x.trim()); if (c.length !== 3) fail('listening entry needs 3 parts'); (last('listen') ? prev : add({ listen: [] })).listen.push(c); }
    else if (line.startsWith('? ')) { (last('quiz') ? prev : add({ quiz: [] })).quiz.push({ q: rest, o: [] }); state = 'q'; }
    else if (line.startsWith('% ')) (last('essays') ? prev : add({ essays: [] })).essays.push(rest);
    else if (line.startsWith('! ')) { const [label, id] = rest.split(' > '); add({ practice: id, label }); }
    else if (/^[+=]/.test(line)) fail('answer outside a question');
    else add({ p: line });
  });
  return chapters;
}

const slug = (t) => t.toLowerCase().replace(/\*/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/** Review cards of a chapter: its questions, and one card per glossary term (answers drawn from `allTerms`). */
export function cardsOf(chapterId, blocks, allTerms = []) {
  const qs = blocks.filter((b) => b.quiz).flatMap((b) => b.quiz).map((q, i) => ({ ...q, key: `${chapterId}:${i}`, chapter: chapterId }));
  const mine = blocks.filter((b) => b.terms).flatMap((b) => b.terms);
  const others = [...mine.map(([t]) => t), ...allTerms].filter((t, i, a) => a.indexOf(t) === i);
  const cards = mine.map(([t, d]) => {
    const at = others.indexOf(t);
    const o = [t];
    for (let k = 1; o.length < 4 && k < others.length; k++) o.push(others[(at + k) % others.length]);
    return { q: `Which term or name fits? *${d.replace(/\*/g, '')}*`, o, a: 0, key: `${chapterId}:t:${slug(t)}`, chapter: chapterId, term: true, why: `**${t}** — ${d}` };
  });
  return [...qs, ...cards];
}
export const termsOf = (blocks) => blocks.filter((b) => b.terms).flatMap((b) => b.terms.map(([t]) => t));

/** Words of prose in a chapter (for reading-time estimates and tests). */
export function wordCount(blocks) {
  const t = blocks.map((b) => [b.h, b.h3, b.p, b.tip, b.caption, ...(b.list || []), ...(b.extras || []), ...(b.table ? [...b.table.head, ...b.table.rows.flat()] : []), b.music?.caption, ...(b.terms || []).flat(), ...(b.listen || []).flat(), ...(b.essays || []), ...(b.quiz || []).flatMap((q) => [q.q, ...q.o, q.why])].filter(Boolean).join(' ')).join(' ');
  return t.split(/\s+/).filter(Boolean).length;
}

// ---------- loading ----------
const loaded = new Map();
/** Fetch and parse one course file (cached). Resolves to { chapterId: blocks }. */
export function loadCourse(id) {
  if (!loaded.has(id)) {
    loaded.set(id, fetch(`content/${id}.txt`).then((r) => { if (!r.ok) throw new Error(`Could not load ${id} (${r.status})`); return r.text(); }).then(parseContent)
      .catch((e) => { loaded.delete(id); throw e; }));
  }
  return loaded.get(id);
}
export async function loadCards(courseIds) {
  const out = [];
  for (const chapters of await Promise.all(courseIds.map(loadCourse))) {
    const terms = Object.values(chapters).flatMap(termsOf);
    for (const [id, blocks] of Object.entries(chapters)) out.push(...cardsOf(id, blocks, terms));
  }
  return out;
}
