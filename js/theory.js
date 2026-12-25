// Music theory primitives: notes, keys, spelling, intervals, chords, scales.

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
export const PC_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const PC_FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const PC_BOTH = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];
export const ACC = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };

export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const NAT_MINOR = [0, 2, 3, 5, 7, 8, 10];

export const mod = (n, m) => ((n % m) + m) % m;
export const rand = (n) => Math.floor(Math.random() * n);
export const pick = (arr) => arr[rand(arr.length)];
export const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const randInt = (lo, hi) => lo + rand(hi - lo + 1);

export function noteName(midi, pref = 'sharp', withOctave = false) {
  const pc = mod(Math.round(midi), 12);
  const name = pref === 'flat' ? PC_FLAT[pc] : pref === 'both' ? PC_BOTH[pc] : PC_SHARP[pc];
  return withOctave ? name + (Math.floor(Math.round(midi) / 12) - 1) : name;
}

// ---------- Keys ----------
export const KEY_NAMES = {
  major: ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'],
  minor: ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D', 'G', 'C', 'F', 'B♭', 'E♭'],
};

export function parseName(name) {
  const letter = LETTERS.indexOf(name[0]);
  const acc = name.includes('♯') ? 1 : name.includes('♭') ? -1 : 0;
  return { letter, acc, pc: mod(LETTER_PC[letter] + acc, 12) };
}

/** Church modes: scale + degree of the parent major scale it starts on. */
export const MODES = {
  major: { scale: MAJOR, parent: 0, name: 'major' },
  minor: { scale: NAT_MINOR, parent: 5, name: 'minor' },
  dorian: { scale: [0, 2, 3, 5, 7, 9, 10], parent: 1, name: 'Dorian' },
  phrygian: { scale: [0, 1, 3, 5, 7, 8, 10], parent: 2, name: 'Phrygian' },
  lydian: { scale: [0, 2, 4, 6, 7, 9, 11], parent: 3, name: 'Lydian' },
  mixolydian: { scale: [0, 2, 4, 5, 7, 9, 10], parent: 4, name: 'Mixolydian' },
  locrian: { scale: [0, 1, 3, 5, 6, 8, 10], parent: 6, name: 'Locrian' },
};

const ENHARMONIC = { 'C♯': 'D♭', 'D♯': 'E♭', 'E♯': 'F', 'F♯': 'G♭', 'G♯': 'A♭', 'A♯': 'B♭', 'B♯': 'C', 'C♭': 'B', 'D♭': 'C♯', 'E♭': 'D♯', 'F♭': 'E', 'G♭': 'F♯', 'A♭': 'G♯', 'B♭': 'A♯' };
/** A key by its tonic. One that would need more than seven sharps or flats (D♭ minor) is given its usual name instead (C♯ minor). */
export function makeKey(name, mode = 'major') {
  const p = parseName(name);
  const key = { name, mode, letter: p.letter, tonicPc: p.pc, scale: MODES[mode].scale, label: `${name} ${MODES[mode].name}` };
  return keySignature(key).count > 7 && ENHARMONIC[name] ? makeKey(ENHARMONIC[name], mode) : key;
}

export function randomKey(mode = 'major', exclude) {
  let name;
  do { name = pick(KEY_NAMES[mode]); } while (exclude && name === exclude.name && mode === exclude.mode);
  return makeKey(name, mode);
}

/** Spell diatonic degree d (0..6, any int ok) with chromatic alteration. */
export function spellDegree(key, d, alt = 0) {
  const dd = mod(d, 7);
  const letter = (key.letter + dd) % 7;
  const pc = mod(key.tonicPc + key.scale[dd] + alt, 12);
  const acc = mod(pc - LETTER_PC[letter] + 6, 12) - 6;
  return { letter, acc };
}

export function keySignature(key) {
  let sum = 0;
  for (let d = 0; d < 7; d++) sum += spellDegree(key, d).acc;
  return sum >= 0 ? { type: 'sharp', count: sum } : { type: 'flat', count: -sum };
}

/** Accidental the key signature implies for a letter (−1, 0, 1). */
export function keySigAccFor(key, letter) {
  for (let d = 0; d < 7; d++) { const s = spellDegree(key, d); if (s.letter === letter) return s.acc; }
  return 0;
}

/** Given a midi number and letter+acc spelling, return a full note object with staff step. */
export function spelledNote(midi, letter, acc) {
  const natural = midi - acc;
  const octave = Math.floor(natural / 12) - 1;
  return { midi, letter, acc, octave, step: octave * 7 + letter, name: LETTERS[letter] + ACC[acc] + octave };
}

/** Semitone offsets from tonic → diatonic degree + alteration (for spelling chromatic notes). */
const SEMI_TO_DEG = {
  major: [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]],
  minor: [[0, 0], [1, -1], [1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [5, 0], [5, 1], [6, 0], [6, 1]],
};

// in the other modes: the degree each semitone belongs to (♭2, ♭3, ♯4, ♭6, ♭7 and so on), whichever form of it the mode has
const MODE_DEG = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];

/** Spell an absolute midi note relative to a key (chromatic notes get sensible spellings). */
export function spellInKey(key, midi) {
  const semis = mod(midi - key.tonicPc, 12);
  let d, alt;
  if (SEMI_TO_DEG[key.mode]) [d, alt] = SEMI_TO_DEG[key.mode][semis];
  else {
    d = key.scale.indexOf(semis);
    alt = 0;
    if (d < 0) { d = MODE_DEG[semis]; alt = semis - key.scale[d]; }
  }
  const s = spellDegree(key, d, alt);
  return spelledNote(midi, s.letter, s.acc);
}

/** Tonic midi in a comfortable register around `center`. */
export function tonicNear(key, center = 60) {
  let m = key.tonicPc;
  while (m + 12 <= center + 5) m += 12;
  return m;
}

/** Midi for diatonic index (can exceed 0..6 → other octaves) in key with tonic midi. */
export function degreeMidi(key, tonicMidi, idx, alt = 0) {
  return tonicMidi + Math.floor(idx / 7) * 12 + key.scale[mod(idx, 7)] + alt;
}

// ---------- Scale degrees (chromatic, relative to tonic) ----------
export const DEGREE_NUM = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
export const DEGREE_SOLFEGE = ['Do', 'Ra', 'Re', 'Me', 'Mi', 'Fa', 'Fi', 'Sol', 'Le', 'La', 'Te', 'Ti'];
export const DIATONIC_SEMIS = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

// ---------- Intervals ----------
export const INTERVALS = [
  { semis: 0, short: 'P1', name: 'Unison' },
  { semis: 1, short: 'm2', name: 'Minor 2nd' },
  { semis: 2, short: 'M2', name: 'Major 2nd' },
  { semis: 3, short: 'm3', name: 'Minor 3rd' },
  { semis: 4, short: 'M3', name: 'Major 3rd' },
  { semis: 5, short: 'P4', name: 'Perfect 4th' },
  { semis: 6, short: 'TT', name: 'Tritone' },
  { semis: 7, short: 'P5', name: 'Perfect 5th' },
  { semis: 8, short: 'm6', name: 'Minor 6th' },
  { semis: 9, short: 'M6', name: 'Major 6th' },
  { semis: 10, short: 'm7', name: 'Minor 7th' },
  { semis: 11, short: 'M7', name: 'Major 7th' },
  { semis: 12, short: 'P8', name: 'Octave' },
  { semis: 13, short: 'm9', name: 'Minor 9th' },
  { semis: 14, short: 'M9', name: 'Major 9th' },
  { semis: 15, short: 'm10', name: 'Minor 10th' },
  { semis: 16, short: 'M10', name: 'Major 10th' },
  { semis: 17, short: 'P11', name: 'Perfect 11th' },
  { semis: 18, short: '♯11', name: 'Aug 11th' },
  { semis: 19, short: 'P12', name: 'Perfect 12th' },
  { semis: 20, short: 'm13', name: 'Minor 13th' },
  { semis: 21, short: 'M13', name: 'Major 13th' },
  { semis: 22, short: 'm14', name: 'Minor 14th' },
  { semis: 23, short: 'M14', name: 'Major 14th' },
  { semis: 24, short: 'P15', name: 'Two octaves' },
];

// ---------- Chords ----------
export const CHORDS = {
  maj: { name: 'Major', sym: '', iv: [0, 4, 7] },
  min: { name: 'Minor', sym: 'm', iv: [0, 3, 7] },
  dim: { name: 'Diminished', sym: '°', iv: [0, 3, 6] },
  aug: { name: 'Augmented', sym: '+', iv: [0, 4, 8] },
  sus2: { name: 'Sus2', sym: 'sus2', iv: [0, 2, 7] },
  sus4: { name: 'Sus4', sym: 'sus4', iv: [0, 5, 7] },
  maj7: { name: 'Major 7', sym: 'maj7', iv: [0, 4, 7, 11] },
  dom7: { name: 'Dominant 7', sym: '7', iv: [0, 4, 7, 10] },
  min7: { name: 'Minor 7', sym: 'm7', iv: [0, 3, 7, 10] },
  m7b5: { name: 'Half-dim 7', sym: 'ø7', iv: [0, 3, 6, 10] },
  dim7: { name: 'Diminished 7', sym: '°7', iv: [0, 3, 6, 9] },
  mMaj7: { name: 'Minor-major 7', sym: 'm(maj7)', iv: [0, 3, 7, 11] },
  aug7: { name: 'Augmented 7', sym: '+7', iv: [0, 4, 8, 10] },
  augMaj7: { name: 'Aug major 7', sym: '+maj7', iv: [0, 4, 8, 11] },
  '7sus4': { name: '7sus4', sym: '7sus4', iv: [0, 5, 7, 10] },
  maj6: { name: 'Major 6', sym: '6', iv: [0, 4, 7, 9] },
  min6: { name: 'Minor 6', sym: 'm6', iv: [0, 3, 7, 9] },
  add9: { name: 'Add 9', sym: 'add9', iv: [0, 4, 7, 14] },
  madd9: { name: 'Minor add 9', sym: 'm(add9)', iv: [0, 3, 7, 14] },
  dom9: { name: 'Dominant 9', sym: '9', iv: [0, 4, 7, 10, 14] },
  maj9: { name: 'Major 9', sym: 'maj9', iv: [0, 4, 7, 11, 14] },
  min9: { name: 'Minor 9', sym: 'm9', iv: [0, 3, 7, 10, 14] },
  '7b9': { name: '7♭9', sym: '7♭9', iv: [0, 4, 7, 10, 13] },
  '7s9': { name: '7♯9', sym: '7♯9', iv: [0, 4, 7, 10, 15] },
  '7s11': { name: '7♯11', sym: '7♯11', iv: [0, 4, 10, 14, 18] },
  '7b13': { name: '7♭13', sym: '7♭13', iv: [0, 4, 10, 14, 20] },
  dom11: { name: 'Dominant 11', sym: '11', iv: [0, 7, 10, 14, 17] },
  min11: { name: 'Minor 11', sym: 'm11', iv: [0, 3, 7, 10, 14, 17] },
  dom13: { name: 'Dominant 13', sym: '13', iv: [0, 4, 10, 14, 21] },
  maj13: { name: 'Major 13', sym: 'maj13', iv: [0, 4, 11, 14, 21] },
  maj7s11: { name: 'Maj7♯11', sym: 'maj7♯11', iv: [0, 4, 7, 11, 18] },
};

// ---------- Scales ----------
export const SCALES = {
  major: { name: 'Major (Ionian)', iv: [0, 2, 4, 5, 7, 9, 11] },
  natMinor: { name: 'Natural minor (Aeolian)', iv: [0, 2, 3, 5, 7, 8, 10] },
  harmMinor: { name: 'Harmonic minor', iv: [0, 2, 3, 5, 7, 8, 11] },
  melMinor: { name: 'Melodic minor', iv: [0, 2, 3, 5, 7, 9, 11] },
  dorian: { name: 'Dorian', iv: [0, 2, 3, 5, 7, 9, 10] },
  phrygian: { name: 'Phrygian', iv: [0, 1, 3, 5, 7, 8, 10] },
  lydian: { name: 'Lydian', iv: [0, 2, 4, 6, 7, 9, 11] },
  mixolydian: { name: 'Mixolydian', iv: [0, 2, 4, 5, 7, 9, 10] },
  locrian: { name: 'Locrian', iv: [0, 1, 3, 5, 6, 8, 10] },
  majPent: { name: 'Major pentatonic', iv: [0, 2, 4, 7, 9] },
  minPent: { name: 'Minor pentatonic', iv: [0, 3, 5, 7, 10] },
  blues: { name: 'Blues (minor)', iv: [0, 3, 5, 6, 7, 10] },
  majBlues: { name: 'Major blues', iv: [0, 2, 3, 4, 7, 9] },
  wholeTone: { name: 'Whole tone', iv: [0, 2, 4, 6, 8, 10] },
  dimHW: { name: 'Diminished (half-whole)', iv: [0, 1, 3, 4, 6, 7, 9, 10] },
  dimWH: { name: 'Diminished (whole-half)', iv: [0, 2, 3, 5, 6, 8, 9, 11] },
  dorianB2: { name: 'Dorian ♭2 (Phrygian ♮6)', iv: [0, 1, 3, 5, 7, 9, 10] },
  lydAug: { name: 'Lydian augmented', iv: [0, 2, 4, 6, 8, 9, 11] },
  lydDom: { name: 'Lydian dominant', iv: [0, 2, 4, 6, 7, 9, 10] },
  mixB6: { name: 'Mixolydian ♭6', iv: [0, 2, 4, 5, 7, 8, 10] },
  locrianN2: { name: 'Locrian ♮2', iv: [0, 2, 3, 5, 6, 8, 10] },
  altered: { name: 'Altered (super locrian)', iv: [0, 1, 3, 4, 6, 8, 10] },
  phrygDom: { name: 'Phrygian dominant', iv: [0, 1, 4, 5, 7, 8, 10] },
  harmMajor: { name: 'Harmonic major', iv: [0, 2, 4, 5, 7, 8, 11] },
  doubleHarm: { name: 'Double harmonic', iv: [0, 1, 4, 5, 7, 8, 11] },
  hungMinor: { name: 'Hungarian minor', iv: [0, 2, 3, 6, 7, 8, 11] },
  bebopDom: { name: 'Bebop dominant', iv: [0, 2, 4, 5, 7, 9, 10, 11] },
  bebopMaj: { name: 'Bebop major', iv: [0, 2, 4, 5, 7, 8, 9, 11] },
  hirajoshi: { name: 'Hirajōshi', iv: [0, 2, 3, 7, 8] },
  inSen: { name: 'In-sen', iv: [0, 1, 5, 7, 10] },
};

// ---------- Harmony / voice leading ----------

/** Choose an upper-structure voicing for chord pcs closest to previous voicing. */
export function voiceChord(pcs, prev, lo = 55, hi = 77, topPc = null) {
  const uniq = [...new Set(pcs.map((p) => mod(p, 12)))];
  const candidates = [];
  const pool = [];
  for (let m = lo; m <= hi; m++) if (uniq.includes(mod(m, 12))) pool.push(m);
  const k = Math.min(uniq.length, 4);
  const rec = (start, chosen) => {
    if (chosen.length === k) {
      if (new Set(chosen.map((m) => mod(m, 12))).size === k) candidates.push(chosen.slice());
      return;
    }
    for (let i = start; i < pool.length; i++) {
      chosen.push(pool[i]); rec(i + 1, chosen); chosen.pop();
    }
  };
  rec(0, []);
  if (!candidates.length) return uniq.map((p) => 60 + p);
  const score = (v) => {
    let s = 0;
    if (prev && prev.length) {
      for (let i = 0; i < v.length; i++) s += Math.abs(v[i] - prev[Math.min(i, prev.length - 1)]);
    } else {
      s += Math.abs((v[0] + v[v.length - 1]) / 2 - 66) * 0.5;
    }
    const span = v[v.length - 1] - v[0];
    if (span > 14) s += (span - 14) * 2;
    return s + Math.random() * 0.5;
  };
  let pool2 = candidates;
  if (topPc != null) { const f = candidates.filter((v) => mod(v[v.length - 1], 12) === mod(topPc, 12)); if (f.length) pool2 = f; }
  pool2.sort((a, b) => score(a) - score(b));
  return pool2[0];
}

/** Bass note for a root pc, in a register near `center`. */
export function bassFor(pc, center = 43) {
  let m = mod(pc, 12) + 36;
  while (m < center - 6) m += 12;
  while (m > center + 6) m -= 12;
  return m;
}

/** Roman-numeral chord vocabulary. root = semitones above tonic. */
export const NUMERALS = {
  major: [
    { id: 'I', root: 0, q: 'maj', fn: 'T' },
    { id: 'ii', root: 2, q: 'min', fn: 'PD' },
    { id: 'iii', root: 4, q: 'min', fn: 'T' },
    { id: 'IV', root: 5, q: 'maj', fn: 'PD' },
    { id: 'V', root: 7, q: 'maj', fn: 'D' },
    { id: 'vi', root: 9, q: 'min', fn: 'T' },
    { id: 'vii°', root: 11, q: 'dim', fn: 'D' },
    { id: 'V7', root: 7, q: 'dom7', fn: 'D' },
    { id: 'Imaj7', root: 0, q: 'maj7', fn: 'T' },
    { id: 'ii7', root: 2, q: 'min7', fn: 'PD' },
    { id: 'IVmaj7', root: 5, q: 'maj7', fn: 'PD' },
    { id: 'vi7', root: 9, q: 'min7', fn: 'T' },
    { id: 'iiiø7', root: 4, q: 'min7', fn: 'T', hide: true },
    { id: 'viiø7', root: 11, q: 'm7b5', fn: 'D' },
    { id: 'iv', root: 5, q: 'min', fn: 'PD' },
    { id: '♭III', root: 3, q: 'maj', fn: 'T' },
    { id: '♭VI', root: 8, q: 'maj', fn: 'PD' },
    { id: '♭VII', root: 10, q: 'maj', fn: 'D' },
    { id: '♭II', root: 1, q: 'maj', fn: 'PD' },
    { id: 'V7/V', root: 2, q: 'dom7', fn: 'SD', to: 'V' },
    { id: 'V7/vi', root: 4, q: 'dom7', fn: 'SD', to: 'vi' },
    { id: 'V7/ii', root: 9, q: 'dom7', fn: 'SD', to: 'ii' },
    { id: 'V7/IV', root: 0, q: 'dom7', fn: 'SD', to: 'IV' },
  ].filter((n) => !n.hide),
  minor: [
    { id: 'i', root: 0, q: 'min', fn: 'T' },
    { id: 'ii°', root: 2, q: 'dim', fn: 'PD' },
    { id: 'III', root: 3, q: 'maj', fn: 'T' },
    { id: 'iv', root: 5, q: 'min', fn: 'PD' },
    { id: 'v', root: 7, q: 'min', fn: 'D' },
    { id: 'V', root: 7, q: 'maj', fn: 'D' },
    { id: 'VI', root: 8, q: 'maj', fn: 'PD' },
    { id: 'VII', root: 10, q: 'maj', fn: 'D' },
    { id: 'vii°', root: 11, q: 'dim', fn: 'D' },
    { id: 'V7', root: 7, q: 'dom7', fn: 'D' },
    { id: 'i7', root: 0, q: 'min7', fn: 'T' },
    { id: 'iiø7', root: 2, q: 'm7b5', fn: 'PD' },
    { id: 'iv7', root: 5, q: 'min7', fn: 'PD' },
    { id: 'vii°7', root: 11, q: 'dim7', fn: 'D' },
    { id: 'IV', root: 5, q: 'maj', fn: 'PD' },
    { id: '♭II', root: 1, q: 'maj', fn: 'PD' },
    { id: 'I', root: 0, q: 'maj', fn: 'T' },
  ],
};

export function numeralById(mode, id) { return NUMERALS[mode].find((n) => n.id === id); }

/** Voice a sequence of numerals in a key. Returns [{bass, upper}] */
export function voiceProgression(key, ids, center = 62) {
  const out = [];
  let prev = null;
  for (const id of ids) {
    const n = numeralById(key.mode, id);
    const root = key.tonicPc + n.root;
    const pcs = CHORDS[n.q].iv.map((i) => root + i);
    const upper = voiceChord(pcs, prev, center - 7, center + 15);
    prev = upper;
    out.push({ id, bass: bassFor(root, 43), upper });
  }
  return out;
}

export const CADENCES = {
  'I-IV-V-I': { major: ['I', 'IV', 'V', 'I'], minor: ['i', 'iv', 'V', 'i'] },
  'I-IV-V7-I': { major: ['I', 'IV', 'V7', 'I'], minor: ['i', 'iv', 'V7', 'i'] },
  'ii-V-I': { major: ['I', 'ii', 'V7', 'I'], minor: ['i', 'iiø7', 'V7', 'i'] },
  'I-V-I': { major: ['I', 'V', 'I'], minor: ['i', 'V', 'i'] },
  'I': { major: ['I'], minor: ['i'] },
};

// ---------- Inversions & figured-bass labels ----------
const FIGS = ['64', '65', '43', '42', '6'];
const FIG_INV = { '6': 1, '64': 2, '65': 1, '43': 2, '42': 3 };
const FIG_TXT = { '': '', '6': '⁶', '64': '⁶₄', '65': '⁶₅', '43': '⁴₃', '42': '⁴₂', '7': '⁷' };

/** Parse a chord id with optional figure (I6, V65, ii⁶…) → {base numeral, inv, id}. */
export function parseChord(mode, id) {
  const direct = numeralById(mode, id);
  if (direct) return { ...direct, inv: 0, id };
  for (const f of FIGS) {
    if (!id.endsWith(f)) continue;
    const stem = id.slice(0, -f.length);
    const base = ['65', '43', '42'].includes(f) ? numeralById(mode, stem + '7') : numeralById(mode, stem);
    if (base) return { ...base, inv: FIG_INV[f], id, stem, fig: f };
  }
  return null;
}

/** Display label with stacked figures: V65 → V⁶₅, I64 → I⁶₄, V7 → V⁷. */
export function chordLabel(id) {
  for (const f of FIGS) if (id.endsWith(f) && !/\d$/.test(id.slice(0, -f.length))) return id.slice(0, -f.length) + FIG_TXT[f];
  if (id.endsWith('7') && !id.includes('/')) return id.slice(0, -1) + FIG_TXT['7'];
  return id.replace(/7\//, '⁷/');
}

/**
 * Voice a chord sequence that may change key: items [{key, id}] (ids may carry inversion figures).
 * opts.topPcLast: force the final soprano pitch class. Returns [{key, id, bass, upper, soprano}].
 */
export function voiceSequence(items, opts = {}) {
  const out = [];
  let prev = null, prevBass = null;
  items.forEach((it, i) => {
    const c = parseChord(it.key.mode, it.id);
    const root = it.key.tonicPc + c.root;
    const iv = CHORDS[c.q].iv;
    const pcs = iv.map((x) => root + x);
    const bassPc = mod(root + iv[c.inv % iv.length], 12);
    let bass;
    if (prevBass == null) bass = bassFor(bassPc, 45);
    else {
      bass = prevBass - 6; while (mod(bass, 12) !== bassPc) bass++;
      if (bass < 38) bass += 12; if (bass > 57) bass -= 12;
    }
    const top = i === items.length - 1 ? opts.topPcLast ?? null : (opts.tops && opts.tops[i] != null ? opts.tops[i] : null);
    const upper = voiceChord(pcs, prev, 57, 78, top);
    prev = upper; prevBass = bass;
    out.push({ key: it.key, id: it.id, bass, upper, soprano: upper[upper.length - 1] });
  });
  return out;
}
