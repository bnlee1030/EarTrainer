// Harmonize a melody: choose a chord for each bar (or half bar), check the fit, hear the result.
import { h, clear, scoreBar, timers } from '../ui.js';
import { makeKey, tonicNear, pick, mod, parseChord, chordLabel, voiceSequence, CHORDS, KEY_NAMES, spellInKey } from '../theory.js';
import { playNote, playChord, now, stopAll, ac } from '../audio.js';
import { record } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { measuresWithAccidentals } from '../staff.js';
import { METERS } from '../rhythm.js';
import { TUNES, prepareTune } from '../tunes.js';
import { rhythmicMelody, toMeasures } from './dictation.js';

const POOL = { major: ['I', 'ii', 'iii', 'IV', 'V', 'V7', 'vi'], minor: ['i', 'iv', 'V', 'V7', 'VI', 'III', 'VII'] };
const FN = (mode, id) => parseChord(mode, id).fn;
const BIAS = { I: 0.5, IV: 0.4, V: 0.4, V7: 0.4, i: 0.5, iv: 0.4, ii: 0, vi: 0, VI: 0, iii: -0.8, III: -0.3, VII: -0.5 };
const TRANS = { T: { T: 0.4, PD: 1, D: 0.8 }, PD: { T: 0.3, PD: 0.5, D: 1.2 }, D: { T: 1.3, PD: -0.3, D: 0.3 } };

/** Chord pitch classes for an id in key. */
const chordPcs = (key, id) => { const c = parseChord(key.mode, id); return CHORDS[c.q].iv.map((x) => mod(key.tonicPc + c.root + x, 12)); };

/** How well a chord fits a segment of melody notes [{midi, ticks, start}] (start relative to segment). */
export function fit(key, id, notes) {
  const pcs = chordPcs(key, id);
  let tot = 0, good = 0;
  notes.forEach((n) => {
    const w = n.ticks * (n.start === 0 ? 2.5 : n.start % 12 === 0 ? 1.4 : 0.8);
    tot += w; if (pcs.includes(mod(n.midi, 12))) good += w;
  });
  const first = notes.find((n) => n.start === 0) || notes[0];
  const downbeatOk = !first || pcs.includes(mod(first.midi, 12));
  const frac = tot ? good / tot : 1;
  const verdict = downbeatOk && frac >= 0.6 ? 'good' : frac >= 0.4 ? 'ok' : 'clash';
  return { frac, downbeatOk, verdict };
}

/** Does this last segment come home? Not when a tune (or the part of it used here) stops on the dominant. */
export function closesHome(key, notes, tonic = (POOL[key.mode] || POOL.major)[0]) {
  if (!notes.length) return true;
  const last = mod(notes[notes.length - 1].midi, 12);
  return last === key.tonicPc || (chordPcs(key, tonic).includes(last) && fit(key, tonic, notes).verdict !== 'clash');
}

/** Judge one chord per segment. A chord never clashes if the pool has nothing better, nor does the tonic under a final do (an accented passing note may come before it). */
export function judge(key, segments, ids, pool = POOL[key.mode] || POOL.major) {
  const home = (POOL[key.mode] || POOL.major)[0];
  return segments.map((notes, i) => {
    const f = fit(key, ids[i], notes);
    if (f.verdict !== 'clash') return f.verdict;
    if (i === segments.length - 1 && ids[i] === home && closesHome(key, notes, home)) return 'ok';
    const all = pool.map((c) => fit(key, c, notes));
    return all.every((x) => x.verdict === 'clash') && f.frac >= Math.max(...all.map((x) => x.frac)) ? 'ok' : 'clash';
  });
}

/** One segment of melody per chord: a bar, or half of one where the meter divides in two. */
export function segmentsOf(tune, perBar) {
  const m = METERS[tune.meter];
  const full = m.beats * 12;
  const split = perBar === 2 && (m.beats === 4 || (m.compound && m.beats === 2)) ? full / 2 : full;
  const out = [];
  tune.measures.forEach((bar, mi) => {
    const len = bar.reduce((a, e) => a + e.ticks, 0);
    if (len < full && mi === 0) return; // pickup: no chord
    for (let o = 0; o < len; o += split) {
      const notes = bar.filter((e) => !e.rest && e.start < o + split && e.start + e.ticks > o).map((e) => ({ midi: e.midi, ticks: Math.min(e.start + e.ticks, o + split) - Math.max(e.start, o), start: Math.max(0, e.start - o) }));
      // the chord is written over the first note to start here, or over one held from before
      const here = bar.filter((e) => e.start < o + split && e.start + e.ticks > o), starts = here.filter((e) => e.start >= o);
      const anchor = starts.find((e) => !e.rest) || here.find((e) => !e.rest) || here[0];
      out.push({ mi, offset: o, ticks: Math.min(split, len - o), notes, anchor });
    }
  });
  return out;
}

/** The first eight bars of a longer tune, after any upbeat, so that the example ends with a phrase. */
export function openingOf(tune) {
  const pickup = tune.measures[0].reduce((a, e) => a + e.ticks, 0) < METERS[tune.meter].beats * 12 ? 1 : 0;
  return { ...tune, measures: tune.measures.slice(0, pickup + 8) };
}

/** A sensible harmonization by dynamic programming (fit + functional motion + cadence). */
export function suggest(key, segments, pool = POOL[key.mode] || POOL.major) {
  const tonic = pool[0];
  const n = segments.length;
  const home = closesHome(key, segments[n - 1], tonic);
  const best = segments.map(() => ({}));
  pool.forEach((c) => { best[0][c] = { s: fit(key, c, segments[0]).frac * 3 + (c === tonic ? 2 : 0) + (BIAS[c] || 0), prev: null }; });
  for (let i = 1; i < n; i++) {
    pool.forEach((c) => {
      const f = fit(key, c, segments[i]);
      let local = f.frac * 3 + (f.downbeatOk ? 0.8 : -1) + (BIAS[c] || 0);
      if (i === n - 1) local += (home ? c === tonic : c === 'V' || c === 'V7') ? 2.5 : home ? -2 : 0;
      if (home && i === n - 2 && (c === 'V' || c === 'V7')) local += 1;
      let bestPrev = null, bs = -Infinity;
      pool.forEach((p) => {
        if (!best[i - 1][p]) return;
        const t = TRANS[FN(key.mode, p) === 'SD' ? 'D' : FN(key.mode, p)][FN(key.mode, c) === 'SD' ? 'D' : FN(key.mode, c)] + (p === c ? -0.4 : 0);
        const v = best[i - 1][p].s + t;
        if (v > bs) { bs = v; bestPrev = p; }
      });
      best[i][c] = { s: bs + local, prev: bestPrev };
    });
  }
  let cur = Object.entries(best[n - 1]).sort((a, b) => b[1].s - a[1].s)[0][0];
  const out = [cur];
  for (let i = n - 1; i > 0; i--) { cur = best[i][cur].prev; out.unshift(cur); }
  return out;
}

const ex = {
  id: 'harmonize',
  title: 'Harmonize a Melody',
  icon: '',
  category: 'Functional hearing',
  desc: 'Choose the chord under each bar of a tune, hear your harmonization, and compare it with a suggested one.',
  defaults: { source: 'tunes', chords: 'all', perBar: 1, tempo: 80 },
  settings: [
    { key: 'source', label: 'Melodies', type: 'seg', options: [['tunes', 'Real tunes'], ['generated', 'Generated']] },
    { key: 'chords', label: 'Chords to choose from', type: 'seg', options: [['primary', 'I IV V'], ['all', 'All seven']] },
    { key: 'perBar', label: 'Chords per bar', type: 'seg', options: [[1, 'One'], [2, 'Two (4/4 & 6/8)']] },
    { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 40, max: 140, step: 5 },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    let tune, segs, choice, cur, checked, sugg;
    const poolNow = () => { const p = POOL[tune.key.mode] || POOL.major; return s.chords === 'primary' ? p.filter((id) => ['I', 'IV', 'V', 'i', 'iv'].includes(id)) : p; };

    const promptEl = h('div', { class: 'prompt' });
    const titleEl = h('p', { class: 'caption' });
    const controls = h('div', { class: 'controls' });
    const staffBox = h('div', { class: 'visual' });
    const feedbackEl = h('div', { class: 'feedback' });
    const choicesEl = h('div', { class: 'choices dock' });
    const actions = h('div', { class: 'controls center' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, titleEl, controls, staffBox, feedbackEl, choicesEl, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);

    function loadTune() {
      if (s.source === 'generated') {
        const key = makeKey(pick(['C', 'G', 'F', 'D', 'B♭']));
        const meter = pick(['3/4', '4/4']);
        const r = rhythmicMelody(key, tonicNear(key, 64), meter, 2, 4, { motion: 'small', range: 'octave' });
        const measures = toMeasures(r.events, r.caps).map((m, mi) => { let st = 0; return m.map((e) => { const o = { ...e, mi, start: st }; st += e.ticks; return o; }); });
        return { title: 'Generated melody', by: '', key, meter, measures };
      }
      const pool = TUNES.filter((t) => t.mode === 'major');
      const t = pick(pool);
      return openingOf(prepareTune(t, null, 67));
    }

    function newTune() {
      T.clear(); stopAll();
      tune = loadTune();
      segs = segmentsOf(tune, s.perBar);
      choice = segs.map(() => null);
      cur = 0; checked = false; sugg = null;
      promptEl.innerHTML = '';
      promptEl.append(`${tune.key.label}, ${tune.meter}`, h('small', {}, ` — choose a chord for each of the ${segs.length} ${s.perBar === 2 ? 'half-bars' : 'bars'}`));
      titleEl.textContent = `${tune.title}${tune.by ? ` · ${tune.by}` : ''}`;
      clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(controls).append(btn('Melody', () => play(false)), btn('With my chords', () => play(true)));
      renderChoices(); draw(); updateActions();
      play(false);
    }

    function draw() {
      const verdicts = checked ? judge(tune.key, segs.map((sg) => sg.notes), choice, poolNow()) : null;
      const col = { good: null, ok: 'var(--warn)', clash: 'var(--bad)' };
      const measures = tune.measures.map((bar) => bar.map((e) => {
        const at = segs.map((_, i) => i).filter((i) => segs[i].anchor === e); // two under a note held through the whole bar
        const o = { ...e };
        if (at.length) {
          o.above = at.map((si) => (choice[si] ? (at.length > 1 && verdicts?.[si] === 'clash' ? '×' : '') + chordLabel(choice[si]) : si === cur && !checked ? '?' : '·')).join(' – ');
          if (verdicts) o.aboveColor = col[['clash', 'ok', 'good'].find((v) => at.some((si) => verdicts[si] === v))];
          if (sugg) o.lyric = at.map((si) => chordLabel(sugg[si])).join(' – ');
        }
        return o;
      }));
      const curAnchor = !checked && segs[cur] ? segs[cur].anchor : null;
      const flat = measures.flat();
      const hi = curAnchor ? tune.measures.flat().indexOf(curAnchor) : -1;
      void flat;
      clear(staffBox).append(scoreEl({
        key: tune.key, clef: 'treble', time: METERS[tune.meter].sig, measures: measuresWithAccidentals(tune.key, measures), highlight: hi,
        clickable: true, onTap: (gi) => { const e = tune.measures.flat()[gi]; if (checked) return; const at = segs.map((_, i) => i).filter((i) => segs[i].anchor === e); const si = at.length ? at[(at.indexOf(cur) + 1) % at.length] : segs.findIndex((sg) => sg.mi === e.mi && e.start >= sg.offset && e.start < sg.offset + sg.ticks); if (si >= 0) { cur = si; draw(); } },
      }));
      if (sugg) staffBox.append(h('p', { class: 'caption' }, 'Above the staff: your chords (red = clashes with the melody, brown = possible but weak; of two chords over one held note, × marks the one that clashes). Below: a suggested harmonization.'));
    }

    function renderChoices() {
      clear(choicesEl);
      const pool = poolNow();
      choicesEl.style.setProperty('--cols', pool.length > 4 ? 4 : pool.length);
      pool.forEach((id, i) => choicesEl.append(h('button', { class: 'choice', onclick: () => pickChord(id) }, h('span', { class: 'choice-label' }, chordLabel(id)), h('kbd', {}, i + 1))));
    }

    function pickChord(id) {
      if (checked) return;
      choice[cur] = id;
      const sg = segs[cur];
      const v = voiceSequence([{ key: tune.key, id }])[0];
      stopAll(); playChord([v.bass, ...v.upper.map((m) => m - 12)], now(), 0.9, 0.55);
      if (sg.notes[0]) playNote(sg.notes[0].midi, now(), 0.9, 0.8);
      if (cur < segs.length - 1) cur++;
      draw(); updateActions(); follow();
    }

    /** Keep the bar being harmonized, or at the end the Check button, in sight between the page head and the chords. */
    function follow() {
      const el = choice.every(Boolean) ? actions : staffBox.querySelector('.hl'), r = el?.getBoundingClientRect(), low = innerHeight - 190;
      if (r && (r.top < 60 || r.bottom > low)) scrollBy({ top: r.top - (60 + low) / 2 + r.height / 2, behavior: 'smooth' });
    }

    function play(withChords) {
      stopAll();
      const tick = 60 / s.tempo / 12;
      const t0 = now();
      const full = METERS[tune.meter].beats * 12;
      const startOf = (mi) => { let t = 0; for (let i = 0; i < mi; i++) t += tune.measures[i].reduce((a, e) => a + e.ticks, 0); return t; };
      tune.measures.forEach((bar, mi) => { const b = startOf(mi); bar.forEach((e) => { if (!e.rest) playNote(e.midi, t0 + (b + e.start) * tick, e.ticks * tick * 0.93, 0.85); }); });
      if (withChords) {
        const ids = segs.map((sg, i) => choice[i] || null);
        const voiced = voiceSequence(ids.map((id) => ({ key: tune.key, id: id || (POOL[tune.key.mode] || POOL.major)[0] })));
        segs.forEach((sg, i) => { if (!ids[i]) return; const v = voiced[i]; playChord([v.bass, ...v.upper.map((m) => m - 12)], t0 + (startOf(sg.mi) + sg.offset) * tick, sg.ticks * tick * 0.95, 0.45); });
      }
      void full;
    }

    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Hear the suggested version', playSuggested), btn('Next tune', newTune, 'primary')); return; }
      actions.append(h('button', { class: 'btn primary', disabled: choice.some((c) => !c), onclick: check }, 'Check'));
    }

    function playSuggested() {
      const saved = choice; choice = sugg; play(true); choice = saved;
    }

    function check() {
      checked = true;
      sugg = suggest(tune.key, segs.map((sg) => sg.notes), poolNow());
      const verdicts = judge(tune.key, segs.map((sg) => sg.notes), choice, poolNow());
      const good = verdicts.filter((v) => v === 'good').length;
      const clash = verdicts.filter((v) => v === 'clash').length;
      const endsHome = !closesHome(tune.key, segs[segs.length - 1].notes) || choice[choice.length - 1] === (POOL[tune.key.mode] || POOL.major)[0];
      verdicts.forEach((v, i) => record(ex.id, choice[i], v !== 'clash'));
      const ok = clash === 0 && endsHome;
      score.add(ok);
      feedbackEl.className = 'feedback ' + (ok ? 'good' : 'bad');
      const bad = verdicts.indexOf('clash'), strong = bad >= 0 && (segs[bad].notes.find((n) => n.start === 0) || segs[bad].notes[0]);
      feedbackEl.textContent = `${good} of ${segs.length} chords fit well${clash ? `, ${clash} clash with the melody` : ''}.${strong ? ` The first clash: ${chordLabel(choice[bad])} has no ${spellInKey(tune.key, strong.midi).name.replace(/\d/, '')}, the main melody note there.` : ''}${endsHome ? '' : ' A tune usually ends on the tonic chord.'} Listen with your chords, then compare.`;
      draw(); updateActions();
    }

    const onKey = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-wrap') || !tune) return; const pool = poolNow(); if (/^[1-9]$/.test(e.key) && pool[e.key - 1]) pickChord(pool[e.key - 1]); };
    document.addEventListener('keydown', onKey);
    const start = btn('Begin', () => { start.remove(); ac(); newTune(); }, 'primary big start-btn');
    actions.append(start);
    return () => { T.clear(); stopAll(); document.removeEventListener('keydown', onKey); };
  },
};
export default ex;
export { KEY_NAMES };
