// Sight singing & vocal exercises with live pitch detection.
import { h, clear, scoreBar, timers, toast } from '../ui.js';
import { tonicNear, noteName, INTERVALS, DIATONIC_SEMIS, pick, randInt, mod, voiceSequence, parseChord, chordLabel } from '../theory.js';
import { generateProgression } from './harmony.js';
import { playSeq, playNote, playChord, now, stopAll, ac } from '../audio.js';
import { record, getSettings, adaptivePick } from '../storage.js';
import { withDisplayAccidentals } from '../staff.js';
import { scoreEl } from '../engrave.js';
import { generateMelody } from '../melody.js';
import { PitchTracker, centsOff } from '../pitch.js';
import { KEY_FIELDS, sessionKey, playCadence, degLabel, voiceCenter } from './common.js';

const IV = Object.fromEntries(INTERVALS.map((i) => [i.semis, i]));

const ex = {
  id: 'singing',
  title: 'Vocal Drills',
  icon: '',
  category: 'Singing',
  desc: 'Sing scale degrees, intervals, matched pitches or short melodies; graded through the microphone.',
  defaults: {
    task: 'melody', mode: 'major', keyChoice: 'random', changeEvery: 1, length: 5, motion: 'stepwise', range: 'octave', chromatic: false,
    rootsWhat: 'root', rootsPool: 'basic', rootsLen: 4, degreeSet: 'diatonic', intervals: [2, 3, 4, 5, 7, 12], ivDir: 'mixed', octaveFree: true, tolerance: 35, hold: 300, cadence: true, showDegrees: false,
  },
  settings: [
    { key: 'task', label: 'Exercise', type: 'select', options: [['melody', 'Read a melody'], ['degree', 'Sing a scale degree'], ['interval', 'Sing an interval'], ['match', 'Match a pitch'], ['roots', 'Sing chord roots / bass line']] },
    { key: 'rootsWhat', label: 'Sing', type: 'seg', options: [['root', 'The root of each chord'], ['bass', 'The bass note']], when: (s) => s.task === 'roots' },
    { key: 'rootsPool', label: 'Chords', type: 'seg', options: [['basic', 'I ii IV V vi'], ['inversions', 'With inversions & V⁷']], when: (s) => s.task === 'roots' },
    { key: 'rootsLen', label: 'Chords per progression', type: 'number', min: 3, max: 8, when: (s) => s.task === 'roots' },
    ...KEY_FIELDS.map((f) => ({ ...f, when: (s) => ['melody', 'degree', 'roots'].includes(s.task) && (!f.when || f.when(s)) })),
    { key: 'length', label: 'Melody length', type: 'number', min: 2, max: 16, when: (s) => s.task === 'melody' },
    { key: 'motion', label: 'Motion', type: 'seg', options: [['stepwise', 'Stepwise'], ['small', 'Small leaps'], ['leaps', 'Larger leaps']], when: (s) => s.task === 'melody' },
    { key: 'range', label: 'Range', type: 'seg', options: [['narrow', '1 – 5'], ['octave', 'Octave'], ['wide', 'Wide']], when: (s) => s.task === 'melody' },
    { key: 'chromatic', label: 'Chromatic notes', type: 'toggle', when: (s) => s.task === 'melody' },
    { key: 'showDegrees', label: 'Show scale degrees under notes', type: 'toggle', when: (s) => s.task === 'melody' },
    { key: 'degreeSet', label: 'Degrees', type: 'seg', options: [['triad', '1 3 5'], ['diatonic', 'Diatonic'], ['chromatic', 'Chromatic']], when: (s) => s.task === 'degree' },
    { key: 'cadence', label: 'Play cadence first', type: 'toggle', when: (s) => s.task === 'melody' || s.task === 'degree' },
    { key: 'intervals', label: 'Intervals', type: 'multi', options: INTERVALS.slice(1, 13).map((i) => [i.semis, i.short]), when: (s) => s.task === 'interval' },
    { key: 'ivDir', label: 'Direction', type: 'seg', options: [['up', 'Up'], ['down', 'Down'], ['mixed', 'Mixed']], when: (s) => s.task === 'interval' },
    { key: 'octaveFree', label: 'Accept any octave', type: 'toggle', help: 'Useful if the target is out of your range.' },
    { key: 'tolerance', label: 'Tolerance (± cents)', type: 'number', min: 10, max: 60, step: 5 },
    { key: 'hold', label: 'Hold time (ms)', type: 'number', min: 100, max: 1000, step: 50 },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    const session = { count: 0, data: {} };
    let tracker = null, task = null, holdStart = null, needRelease = false, trace = [];

    const promptEl = h('div', { class: 'prompt' });
    const controls = h('div', { class: 'controls' });
    const visual = h('div', { class: 'visual' });
    const big = h('div', { class: 'big-target' });
    const noteEl = h('div', { class: 'pitch-note' }, '–');
    const needle = h('div', { class: 'needle' });
    const meter = h('div', { class: 'meter' }, h('div', { class: 'meter-zone' }), needle);
    const canvas = h('canvas', { class: 'trace', width: 600, height: 140 });
    const feedbackEl = h('div', { class: 'feedback' });
    const actions = h('div', { class: 'controls' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, visual, big, h('div', { class: 'pitch-box' }, noteEl, meter), canvas, feedbackEl, actions));

    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
    const clef = getSettings().voiceRange === 'low' ? 'bass' : 'treble';

    // ---------- task builders ----------
    function melodyTask() {
      const { key, changed } = sessionKey(s, session);
      const tonic = tonicNear(key, voiceCenter());
      const mel = generateMelody(key, tonic, { length: s.length, motion: s.motion, range: s.range, chromatic: s.chromatic });
      const notes = mel.map((n, i) => ({ ...n, mi: 0, ticks: i === mel.length - 1 ? 24 : 12 }));
      return {
        kind: 'melody', key, tonic, notes, i: 0, results: [],
        prompt: `${changed ? 'New key: ' : 'Key: '}${key.label} — sing the melody`,
        target() { return this.notes[this.i]; },
        intro: () => { const t = s.cadence ? playCadence(key) + 0.4 : now(); playNote(mel[0].midi, t, 1.2); },
        refs: [
          ['Cadence', () => playCadence(key)],
          ['Start note', () => playNote(mel[0].midi, now(), 1.2)],
          ['Hear melody', () => playSeq(mel.map((n) => n.midi), now(), 0.6)],
        ],
        item: (n) => `${key.mode}:${n.semis}`,
      };
    }
    function degreeTask() {
      const { key, changed } = sessionKey(s, session);
      const tonic = tonicNear(key, voiceCenter());
      const set = s.degreeSet === 'triad' ? [0, key.mode === 'minor' ? 3 : 4, 7] : s.degreeSet === 'diatonic' ? DIATONIC_SEMIS[key.mode] : [...Array(12).keys()];
      const semis = adaptivePick(ex.id, set, (x) => `deg:${key.mode}:${x}`, true);
      const midi = tonic + semis;
      return {
        kind: 'single', key, notes: [{ midi, semis }], i: 0, results: [],
        prompt: `${changed ? 'New key: ' : 'Key: '}${key.label} — sing this degree`,
        big: degLabel(semis), target() { return this.notes[this.i]; },
        intro: () => { if (s.cadence || changed || session.count === 1) playCadence(key); },
        refs: [['Cadence', () => playCadence(key)], ['Tonic', () => playNote(tonic, now(), 1.2)], ['Hint', () => playNote(midi, now(), 1)]],
        item: () => `deg:${key.mode}:${semis}`,
      };
    }
    function intervalTask() {
      const iv = adaptivePick(ex.id, s.intervals, (x) => `iv:${x}`, true);
      const dir = s.ivDir === 'mixed' ? pick(['up', 'down']) : s.ivDir;
      const c = voiceCenter();
      const ref = dir === 'up' ? randInt(c - 5, c + 5 - Math.min(iv, 7)) : randInt(c - 5 + Math.min(iv, 7), c + 7);
      const midi = ref + (dir === 'up' ? iv : -iv);
      return {
        kind: 'single', notes: [{ midi }], i: 0, results: [],
        prompt: `Sing a ${IV[iv].name} ${dir === 'up' ? 'above' : 'below'} the given note`,
        big: `${dir === 'up' ? '↑' : '↓'} ${IV[iv].short}`, target() { return this.notes[this.i]; },
        intro: () => playNote(ref, now(), 1.4),
        refs: [['Given note', () => playNote(ref, now(), 1.4)], ['Hint', () => playNote(midi, now(), 1)]],
        item: () => `iv:${iv}`,
      };
    }
    function matchTask() {
      const c = voiceCenter();
      const midi = randInt(c - 6, c + 8);
      return {
        kind: 'single', notes: [{ midi }], i: 0, results: [],
        prompt: 'Sing back the note you hear', big: '?', target() { return this.notes[this.i]; },
        intro: () => playNote(midi, now(), 1.5),
        refs: [['Play again', () => playNote(midi, now(), 1.5)]],
        item: () => 'match',
        reveal: noteName(midi, getSettings().accidentals, true),
      };
    }

    function rootsTask() {
      const { key, changed } = sessionKey(s, session);
      const pool = s.rootsPool === 'basic' ? (key.mode === 'major' ? ['I', 'ii', 'IV', 'V', 'vi'] : ['i', 'iv', 'V', 'VI', 'III']) : (key.mode === 'major' ? ['I', 'I6', 'ii6', 'IV', 'V', 'V7', 'V65', 'vi'] : ['i', 'i6', 'iv', 'V', 'V7', 'V65', 'VI']);
      const ids = generateProgression(key.mode, pool, s.rootsLen);
      const voiced = voiceSequence(ids.map((id) => ({ key, id })));
      const c = voiceCenter();
      const near = (pc) => { let m = pc + 36; while (m < c - 6) m += 12; return m; };
      const notes = voiced.map((v, i) => {
        const ch = parseChord(key.mode, ids[i]);
        const pc = s.rootsWhat === 'bass' ? mod(v.bass, 12) : mod(key.tonicPc + ch.root, 12);
        return { midi: near(pc), id: ids[i] };
      });
      const playChordAt = (i, t = now()) => { const v = voiced[i]; playChord([v.bass, ...v.upper], t, 1.3, 0.6); };
      return {
        kind: 'roots', key, notes, i: 0, results: [],
        prompt: `${changed ? 'New key: ' : ''}${key.label} — after each chord, sing its ${s.rootsWhat === 'bass' ? 'bass note' : 'root'}`,
        target() { return this.notes[this.i]; },
        intro: () => { const t = s.cadence ? playCadence(key) + 0.5 : now(); playChordAt(0, t); },
        onStep: (i) => playChordAt(i, now() + 0.35),
        refs: [['Chord again', () => { if (task.i < notes.length) playChordAt(task.i); }], ['Whole progression', () => voiced.forEach((v, i) => playChord([v.bass, ...v.upper], now() + i * 1.1, 1.05, 0.6))], ['Hint', () => { if (task.i < notes.length) playNote(notes[task.i].midi, now(), 1); }]],
        item: (n) => `root:${key.mode}:${n.id}`,
      };
    }

    function drawTask() {
      if (task.kind === 'roots') {
        clear(visual).append(h('div', { class: 'solf-line' }, task.notes.map((n, i) => [i ? ' – ' : '', h('span', { class: task.results[i] === true ? 'done' : task.results[i] === false ? 'miss' : i === task.i ? 'cur' : '' }, i <= task.i || task.i >= task.notes.length ? chordLabel(n.id) : '?')])));
        big.textContent = '';
        return;
      }
      if (task.kind === 'melody') {
        const disp = withDisplayAccidentals(task.key, task.notes.map((n, i) => ({
          ...n,
          color: task.results[i] === true ? 'var(--good)' : task.results[i] === false ? 'var(--bad)' : null,
          lyric: s.showDegrees ? degLabel(n.semis) : null,
        })));
        visual.replaceChildren(scoreEl({ key: task.key, clef, measures: [disp], barlines: false, highlight: task.i < task.notes.length ? task.i : -1 }));
        big.textContent = '';
      } else {
        clear(visual);
        big.textContent = task.big;
        big.className = 'big-target' + (task.results[0] === true ? ' good' : task.results[0] === false ? ' bad' : '');
      }
    }

    function newTask() {
      T.clear(); stopAll();
      session.count++;
      task = { melody: melodyTask, degree: degreeTask, interval: intervalTask, match: matchTask, roots: rootsTask }[s.task]();
      task.started = performance.now();
      window.__etTask = task; // test hook
      holdStart = null; needRelease = false; trace = [];
      promptEl.textContent = task.prompt;
      clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(controls).append(...task.refs.map(([l, fn]) => btn(l, () => { stopAll(); fn(); })));
      clear(actions).append(
        btn(task.kind === 'melody' ? 'Skip note' : task.kind === 'roots' ? 'Skip chord' : 'Give up', () => advance(false)),
        btn('New', newTask, 'primary'),
      );
      drawTask();
      task.intro();
    }

    function advance(ok) {
      if (!task || task.i >= task.notes.length) return;
      const n = task.target();
      task.results[task.i] = ok;
      record(ex.id, task.item(n), ok);
      const prev = n.midi;
      task.i++;
      holdStart = null;
      needRelease = task.i < task.notes.length && task.notes[task.i].midi === prev;
      if (!ok) { stopAll(); playNote(n.midi, now(), 0.8); }
      if (task.i >= task.notes.length) finish();
      else if (task.onStep) task.onStep(task.i);
      drawTask();
    }

    function finish() {
      const good = task.results.filter(Boolean).length;
      const all = good === task.notes.length;
      score.add(all);
      feedbackEl.className = 'feedback ' + (all ? 'good' : 'bad');
      const secs = ((performance.now() - task.started) / 1000).toFixed(1);
      feedbackEl.textContent = task.kind === 'melody' || task.kind === 'roots' ? `${good} of ${task.notes.length} ${task.kind === 'roots' ? 'chords' : 'notes'}, in ${secs} s.` : all ? `In tune. ${task.reveal || ''}` : `The note was ${task.reveal || 'this one'}.`;
      if (all && task.kind === 'melody') { stopAll(); playSeq(task.notes.map((n) => n.midi), now() + 0.2, 0.45); }
      T.set(newTask, all ? (task.kind === 'melody' || task.kind === 'roots' ? 3200 : 1100) : 2400);
    }

    // ---------- pitch handling ----------
    function onPitch(p) {
      const t = performance.now();
      if (p.midi == null) {
        noteEl.textContent = p.gated ? '…' : '–';
        needle.style.opacity = 0.2;
        holdStart = null;
        needRelease = false;
        trace.push({ t, m: null });
      } else {
        const tgt = task && task.i < task.notes.length ? task.target() : null;
        const nearest = Math.round(p.midi);
        noteEl.innerHTML = `${noteName(nearest, getSettings().accidentals, true)} <small>${Math.round((p.midi - nearest) * 100)}¢</small>`;
        let display = p.midi;
        if (tgt) {
          const c = centsOff(p.midi, tgt.midi, s.octaveFree);
          display = s.octaveFree ? tgt.midi + c / 100 : p.midi;
          needle.style.opacity = 1;
          needle.style.left = `${50 + Math.max(-50, Math.min(50, c / 2))}%`;
          needle.classList.toggle('in', Math.abs(c) <= s.tolerance);
          if (Math.abs(c) <= s.tolerance && !needRelease) {
            if (!holdStart) holdStart = t;
            else if (t - holdStart >= s.hold) advance(true);
          } else {
            holdStart = null;
            if (Math.abs(c) > s.tolerance) needRelease = false;
          }
        }
        trace.push({ t, m: display });
      }
      while (trace.length && t - trace[0].t > 5000) trace.shift();
      drawTrace(t);
    }

    function drawTrace(t) {
      const g = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height;
      g.clearRect(0, 0, W, H);
      const cs = getComputedStyle(document.body);
      const tgt = task && task.i < task.notes.length ? task.target().midi : (trace.findLast?.((x) => x.m)?.m ?? 60);
      const range = 7;
      const y = (m) => H / 2 - ((m - tgt) / range) * (H / 2);
      g.strokeStyle = cs.getPropertyValue('--faint'); g.lineWidth = 1;
      for (let k = -range; k <= range; k++) { g.globalAlpha = k === 0 ? 0 : 0.5; g.beginPath(); g.moveTo(0, y(tgt + k)); g.lineTo(W, y(tgt + k)); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = cs.getPropertyValue('--ink'); g.globalAlpha = 0.07;
      g.fillRect(0, y(tgt + s.tolerance / 100), W, y(tgt - s.tolerance / 100) - y(tgt + s.tolerance / 100));
      g.globalAlpha = 1;
      g.strokeStyle = cs.getPropertyValue('--ink'); g.lineWidth = 2.5; g.beginPath();
      let pen = false;
      for (const p of trace) {
        if (p.m == null) { pen = false; continue; }
        const x = W - ((t - p.t) / 5000) * W;
        if (!pen) { g.moveTo(x, y(p.m)); pen = true; } else g.lineTo(x, y(p.m));
      }
      g.stroke();
    }

    async function startMic() {
      ac();
      try {
        tracker = new PitchTracker(onPitch);
        await tracker.start();
        newTask();
      } catch (e) {
        if (e.cancelled) return;
        clear(actions).append(h('div', { class: 'feedback bad' }, 'Microphone unavailable: ' + (e.message || e) + '. Allow mic access (HTTPS required) and try again.'), startBtn);
        toast('Microphone permission needed');
      }
    }
    const startBtn = h('button', { class: 'btn primary big start-btn', onclick: () => { startBtn.remove(); startMic(); } }, 'Begin — enable the microphone');
    actions.append(h('p', { class: 'muted' }, 'Tip: use headphones so the app doesn’t hear its own reference notes. Set your voice range in global Settings.'), startBtn);

    return () => { T.clear(); stopAll(); if (tracker) tracker.stop(); };
  },
};
export default ex;

export { mod };
