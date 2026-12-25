// Error detection: the score is shown, the performance has mistakes — tap the notes that were played wrong.
import { h, clear, scoreBar, timers } from '../ui.js';
import { makeKey, tonicNear, pick, shuffle, mod, spellInKey, degreeMidi, KEY_NAMES } from '../theory.js';
import { playNote, now, stopAll, ac } from '../audio.js';
import { record, getSettings } from '../storage.js';
import { scoreEl } from '../engrave.js';
import { measuresWithAccidentals } from '../staff.js';
import { METERS } from '../rhythm.js';
import { TUNES, prepareTune } from '../tunes.js';
import { rhythmicMelody, toMeasures, playEvents } from './dictation.js';
import { playCadence } from './common.js';

const ex = {
  id: 'errors',
  title: 'Error Detection',
  icon: '',
  category: 'Dictation',
  desc: 'Follow the score while it is played with mistakes, and tap the notes that were wrong — in pitch or in rhythm.',
  defaults: { source: 'generated', errors: 2, kinds: 'pitch', measures: 4, tempo: 80 },
  settings: [
    { key: 'source', label: 'Music', type: 'seg', options: [['generated', 'Generated melodies'], ['tunes', 'Real tunes']] },
    { key: 'errors', label: 'Mistakes per example (up to)', type: 'number', min: 1, max: 4 },
    { key: 'kinds', label: 'Kinds of mistake', type: 'seg', options: [['pitch', 'Pitch'], ['both', 'Pitch & rhythm']] },
    { key: 'measures', label: 'Measures (generated)', type: 'number', min: 2, max: 8, when: (s) => s.source === 'generated' },
    { key: 'tempo', label: 'Tempo (beats per minute)', type: 'number', min: 40, max: 140, step: 5 },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    let key, meter, written, played, wrong, picked, checked, caps, title;

    const promptEl = h('div', { class: 'prompt' });
    const titleEl = h('p', { class: 'caption' });
    const controls = h('div', { class: 'controls' });
    const staffBox = h('div', { class: 'visual' });
    const feedbackEl = h('div', { class: 'feedback' });
    const actions = h('div', { class: 'controls center' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, titleEl, controls, staffBox, feedbackEl, actions));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);

    function load() {
      if (s.source === 'tunes') {
        const t = pick(TUNES);
        const p = prepareTune(t, pick(KEY_NAMES.major), 67);
        const evs = p.measures.flat().map((e) => (e.rest ? { midi: null, ticks: e.ticks } : { ...e }));
        return { key: p.key, meter: p.meter, events: evs, caps: p.measures.map((m) => m.reduce((a, e) => a + e.ticks, 0)), title: p.title };
      }
      const k = makeKey(pick(['C', 'G', 'F', 'D', 'B♭', 'A', 'E♭']));
      const m = pick(['2/4', '3/4', '4/4', '6/8']);
      const r = rhythmicMelody(k, tonicNear(k, 67), m, 3, s.measures, { motion: 'small', range: 'octave' });
      return { key: k, meter: m, events: r.events, caps: r.caps, title: '' };
    }

    function corrupt(events) {
      const notes = events.map((e, i) => ({ e, i })).filter(({ e, i }) => e.midi != null && i > 0 && i < events.length - 1);
      const n = 1 + Math.floor(Math.random() * s.errors);
      const out = events.map((e) => ({ ...e }));
      const bad = new Set();
      for (const { i } of shuffle(notes)) {
        if (bad.size >= n) break;
        if (bad.has(i) || bad.has(i - 1) || bad.has(i + 1)) continue;
        const rhythm = s.kinds === 'both' && Math.random() < 0.4;
        if (rhythm) {
          // swap durations with the next note when they differ (bar length stays the same)
          const j = i + 1;
          if (out[j] && out[j].midi != null && out[j].ticks !== out[i].ticks) { const t = out[i].ticks; out[i].ticks = out[j].ticks; out[j].ticks = t; bad.add(i); bad.add(j); continue; }
        }
        // change the pitch by a step or a third, staying in the key
        const sp = spellInKey(key, out[i].midi);
        const deg = key.scale.indexOf(mod(out[i].midi - key.tonicPc, 12));
        const shift = pick([-2, -1, 1, 2]);
        const base = tonicNear(key, 60) + Math.floor((out[i].midi - tonicNear(key, 60)) / 12) * 12;
        const newMidi = deg >= 0 ? degreeMidi(key, base, deg + shift) : out[i].midi + shift;
        if (newMidi === out[i].midi) continue;
        out[i].midi = newMidi; void sp;
        bad.add(i);
      }
      return { out, bad };
    }

    function newExample() {
      T.clear(); stopAll();
      // a few very short melodies have no note that could be played wrong; take another
      for (let i = 0; i < 100; i++) {
        const src = load();
        key = src.key; meter = src.meter; caps = src.caps; title = src.title;
        written = src.events;
        const c = corrupt(written);
        played = c.out; wrong = c.bad;
        if (wrong.size) break;
      }
      picked = new Set(); checked = false;
      promptEl.innerHTML = '';
      promptEl.append(`${key.label}, ${meter}`, h('small', {}, ' — follow the score and tap every note that sounds different'));
      titleEl.textContent = title;
      clear(feedbackEl); feedbackEl.className = 'feedback';
      clear(controls).append(btn('Play performance', () => { T.clear(); stopAll(); playEvents(played, s.tempo, { meter, countIn: true }); }), btn('Cadence', () => { T.clear(); stopAll(); playCadence(key); }));
      draw(); updateActions();
      const t = playCadence(key, 'I-IV-V-I', now(), 0.55);
      T.at(t, () => playEvents(played, s.tempo, { meter, countIn: true, at: t + 0.3 }));
    }

    function draw() {
      const colorOf = (i) => {
        if (!checked) return picked.has(i) ? 'var(--warn)' : null;
        if (wrong.has(i) && picked.has(i)) return 'var(--good)';
        if (wrong.has(i)) return 'var(--bad)';
        if (picked.has(i)) return 'var(--warn)';
        return null;
      };
      const measures = toMeasures(written, caps, (e, i) => ({ color: colorOf(i), above: checked && wrong.has(i) && played[i].midi !== e.midi ? (played[i].midi > e.midi ? '↑' : '↓') : checked && wrong.has(i) ? '♩?' : null }));
      clear(staffBox).append(scoreEl({
        key, clef: 'treble', time: METERS[meter].sig, measures: measuresWithAccidentals(key, measures), clickable: true,
        onTap: (gi) => { if (checked) return; const i = gi; if (written[i].midi == null) return; if (picked.has(i)) picked.delete(i); else picked.add(i); draw(); },
      }));
    }

    function updateActions() {
      clear(actions);
      if (checked) { actions.append(btn('Hear as written', () => { T.clear(); stopAll(); playEvents(written, s.tempo, { meter, countIn: true }); }), btn('Hear the performance', () => { T.clear(); stopAll(); playEvents(played, s.tempo, { meter, countIn: true }); }), btn('Next', newExample, 'primary')); return; }
      actions.append(btn('Check', check, 'primary'));
    }

    function check() {
      checked = true;
      const found = [...picked].filter((i) => wrong.has(i)).length;
      const falseAlarms = [...picked].filter((i) => !wrong.has(i)).length;
      const ok = found === wrong.size && falseAlarms === 0;
      [...wrong].forEach((i) => record(ex.id, s.kinds === 'both' ? 'mixed' : 'pitch', picked.has(i)));
      score.add(ok);
      feedbackEl.className = 'feedback ' + (ok ? 'good' : 'bad');
      feedbackEl.textContent = `Found ${found} of ${wrong.size} mistake${wrong.size > 1 ? 's' : ''}${falseAlarms ? `, ${falseAlarms} false alarm${falseAlarms > 1 ? 's' : ''} (brown)` : ''}. Green = found, red = missed; ↑/↓ shows how the wrong note moved.`;
      draw(); updateActions();
      if (ok && getSettings().autoAdvance) T.set(newExample, 2200);
    }

    const start = btn('Begin', () => { start.remove(); ac(); newExample(); }, 'primary big start-btn');
    actions.append(start);
    return () => { T.clear(); stopAll(); };
  },
};
export default ex;
