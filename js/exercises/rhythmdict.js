// Rhythmic dictation: hear a rhythm, rebuild it from beat cells.
import { h, clear, scoreBar, timers } from '../ui.js';
import { stopAll, ac } from '../audio.js';
import { record, getSettings } from '../storage.js';
import { METERS, cellsFor, cellTicks, cellId, generateRhythm, rhythmSVG, playRhythm, events } from '../rhythm.js';

const LEVELS = [[1, '1 · Quarters & halves'], [2, '2 · Eighths'], [3, '3 · Dotted & eighth rests'], [4, '4 · Sixteenths'], [5, '5 · Syncopation'], [6, '6 · Triplets']];

const ex = {
  id: 'rhythmdict',
  title: 'Rhythmic Dictation',
  icon: '🥁',
  category: 'Rhythm',
  desc: 'Listen to a rhythm with a count-in and rebuild it beat by beat from rhythm cells.',
  defaults: { meter: '4/4', level: 2, measures: 2, tempo: 80, metronome: true },
  settings: [
    { key: 'meter', label: 'Time signature', type: 'seg', options: Object.keys(METERS).map((k) => [k, k]) },
    { key: 'level', label: 'Difficulty', type: 'select', options: LEVELS, help: 'Compound meters (6/8…) use their own cells; levels above 5 behave like 5.' },
    { key: 'measures', label: 'Measures', type: 'number', min: 1, max: 4 },
    { key: 'tempo', label: 'Tempo (beats/min)', type: 'number', min: 40, max: 160, step: 5 },
    { key: 'metronome', label: 'Metronome during playback', type: 'toggle' },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    const m = METERS[s.meter];
    const beatsPerBar = m.beats;
    let target, answer, checked;

    const promptEl = h('div', { class: 'prompt' }, `${s.meter} · ${s.measures} measure${s.measures > 1 ? 's' : ''} · tap cells to fill each beat`);
    const controls = h('div', { class: 'controls' });
    const answerBox = h('div', { class: 'visual rhythm-box' });
    const correctBox = h('div', { class: 'visual rhythm-box' });
    const feedbackEl = h('div', { class: 'feedback' });
    const palette = h('div', { class: 'palette' });
    const actions = h('div', { class: 'controls' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, answerBox, feedbackEl, correctBox, palette, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);

    const play = (meas) => { stopAll(); playRhythm(meas, s.meter, s.tempo, { metronome: s.metronome }); };

    // answer = flat list of cells; derive measures
    const toMeasures = (cells) => {
      const out = [[]]; let rem = beatsPerBar * 12;
      for (const c of cells) { if (rem <= 0) { out.push([]); rem = beatsPerBar * 12; } out[out.length - 1].push(c); rem -= cellTicks(c); }
      return out.filter((b) => b.length);
    };
    const usedBeats = () => answer.reduce((a, c) => a + cellTicks(c), 0) / 12;
    const totalBeats = () => s.measures * beatsPerBar;

    function drawAnswer(colors) {
      const used = usedBeats();
      const remaining = totalBeats() - used;
      const barAfter = [];
      for (let b = used + 1; b <= totalBeats(); b++) if (b % beatsPerBar === 0 && b < totalBeats()) barAfter.push(b - used - 1);
      clear(answerBox).innerHTML = rhythmSVG(toMeasures(answer), { meter: s.meter, placeholders: remaining, barAfter, colors, endBar: remaining === 0 });
    }

    function drawPalette() {
      clear(palette);
      const remInBar = beatsPerBar * 12 - ((usedBeats() * 12) % (beatsPerBar * 12));
      for (const c of cellsFor(s.meter, s.level)) {
        const fits = cellTicks(c) <= remInBar && !checked;
        const b = h('button', { class: 'cell-btn', disabled: !fits, onclick: () => { answer.push(c); drawAnswer(); drawPalette(); updateActions(); } });
        b.innerHTML = rhythmSVG([[c]], { meter: s.meter, showTime: false, endBar: false, scale: 0.8 });
        palette.append(b);
      }
    }

    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Next →', newQuestion, 'primary')); return; }
      actions.append(
        btn('⌫ Undo', () => { answer.pop(); drawAnswer(); drawPalette(); updateActions(); }),
        btn('Clear', () => { answer = []; drawAnswer(); drawPalette(); updateActions(); }),
        h('button', { class: 'btn primary', disabled: usedBeats() < totalBeats(), onclick: check }, 'Check ✓'),
      );
    }

    function newQuestion() {
      T.clear();
      target = generateRhythm(s.meter, s.level, s.measures);
      answer = []; checked = false;
      clear(correctBox); clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(controls).append(btn('↻ Play', () => play(target)));
      drawAnswer(); drawPalette(); updateActions();
      play(target);
    }

    function check() {
      checked = true;
      // compare beat by beat (cell boundaries align to beats)
      const tEv = events(target).map((e) => `${e.start}:${e.rest ? 'r' : 'n'}:${e.dur}`);
      const aEv = events(toMeasures(answer)).map((e) => `${e.start}:${e.rest ? 'r' : 'n'}:${e.dur}`);
      const tSet = new Set(tEv);
      const colors = aEv.map((k) => (tSet.has(k) ? 'var(--good)' : 'var(--bad)'));
      // per-beat scoring
      const beatKey = (meas) => { const out = {}; events(meas).forEach((e) => { const b = Math.floor(e.start / 12); (out[b] ||= []).push(`${e.start}:${e.rest}:${e.dur}`); }); return out; };
      const tb = beatKey(target), ab = beatKey(toMeasures(answer));
      let right = 0;
      for (let b = 0; b < totalBeats(); b++) {
        const ok = JSON.stringify(tb[b] || []) === JSON.stringify(ab[b] || []);
        if (ok) right++;
      }
      const aSet = new Set(aEv);
      let tick = 0;
      for (const c of target.flat()) {
        const keys = c.d.map((d) => { const k = `${tick}:${d < 0 ? 'r' : 'n'}:${Math.abs(d)}`; tick += Math.abs(d); return k; });
        record(ex.id, cellId(c), keys.every((k) => aSet.has(k)));
      }
      const all = JSON.stringify(tEv) === JSON.stringify(aEv);
      score.add(all);
      drawAnswer(colors); drawPalette();
      feedbackEl.className = 'feedback ' + (all ? 'good' : 'bad');
      feedbackEl.textContent = all ? '✓ Exactly right!' : `${right}/${totalBeats()} beats correct. Correct rhythm:`;
      if (!all) correctBox.innerHTML = rhythmSVG(target, { meter: s.meter });
      clear(controls).append(btn('↻ Correct', () => play(target)), btn('↻ Yours', () => play(toMeasures(answer))));
      updateActions();
      if (all && getSettings().autoAdvance) T.set(newQuestion, 1500);
    }

    const start = h('button', { class: 'btn primary big start-btn', onclick: () => { start.remove(); ac(); newQuestion(); } }, '▶ Start');
    actions.append(start);
    return () => { T.clear(); stopAll(); };
  },
};
export default ex;
