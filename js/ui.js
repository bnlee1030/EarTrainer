// DOM helpers, settings form, and the generic quiz runner.
import { record, getSettings, saveExSettings } from './storage.js';
import { stopAll, blip, ac, now, playingUntil } from './audio.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

export function modal(title, body, actions = []) {
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'modal', role: 'dialog', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'icon-btn', onclick: close, 'aria-label': 'Close' }, '✕')),
      h('div', { class: 'modal-body' }, body),
      actions.length ? h('div', { class: 'modal-actions' }, actions.map((a) => h('button', { class: 'btn ' + (a.primary ? 'primary' : ''), onclick: () => { if (a.fn() !== false) close(); } }, a.label))) : null,
    ));
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  return close;
}

export function toast(msg, ms = 2200) {
  const t = h('div', { class: 'toast' }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
}

/** Render a settings form from a schema. Mutates `s` in place; calls onChange after each edit. */
export function settingsForm(schema, s, onChange = () => {}) {
  const root = h('div', { class: 'settings-form' });
  const render = () => {
    clear(root);
    for (const f0 of schema) {
      if (f0.when && !f0.when(s)) continue;
      const f = typeof f0.options === 'function' ? { ...f0, options: f0.options(s) } : f0;
      if (f.type === 'multi' && typeof f0.key === 'function') f.key = f0.key(s);
      const row = h('div', { class: 'field' }, h('label', { class: 'field-label' }, f.label));
      if (f.help) row.append(h('div', { class: 'field-help' }, f.help));
      if (f.type === 'select') {
        const sel = h('select', { onchange: (e) => { const o = f.options.find((x) => String(x[0]) === e.target.value); s[f.key] = o[0]; onChange(); render(); } },
          f.options.map(([v, l]) => h('option', { value: v, selected: String(s[f.key]) === String(v) }, l)));
        row.append(sel);
      } else if (f.type === 'seg') {
        row.append(h('div', { class: 'seg' }, f.options.map(([v, l]) => h('button', { class: 'seg-btn' + (s[f.key] === v ? ' on' : ''), onclick: () => { s[f.key] = v; onChange(); render(); } }, l))));
      } else if (f.type === 'number') {
        const out = h('span', { class: 'num-val' }, f.fmt ? f.fmt(s[f.key]) : s[f.key]);
        row.append(h('div', { class: 'range-row' },
          h('input', { type: 'range', min: f.min, max: f.max, step: f.step || 1, value: s[f.key], oninput: (e) => { s[f.key] = Number(e.target.value); out.textContent = f.fmt ? f.fmt(s[f.key]) : s[f.key]; onChange(); } }), out));
      } else if (f.type === 'toggle') {
        row.classList.add('toggle-row');
        row.append(h('input', { type: 'checkbox', class: 'switch', checked: !!s[f.key], onchange: (e) => { s[f.key] = e.target.checked; onChange(); render(); } }));
      } else if (f.type === 'multi') {
        if (f.presets) {
          row.append(h('div', { class: 'presets' }, Object.entries(f.presets).map(([name, vals]) =>
            h('button', { class: 'chip', onclick: () => { s[f.key] = vals.slice(); onChange(); render(); } }, name))));
        }
        row.append(h('div', { class: 'multi' }, f.options.map(([v, l]) => {
          const on = s[f.key].includes(v);
          return h('button', {
            class: 'tog' + (on ? ' on' : ''),
            onclick: () => {
              const cur = s[f.key];
              if (on) { if (cur.length > (f.min || 1)) s[f.key] = cur.filter((x) => x !== v); }
              else s[f.key] = [...cur, v];
              onChange(); render();
            },
          }, l);
        })));
      }
      root.append(row);
    }
  };
  render();
  return root;
}

export function openExSettings(ex, s, onSave) {
  const copy = JSON.parse(JSON.stringify(s));
  const form = settingsForm(ex.settings, copy);
  modal(ex.title + ' — settings', form, [
    { label: 'Reset to defaults', fn: () => { saveExSettings(ex.id, ex.defaults); onSave({ ...ex.defaults }); } },
    { label: 'Save & restart', primary: true, fn: () => { saveExSettings(ex.id, copy); onSave(copy); } },
  ]);
}

/** Session score bar. */
export function scoreBar() {
  const el = h('div', { class: 'score' });
  let n = 0, c = 0, streak = 0, best = 0;
  const render = () => {
    const pct = n ? Math.round((100 * c) / n) : 0;
    el.textContent = n ? `(${c} of ${n} · ${pct}% · run of ${streak}${best > streak ? `, best ${best}` : ''})` : '';
  };
  render();
  return { el, add(ok) { n++; if (ok) { c++; streak++; best = Math.max(best, streak); } else streak = 0; render(); } };
}

/** Timer registry so exercises can cancel pending UI callbacks on teardown. */
export function timers() {
  const ids = new Set();
  return {
    set(fn, ms) { const id = setTimeout(() => { ids.delete(id); fn(); }, ms); ids.add(id); return id; },
    at(audioTime, fn) { return this.set(fn, Math.max(0, (audioTime - ac().currentTime) * 1000)); },
    clear() { ids.forEach(clearTimeout); ids.clear(); },
  };
}

/**
 * Generic multiple-choice quiz.
 * def: { id, choices(s,q) -> [{value,label,sub}], makeQuestion(s, session) -> q, cols?,
 *        input?(s, q, part, answer) -> null, or in place of the choice buttons { el, stop?(), done?(ok), mark?(value, ok) } }
 *      why(given, right, i)?: what to listen for after a wrong answer; playRight(i)?: sound the right answer to a part (else playChoice does);
 *      resolves?: onDone makes sound, so it waits until a comparison has been heard
 * q:   { parts, answer(i), item(i), play(), refs?:[{label,fn}], playChoice?(v,i), onDone?(ok)->delayMs, prompt?, visual?, reveal?() }
 */
export function runQuiz(root, def, s) {
  const T = timers();
  const score = scoreBar();
  const session = { count: 0, data: {} };
  let input = null;
  let q = null, part = 0, partOk = [], firstWrong = [], done = false, choiceEls = new Map();

  const promptEl = h('div', { class: 'prompt' });
  const visualEl = h('div', { class: 'visual' });
  const slotsEl = h('div', { class: 'slots' });
  const feedbackEl = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const controls = h('div', { class: 'controls' });
  const choicesEl = h('div', { class: 'choices' });

  const replayBtn = h('button', { class: 'btn', onclick: (e) => { if (e.detail) e.currentTarget.blur(); if (q) q.play(); } }, 'Replay');
  const refBox = h('span', { class: 'refs' });
  const nextBtn = h('button', { class: 'btn primary', onclick: (e) => { if (e.detail) e.currentTarget.blur(); next(); } }, 'Next');

  controls.append(replayBtn, refBox, nextBtn);
  root.append(h('div', { class: 'quiz explains' }, score.el, promptEl, visualEl, slotsEl, controls, feedbackEl, choicesEl));

  function renderSlots() {
    clear(slotsEl);
    if (q.parts <= 1) return;
    for (let i = 0; i < q.parts; i++) {
      const st = i < part ? (partOk[i] ? 'ok' : 'fixed') : i === part && !done ? 'cur' : '';
      slotsEl.append(h('span', { class: 'slot ' + st }, i < part || done ? partLabel(i) : '?'));
    }
  }
  const partLabel = (i) => (q.label ? q.label(i) : labelOf(q.answer(i)));
  const labelOf = (v) => { const c = currentChoices.find((x) => x.value === v); return c ? c.label : String(v); };
  let currentChoices = [];

  function renderChoices() {
    clear(choicesEl); choiceEls.clear();
    if (input?.stop) input.stop();
    input = def.input ? def.input(s, q, part, (v) => answer(v, true)) : null;
    if (input) { currentChoices = []; choicesEl.style.setProperty('--cols', 1); choicesEl.append(input.el); return; }
    currentChoices = def.choices(s, q, part);
    choicesEl.style.setProperty('--cols', def.cols ? def.cols(s, currentChoices) : Math.min(4, currentChoices.length));
    currentChoices.forEach((c, i) => {
      const b = h('button', { class: 'choice', onclick: (e) => { if (e.detail) e.currentTarget.blur(); answer(c.value); } },
        h('span', { class: 'choice-label' }, c.label), c.sub ? h('span', { class: 'choice-sub' }, c.sub) : null,
        i < 9 ? h('kbd', {}, i + 1) : null);
      choiceEls.set(c.value, b);
      choicesEl.append(b);
    });
  }

  function next() {
    T.clear(); stopAll();
    // skipping after a wrong answer still counts as a miss; skipping an untried question does not count
    if (q && !done && partOk.includes(false)) { if (partOk[part] === false) save(part); score.add(false); }
    q = def.makeQuestion(s, session);
    session.count++;
    part = 0; partOk = []; firstWrong = []; done = false;
    promptEl.textContent = q.prompt || '';
    clear(visualEl); if (q.visual) visualEl.append(q.visual);
    clear(refBox); (q.refs || []).forEach((r) => refBox.append(h('button', { class: 'btn', onclick: (e) => { if (e.detail) e.currentTarget.blur(); r.fn(); } }, r.label)));
    feedbackEl.textContent = ''; feedbackEl.className = 'feedback';
    nextBtn.textContent = 'Skip';
    renderChoices(); renderSlots();
    replayBtn.style.display = q.noReplay ? 'none' : '';
    (q.start || q.play)();
  }

  // File the answer; on a miss, also what was chosen first, so the Progress page can show mix-ups.
  function save(i) {
    if (q.onAnswer) q.onAnswer(partOk[i]);
    record(def.id, q.item(i), partOk[i], partOk[i] || !q.itemFor ? null : q.itemFor(firstWrong[i], i));
  }

  /** heard: the way of answering has already sounded the note */
  function answer(v, heard = false) {
    if (!q) return;
    if (!done) T.clear(); // a new try cuts short the comparison
    if (done) { if (q.playChoice && !heard) q.playChoice(v, Math.max(0, q.parts - 1)); return; }
    const correct = q.answer(part);
    const btn = choiceEls.get(v);
    if (input?.mark) input.mark(v, v === correct);
    if (v === correct) {
      if (partOk[part] === undefined) partOk[part] = true;
      if (btn) { btn.classList.add('good'); setTimeout(() => btn.classList.remove('good'), 350); }
      save(part);
      part++;
      if (part >= q.parts) finish();
      else { if (def.perPart) renderChoices(); renderSlots(); if (q.onPart) q.onPart(part); }
    } else {
      partOk[part] = false;
      if (firstWrong[part] === undefined) firstWrong[part] = v;
      if (btn) { btn.classList.add('bad'); setTimeout(() => btn.classList.remove('bad'), 500); }
      if (getSettings().sounds && !q.playChoice) blip(false);
      const why = whyOf(v, part), last = part + 1 >= q.parts;
      compare(v, part, heard, s.onWrong === 'reveal' && last && q.resolves ? () => q.onDone(false) : null);
      if (s.onWrong === 'reveal') {
        save(part);
        feedbackEl.textContent = `It was ${partLabel(part)}. ${why}`;
        part++;
        if (part >= q.parts) finish(q.resolves); else { if (def.perPart) renderChoices(); renderSlots(); }
      } else {
        feedbackEl.textContent = why ? `Not quite. ${why}` : 'Not quite — try again.'; feedbackEl.className = 'feedback bad';
      }
    }
  }

  const whyOf = (v, i) => (q.why && q.why(v, q.answer(i), i)) || '';
  /** Your answer, then the right one, back to back. `then` runs once both have been heard. */
  function compare(v, i, heard, then) {
    if (!q.playChoice && !q.playRight) return;
    const left = () => Math.max(0, playingUntil() - now()) * 1000;
    if (q.playChoice && !heard) q.playChoice(v, i);
    T.set(() => {
      if (q.playRight) q.playRight(i); else q.playChoice(q.answer(i), i);
      if (then) T.set(then, left() + 200);
    }, heard ? 800 : left() + 250);
  }

  /** waiting: q.onDone has been left to the comparison now playing */
  function finish(waiting = false) {
    done = true;
    const ok = partOk.every(Boolean);
    score.add(ok);
    renderSlots();
    if (input?.done) input.done(ok);
    const ans = Array.from({ length: q.parts }, (_, i) => partLabel(i)).join(' – ');
    feedbackEl.innerHTML = '';
    feedbackEl.className = 'feedback ' + (ok ? 'good' : 'bad');
    feedbackEl.append(ok ? 'Correct. ' : 'The answer: ', q.parts > 1 || !ok ? h('b', {}, ans + (ok ? '' : '.')) : '', q.reveal ? h('span', { class: 'reveal' }, ' ', q.reveal()) : '');
    const slip = firstWrong.findLastIndex((v) => v !== undefined);
    if (slip >= 0) {
      const why = whyOf(firstWrong[slip], slip);
      if (why) feedbackEl.append(h('span', { class: 'why' }, ` ${why} `));
      if (q.playChoice) feedbackEl.append(' ', h('button', { class: 'chip', onclick: () => { T.clear(); stopAll(); compare(firstWrong[slip], slip); } }, '▸ Yours, then the right one'));
    }
    if (getSettings().sounds && ok && !q.onDone) blip(true);
    const extra = (q.onDone && !waiting ? q.onDone(ok) || 0 : 0) + (slip >= 0 && q.why ? 2200 : 0); // time to read
    nextBtn.textContent = 'Next';
    // q.advance: a quick drill that also moves on once a retried question has been answered correctly
    const solved = ok || (q.advance && s.onWrong !== 'reveal');
    if (solved && getSettings().autoAdvance) T.set(next, (q.advance || 900) + extra);
  }

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea') || document.querySelector('.modal-wrap')) return;
    // a focused button or link keeps its own Enter/Space behaviour
    if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('button,a,summary')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (done) next(); else q && q.play(); }
    else if (e.key === 'r' || e.key === 'R') q && q.play();
    else if (/^[1-9]$/.test(e.key)) { const c = currentChoices[Number(e.key) - 1]; if (c) answer(c.value); }
  };
  document.addEventListener('keydown', onKey);

  // Wait for a tap before first playback (browsers require a gesture for audio).
  const start = h('button', { class: 'btn primary big start-btn', onclick: () => { start.remove(); ac(); next(); } }, 'Begin');
  choicesEl.append(start);

  return () => { T.clear(); stopAll(); if (input?.stop) input.stop(); document.removeEventListener('keydown', onKey); };
}

/** "Wrong answer" setting shared by quizzes. */
export const ON_WRONG = { key: 'onWrong', label: 'On a wrong answer', type: 'seg', options: [['retry', 'Try again'], ['reveal', 'Reveal & move on']] };
