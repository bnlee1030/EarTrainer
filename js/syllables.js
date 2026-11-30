// Movable-do solfège and Takadimi rhythm syllables.
import { MAJOR, MODES, mod, DEGREE_NUM } from './theory.js';

const BASE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const RAISED = ['di', 'ri', 'mi', 'fi', 'si', 'li', 'ti'];
const LOWERED = ['ti', 'ra', 'me', 'mi', 'se', 'le', 'te'];

/** Where "do" sits for a key. minorSystem: 'do' (do-based minor/modes) or 'la' (relative/parent-scale). */
export function doOf(key, minorSystem = 'do') {
  if (minorSystem === 'la' && key.mode !== 'major') {
    const parent = MODES[key.mode].parent;
    return { letter: mod(key.letter - parent, 7), pc: mod(key.tonicPc - MAJOR[parent], 12) };
  }
  return { letter: key.letter, pc: key.tonicPc };
}

/** Solfège syllable for a spelled note {midi, letter} in key. */
export function solfege(key, note, minorSystem = 'do') {
  const d0 = doOf(key, minorSystem);
  const deg = mod(note.letter - d0.letter, 7);
  const alt = mod(note.midi - d0.pc - MAJOR[deg] + 6, 12) - 6;
  return alt > 0 ? RAISED[deg] : alt < 0 ? LOWERED[deg] : BASE[deg];
}

/** Scale-degree number (with ♭/♯ relative to the major scale on the tonic). */
export function degreeNumber(key, note) {
  return DEGREE_NUM[mod(note.midi - key.tonicPc, 12)];
}

/** Label for a note under the chosen system: 'solfege' | 'numbers' | 'none'. */
export function noteLabel(key, note, system, minorSystem) {
  if (system === 'solfege') return solfege(key, note, minorSystem);
  if (system === 'numbers') return degreeNumber(key, note).replace('♯', '♯').replace('♭', '♭');
  return null;
}

const SIMPLE = { 0: 'ta', 3: 'ka', 6: 'di', 9: 'mi' };
const TRIPLET = { 0: 'ta', 4: 'ki', 8: 'da' };
const COMPOUND = { 0: 'ta', 2: 'va', 4: 'ki', 6: 'di', 8: 'da', 10: 'ma' };

/** Takadimi syllable for an onset at `start` ticks (12 per beat). */
export function takadimi(start, compound, tuplet) {
  const pos = mod(start, 12);
  const tbl = compound ? COMPOUND : tuplet ? TRIPLET : SIMPLE;
  return tbl[pos] || '·';
}

/** Add takadimi syllables (field `field`) to measures of events, skipping rests. */
export function addTakadimi(measures, compound, field = 'lyric2') {
  return measures.map((m) => {
    let t = 0;
    return m.map((e) => { const out = { ...e }; if (!e.rest && !e.placeholder) out[field] = takadimi(t, compound, e.tuplet); t += e.ticks; return out; });
  });
}

/** Text description of where do lives on the staff. */
export function doLocation(key, clef = 'treble', minorSystem = 'do') {
  const d0 = doOf(key, minorSystem);
  const top = clef === 'bass' ? 26 : 38;
  // all steps with this letter within/near the staff
  const spots = [];
  for (let step = top - 10; step <= top + 2; step++) {
    if (mod(step, 7) !== d0.letter) continue;
    const off = top - step;
    if (off < -1 || off > 9) continue;
    if (off === -1) spots.push('the space above the staff');
    else if (off === 9) spots.push('the space below the staff');
    else if (off % 2 === 0) spots.push(`line ${5 - off / 2}`);
    else spots.push(`space ${4 - (off - 1) / 2}`);
  }
  return spots.join(' and ') || 'a ledger line';
}
