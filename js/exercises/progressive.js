// Progressive sight singing: a unit-by-unit course in the manner of Carol Krueger's
// "Progressive Sight Singing" — movable-do solfège, Takadimi rhythm syllables, conducting,
// tonal-pattern work, a preparation routine before singing, and improvisation.
import { h, clear, scoreBar, timers, toast } from '../ui.js';
import { tonicNear, pick, mod, spellInKey, degreeMidi, noteName } from '../theory.js';
import { playSeq, playNote, click, now, stopAll, ac, outputDelay } from '../audio.js';
import { record, getSettings, saveExSettings } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { measuresWithAccidentals } from '../staff.js';
import { METERS, generateRhythm, playRhythm } from '../rhythm.js';
import { UNITS, unitKey, buildMelody, degreePath, alterations, pitchesFor, describeLeaps, CHORD } from '../curriculum.js';
import { noteLabel, doLocation, addTakadimi } from '../syllables.js';
import { PitchTracker, Reattack, centsOff } from '../pitch.js';
import { playCadence } from './common.js';
import rhythmtap from './rhythmtap.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];
const tempoWord = (bpm) => (bpm < 56 ? 'Adagio' : bpm < 72 ? 'Andante' : bpm < 96 ? 'Moderato' : bpm < 116 ? 'Allegretto' : 'Allegro');

/** Conducting-pattern diagram with a moving baton point. */
function conductor(beats) {
  const P = { 1: [[46, 78]], 2: [[46, 78], [62, 22]], 3: [[46, 80], [80, 50], [50, 16]], 4: [[46, 80], [14, 50], [80, 50], [50, 16]] }[beats] || [[46, 78], [62, 22]];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 92'); svg.setAttribute('class', 'conduct');
  const pts = [...P, P[0]];
  const path = document.createElementNS(ns, 'path');
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    d += ` Q${(x0 + x1) / 2 + (y1 - y0) * 0.18} ${Math.max(y0, y1) + 6} ${x1} ${y1}`;
  }
  path.setAttribute('d', d); path.setAttribute('class', 'path');
  svg.append(path);
  P.forEach(([x, y], i) => {
    const c = document.createElementNS(ns, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 4); c.setAttribute('class', 'pt'); svg.append(c);
    const t = document.createElementNS(ns, 'text'); t.setAttribute('x', x + 7); t.setAttribute('y', y + 4); t.setAttribute('class', 'num'); t.textContent = i + 1; svg.append(t);
  });
  const baton = document.createElementNS(ns, 'circle');
  baton.setAttribute('r', 5.5); baton.setAttribute('class', 'baton');
  baton.style.transition = 'transform .14s ease-out';
  svg.append(baton);
  const set = (i) => { const [x, y] = P[mod(i, P.length)]; baton.style.transform = `translate(${x}px, ${y}px)`; };
  set(0);
  return { el: svg, set };
}

/** Small live pitch readout + needle. */
function pitchMeter() {
  const noteEl = h('div', { class: 'pitch-note' }, '–');
  const needle = h('div', { class: 'needle' });
  const el = h('div', { class: 'pitch-box' }, noteEl, h('div', { class: 'meter' }, h('div', { class: 'meter-zone' }), needle));
  return {
    el,
    show(p, target, tol, octaveFree) {
      if (!p || p.midi == null) { noteEl.textContent = p && p.gated ? '…' : '–'; needle.style.opacity = 0.2; return null; }
      const n = Math.round(p.midi);
      noteEl.innerHTML = `${noteName(n, getSettings().accidentals, true)} <small>${Math.round((p.midi - n) * 100)}¢</small>`;
      if (target == null) { needle.style.opacity = 0.2; return null; }
      const c = centsOff(p.midi, target, octaveFree);
      needle.style.opacity = 1;
      needle.style.left = `${50 + Math.max(-50, Math.min(50, c / 2))}%`;
      needle.classList.toggle('in', Math.abs(c) <= tol);
      return c;
    },
  };
}

const ex = {
  id: 'progressive',
  title: 'Progressive Sight Singing',
  icon: '',
  category: 'Singing',
  desc: 'A graded course after Carol Krueger’s method: solfège, Takadimi, conducting, tonal patterns, melodies and improvisation.',
  defaults: {
    unit: 0, activity: 'melody', labels: 'solfege', minorSystem: 'do', takadimi: false, allKeys: false, tempo: 72, measures: 4,
    grading: 'timed', metronome: true, giveStart: true, octaveFree: true, tolerance: 40, patternMode: 'echo', patternLen: 4,
  },
  settings: [
    { key: 'labels', label: 'Syllables under notes', type: 'seg', options: [['solfege', 'Solfège'], ['numbers', 'Numbers'], ['none', 'None']] },
    { key: 'minorSystem', label: 'Minor & modes', type: 'seg', options: [['do', 'Do-based (do re me)'], ['la', 'La-based (la ti do)']] },
    { key: 'takadimi', label: 'Show Takadimi rhythm syllables', type: 'toggle' },
    { key: 'allKeys', label: 'Use all keys (otherwise the easy keys)', type: 'toggle' },
    { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 40, max: 132, step: 4 },
    { key: 'measures', label: 'Melody length (measures)', type: 'number', min: 2, max: 8 },
    { key: 'grading', label: 'Singing', type: 'seg', options: [['timed', 'In time, with metronome'], ['follow', 'At my own pace']] },
    { key: 'metronome', label: 'Metronome clicks while singing', type: 'toggle', when: (s) => s.grading === 'timed' },
    { key: 'giveStart', label: 'Sound the first note during the count-in', type: 'toggle' },
    { key: 'patternMode', label: 'Tonal patterns', type: 'seg', options: [['echo', 'Echo (hear → sing)'], ['read', 'Read (see → sing)']] },
    { key: 'patternLen', label: 'Pattern length', type: 'number', min: 3, max: 6 },
    { key: 'octaveFree', label: 'Accept any octave', type: 'toggle' },
    { key: 'tolerance', label: 'Tolerance (± cents)', type: 'number', min: 15, max: 60, step: 5 },
  ],
  mount(root, s) {
    const T = timers();
    const save = () => saveExSettings(ex.id, s);
    let panelCleanup = null;

    // ---- shared microphone ----
    let tracker = null, listener = null, starting = null, panelNo = 0, waiting = false;
    const listen = async () => {
      try { tracker = new PitchTracker((p) => listener && listener(p)); await tracker.start(); return true; }
      catch (e) { tracker = null; starting = null; if (!e.cancelled) toast('Microphone unavailable — allow mic access (HTTPS required).'); return false; }
    };
    /** True once the microphone is on. False if it is refused, if this is a second tap during the prompt, or if another panel was opened meanwhile. */
    const mic = async () => {
      if (waiting) return false;
      const mine = panelNo;
      waiting = true;
      const ok = await (starting ||= listen());
      if (mine !== panelNo) return false;
      waiting = false;
      return ok;
    };

    const unitSel = h('select', { 'aria-label': 'Unit', onchange: (e) => { s.unit = Number(e.target.value); save(); renderUnit(); } },
      UNITS.map((u, i) => h('option', { value: i, selected: s.unit === i }, `${ROMAN[i]}. ${u.title}`)));
    const blurb = h('p', { class: 'blurb' });
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const panel = h('div', { class: 'quiz' });
    root.append(h('div', { class: 'unit-bar' }, unitSel, blurb), tabs, panel);

    const ACTS = [['melody', 'Melody'], ['patterns', 'Patterns'], ['rhythm', 'Rhythm'], ['improvise', 'Improvise']];
    function renderTabs() {
      clear(tabs).append(...ACTS.map(([id, label]) => h('button', { class: 'tab' + (s.activity === id ? ' on' : ''), role: 'tab', onclick: () => { s.activity = id; save(); renderTabs(); renderPanel(); } }, label)));
    }
    function renderUnit() { blurb.textContent = UNITS[s.unit].blurb; renderPanel(); }
    function renderPanel() {
      if (panelCleanup) panelCleanup();
      panelNo++; waiting = false;
      T.clear(); stopAll(); listener = null;
      clear(panel);
      panelCleanup = { melody: melodyPanel, patterns: patternPanel, rhythm: rhythmPanel, improvise: improvisePanel }[s.activity](panel, UNITS[s.unit]) || null;
    }

    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
    const clefFor = () => (getSettings().voiceRange === 'low' ? 'bass' : 'treble');
    const tonicFor = (key, clef) => tonicNear(key, clef === 'bass' ? 50 : 64);
    const label = (key) => (n) => noteLabel(key, n, s.labels === 'none' ? 'solfege' : s.labels, s.minorSystem);
    const arpeggio = (key, tonic) => { stopAll(); playSeq([0, 2, 4, 2, 0].map((i) => degreeMidi(key, tonic, i)), now(), 0.42, 0.45); };

    // =====================================================================
    // MELODY: preparation routine, then sing in time (or at your own pace)
    // =====================================================================
    function melodyPanel(el, unit) {
      const score = scoreBar();
      let key, tonic, meter, mel, clef, colors = [], running = false, cond, curIdx = -1;
      const head = h('div', { class: 'prompt' });
      const prep = h('details', { class: 'prep', open: true });
      const scoreBox = h('div', { class: 'visual' });
      const condBox = h('div', { class: 'row' });
      const pm = pitchMeter();
      const feedback = h('div', { class: 'feedback' });
      const actions = h('div', { class: 'controls center' });
      el.append(score.el, head, prep, scoreBox, condBox, feedback, actions);

      function draw() {
        const lab = label(key);
        let k = 0;
        const meas = mel.measures.map((m) => m.map((e) => {
          if (e.rest) return { ...e };
          const i = k++;
          return { ...e, color: colors[i] || null, lyric: s.labels === 'none' ? null : lab(e) };
        }));
        const withTk = s.takadimi ? addTakadimi(meas, mel.compound) : meas;
        const highlightGi = curIdx >= 0 ? globalIndexOfNote(curIdx) : -1;
        clear(scoreBox).append(scoreEl({ key, clef, time: METERS[meter].sig, measures: measuresWithAccidentals(key, withTk), tempo: { text: tempoWord(s.tempo), bpm: s.tempo, dotted: mel.compound }, highlight: highlightGi }));
      }
      function globalIndexOfNote(ni) {
        let gi = 0, k = 0;
        for (const m of mel.measures) for (const e of m) { if (!e.rest) { if (k === ni) return gi; k++; } gi++; }
        return -1;
      }

      function newMelody() {
        T.clear(); stopAll(); listener = null; running = false;
        key = unitKey(unit, s.allKeys);
        meter = pick(unit.meters);
        clef = clefFor();
        tonic = tonicFor(key, clef);
        mel = buildMelody(unit, key, tonic, meter, s.measures);
        colors = []; curIdx = -1;
        const lab = label(key);
        const m = METERS[meter];
        head.innerHTML = '';
        head.append(`${key.label}, ${meter}`, h('small', {}, ` — ${mel.notes.length} notes`));
        // preparation steps
        const leaps = describeLeaps(mel.notes, lab);
        const beatUnit = m.compound ? 'dotted-quarter' : 'quarter-note';
        clear(prep).append(
          h('summary', {}, 'Before you sing'),
          h('ol', {},
            h('li', {}, `Find do. In ${key.label}, do is on ${doLocation(key, clef, s.minorSystem)}.`, btn('do–mi–sol–mi–do', () => arpeggio(key, tonic)), btn('Cadence', () => { stopAll(); playCadence(key); })),
            h('li', {}, `Meter ${meter}: a ${beatUnit} beat — conduct in ${m.beats}.`),
            h('li', {}, 'Chant the rhythm on Takadimi while conducting.', btn(s.takadimi ? 'Hide syllables' : 'Show syllables', () => { s.takadimi = !s.takadimi; save(); newMelodyRedraw(); }), btn('Hear rhythm', () => { stopAll(); playRhythm(mel.measures.map((mm) => [{ d: mm.map((e) => (e.rest ? -e.ticks : e.ticks)) }]), meter, s.tempo, { metronome: true }); })),
            h('li', {}, 'Scan for skips and patterns: ', leaps.length ? h('i', {}, leaps.slice(0, 4).join('; ') + (leaps.length > 4 ? '; …' : '')) : h('i', {}, 'all stepwise.')),
            h('li', {}, `Your first note is ${lab(mel.notes[0])}.`, btn('Hear it', () => { stopAll(); playNote(mel.notes[0].midi, now(), 1.2); })),
            h('li', {}, s.grading === 'timed' ? 'Sing on solfège after the one-bar count-in, conducting as you go.' : 'Sing on solfège at your own pace; each note turns black when you land on it.'),
          ),
        );
        cond = conductor(m.beats);
        clear(condBox).append(cond.el, meter_el());
        clear(feedback); feedback.className = 'feedback';
        draw();
        clear(actions).append(btn('Sing', sing, 'primary big'), btn('Hear melody', () => { stopAll(); playMelodyAudio(); }), btn('New melody', newMelody));
      }
      const meter_el = () => h('div', { style: { flex: 1 } }, pm.el, h('p', { class: 'caption' }, s.grading === 'timed' ? 'Graded in time: each note must be in tune during its beat.' : 'Graded at your own pace.'));
      const newMelodyRedraw = () => draw();

      function playMelodyAudio() {
        const tick = 60 / s.tempo / 12;
        const barT = METERS[meter].beats * 12;
        const t0 = now();
        mel.notes.forEach((n) => playNote(n.midi, t0 + (n.mi * barT + n.start) * tick, n.ticks * tick * 0.95));
      }

      async function sing() {
        if (running) return;
        if (!(await mic())) return;
        running = true; colors = []; curIdx = -1;
        clear(feedback); feedback.className = 'feedback';
        clear(actions).append(btn('Stop', () => { T.clear(); stopAll(); running = false; listener = null; newMelodyButtons(); }));
        if (s.grading === 'follow') return singFollow();
        const m = METERS[meter];
        const beat = 60 / s.tempo;
        const tick = beat / 12;
        const t0 = now() + 0.25;
        for (let b = 0; b < m.beats; b++) { click(t0 + b * beat, b === 0, 0.6); T.at(t0 + b * beat, () => cond.set(b)); }
        if (s.giveStart) playNote(mel.notes[0].midi, t0, beat * (m.beats - 0.5) * 0.9, 0.5);
        const tStart = t0 + m.beats * beat;
        const total = s.measures * m.beats;
        for (let b = 0; b < total; b++) {
          if (s.metronome) click(tStart + b * beat, b % m.beats === 0, 0.28);
          T.at(tStart + b * beat, () => cond.set(b));
        }
        const barT = m.beats * 12;
        // the singer follows what they hear, which arrives a little after it is scheduled
        const late = outputDelay();
        const windows = mel.notes.map((n) => {
          const st = tStart + late + (n.mi * barT + n.start) * tick;
          const dur = n.ticks * tick;
          return { st, en: st + dur, a: st + Math.min(0.14, dur * 0.3), b: st + dur - Math.min(0.06, dur * 0.15), samples: [] };
        });
        windows.forEach((w, i) => T.at(w.st, () => { curIdx = i; window.__etTarget = mel.notes[i].midi; draw(); }));
        listener = (p) => {
          const t = ac().currentTime;
          const i = windows.findIndex((w) => t >= w.st && t < w.en);
          const tgt = i >= 0 ? mel.notes[i].midi : null;
          pm.show(p, tgt, s.tolerance, s.octaveFree);
          if (i >= 0 && p.midi != null && t >= windows[i].a && t <= windows[i].b) windows[i].samples.push(centsOff(p.midi, mel.notes[i].midi, s.octaveFree));
        };
        T.at(tStart + late + total * beat + 0.2, () => {
          listener = null; running = false; curIdx = -1;
          const res = windows.map((w) => w.samples.length >= 2 && w.samples.filter((c) => Math.abs(c) <= s.tolerance).length / w.samples.length >= 0.5);
          finishMelody(res, windows);
        });
      }

      function singFollow() {
        let i = 0, holdStart = null;
        const held = new Reattack();
        const res = [];
        curIdx = 0; draw();
        listener = (p) => {
          if (i >= mel.notes.length) return;
          const n = mel.notes[i];
          const c = pm.show(p, n.midi, s.tolerance, s.octaveFree);
          const t = performance.now();
          const inTune = c != null && Math.abs(c) <= s.tolerance;
          if (!held.blocks(p.midi, inTune) && inTune) {
            if (!holdStart) holdStart = t;
            else if (t - holdStart > 260) advance(true, p.midi);
          } else holdStart = null;
        };
        const advance = (ok, sung) => {
          res[i] = ok; colors[i] = ok ? null : 'var(--bad)';
          const prev = mel.notes[i].midi;
          i++; holdStart = null;
          held.after(prev, mel.notes[i]?.midi, s.octaveFree, sung);
          if (!ok) { stopAll(); playNote(prev, now(), 0.7); }
          curIdx = i < mel.notes.length ? i : -1;
          draw();
          if (i >= mel.notes.length) { listener = null; running = false; finishMelody(res); }
        };
        clear(actions).append(btn('Skip note', () => advance(false)), btn('Stop', () => { listener = null; running = false; newMelodyButtons(); }));
      }

      function finishMelody(res, windows) {
        colors = res.map((ok) => (ok ? null : 'var(--bad)'));
        draw();
        const good = res.filter(Boolean).length;
        const pct = good / res.length;
        res.forEach((ok, i) => record(ex.id, `deg:${mel.notes[i].semis}`, ok));
        record(ex.id, `unit:${s.unit}`, pct >= 0.85);
        score.add(pct >= 0.85);
        feedback.className = 'feedback ' + (pct >= 0.85 ? 'good' : 'bad');
        let msg = `${good} of ${res.length} notes in tune${windows ? ' and in time' : ''}.`;
        if (windows) {
          const silent = windows.filter((w) => w.samples.length < 2).length;
          if (silent > res.length / 2) msg += ' Little singing was heard — check the microphone, or sing louder.';
        }
        if (pct < 0.85) msg += ' Missed notes are marked in red; try again, or hear the melody first.';
        feedback.textContent = msg;
        newMelodyButtons();
      }
      const newMelodyButtons = () => clear(actions).append(btn('Sing again', sing, 'primary'), btn('Hear melody', () => { stopAll(); playMelodyAudio(); }), btn('New melody', newMelody));

      newMelody();
      return () => { listener = null; };
    }

    // =====================================================================
    // TONAL PATTERNS: echo or read short solfège patterns
    // =====================================================================
    function patternPanel(el, unit) {
      const score = scoreBar();
      let key, tonic, pat, idx, res, holdStart, held, count = 0;
      const head = h('div', { class: 'prompt' });
      const line = h('div', { class: 'solf-line' });
      const meter = pitchMeter();
      const feedback = h('div', { class: 'feedback' });
      const refs = h('div', { class: 'controls' });
      const actions = h('div', { class: 'controls center' });
      const modeSeg = h('div', { class: 'seg', style: { maxWidth: '320px' } }, [['echo', 'Echo: hear → sing'], ['read', 'Read: see → sing']].map(([v, l]) =>
        h('button', { class: 'seg-btn' + (s.patternMode === v ? ' on' : ''), onclick: () => { s.patternMode = v; save(); renderPanel(); } }, l)));
      el.append(h('p', { class: 'caption' }, 'Tonal patterns build a vocabulary of short melodic figures from this unit’s pitches. Echo a pattern after hearing it, or read its syllables and sing them; each note is checked by the microphone.'), modeSeg, score.el, head, refs, line, meter.el, feedback, actions);

      function newKey() {
        key = unitKey(unit, s.allKeys);
        tonic = tonicFor(key, clefFor());
        clear(refs).append(btn('do–mi–sol–mi–do', () => arpeggio(key, tonic)), btn('Cadence', () => { stopAll(); playCadence(key); }), btn('Do', () => { stopAll(); playNote(tonic, now(), 1); }), btn('New key', () => { newKey(); next(true); }));
      }
      function drawLine(reveal) {
        const lab = label(key);
        clear(line);
        pat.forEach((n, i) => {
          if (i) line.append(' – ');
          const show = reveal || s.patternMode === 'read' || i < idx;
          line.append(h('span', { class: i < idx ? (res[i] ? 'done' : 'miss') : i === idx ? 'cur' : '' }, show ? lab(n) : '?'));
        });
      }
      function next(orient = false) {
        T.clear(); stopAll();
        count++;
        if (count % 8 === 0) { newKey(); orient = true; }
        const path = degreePath(s.patternLen, unit, { endOnDo: false });
        pat = pitchesFor(path, alterations(path, key, unit), key, tonic);
        idx = 0; res = []; holdStart = null; held = new Reattack();
        head.innerHTML = '';
        head.append(s.patternMode === 'echo' ? 'Echo' : 'Read', h('small', {}, ` — ${key.label}; ${s.patternMode === 'echo' ? 'listen, then sing it back on solfège' : 'sing the syllables (do is given)'}`));
        clear(feedback); feedback.className = 'feedback';
        drawLine(false);
        let t = now();
        if (orient) { arpeggio(key, tonic); t += 2.6; }
        if (s.patternMode === 'echo') playSeq(pat.map((n) => n.midi), t, 60 / s.tempo, (60 / s.tempo) * 0.9);
        else playNote(tonic, t, 1);
        listener = onPitch;
        clear(actions).append(btn('Play again', () => { stopAll(); if (s.patternMode === 'echo') playSeq(pat.map((n) => n.midi), now(), 60 / s.tempo); else playNote(tonic, now(), 1); }), btn('Give up', () => finish(true)), btn('Next', () => next(), 'primary'));
      }
      function onPitch(p) {
        if (idx >= pat.length) return;
        const c = meter.show(p, pat[idx].midi, s.tolerance, s.octaveFree);
        const t = performance.now();
        const inTune = c != null && Math.abs(c) <= s.tolerance;
        if (!held.blocks(p.midi, inTune) && inTune) {
          if (!holdStart) holdStart = t;
          else if (t - holdStart > 240) {
            res[idx] = res[idx] !== false;
            const prev = pat[idx].midi;
            idx++; holdStart = null;
            held.after(prev, pat[idx]?.midi, s.octaveFree, p.midi);
            drawLine(false);
            if (idx >= pat.length) finish(false);
          }
        } else holdStart = null;
      }
      function finish(gaveUp) {
        listener = null;
        const ok = !gaveUp;
        record(ex.id, 'pattern', ok);
        score.add(ok);
        drawLine(true);
        feedback.className = 'feedback ' + (ok ? 'good' : 'bad');
        feedback.textContent = ok ? 'Well sung.' : 'Listen to the pattern, then try the next one.';
        stopAll();
        playSeq(pat.map((n) => n.midi), now() + 0.2, 0.45);
        if (ok) T.set(() => next(), 600 + pat.length * 450 + 600);
      }
      const start = btn('Begin', async () => { if (await mic()) { newKey(); next(true); } }, 'primary big');
      actions.append(start);
      return () => { listener = null; };
    }

    // =====================================================================
    // RHYTHM: read and perform on Takadimi (tap while chanting)
    // =====================================================================
    function rhythmPanel(el, unit) {
      const meter = pick(unit.meters);
      const m = METERS[meter];
      const level = m.compound ? unit.compound : unit.simple;
      el.append(h('p', { class: 'caption' }, `Chant each rhythm on Takadimi (beat = ta; ${m.compound ? 'ta-ki-da for the three-part division, ta-va-ki-di-da-ma for subdivision' : 'ta-di for the division, ta-ka-di-mi for subdivision, ta-ki-da for triplets'}). Tap the beat with your foot, and tap the rhythm on the pad — or conduct while you chant.`));
      const host = h('div');
      el.append(host);
      const sub = { meter, level, measures: 2, tempo: s.tempo, mode: 'read', metronome: true, tolerance: 110, takadimi: true };
      return rhythmtap.mount(host, sub, { generate: () => generateRhythm(meter, level, 2), recordId: ex.id });
    }

    // =====================================================================
    // IMPROVISE: answer a sung "question" phrase with your own, ending on do
    // =====================================================================
    function improvisePanel(el, unit) {
      let key, tonic, meter, q, clef;
      const head = h('div', { class: 'prompt' });
      const scoreBox = h('div', { class: 'visual' });
      const condBox = h('div', { class: 'row' });
      const pm = pitchMeter();
      const answerLine = h('div', { class: 'solf-line' });
      const feedback = h('div', { class: 'feedback' });
      const actions = h('div', { class: 'controls center' });
      el.append(head, h('p', { class: 'caption' }, 'Question and answer: the piano sings a two-bar question that ends away from home; improvise a two-bar answer that uses this unit’s pitches and comes to rest on do.'), scoreBox, condBox, answerLine, feedback, actions);
      let cond;

      function newQ() {
        T.clear(); stopAll(); listener = null;
        key = unitKey(unit, s.allKeys);
        meter = pick(unit.meters);
        clef = clefFor();
        tonic = tonicFor(key, clef);
        q = buildMelody(unit, key, tonic, meter, 2, { endOn: [4, 1, -3] });
        const lab = label(key);
        const m = METERS[meter];
        const qMeas = q.measures.map((mm) => mm.map((e) => (e.rest ? e : { ...e, lyric: lab(e) })));
        const answerBars = [0, 1].map(() => Array.from({ length: m.beats }, () => ({ ticks: 12, placeholder: true })));
        clear(scoreBox).append(scoreEl({ key, clef, time: m.sig, measures: [...measuresWithAccidentals(key, qMeas), ...answerBars], tempo: { text: tempoWord(s.tempo), bpm: s.tempo, dotted: m.compound } }));
        head.innerHTML = ''; head.append(`${key.label}, ${meter}`, h('small', {}, ' — question, then your answer'));
        cond = conductor(m.beats);
        clear(condBox).append(cond.el, h('div', { style: { flex: 1 } }, pm.el));
        clear(answerLine); clear(feedback); feedback.className = 'feedback';
        clear(actions).append(btn('Begin', go, 'primary big'), btn('do–mi–sol–mi–do', () => arpeggio(key, tonic)), btn('New question', newQ));
      }

      async function go() {
        if (!(await mic())) return;
        clear(answerLine); clear(feedback); feedback.className = 'feedback';
        const m = METERS[meter];
        const beat = 60 / s.tempo, tick = beat / 12, barT = m.beats * 12;
        const t0 = now() + 0.25;
        const tQ = t0 + m.beats * beat;
        const tA = tQ + 2 * m.beats * beat;
        const tEnd = tA + 2 * m.beats * beat;
        const totalBeats = 5 * m.beats;
        for (let b = 0; b < totalBeats; b++) { click(t0 + b * beat, b % m.beats === 0, b < m.beats ? 0.6 : 0.3); T.at(t0 + b * beat, () => cond.set(b)); }
        q.notes.forEach((n) => playNote(n.midi, tQ + (n.mi * barT + n.start) * tick, n.ticks * tick * 0.95));
        T.at(tA, () => { feedback.className = 'feedback'; feedback.textContent = 'Your answer…'; });
        const frames = [];
        listener = (p) => {
          const t = ac().currentTime;
          pm.show(p, t >= tA ? tonic : null, s.tolerance, true);
          if (t >= tA && t <= tEnd + 0.3) frames.push({ t, midi: p.midi });
        };
        clear(actions).append(btn('Stop', () => { T.clear(); stopAll(); listener = null; newButtons(); }));
        T.at(tEnd + 0.35, () => { listener = null; analyze(frames); });
      }

      function analyze(frames) {
        // segment the sung pitch stream into notes (semitone classes relative to the tonic)
        const notes = [];
        let cur = null;
        for (const f of frames) {
          const q2 = f.midi == null ? null : mod(Math.round(f.midi - tonic), 12);
          if (cur && q2 === cur.q) { cur.end = f.t; continue; }
          if (cur && cur.q != null && cur.end - cur.start >= 0.12) notes.push(cur);
          cur = { q: q2, start: f.t, end: f.t, midi: f.midi };
        }
        if (cur && cur.q != null && cur.end - cur.start >= 0.12) notes.push(cur);
        // merge repeats split by brief gaps
        const merged = notes.filter((n, i) => i === 0 || n.q !== notes[i - 1].q || n.start - notes[i - 1].end > 0.15);
        const lab = label(key);
        const allowed = new Set();
        for (let i = unit.range[0]; i <= unit.range[1]; i++) {
          allowed.add(mod(key.scale[mod(i, 7)], 12));
          if (key.mode === 'minor' && mod(i, 7) === 6) allowed.add(11);
          if (key.mode === 'minor' && mod(i, 7) === 5) allowed.add(9);
        }
        if (unit.chromatic) [1, 6, 8, 10].forEach((x) => allowed.add(x));
        clear(answerLine);
        if (!merged.length) {
          feedback.className = 'feedback bad';
          feedback.textContent = 'No singing was detected during the answer. Sing out — or check the microphone.';
          record(ex.id, 'improv', false);
          newButtons();
          return;
        }
        let outside = 0;
        merged.forEach((n, i) => {
          if (i) answerLine.append(' ');
          const sp = spellInKey(key, tonic + n.q);
          const ok = allowed.has(n.q);
          if (!ok) outside++;
          answerLine.append(h('span', { class: ok ? '' : 'miss' }, lab(sp)));
        });
        const endsHome = merged[merged.length - 1].q === 0;
        const good = endsHome && outside === 0;
        record(ex.id, 'improv', good);
        feedback.className = 'feedback ' + (good ? 'good' : 'bad');
        feedback.textContent = [
          endsHome ? 'Your answer comes home to do.' : 'Your answer did not end on do — let the last note rest on the tonic.',
          outside ? `${outside} note${outside > 1 ? 's' : ''} fell outside this unit’s pitches (in red).` : 'Every pitch belongs to this unit.',
        ].join(' ');
        const playback = merged.map((n) => tonic + n.q);
        newButtons(btn('Hear my answer', () => { stopAll(); playSeq(playback, now(), 0.4); }));
      }
      const newButtons = (...extra) => clear(actions).append(btn('Try again', go, 'primary'), ...extra, btn('New question', newQ));

      newQ();
      return () => { listener = null; };
    }

    renderTabs();
    renderUnit();
    return () => { T.clear(); stopAll(); if (panelCleanup) panelCleanup(); if (tracker) tracker.stop(); };
  },
};
export default ex;
export { CHORD };
