// Rhythmic dictation: hear a rhythm, rebuild it from beat cells.
import { h, clear, scoreBar, timers } from '../ui.js';
import { stopAll, ac, preloadRhythm } from '../audio.js';
import { record, getSettings } from '../storage.js';
import { METERS, cellsFor, cellTicks, cellId, generateRhythm, playRhythm, events, rhythmEvents } from '../rhythm.js';
import { engrave, scoreEl } from '../engrave.js';

export const LEVELS = [[1, 'I · Quarters & halves'], [2, 'II · Eighths'], [3, 'III · Dotted & eighth rests'], [4, 'IV · Sixteenths'], [5, 'V · Syncopation'], [6, 'VI · Triplets']];

const ex = {
  id: 'rhythmdict',
  title: 'Rhythmic Dictation',
  icon: '🥁',
  category: 'Dictation',
  desc: 'Hear a rhythm after a count-in and notate it beat by beat.',
  defaults: { meter: '4/4', level: 2, measures: 2, tempo: 80, metronome: true, takadimi: true },
  settings: [
    { key: 'meter', label: 'Time signature', type: 'seg', options: Object.keys(METERS).map((k) => [k, k]) },
    { key: 'level', label: 'Difficulty', type: 'select', options: LEVELS, help: 'Compound meters use their own cells; levels above V behave like V.' },
    { key: 'measures', label: 'Measures', type: 'number', min: 1, max: 4 },
    { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 40, max: 160, step: 5 },
    { key: 'metronome', label: 'Metronome during playback', type: 'toggle' },
    { key: 'takadimi', label: 'Show Takadimi syllables on the answer', type: 'toggle' },
  ],
  mount(root, s) {
    const T = timers(), ready = preloadRhythm();
    let alive = true;
    const score = scoreBar();
    const m = METERS[s.meter];
    const beatsPerBar = m.beats;
    const time = m.sig;
    let target, answer, checked;

    const promptEl = h('div', { class: 'prompt' }, `${s.meter} `, h('small', {}, `— ${s.measures} measure${s.measures > 1 ? 's' : ''}; choose a cell for each beat`));
    const controls = h('div', { class: 'controls' });
    const answerBox = h('div', { class: 'visual' });
    const correctBox = h('div', { class: 'visual' });
    const feedbackEl = h('div', { class: 'feedback' });
    const palette = h('div', { class: 'palette' });
    const actions = h('div', { class: 'controls center' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, answerBox, feedbackEl, correctBox, palette, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
    const play = (meas) => { stopAll(); playRhythm(meas, s.meter, s.tempo, { metronome: s.metronome }); };

    const toMeasures = (cells) => {
      const out = [[]]; let rem = beatsPerBar * 12;
      for (const c of cells) { if (rem <= 0) { out.push([]); rem = beatsPerBar * 12; } out[out.length - 1].push(c); rem -= cellTicks(c); }
      return out.filter((b) => b.length);
    };
    const usedBeats = () => answer.reduce((a, c) => a + cellTicks(c), 0) / 12;
    const totalBeats = () => s.measures * beatsPerBar;

    function drawAnswer(colors) {
      const cells = [...answer];
      const rem = totalBeats() - usedBeats();
      for (let i = 0; i < rem; i++) cells.push({ d: [12], ph: true, cur: i === 0 });
      const meas = rhythmEvents(toMeasures(cells), s.meter, colors, checked && s.takadimi);
      clear(answerBox).append(scoreEl({ clef: 'perc', time, measures: meas, endBar: rem ? 'single' : 'final' }));
    }

    function drawPalette() {
      clear(palette);
      const remInBar = beatsPerBar * 12 - ((usedBeats() * 12) % (beatsPerBar * 12));
      for (const c of cellsFor(s.meter, s.level)) {
        const fits = cellTicks(c) <= remInBar && !checked;
        const b = h('button', { class: 'cell-btn', disabled: !fits, 'aria-label': 'rhythm cell', onclick: () => { answer.push(c); drawAnswer(); drawPalette(); updateActions(); } });
        b.innerHTML = engrave({ clef: 'perc', sp: 6.5, width: 400, compound: m.compound, justify: false, measures: rhythmEvents([[c]], s.meter), endBar: 'none' });
        palette.append(b);
      }
    }

    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Next', newQuestion, 'primary')); return; }
      actions.append(
        btn('Undo', () => { answer.pop(); drawAnswer(); drawPalette(); updateActions(); }),
        btn('Clear', () => { answer = []; drawAnswer(); drawPalette(); updateActions(); }),
        h('button', { class: 'btn primary', disabled: usedBeats() < totalBeats(), onclick: check }, 'Check'),
      );
    }

    function newQuestion() {
      T.clear();
      target = generateRhythm(s.meter, s.level, s.measures);
      answer = []; checked = false;
      clear(correctBox); clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(controls).append(btn('Play again', () => play(target)));
      drawAnswer(); drawPalette(); updateActions();
      play(target);
    }

    function check() {
      checked = true;
      const key = (e) => `${e.start}:${e.rest ? 'r' : 'n'}:${e.dur}`;
      const tEv = events(target).map(key);
      const aEv = events(toMeasures(answer)).map(key);
      const tSet = new Set(tEv), aSet = new Set(aEv);
      const colors = aEv.map((k) => (tSet.has(k) ? null : 'var(--bad)'));
      const beatKey = (meas) => { const out = {}; events(meas).forEach((e) => { (out[Math.floor(e.start / 12)] ||= []).push(key(e)); }); return out; };
      const tb = beatKey(target), ab = beatKey(toMeasures(answer));
      let right = 0;
      for (let b = 0; b < totalBeats(); b++) if (JSON.stringify(tb[b] || []) === JSON.stringify(ab[b] || [])) right++;
      let tick = 0;
      for (const c of target.flat()) {
        const keys = c.d.map((d) => { const k = `${tick}:${d < 0 ? 'r' : 'n'}:${Math.abs(d)}`; tick += Math.abs(d); return k; });
        record(ex.id, cellId(c), keys.every((k) => aSet.has(k)));
      }
      const all = JSON.stringify(tEv) === JSON.stringify(aEv);
      score.add(all);
      drawAnswer(colors); drawPalette();
      feedbackEl.className = 'feedback ' + (all ? 'good' : 'bad');
      feedbackEl.textContent = all ? 'Exactly right.' : `${right} of ${totalBeats()} beats correct. The rhythm was:`;
      if (!all) clear(correctBox).append(scoreEl({ clef: 'perc', time, measures: rhythmEvents(target, s.meter, null, s.takadimi) }));
      clear(controls).append(btn('Hear the rhythm', () => play(target)), btn('Hear yours', () => play(toMeasures(answer))));
      updateActions();
      if (all && getSettings().autoAdvance) T.set(newQuestion, 1600);
    }

    const start = h('button', { class: 'btn primary big start-btn', onclick: async () => { start.disabled = true; ac(); await ready; if (!alive) return; start.remove(); newQuestion(); } }, 'Begin');
    actions.append(start);
    return () => { alive = false; T.clear(); stopAll(); };
  },
};
export default ex;
