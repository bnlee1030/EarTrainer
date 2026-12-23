// Lesson pages: engraved, playable examples and explanatory text.
//
// Example notation (bars separated by "|"):
//   C4q  F#4e  Bb3h.  r q (rest)  x e (unpitched, for rhythm)  [C4E4G4]h (chord)  C4et (triplet eighth)
//   two staves: "upper bars // lower bars"
//   append ":syllable" for a lyric under the note and "^text" for text above it, e.g.  C4q:do  [G3B3D4]h^V
import { h, clear, toast } from './ui.js';
import { makeKey, keySigAccFor, LETTERS, LETTER_PC } from './theory.js';
import { playNote, playChord, rhythmNote, rhythmBeat, preloadRhythm, click, now, stopAll } from './audio.js';
import { scoreEl } from './engrave.js';
import { srsAnswer, getNote, saveNote } from './storage.js';
import { shuffle } from './theory.js';
import { METERS } from './rhythm.js';

const DUR = { w: 48, 'h.': 36, h: 24, 'q.': 18, q: 12, 'e.': 9, e: 6, s: 3, et: 4, qt: 8 };
const DUR_C = { 'h.': 24, h: 16, 'q.': 12, q: 8, 'e.': 6, e: 4, s: 2 };
const ACC = { '': 0, n: 0, '#': 1, b: -1, x: 2, bb: -2 };

function parsePitch(str) {
  const m = str.match(/^([A-G])(bb|#|b|x|n)?(-?\d)$/);
  if (!m) throw new Error('Bad pitch ' + str);
  const letter = LETTERS.indexOf(m[1]);
  const acc = ACC[m[2] || ''];
  const oct = Number(m[3]);
  return { letter, acc, oct, step: oct * 7 + letter, midi: 12 * (oct + 1) + LETTER_PC[letter] + acc, explicit: m[2] === 'n' };
}

/** Parse example notation into measures of engraving events (with accidentals resolved against the key). */
export function parseExample(src, { key = null, meter = null } = {}) {
  const compound = meter ? METERS[meter]?.compound : false;
  const table = compound ? DUR_C : DUR;
  const k = key || makeKey('C');
  src = src.replace(/(^|\s)([rx]) (?=(w|h\.|h|q\.|q|e\.|et|e|s|qt)(\s|$|\||:|\^))/g, '$1$2');
  return src.split('|').map((bar, mi) => {
    const altered = {};
    const accFor = (n) => {
      const expected = n.step in altered ? altered[n.step] : keySigAccFor(k, n.letter);
      const show = n.acc !== expected || n.explicit ? n.acc : null;
      altered[n.step] = n.acc;
      return show;
    };
    return bar.trim().split(/\s+/).filter(Boolean).map((tok) => {
      const m = tok.match(/^(\[[^\]]+\]|[A-G](?:bb|#|b|x|n)?-?\d|r|x)(w|h\.|h|q\.|q|e\.|et|e|s|qt)(?::([^^]*))?(?:\^(.*))?$/);
      if (!m) throw new Error('Bad token ' + tok);
      const ticks = table[m[2]];
      const ev = { ticks, mi, tuplet: m[2] === 'et' || m[2] === 'qt' };
      if (m[3]) ev.lyric = m[3].replace(/_/g, ' ');
      if (m[4]) ev.above = m[4].replace(/_/g, ' ');
      if (m[1] === 'r') return { ...ev, rest: true };
      if (m[1] === 'x') return { ...ev, step: 34, unpitched: true };
      if (m[1].startsWith('[')) {
        const notes = m[1].slice(1, -1).match(/[A-G](?:bb|#|b|x|n)?-?\d/g).map(parsePitch);
        return { ...ev, steps: notes.map((n) => ({ step: n.step, showAcc: accFor(n) })), midis: notes.map((n) => n.midi) };
      }
      const n = parsePitch(m[1]);
      return { ...ev, step: n.step, midi: n.midi, letter: n.letter, acc: n.acc, showAcc: accFor(n) };
    });
  });
}

/** Play parsed measures. opts: bpm, arpeggiate, countIn (meter), swing (long–short eighths), bass (pitch per chord). */
export function playExample(measures, { bpm = 80, arpeggiate = false, countIn = null, swing = false, bass = null, lower = null } = {}) {
  stopAll();
  const unpitched = measures.flat().some((e) => e.unpitched);
  const tick = 60 / bpm / 12;
  let t0 = now();
  if (countIn) { const b = METERS[countIn].beats; for (let i = 0; i < b; i++) (unpitched ? rhythmBeat : click)(t0 + i * tick * 12, i === 0, 0.5); t0 += b * 12 * tick; }
  // swing: within each beat, the off-beat eighth moves from 1/2 to 2/3 of the beat
  const at = (tk) => { if (!swing) return t0 + tk * tick; const beat = Math.floor(tk / 12), pos = tk - beat * 12; const sp = pos <= 6 ? pos * (8 / 6) : 8 + (pos - 6) * (4 / 6); return t0 + (beat * 12 + sp) * tick; };
  const bassMidis = bass ? bass.map((b2) => parsePitch(b2).midi) : null;
  let tk = 0, ci = 0;
  const play = (ms) => ms.flat().forEach((e) => {
    const t = at(tk), d = at(tk + e.ticks) - t;
    if (e.midis) {
      if (arpeggiate) { e.midis.forEach((m2, i) => playNote(m2, t + i * Math.min(0.12, d / 6), d - i * Math.min(0.12, d / 6), 0.6)); }
      else playChord(e.midis, t, d * 0.95, 0.62);
      if (bassMidis && bassMidis[ci] != null) playNote(bassMidis[ci], t, d * 0.95, 0.75);
      ci++;
    } else if (e.unpitched) rhythmNote(t, d);
    else if (e.midi != null) playNote(e.midi, t, d * 0.9, 0.8);
    tk += e.ticks;
  });
  play(measures);
  if (lower) { tk = 0; play(lower); }
}

const GLYPH = { w: '\uECA2', h: '\uECA3', q: '\uECA5', e: '\uECA7', s: '\uECA9', 'h.': '\uECA3\uECB7', 'q.': '\uECA5\uECB7', 'e.': '\uECA7\uECB7', rw: '\uE4E3', rh: '\uE4E4', rq: '\uE4E5', re: '\uE4E6', rs: '\uE4E7', sharp: '\uE262', flat: '\uE260', natural: '\uE261', gclef: '\uE050', fclef: '\uE062' };

/** Inline markup: **bold**, *italic*, {q} music glyphs, [[exercise-id|label]] links. */
export function markup(text) {
  const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return esc
    .replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.+?)\*/g, '<i>$1</i>')
    .replace(/\{(r?[whqes]\.?|sharp|flat|natural|gclef|fclef)\}/g, (m0, g) => (GLYPH[g] ? `<span class="mglyph inl${g.startsWith('r') ? ' rest' : ''}">${GLYPH[g]}</span>` : m0))
    .replace(/\[\[ex:([a-z0-9-]+)\|([^\]]+)\]\]/g, '<a class="xref" href="#/ex/$1">$2</a>')
    .replace(/\[\[course:([a-z0-9]+)\|([^\]]+)\]\]/g, '<a class="xref" href="#/course/$1">$2</a>')
    .replace(/\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g, '<a class="xref" href="#/learn/$1">$2</a>');
}

/** Render a lesson (array of blocks) into root. */
const plain = (t) => String(t).replace(/\*/g, '');
const searchLinks = (work) => { const q = encodeURIComponent(plain(work)); return [['Spotify', `https://open.spotify.com/search/${q}`], ['YouTube', `https://www.youtube.com/results?search_query=${q}`]].map(([l, u]) => h('a', { class: 'xref', href: u, target: '_blank', rel: 'noopener' }, l)); };

/** An answer to a written assignment, with the marking scale of the chapter on criticism, to send to a teacher or friend. */
export const readerText = (prompt, answer) => `Task: ${plain(prompt)}\n\n${answer.trim()}\n\nPlease mark each point from 0 to 4 and add a comment:\n1. Claim: is there one, and could someone disagree?\n2. Evidence: do bars, sources or sounds support it?\n3. Accuracy: dates, keys, terms, names\n4. Structure: does each paragraph have a job?\n5. Style: plain and precise`;

/** chapter: id of the course chapter, if any; its self-check answers then feed the spaced-repetition schedule. */
export function renderLesson(host, blocks, { chapter = null } = {}) {
  let qn = 0;
  let root = host; // numbered h3 sections (the repertoire analyses) fold, so their blocks go into a <details>
  for (const b of blocks) {
    if (b.h || b.h3 || b.extras || b.terms || b.listen || b.essays || b.quiz) root = host;
    if (b.h3 && /^(\d+\. |Also: )/.test(b.h3)) {
      root = h('details', { class: 'work' }, h('summary', {}, h('h3', { class: 'lesson-h3', html: markup(b.h3) })));
      host.append(root);
    } else if (b.h) root.append(h('h2', { class: 'lesson-h', html: markup(b.h) }));
    else if (b.h3) root.append(h('h3', { class: 'lesson-h3', html: markup(b.h3) }));
    else if (b.p) root.append(h('p', { class: 'lesson-p', html: markup(b.p) }));
    else if (b.list) root.append(h(b.ordered ? 'ol' : 'ul', { class: 'lesson-list' }, b.list.map((li) => h('li', { html: markup(li) }))));
    else if (b.extras) root.append(h('details', { class: 'extras', open: true }, h('summary', {}, h('h2', { class: 'lesson-h' }, 'Good to know'), h('small', {}, 'optional: not in the self-check, review cards or exams')), h('ul', { class: 'lesson-list' }, b.extras.map((x) => h('li', { html: markup(x) })))));
    else if (b.tip) root.append(h('aside', { class: 'lesson-tip' }, h('span', { class: 'tip-label' }, b.label || 'Practice tip'), h('span', { html: ' ' + markup(b.tip) })));
    else if (b.table) {
      root.append(h('div', { class: 'table-wrap' }, h('table', { class: 'lesson-table' },
        b.table.head ? h('thead', {}, h('tr', {}, b.table.head.map((c) => h('th', { html: markup(c) })))) : null,
        h('tbody', {}, b.table.rows.map((r) => h('tr', {}, r.map((c) => h('td', { html: markup(c) }))))))));
      if (b.caption) root.append(h('p', { class: 'caption' }, b.caption));
    } else if (b.music) {
      const mu = b.music;
      const key = mu.key ? makeKey(mu.key, mu.mode || 'major') : null;
      let measures, lower = null;
      try {
        const [top, low] = mu.n.split(' // ');
        measures = parseExample(top, { key, meter: mu.meter });
        if (low) lower = parseExample(low, { key, meter: mu.meter });
      }
      catch (e) { root.append(h('p', { class: 'caption bad' }, 'Example error: ' + e.message)); continue; }
      const fig = h('figure', { class: 'lesson-fig' },
        scoreEl({ key, clef: mu.clef || 'treble', time: mu.meter && mu.time !== false ? METERS[mu.meter].sig : null, measures, lower: lower && { clef: mu.lower || 'bass', measures: lower }, barlines: mu.barlines !== false, endBar: mu.endBar || 'final' }),
        h('figcaption', {},
          h('button', { class: 'btn play-btn', onclick: () => playExample(measures, { bpm: mu.tempo || 80, arpeggiate: mu.arpeggiate, countIn: mu.countIn ? mu.meter : null, swing: mu.swing, bass: mu.bass, lower }) }, '▸ Listen'),
          mu.caption ? h('span', { html: ' ' + markup(mu.caption) }) : null));
      root.append(fig);
      if (measures.flat().some((e) => e.unpitched)) preloadRhythm();
    } else if (b.terms) {
      root.append(h('h2', { class: 'lesson-h' }, 'Key terms'), h('dl', { class: 'terms' }, b.terms.map(([t, d]) => [h('dt', { html: markup(t) }), h('dd', { html: markup(d) })])));
    } else if (b.listen) {
      root.append(h('h2', { class: 'lesson-h' }, 'Listening'), h('ul', { class: 'listening' }, b.listen.map(([w, d, what]) => h('li', {}, h('span', { html: markup(w) }), h('small', {}, ` ${d}`), h('div', { class: 'listen-for', html: markup(what) }), h('div', { class: 'listen-links' }, searchLinks(w))))));
    } else if (b.essays) {
      root.append(h('h2', { class: 'lesson-h' }, 'Written assignment'));
      b.essays.forEach((prompt, i) => {
        const id = `${chapter}:${i}`;
        const count = h('small', { class: 'muted' });
        const box = h('textarea', { rows: 5, 'aria-label': 'Your answer', placeholder: 'Write here; it is saved on this device and included in your backup.', oninput: () => { saveNote(id, box.value); show(); } });
        const show = () => { const n = box.value.trim().split(/\s+/).filter(Boolean).length; count.textContent = n ? `${n} words` : ''; };
        box.value = getNote(id); show();
        const share = h('button', { class: 'chip', onclick: async () => {
          if (!box.value.trim()) { toast('Write your answer first.'); return; }
          try { await navigator.clipboard.writeText(readerText(prompt, box.value)); toast('Copied. Paste it into a message to your reader.'); } catch { toast('The browser did not allow copying.'); }
        } }, 'Copy for a reader');
        root.append(h('div', { class: 'essay' }, h('p', { html: markup(prompt) }), box, h('div', { class: 'row-between' }, count, share)));
      });
    } else if (b.quiz) {
      const box = h('section', { class: 'lesson-quiz' }, h('div', { class: 'quiz-h' }, 'Check your understanding'));
      b.quiz.forEach((raw, qi) => {
        const order = shuffle(raw.o.map((_, i) => i));
        const item = { ...raw, o: order.map((i) => raw.o[i]), a: order.indexOf(raw.a) };
        const card = chapter ? `${chapter}:${qn++}` : null;
        const fb = h('p', { class: 'quiz-fb' });
        const opts = h('div', { class: 'quiz-opts' });
        item.o.forEach((opt, oi) => opts.append(h('button', { class: 'quiz-opt', onclick: (ev) => {
          const ok = oi === item.a;
          if (card) srsAnswer(card, ok);
          opts.querySelectorAll('.quiz-opt').forEach((x, k) => { x.disabled = true; if (k === item.a) x.classList.add('right'); });
          if (!ok) ev.currentTarget.classList.add('wrong');
          fb.innerHTML = (ok ? '<b>Right.</b> ' : '<b>Not quite.</b> ') + markup(item.why || '');
        } }, h('span', { html: markup(opt) }))));
        box.append(h('div', { class: 'quiz-q' }, h('p', { html: `<b>${qi + 1}.</b> ` + markup(item.q) }), opts, fb));
      });
      root.append(box);
    } else if (b.practice) {
      root.append(h('p', { class: 'lesson-practice' }, h('a', { class: 'btn primary', href: '#/ex/' + b.practice }, b.label || 'Practise now')));
    }
  }
  return host;
}

export { clear };
