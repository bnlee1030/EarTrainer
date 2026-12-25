// Intonation against a drone: sing scale degrees and see exactly how many cents sharp or flat you are.
import { h, clear, scoreBar, timers, toast } from '../ui.js';
import { makeKey, tonicNear, pick, mod, KEY_NAMES, DIATONIC_SEMIS, DEGREE_NUM } from '../theory.js';
import { playNote, drone, now, stopAll, ac } from '../audio.js';
import { record } from '../storage.js';
import { PitchTracker } from '../pitch.js';
import { voiceCenter, degLabel } from './common.js';

// Just-intonation deviation from equal temperament, in cents, for each semitone above the tonic.
const JUST = [0, 11.7, 3.9, 15.6, -13.7, -2.0, -9.8, 2.0, 13.7, -15.6, -3.9, -11.7];
const INTERVAL_NAME = ['unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th'];
const sign = (c) => `${c > 0 ? '+' : c < 0 ? '−' : '±'}${Math.abs(Math.round(c))}¢`;

const ex = {
  id: 'intonation',
  title: 'Intonation',
  icon: '',
  category: 'Pitch',
  desc: 'Sing scale degrees against a drone and read your tuning to the cent — equal or just intonation.',
  defaults: { degrees: 'diatonic', reference: 'equal', tolerance: 15, fifth: true, keyChoice: 'random' },
  settings: [
    { key: 'degrees', label: 'Degrees', type: 'seg', options: [['triad', '1 3 5'], ['diatonic', 'Major scale'], ['chromatic', 'Chromatic']] },
    { key: 'reference', label: 'Target tuning', type: 'seg', options: [['equal', 'Equal temperament'], ['just', 'Just intonation']], help: 'Just intonation: pure intervals over the drone (major 3rd 14¢ low, minor 3rd 16¢ high…).' },
    { key: 'tolerance', label: 'Counts as in tune within (± cents)', type: 'number', min: 5, max: 40, step: 1 },
    { key: 'fifth', label: 'Add the 5th to the drone', type: 'toggle' },
    { key: 'keyChoice', label: 'Drone note', type: 'select', options: [['random', 'Random'], ...KEY_NAMES.major.map((k) => [k, k])] },
  ],
  mount(root, s) {
    const T = timers();
    const score = scoreBar();
    let tracker = null, stopDrone = null, key, tonic, target, holding = [], holdStart = null, done = false;
    const tend = {}; // semis -> [cents...]

    const promptEl = h('div', { class: 'prompt' });
    const big = h('div', { class: 'big-target' });
    const readout = h('div', { class: 'pitch-note big' }, '–');
    const needle = h('div', { class: 'needle' });
    const meterEl = h('div', { class: 'meter' }, h('div', { class: 'meter-zone narrow' }), needle);
    const feedbackEl = h('div', { class: 'feedback' });
    const controls = h('div', { class: 'controls' });
    const table = h('div', { class: 'items' });
    const actions = h('div', { class: 'controls center' });
    root.append(h('div', { class: 'quiz' }, score.el, promptEl, controls, big, readout, h('div', { class: 'pitch-box' }, meterEl), feedbackEl, actions,
      h('section', { class: 'card' }, h('h3', {}, 'Your tendencies this session'), h('p', { class: 'caption' }, 'Average offset from the target for each degree (− flat, + sharp).'), table)));
    const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);

    const degreeSet = () => (s.degrees === 'triad' ? [0, 4, 7] : s.degrees === 'diatonic' ? DIATONIC_SEMIS.major : [...Array(12).keys()]);
    const targetMidi = (semis) => { let m = tonic + semis; const c = voiceCenter(); while (m < c - 5) m += 12; while (m > c + 9) m -= 12; return m; };
    const offset = (semis) => (s.reference === 'just' ? JUST[semis] : 0);

    function startDrone() {
      if (stopDrone) stopDrone();
      const d = tonic - 12;
      stopDrone = drone(s.fifth ? [d, d + 7] : [d], 0.32);
    }

    function newKey() {
      key = makeKey(s.keyChoice === 'random' ? pick(KEY_NAMES.major) : s.keyChoice);
      tonic = tonicNear(key, 50);
      startDrone();
    }

    function next() {
      T.clear();
      const set = degreeSet().filter((x) => x !== target?.semis || degreeSet().length === 1);
      const semis = pick(set);
      target = { semis, midi: targetMidi(semis) };
      window.__etTarget = target.midi; // test hook
      holding = []; holdStart = null; done = false;
      promptEl.innerHTML = '';
      promptEl.append(`Drone on ${key.name}`, h('small', {}, ` — sing ${degLabel(semis)} (${semis ? INTERVAL_NAME[semis] + ' above the tonic' : 'the tonic itself'}) and hold it`));
      big.textContent = degLabel(semis);
      big.className = 'big-target';
      clear(feedbackEl); feedbackEl.className = 'feedback';
    }

    function onPitch(p) {
      if (!target || done) return;
      if (p.midi == null) { readout.textContent = '–'; needle.style.opacity = 0.2; holdStart = null; holding = []; return; }
      // cents from the target, folded to the nearest octave
      let d = (p.midi - target.midi) * 100;
      d = ((d % 1200) + 1800) % 1200 - 600;
      const rel = d - offset(target.semis);
      readout.innerHTML = `${sign(rel)} <small>${s.reference === 'just' ? 'from just' : 'from equal-tempered'} ${degLabel(target.semis)}</small>`;
      needle.style.opacity = 1;
      needle.style.left = `${50 + Math.max(-50, Math.min(50, rel))}%`;
      needle.classList.toggle('in', Math.abs(rel) <= s.tolerance);
      if (Math.abs(rel) > 70) { holdStart = null; holding = []; return; }
      const t = performance.now();
      if (!holdStart) holdStart = t;
      if (t - holdStart > 250) holding.push(rel);
      if (t - holdStart > 1300) settle();
    }

    function settle() {
      done = true;
      const sorted = holding.slice().sort((a, b) => a - b);
      const med = sorted[Math.floor(sorted.length / 2)] || 0;
      const ok = Math.abs(med) <= s.tolerance;
      (tend[target.semis] ||= []).push(med);
      record(ex.id, `deg:${target.semis}`, ok);
      score.add(ok);
      big.className = 'big-target ' + (ok ? 'good' : 'bad');
      feedbackEl.className = 'feedback ' + (ok ? 'good' : 'bad');
      const other = s.reference === 'just' ? med + JUST[target.semis] : med - JUST[target.semis];
      feedbackEl.textContent = `${ok ? 'In tune' : med > 0 ? 'Sharp' : 'Flat'}: ${sign(med)}. (${s.reference === 'just' ? 'From equal temperament' : 'From just intonation'} that is ${sign(other)}.)`;
      drawTable();
      T.set(next, 1600);
    }

    function drawTable() {
      clear(table);
      Object.keys(tend).map(Number).sort((a, b) => a - b).forEach((semis) => {
        const arr = tend[semis];
        const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
        table.append(h('div', { class: 'item-row' },
          h('span', { class: 'item-name' }, `${degLabel(semis)} (${DEGREE_NUM[semis]})`),
          h('div', { class: 'item-bar', style: { position: 'relative' } }, h('div', { style: { position: 'absolute', left: `${50 + Math.max(-50, Math.min(0, avg))}%`, width: `${Math.min(50, Math.abs(avg))}%`, background: Math.abs(avg) <= s.tolerance ? 'var(--ink)' : 'var(--bad)' } })),
          h('span', { class: 'item-pct' }, sign(avg))));
      });
    }

    async function begin() {
      if (tracker) return; // already asking for the microphone
      ac();
      try { tracker = new PitchTracker(onPitch); await tracker.start(); }
      catch (e) { tracker = null; if (!e.cancelled) toast('Microphone unavailable — allow mic access (HTTPS required).'); return; }
      newKey(); next();
      clear(controls).append(
        btn('Hear target', () => { playNote(target.midi + offset(target.semis) / 100, now(), 1); }),
        btn('Skip', next),
        btn('New drone', () => { newKey(); next(); }),
      );
      clear(actions);
    }
    actions.append(h('p', { class: 'caption' }, 'Headphones are essential here, so the microphone hears only you and not the drone.'), btn('Begin — enable the microphone', begin, 'primary big start-btn'));
    return () => { T.clear(); if (stopDrone) stopDrone(); stopAll(); if (tracker) tracker.stop(); };
  },
};
export default ex;
export { mod };
