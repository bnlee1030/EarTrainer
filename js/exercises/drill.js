// Staff & Keyboard Drills: fifteen short drills. Identify what is on the staff, build it yourself, or work on the piano keys.
import * as why from '../explain.js';
import { runQuiz, h, clear, ON_WRONG } from '../ui.js';
import { INTERVALS, CHORDS, SCALES, LETTERS, PC_BOTH, mod, pick, rand, randInt, keySignature } from '../theory.js';
import { playChord, playSeq, now, stopAll } from '../audio.js';
import { adaptivePick } from '../storage.js';
import { CLEF } from '../engrave.js';
import { keyboard } from '../keyboard.js';
import { pianoInput } from '../piano-input.js';
import { ministaff } from '../ministaff.js';
import { inversionIssue, invertIv } from './chords.js';
import { above, accText, atStep, stepOf, midiOf, nameOf, pcOf, sameNote, scaleNotes, chordNotes, invert, intervalBetween, longInterval, keyWith, ALL_KEYS, SPELLED_INTERVALS } from '../spell.js';

export const TASKS = [
  { id: 'noteId', group: 'id', title: 'Notes', hint: 'name a note on the staff', name: 'Note identification' },
  { id: 'keyId', group: 'id', title: 'Key Signatures', hint: 'name the key', name: 'Key signature identification' },
  { id: 'intId', group: 'id', title: 'Intervals', hint: 'name the interval', name: 'Interval identification' },
  { id: 'scaleId', group: 'id', title: 'Scales', hint: 'name the scale', name: 'Scale identification' },
  { id: 'chordId', group: 'id', title: 'Chords', hint: 'name the chord type', name: 'Chord identification' },
  { id: 'noteMake', group: 'make', title: 'Notes', hint: 'put a note on the staff', name: 'Note construction' },
  { id: 'keyMake', group: 'make', title: 'Key Signatures', hint: 'add the sharps or flats', name: 'Key signature construction' },
  { id: 'intMake', group: 'make', title: 'Intervals', hint: 'write the second note', name: 'Interval construction' },
  { id: 'scaleMake', group: 'make', title: 'Scales', hint: 'add the accidentals', name: 'Scale construction' },
  { id: 'chordMake', group: 'make', title: 'Chords', hint: 'stack the notes on a root', name: 'Chord construction' },
  { id: 'kbNote', group: 'kb', title: 'Name the Key', hint: 'which note is marked?', name: 'Keyboard notes' },
  { id: 'kbReverse', group: 'kb', title: 'Find the Key', hint: 'press the note named', name: 'Keyboard reverse identification' },
  { id: 'kbInt', group: 'kb', title: 'Intervals', hint: 'between two marked keys', name: 'Keyboard intervals' },
  { id: 'kbScale', group: 'kb', title: 'Scales', hint: 'name the marked scale', name: 'Keyboard scales' },
  { id: 'kbChord', group: 'kb', title: 'Chords', hint: 'name the marked chord', name: 'Keyboard chords' },
];
export const taskName = (id) => TASKS.find((t) => t.id === id)?.name || id;
const has = (...ids) => (s) => ids.includes(s.task);

const CHORD_IDS = Object.keys(CHORDS), SCALE_IDS = Object.keys(SCALES), SEVEN = SCALE_IDS.filter((k) => SCALES[k].iv.length === 7);
const IV = Object.fromEntries(SPELLED_INTERVALS.map((x) => [x[0], x]));
const neat = (notes) => notes.every((n) => Math.abs(n.acc) <= 1), legible = (notes) => notes.every((n) => Math.abs(n.acc) <= 2);

/** Random spelled root near the lower part of a clef's staff, so that what is built on it stays readable; `fits` accepts or rejects it. */
function rootFor(clef, fits) {
  const low = CLEF[clef].top - 10;
  for (let i = 0; i < 400; i++) { const r = atStep(low + rand(7), pick([0, 0, 0, 1, -1])); if (fits(r)) return r; }
  return atStep(low);
}
const signs = (n) => (n ? `${Math.abs(n)} ${n < 0 ? 'flat' : 'sharp'}${Math.abs(n) > 1 ? 's' : ''}` : 'no sharps or flats');
/** The way from one key to another: "2 half steps higher". */
const away = (from, to) => { const d = mod(to - from + 6, 12) - 6; return `${Math.abs(d)} half step${Math.abs(d) > 1 ? 's' : ''} ${d > 0 ? 'higher' : 'lower'}`; };
const wantedChord = (r, id) => { const n = chordNotes(r, id); return neat(n) || (id === 'dim7' && legible(n)); };

/**
 * One question. Returns { prompt, right (the choice value), choices?, part-specific fields…, item, sound: midis to play afterwards (nested = chord),
 * draw?() -> element, build?: what the staff builder needs, press?: pitch class to press, why? }
 */
export function make(s) {
  const t = s.task, clef = pick(s.clefs), item = (x) => `${t}:${x}`;
  const adapt = (list) => adaptivePick('drill', list, item, s.adaptive);
  const staff = (cols, more = {}) => () => ministaff({ clef, cols, label: 'Music staff', ...more });
  const keys = (midis) => () => { const lo = 48, top = Math.max(72, ...midis); return h('div', { class: 'kbd-box fit' }, keyboard({ lo, hi: [1, 3, 6, 8, 10].includes(top % 12) ? top + 1 : top, labels: 'none', marks: Object.fromEntries(midis.map((m) => [m, 'sel'])) }).el); };
  const scaleSet = t === 'scaleMake' ? s.scales.filter((k) => SEVEN.includes(k)) : s.scales;

  switch (t) {
    case 'noteId': case 'noteMake': {
      const c = CLEF[clef], n = atStep(randInt(c.top - 8 - s.ledger * 2 - 1, c.top + s.ledger * 2 + 1), s.accidentals ? pick([-1, 0, 1]) : 0);
      if (t === 'noteMake') return { prompt: `Put ${nameOf(n)} on the staff`, item: item(`${clef} clef`), sound: [midiOf(n)], text: nameOf(n), build: { clef, given: [], max: 1, accidentals: s.accidentals, solution: [n], ok: ([m]) => sameNote(m, n), hint: ([m]) => (m.letter === n.letter ? `The place is right. That is ${nameOf(m)}: check the accidental.` : `That is ${nameOf(m)}.`) } };
      return { prompt: 'Name this note', item: item(`${clef} clef`), sound: [midiOf(n)], draw: staff([[n]]), parts: s.accidentals ? [LETTERS[n.letter], accText(n.acc) || '♮'] : [LETTERS[n.letter]],
        choices: (i) => (i ? ['♭', '♮', '♯'] : ['A', 'B', 'C', 'D', 'E', 'F', 'G']).map((x) => ({ value: x, label: x })), text: nameOf(n),
        explain: (v, i) => (i ? 'Look at the sign in front of the note: ♭ lowers it, ♯ raises it, and no sign means natural.' : `The ${clef} clef marks the line of ${atStep(c.line).oct === 4 && c.line === 28 ? 'middle C' : LETTERS[atStep(c.line).letter]}. Count lines and spaces from there; this note is not ${v}.`) };
    }
    case 'keyId': case 'keyMake': {
      const mode = s.keyMode === 'both' ? pick(['major', 'minor']) : s.keyMode, count = adaptivePick('drill', ALL_KEYS[mode].map((_, i) => i - 7), (x) => item(keyWith(x, mode).label), s.adaptive), key = keyWith(count, mode), sig = keySignature(key);
      const why = count ? `${sig.count} ${sig.type}${sig.count > 1 ? 's' : ''}` : 'no sharps or flats';
      const sound = [0, 2, 4].map((d) => 60 + mod(key.tonicPc + key.scale[d], 12)).sort((a, b) => a - b);
      if (t === 'keyMake') return { prompt: `Write the key signature of ${key.label}`, item: item(key.label), sound: [sound], text: why, build: { clef, key: count, mode } };
      return { prompt: `Which ${mode} key has this signature?`, item: item(key.label), sound: [sound], draw: staff([], { sig }), parts: [key.name], choices: () => ALL_KEYS[mode].map((x) => ({ value: x, label: x })), itemFor: (v) => item(`${v} ${mode}`), explain: (v) => `${v} ${mode} has ${signs(ALL_KEYS[mode].indexOf(v) - 7)}. This signature has ${signs(count)}.`, text: key.label, why };
    }
    case 'intId': case 'intMake': {
      const name = adapt(s.intervals), [, steps, semis] = IV[name];
      const lo = rootFor(clef, (r) => neat([above(r, steps, semis)])), hi = above(lo, steps, semis), sound = [midiOf(lo), midiOf(hi)];
      const why = `${nameOf(lo)} up to ${nameOf(hi)}`;
      if (t === 'intMake') return { prompt: `Write the note a ${longInterval(name)} above ${nameOf(lo)}`.replace(/ a (?=[ao])/, ' an '), item: item(name), sound, text: nameOf(hi), build: { clef, given: [lo], max: 1, accidentals: true, melodic: true, solution: [hi], ok: ([m]) => sameNote(m, hi) && m.oct === hi.oct, hint: ([m]) => { const got = intervalBetween(lo, m); return stepOf(m) < stepOf(lo) ? 'Write it above the given note.' : stepOf(m) > stepOf(lo) + 7 ? 'That is more than an octave above.' : got ? `That is ${/^[Aa]/.test(longInterval(got)) ? 'an' : 'a'} ${longInterval(got)}.` : 'Count the letters first, then the half steps.'; } } };
      return { prompt: 'Name the interval', item: item(name), itemFor: item, sound, draw: staff([[lo], [hi]]), parts: [name], choices: () => SPELLED_INTERVALS.filter(([x]) => s.intervals.includes(x)).map(([x]) => ({ value: x, label: x, sub: longInterval(x) })), text: longInterval(name), why, explain: (v) => (v.slice(-1) !== name.slice(-1) ? `Count the letters, both ends included: from ${LETTERS[lo.letter]} up to ${LETTERS[hi.letter]} is ${steps + 1}, not ${v.slice(-1)}.` : `The number is right. A ${longInterval(v)} is ${IV[v][2]} half steps; this is ${semis}.`.replace(/A (?=[ao])/, 'An ')) };
    }
    case 'scaleId': case 'scaleMake': {
      const id = adapt(scaleSet.length ? scaleSet : ['major']), tonic = rootFor(clef, (r) => neat(scaleNotes(r, id))), notes = scaleNotes(tonic, id), sound = notes.map(midiOf), names = notes.slice(0, -1).map(nameOf).join(' ');
      if (t === 'scaleMake') return { prompt: `Add the accidentals: ${nameOf(tonic)} ${SCALES[id].name}`, item: item(SCALES[id].name), sound, text: names, build: { clef, accidentals: true, melodic: true, fill: true, solution: notes, ok: (ns) => ns.every((n, i) => sameNote(n, notes[i])), hint: (ns) => { const bad = ns.map((n, i) => (sameNote(n, notes[i]) ? 0 : i + 1)).filter(Boolean); return `Check note${bad.length > 1 ? 's' : ''} ${bad.join(', ')}, counting from the tonic.`; } } };
      return { prompt: 'Which scale is this?', item: item(SCALES[id].name), itemFor: (v) => item(SCALES[v].name), sound, draw: staff(notes.map((n) => [n])), explain: (v) => why.scale(v, id), parts: [id], choices: () => s.scales.map((k) => ({ value: k, label: SCALES[k].name })), text: SCALES[id].name, why: names };
    }
    case 'chordId': case 'chordMake': {
      const id = adapt(s.chords), root = rootFor(clef, (r) => wantedChord(r, id)), notes = chordNotes(root, id), names = notes.map(nameOf).join(' '), full = `${nameOf(root)}${CHORDS[id].sym}`;
      if (t === 'chordMake') return { prompt: `Build ${full} (${CHORDS[id].name.toLowerCase()})`, item: item(CHORDS[id].name), sound: [notes.map(midiOf)], text: names, build: { clef, given: [root], max: notes.length - 1, accidentals: true, solution: notes.slice(1), ok: (ns) => notes.slice(1).every((n) => ns.some((m) => sameNote(m, n))), hint: (ns) => { const bad = ns.filter((m) => !notes.slice(1).some((n) => sameNote(m, n))); return bad.length ? `${bad.map(nameOf).join(' and ')} ${bad.length > 1 ? 'do' : 'does'} not belong. ${id.startsWith('sus') ? 'Replace the 3rd.' : 'Stack the letters in thirds first, then count half steps.'}` : 'One note is there twice.'; } } };
      const inv = s.inversions && notes.length < 5 && inversionIssue(id, s.chords) !== 'twin' ? rand(notes.length) : 0, shown = invert(notes, inv);
      return { prompt: 'Name the chord type', item: item(CHORDS[id].name), itemFor: (v) => item(CHORDS[v].name), sound: [shown.map(midiOf)], draw: staff([shown]), explain: (v) => why.chord(v, id), parts: [id], choices: () => s.chords.map((k) => ({ value: k, label: CHORDS[k].name, sub: 'C' + CHORDS[k].sym })), text: CHORDS[id].name, why: `${full}: ${names}` };
    }
    case 'kbNote': {
      const pc = adaptivePick('drill', [...Array(12).keys()], (x) => item(PC_BOTH[x]), s.adaptive), midi = 48 + pc + 12 * rand(2);
      return { prompt: 'Name the marked key', item: item(PC_BOTH[pc]), itemFor: (v) => item(PC_BOTH[v]), sound: [midi], draw: keys([midi]), explain: (v) => `${PC_BOTH[v]} is not it: the marked key is ${away(v, pc)}. Find the groups of two and three black keys first: C is just left of the two.`, parts: [pc], choices: () => PC_BOTH.map((x, i) => ({ value: i, label: x })), text: PC_BOTH[pc] };
    }
    case 'kbReverse': {
      const pc = adaptivePick('drill', [...Array(12).keys()], (x) => item(PC_BOTH[x]), s.adaptive), names = PC_BOTH[pc].split('/');
      return { prompt: `Press ${pick(names)}`, item: item(PC_BOTH[pc]), itemFor: (v) => item(PC_BOTH[v]), sound: null, press: pc, explain: (v) => `That was ${PC_BOTH[v]}. Go ${away(v, pc)}.`, parts: [pc], text: PC_BOTH[pc] };
    }
    case 'kbInt': {
      const all = INTERVALS.slice(1, 13), by = (x) => all.find((i) => i.semis === x).name, semis = adaptivePick('drill', s.semis, (x) => item(by(x)), s.adaptive), lo = randInt(48, 72 - semis);
      return { prompt: 'Name the interval between the marked keys', item: item(by(semis)), itemFor: (v) => item(by(v)), sound: [lo, lo + semis], draw: keys([lo, lo + semis]), explain: (v) => `Count every key, black and white, from the lower to the upper: ${semis} half steps. A ${by(v).toLowerCase()} is ${v}.`.replace(/A (?=o)/, 'An '), parts: [semis], choices: () => all.filter((i) => s.semis.includes(i.semis)).map((i) => ({ value: i.semis, label: i.short, sub: i.name })), text: by(semis), why: `${semis} half step${semis > 1 ? 's' : ''}` };
    }
    case 'kbScale': {
      const id = adapt(s.scales), tonic = randInt(48, 60), midis = [...SCALES[id].iv, 12].map((x) => tonic + x);
      return { prompt: 'Which scale is marked, from its lowest key?', item: item(SCALES[id].name), itemFor: (v) => item(SCALES[v].name), sound: midis, draw: keys(midis), explain: (v) => why.scale(v, id), parts: [id], choices: () => s.scales.map((k) => ({ value: k, label: SCALES[k].name })), text: SCALES[id].name };
    }
    default: {
      const id = adapt(s.chords), iv = CHORDS[id].iv, root = randInt(48, 59), inv = s.inversions && iv.length < 5 && inversionIssue(id, s.chords) !== 'twin' ? rand(iv.length) : 0;
      const midis = invertIv(iv, inv).map((x) => root + x);
      return { prompt: 'Which chord type is marked?', item: item(CHORDS[id].name), itemFor: (v) => item(CHORDS[v].name), sound: [midis], draw: keys(midis), explain: (v) => why.chord(v, id), parts: [id], choices: () => s.chords.map((k) => ({ value: k, label: CHORDS[k].name, sub: 'C' + CHORDS[k].sym })), text: CHORDS[id].name, why: `root ${PC_BOTH[root % 12]}` };
    }
  }
}

/** Write notes or a key signature on a staff, then check. */
function builder(b, answer) {
  const root = h('div', { class: 'builder' }), GOOD = 'var(--good)';
  let locked = false, count = 0;
  let notes = b.fill ? b.solution.map((n, i) => ({ ...n, acc: i === 0 || i === b.solution.length - 1 ? n.acc : 0, fixed: i === 0 || i === b.solution.length - 1 })) : [], sel = b.fill ? 1 : -1;
  const btn = (label, fn, o = {}) => h('button', { class: 'btn ' + (o.cls || ''), disabled: locked || o.off, 'aria-label': o.aria, onclick: fn }, label);
  const submit = (ok) => { b.said = ok ? '' : b.key != null ? `That is ${keyWith(count, b.mode).label}, with ${signs(count)}.` : b.hint(notes); answer(ok ? 'right' : 'wrong'); };

  function drawKey() {
    const sig = { type: count < 0 ? 'flat' : 'sharp', count: Math.abs(count) };
    clear(root).append(ministaff({ clef: b.clef, sig, sp: 11, label: `Staff with ${sig.count} ${sig.type}s` }),
      h('div', { class: 'controls center' }, btn(count > 0 ? 'Remove a ♯' : 'Add a ♭', () => { count--; drawKey(); }, { off: count <= -7 }), btn(count < 0 ? 'Remove a ♭' : 'Add a ♯', () => { count++; drawKey(); }, { off: count >= 7 }), btn('Check', () => submit(count === b.key), { cls: 'primary' })));
  }

  const lowest = CLEF[b.clef].top - 16, highest = CLEF[b.clef].top + 8;
  function tap(step) {
    if (locked) return;
    step = Math.max(lowest, Math.min(highest, step));
    if (b.fill) { // tapping near a note chooses it
      sel = notes.reduce((best, n, i) => (!n.fixed && Math.abs(stepOf(n) - step) < Math.abs(stepOf(notes[best]) - step) ? i : best), sel);
      return drawNotes();
    }
    if (b.given.some((g) => stepOf(g) === step)) return;
    const at = notes.findIndex((n) => stepOf(n) === step);
    if (at >= 0) sel = at;
    else if (notes.length < b.max) { notes.push(atStep(step)); sel = notes.length - 1; }
    else notes[sel] = atStep(step, notes[sel].acc);
    drawNotes();
  }
  function drawNotes(solution = null) {
    const mine = (solution || notes).map((n, i) => ({ ...n, sel: !locked && i === sel, color: solution ? GOOD : null }));
    const all = b.fill ? mine : [...b.given, ...mine], cur = notes[sel];
    const cols = b.melodic ? all.map((n) => [n]) : all.length ? [all] : [];
    const full = b.fill || notes.length === b.max;
    clear(root).append(ministaff({ clef: b.clef, cols, sp: b.fill ? 9 : 13, room: b.fill ? 0 : 3, onTap: tap, label: `Staff: ${all.map(nameOf).join(', ') || 'empty'}` }));
    root.append(h('div', { class: 'controls center' },
      b.fill ? [btn('‹', () => { sel = Math.max(1, sel - 1); drawNotes(); }, { aria: 'Previous note' }), btn('›', () => { sel = Math.min(notes.length - 2, sel + 1); drawNotes(); }, { aria: 'Next note' })]
        : [btn('▲', () => (cur ? tapTo(1) : tap(CLEF[b.clef].top - 4)), { aria: 'Up a step' }), btn('▼', () => (cur ? tapTo(-1) : tap(CLEF[b.clef].top - 4)), { aria: 'Down a step' })],
      b.accidentals ? [[-2, '𝄫'], [-1, '♭'], [0, '♮'], [1, '♯'], [2, '𝄪']].map(([a, l]) => btn(l, () => { cur.acc = a; drawNotes(); }, { off: !cur, cls: 'acc' + (cur?.acc === a ? ' on' : ''), aria: ['double flat', 'flat', 'natural', 'sharp', 'double sharp'][a + 2] })) : null),
    h('div', { class: 'controls center' }, b.fill ? null : btn('Remove', () => { notes.splice(sel, 1); sel = notes.length - 1; drawNotes(); }, { off: !cur }), btn('Check', () => submit(b.ok(notes)), { cls: 'primary', off: !full })),
    b.fill || locked ? '' : h('p', { class: 'caption center' }, `Tap the staff to place ${b.max > 1 ? `${b.max} notes (${notes.length} so far)` : 'the note'}, then adjust it with the buttons.`));
  }
  /** Move the chosen note up or down to the next free place. */
  function tapTo(d) {
    let step = stepOf(notes[sel]);
    do step += d; while (b.given.some((g) => stepOf(g) === step) || notes.some((n) => stepOf(n) === step));
    if (step >= lowest && step <= highest) { notes[sel] = atStep(step, notes[sel].acc); drawNotes(); }
  }
  if (b.key != null) drawKey(); else drawNotes();
  return { el: root, done() { locked = true; if (b.key != null) { count = b.key; drawKey(); } else drawNotes(b.solution); } };
}

const ex = {
  id: 'drill',
  title: 'Staff & Keyboard Drills',
  icon: '',
  category: 'Theory',
  desc: 'Name and build music on the staff and the keys.',
  defaults: {
    task: 'noteId', clefs: ['treble', 'bass'], accidentals: false, ledger: 1, keyMode: 'major', intervals: ['m2', 'M2', 'm3', 'M3', 'P4', 'A4', 'd5', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'], semis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    scales: ['major', 'natMinor', 'harmMinor', 'melMinor'], chords: ['maj', 'min', 'dim', 'aug'], inversions: false, hear: true, onWrong: 'retry', adaptive: true,
  },
  quick: [{ key: 'task', label: 'Drill', type: 'select', options: TASKS.map((t) => [t.id, t.name]) }],
  settings: [
    { key: 'task', label: 'Drill', type: 'select', options: TASKS.map((t) => [t.id, t.name]) },
    { key: 'clefs', label: 'Clefs', type: 'multi', options: [['treble', 'Treble'], ['bass', 'Bass'], ['alto', 'Alto'], ['tenor', 'Tenor']], when: (s) => !s.task.startsWith('kb') },
    { key: 'accidentals', label: 'Sharps and flats', type: 'toggle', when: has('noteId', 'noteMake') },
    { key: 'ledger', label: 'Ledger lines', type: 'number', min: 0, max: 3, when: has('noteId', 'noteMake') },
    { key: 'keyMode', label: 'Keys', type: 'seg', options: [['major', 'Major'], ['minor', 'Minor'], ['both', 'Both']], when: has('keyId', 'keyMake') },
    { key: 'intervals', label: 'Intervals', type: 'multi', min: 2, options: SPELLED_INTERVALS.map(([x]) => [x, x]), when: has('intId', 'intMake') },
    { key: 'semis', label: 'Intervals', type: 'multi', min: 2, options: INTERVALS.slice(1, 13).map((i) => [i.semis, i.short]), when: has('kbInt') },
    { key: 'scales', label: 'Scales', type: 'multi', min: 2, options: (s) => (s.task === 'scaleMake' ? SEVEN : SCALE_IDS).map((k) => [k, SCALES[k].name]), presets: { 'Major & minors': ['major', 'natMinor', 'harmMinor', 'melMinor'], 'Modes': ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'natMinor', 'locrian'] }, when: has('scaleId', 'scaleMake', 'kbScale') },
    { key: 'chords', label: 'Chord types', type: 'multi', min: 2, options: CHORD_IDS.map((k) => [k, CHORDS[k].name]), presets: { 'Triads': ['maj', 'min', 'dim', 'aug'], '7ths': ['maj7', 'dom7', 'min7', 'm7b5', 'dim7'] }, when: has('chordId', 'chordMake', 'kbChord') },
    { key: 'inversions', label: 'Include inversions', type: 'toggle', when: has('chordId', 'kbChord') },
    { key: 'hear', label: 'Play it after answering', type: 'toggle' },
    ON_WRONG,
    { key: 'adaptive', label: 'Adaptive (practise weak items more)', type: 'toggle' },
  ],
  mount(root, s) {
    return runQuiz(root, {
      id: ex.id, perPart: true,
      cols: (_, c) => ({ noteId: c.length, keyId: 5, kbNote: 4, chordId: 2, kbChord: 2, scaleId: c.length > 6 ? 2 : Math.min(2, c.length), kbScale: 2 }[s.task] || Math.min(4, c.length)),
      choices: (_, q, part) => (q.g.choices ? q.g.choices(part) : []),
      input: (_, q, part, answer) => {
        if (q.g.build) return builder(q.g.build, answer);
        if (q.g.press == null) return null;
        let last = null;
        const p = pianoInput({ lo: 48, hi: 72, sound: true, onKey: (m) => { last = m; answer(m % 12); }, onMidi: (e) => { if (e.on) { last = e.midi; answer(e.midi % 12); } } });
        return { el: p.el, stop: p.stop, mark: (v, ok) => p.kb.flash(last, ok ? 'sel' : 'bad') };
      },
      makeQuestion() {
        const g = make(s), parts = g.parts || ['right'];
        const sound = () => { stopAll(); if (Array.isArray(g.sound[0])) playChord(g.sound[0], now(), 1.4); else playSeq(g.sound, now(), g.sound.length > 4 ? 0.22 : 0.5); };
        return {
          g, parts: parts.length, prompt: g.prompt, visual: g.draw ? g.draw() : null, answer: (i) => parts[i], item: () => g.item, itemFor: g.itemFor, why: (v, r, i) => (g.build ? g.build.said : g.explain(v, i)),
          label: (i) => (parts.length > 1 ? parts[i] : g.text), start: () => {}, play: () => {}, noReplay: true, reveal: () => (g.why ? `(${g.why})` : ''), advance: g.build ? 1500 : 900,
          onDone: s.hear && g.sound ? () => { sound(); return Array.isArray(g.sound[0]) ? 900 : g.sound.length * (g.sound.length > 4 ? 220 : 500); } : undefined,
        };
      },
    }, s);
  },
};
export default ex;
