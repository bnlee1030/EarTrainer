// Practice tools: piano, drone, metronome, tuner.
import { h, clear } from '../ui.js';
import { keyboard } from '../keyboard.js';
import { playNote, click, now, stopAll, ac } from '../audio.js';
import { PitchTracker } from '../pitch.js';
import { noteName } from '../theory.js';
import { getSettings } from '../storage.js';

export function mountTools(root) {
  const cleanups = [];
  const card = (title, ...kids) => h('section', { class: 'card tool' }, h('h3', {}, title), ...kids, h('hr', { class: 'section-rule' }));

  // Piano
  const kb = keyboard({ lo: 48, hi: 76, labels: 'c', onPress: (m) => playNote(m, now(), 1.2) });
  root.append(card('Piano', h('div', { class: 'kbd-box' }, kb.el)));

  // Drone
  let droneOn = false;
  const dSel = h('select', {}, Array.from({ length: 12 }, (_, i) => h('option', { value: 48 + i }, noteName(i, getSettings().accidentals))));
  const dFifth = h('input', { type: 'checkbox', class: 'switch', checked: true });
  const dBtn = h('button', { class: 'btn primary' }, 'Start drone');
  const startDrone = () => {
    stopAll();
    const m = Number(dSel.value);
    const t = now();
    playNote(m, t, 3600, 0.45, 'organ');
    playNote(m - 12, t, 3600, 0.35, 'organ');
    if (dFifth.checked) playNote(m + 7, t, 3600, 0.25, 'organ');
  };
  dBtn.onclick = () => { ac(); droneOn = !droneOn; if (droneOn) startDrone(); else stopAll(); dBtn.textContent = droneOn ? '■ Stop' : 'Start drone'; };
  dSel.onchange = () => { if (droneOn) startDrone(); };
  dFifth.onchange = () => { if (droneOn) startDrone(); };
  root.append(card('Tonic drone', h('p', { class: 'caption' }, 'Sing scales and intervals against a drone to train intonation.'),
    h('div', { class: 'controls' }, dSel, h('label', { class: 'inline' }, dFifth, ' add 5th'), dBtn)));

  // Metronome
  let metro = null, bpm = 90, beats = 4;
  const bpmOut = h('b', {}, bpm);
  const mBtn = h('button', { class: 'btn primary' }, 'Start');
  const runMetro = () => {
    const ctx = ac();
    let next = ctx.currentTime + 0.1, beat = 0;
    const id = setInterval(() => {
      while (next < ctx.currentTime + 0.2) { click(next, beat % beats === 0, 0.6); next += 60 / bpm; beat++; }
    }, 50);
    return () => clearInterval(id);
  };
  mBtn.onclick = () => { if (metro) { metro(); metro = null; mBtn.textContent = 'Start'; } else { metro = runMetro(); mBtn.textContent = 'Stop'; } };
  root.append(card('Metronome',
    h('div', { class: 'range-row' }, h('input', { type: 'range', min: 30, max: 240, value: bpm, oninput: (e) => { bpm = Number(e.target.value); bpmOut.textContent = bpm; } }), bpmOut, ' bpm'),
    h('div', { class: 'controls' }, h('select', { onchange: (e) => { beats = Number(e.target.value); } }, [2, 3, 4, 5, 6, 7].map((b) => h('option', { value: b, selected: b === 4 }, `${b} beats`))), mBtn)));
  cleanups.push(() => metro && metro());

  // Tuner
  let tracker = null;
  const tNote = h('div', { class: 'pitch-note big' }, '–');
  const tNeedle = h('div', { class: 'needle' });
  const tBtn = h('button', { class: 'btn primary' }, 'Start tuner');
  tBtn.onclick = async () => {
    if (tracker) { tracker.stop(); tracker = null; tBtn.textContent = 'Start tuner'; return; }
    try {
      tracker = new PitchTracker((p) => {
        if (p.midi == null) { tNeedle.style.opacity = 0.2; return; }
        const n = Math.round(p.midi), c = Math.round((p.midi - n) * 100);
        tNote.innerHTML = `${noteName(n, getSettings().accidentals, true)} <small>${c > 0 ? '+' : ''}${c}¢ · ${p.freq.toFixed(1)} Hz</small>`;
        tNeedle.style.opacity = 1; tNeedle.style.left = `${50 + c}%`; tNeedle.classList.toggle('in', Math.abs(c) <= 10);
      });
      await tracker.start();
      tBtn.textContent = 'Stop tuner';
    } catch (e) { tNote.textContent = 'Mic unavailable: ' + e.message; tracker = null; }
  };
  root.append(card('Tuner', tNote, h('div', { class: 'meter' }, h('div', { class: 'meter-zone narrow' }), tNeedle), h('div', { class: 'controls' }, tBtn)));
  cleanups.push(() => tracker && tracker.stop());

  return () => { cleanups.forEach((f) => f()); stopAll(); };
}

export { clear };
