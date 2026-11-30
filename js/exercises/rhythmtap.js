// Rhythm reading / echo: tap rhythms in time and get timing feedback.
import { h, clear, scoreBar, timers } from '../ui.js';
import { stopAll, ac, now } from '../audio.js';
import { record } from '../storage.js';
import { METERS, generateRhythm, rhythmSVG, playRhythm, events } from '../rhythm.js';

const ex = {
  id: 'rhythmtap',
  title: 'Rhythm Tapping',
  icon: '👏',
  category: 'Rhythm',
  desc: 'Read a rhythm (or echo one you hear) and tap it in time. Timing graded to the millisecond.',
  defaults: { meter: '4/4', level: 2, measures: 2, tempo: 80, mode: 'read', metronome: true, tolerance: 110, offset: 0 },
  settings: [
    { key: 'mode', label: 'Mode', type: 'seg', options: [['read', 'Read & tap'], ['echo', 'Hear & echo']] },
    { key: 'meter', label: 'Time signature', type: 'seg', options: Object.keys(METERS).map((k) => [k, k]) },
    { key: 'level', label: 'Difficulty', type: 'select', options: [[1, '1 · Quarters & halves'], [2, '2 · Eighths'], [3, '3 · Dotted & rests'], [4, '4 · Sixteenths'], [5, '5 · Syncopation'], [6, '6 · Triplets']] },
    { key: 'measures', label: 'Measures', type: 'number', min: 1, max: 4 },
    { key: 'tempo', label: 'Tempo (beats/min)', type: 'number', min: 40, max: 160, step: 5 },
    { key: 'metronome', label: 'Metronome while tapping', type: 'toggle' },
    { key: 'tolerance', label: 'Timing window (± ms)', type: 'number', min: 40, max: 200, step: 10 },
    { key: 'offset', label: 'Latency compensation (ms)', type: 'number', min: -150, max: 250, step: 5, help: 'If you are always graded "late" while on the beat, increase this (Bluetooth headphones need ~150–250).' },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    const m = METERS[s.meter];
    let target, taps = [], expected = [], phase = 'idle', window0 = null, audio0 = 0, perf0 = 0;

    const promptEl = h('div', { class: 'prompt' });
    const notation = h('div', { class: 'visual rhythm-box' });
    const beatsEl = h('div', { class: 'beats' });
    const pad = h('button', { class: 'tap-pad', 'aria-label': 'Tap' }, 'TAP');
    const feedbackEl = h('div', { class: 'feedback' });
    const actions = h('div', { class: 'controls' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, notation, beatsEl, pad, feedbackEl, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);

    const toAudio = (ts) => audio0 + (ts - perf0) / 1000;
    const tap = (ts) => {
      pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
      if (phase === 'tapping') taps.push(toAudio(ts));
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(e.timeStamp); });
    const onKey = (e) => {
      if (e.repeat || e.target.closest('input,select') || document.querySelector('.modal-wrap')) return;
      if (e.key === ' ' || /^[a-z]$/i.test(e.key)) { e.preventDefault(); tap(e.timeStamp); }
    };
    document.addEventListener('keydown', onKey);

    function showNotation(colors) { notation.innerHTML = rhythmSVG(target, { meter: s.meter, colors }); }
    function beatDots(n) { clear(beatsEl); for (let i = 0; i < n; i++) beatsEl.append(h('span', { class: 'bdot' + (i % m.beats === 0 ? ' down' : '') })); }
    function lightBeats(start, beatSec, n, offset = 0) {
      for (let i = 0; i < n; i++) T.at(start + i * beatSec, () => { [...beatsEl.children].forEach((d, k) => d.classList.toggle('on', k === (i + offset) % beatsEl.children.length)); });
    }

    function newQuestion() {
      T.clear(); stopAll();
      target = generateRhythm(s.meter, s.level, s.measures);
      phase = 'idle'; taps = [];
      clear(feedbackEl); feedbackEl.className = 'feedback';
      if (s.mode === 'read') { showNotation(); promptEl.textContent = 'Press Go, listen to the count-in, then tap the rhythm.'; }
      else { notation.innerHTML = '<div class="muted center">Listen, then echo it back after the second count-in.</div>'; promptEl.textContent = 'Echo mode'; }
      beatDots(m.beats);
      clear(actions).append(btn('▶ Go', run, 'primary'), btn('Preview', () => { stopAll(); playRhythm(target, s.meter, s.tempo); }), btn('New', newQuestion));
    }

    function run() {
      stopAll(); T.clear();
      const ctx = ac();
      clear(feedbackEl); feedbackEl.className = 'feedback';
      let t = now() + 0.1;
      if (s.mode === 'echo') {
        const r = playRhythm(target, s.meter, s.tempo, { at: t });
        lightBeats(t, r.beatSec, m.beats * (s.measures + 1));
        t = r.end + 0.05;
      }
      const r = playRhythm(target, s.meter, s.tempo, { at: t, sound: false, metronome: s.metronome });
      const beatSec = r.beatSec;
      lightBeats(t, beatSec, m.beats * (s.measures + 1));
      audio0 = ctx.currentTime; perf0 = performance.now();
      const lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + s.offset / 1000;
      expected = events(target).filter((e) => !e.rest).map((e) => r.start + e.start * r.tickSec + lat);
      window0 = r.start - beatSec * 0.5;
      taps = [];
      phase = 'count';
      T.at(r.start - beatSec * 0.6, () => { phase = 'tapping'; promptEl.textContent = 'Tap!'; });
      T.at(r.end + beatSec * 0.6, evaluate);
      clear(actions).append(btn('Stop', newQuestion));
    }

    function evaluate() {
      phase = 'done';
      const tol = s.tolerance / 1000;
      const used = new Set();
      const offsets = [];
      const res = expected.map((et) => {
        let best = -1, bd = Infinity;
        taps.forEach((tt, i) => { if (!used.has(i) && Math.abs(tt - et) < bd) { bd = Math.abs(tt - et); best = i; } });
        if (best >= 0 && bd <= tol) { used.add(best); offsets.push(taps[best] - et); return bd <= tol / 2 ? 'good' : 'ok'; }
        return 'miss';
      });
      const extras = taps.filter((tt, i) => !used.has(i) && tt >= window0).length;
      const hits = res.filter((r) => r !== 'miss').length;
      const perfect = hits === expected.length && extras === 0;
      record(ex.id, `L${s.level}`, perfect);
      score.add(perfect);
      // colour notes (rests keep default)
      let k = 0;
      const colors = events(target).map((e) => (e.rest ? null : { good: 'var(--good)', ok: 'var(--warn)', miss: 'var(--bad)' }[res[k++]]));
      showNotation(colors);
      const mean = offsets.length ? Math.round((offsets.reduce((a, b) => a + b, 0) / offsets.length) * 1000) : 0;
      const spread = offsets.length ? Math.round(Math.sqrt(offsets.reduce((a, b) => a + (b * 1000 - mean) ** 2, 0) / offsets.length)) : 0;
      feedbackEl.className = 'feedback ' + (perfect ? 'good' : 'bad');
      feedbackEl.innerHTML = `${perfect ? '✓ ' : ''}${hits}/${expected.length} notes hit${extras ? `, ${extras} extra tap${extras > 1 ? 's' : ''}` : ''}<br><small>Average ${Math.abs(mean)} ms ${mean >= 0 ? 'late' : 'early'} · consistency ±${spread} ms</small>`;
      promptEl.textContent = 'Green = tight, amber = loose, red = missed.';
      clear(actions).append(btn('↻ Try again', run), btn('Hear it', () => { stopAll(); playRhythm(target, s.meter, s.tempo); }), btn('Next →', newQuestion, 'primary'));
    }

    newQuestion();
    return () => { T.clear(); stopAll(); document.removeEventListener('keydown', onKey); };
  },
};
export default ex;
