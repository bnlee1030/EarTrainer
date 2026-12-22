// Public-domain melodies (traditional, or composed before 1929), written bar by bar.
// Token: <pitch><duration>, pitch like C4, F#4, Bb3 or r (rest); durations w h. h q. q e. e s.
// The first bar may be a pickup (anacrusis). Melodies are stored in a home key and transposed on use.
import { makeKey, spellInKey, mod } from './theory.js';
import { METERS } from './rhythm.js';

export const TUNES = [
  { title: 'Hot Cross Buns', by: 'Traditional (English)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'E4q D4q C4h | E4q D4q C4h | C4e C4e C4e C4e D4e D4e D4e D4e | E4q D4q C4h' },
  { title: 'Mary Had a Little Lamb', by: 'Traditional (American)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'E4q D4q C4q D4q | E4q E4q E4h | D4q D4q D4h | E4q G4q G4h | E4q D4q C4q D4q | E4q E4q E4q E4q | D4q D4q E4q D4q | C4w' },
  { title: 'Au clair de la lune', by: 'Traditional (French)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'C4q C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w | C4q C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w' },
  { title: 'Ode to Joy', by: 'L. van Beethoven, Symphony No. 9 (1824)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4q. D4e D4h | E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4q. C4e C4h' },
  { title: 'Twinkle, Twinkle, Little Star', by: 'Traditional (French, “Ah! vous dirai-je, maman”)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h | G4q G4q F4q F4q | E4q E4q D4h | G4q G4q F4q F4q | E4q E4q D4h | C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h' },
  { title: 'Frère Jacques', by: 'Traditional (French)', key: 'C', mode: 'major', meter: '4/4', level: 2,
    bars: 'C4q D4q E4q C4q | C4q D4q E4q C4q | E4q F4q G4h | E4q F4q G4h | G4e A4e G4e F4e E4q C4q | G4e A4e G4e F4e E4q C4q | C4q G3q C4h | C4q G3q C4h' },
  { title: 'Old MacDonald', by: 'Traditional (American)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'C4q C4q C4q G3q | A3q A3q G3h | E4q E4q D4q D4q | C4h. G3q | C4q C4q C4q G3q | A3q A3q G3h | E4q E4q D4q D4q | C4w' },
  { title: 'Yankee Doodle', by: 'Traditional (American)', key: 'C', mode: 'major', meter: '4/4', level: 1,
    bars: 'C4q C4q D4q E4q | C4q E4q D4q G3q | C4q C4q D4q E4q | C4h B3h | C4q C4q D4q E4q | F4q E4q D4q C4q | B3q G3q A3q B3q | C4h C4h' },
  { title: 'Deck the Halls', by: 'Traditional (Welsh)', key: 'C', mode: 'major', meter: '4/4', level: 2,
    bars: 'G4q. F4e E4q D4q | C4q D4q E4q C4q | D4e E4e F4e D4e E4q. D4e | C4q B3q C4h | G4q. F4e E4q D4q | C4q D4q E4q C4q | D4e E4e F4e D4e E4q. D4e | C4q B3q C4h' },
  { title: 'Jingle Bells (chorus)', by: 'J. L. Pierpont (1857)', key: 'C', mode: 'major', meter: '4/4', level: 2,
    bars: 'E4q E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q. F4e | F4q E4q E4q E4e E4e | E4q D4q D4q E4q | D4h G4h | E4q E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q F4q | F4q E4q E4q E4e E4e | G4q G4q F4q D4q | C4w' },
  { title: 'When the Saints Go Marching In', by: 'Traditional (American)', key: 'C', mode: 'major', meter: '4/4', level: 2,
    bars: 'C4q E4q F4q | G4w | r4q C4q E4q F4q | G4w | r4q C4q E4q F4q | G4h E4h | C4h E4h | D4w' },
  { title: 'Oh! Susanna', by: 'S. C. Foster (1848)', key: 'C', mode: 'major', meter: '4/4', level: 2,
    bars: 'C4e D4e | E4q G4q G4q. A4e | G4q E4q C4q. D4e | E4q E4q D4q C4q | D4h. C4e D4e | E4q G4q G4q. A4e | G4q E4q C4q. D4e | E4q E4q D4q D4q | C4h.' },
  { title: 'Amazing Grace', by: 'Traditional (American, “New Britain”)', key: 'C', mode: 'major', meter: '3/4', level: 2,
    bars: 'G3q | C4h E4e C4e | E4h D4q | C4h A3q | G3h G3q | C4h E4e C4e | E4h D4q | G4h.' },
  { title: 'Happy Birthday', by: 'M. J. & P. S. Hill (1893)', key: 'C', mode: 'major', meter: '3/4', level: 3,
    bars: 'G3e. G3s | A3q G3q C4q | B3h G3e. G3s | A3q G3q D4q | C4h G3e. G3s | G4q E4q C4q | B3q A3q F4e. F4s | E4q C4q D4q | C4h.' },
  { title: 'Minuet in G', by: 'C. Petzold (formerly attributed to J. S. Bach), c. 1725', key: 'G', mode: 'major', meter: '3/4', level: 3,
    bars: 'D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | F#4q G4e A4e B4e G4e | A4h.' },
  { title: 'Silent Night', by: 'F. X. Gruber (1818)', key: 'C', mode: 'major', meter: '6/8', level: 2,
    bars: 'G4q. A4e G4q | E4h. | G4q. A4e G4q | E4h. | D5h D5q | B4h. | C5h C5q | G4h. | A4h A4q | C5q. B4e A4q | G4q. A4e G4q | E4h. | A4h A4q | C5q. B4e A4q | G4q. A4e G4q | E4h.' },
  { title: 'Row, Row, Row Your Boat', by: 'Traditional (American)', key: 'C', mode: 'major', meter: '6/8', level: 2,
    bars: 'C4q. C4q. | C4q D4e E4q. | E4q D4e E4q F4e | G4h. | C5e C5e C5e G4e G4e G4e | E4e E4e E4e C4e C4e C4e | G4q F4e E4q D4e | C4h.' },
  { title: 'Drunken Sailor', by: 'Traditional (sea shanty), Dorian mode', key: 'D', mode: 'dorian', meter: '4/4', level: 3,
    bars: 'A4q A4e A4e A4q A4e A4e | A4q D4q F4q A4q | G4q G4e G4e G4q G4e G4e | G4q C4q E4q G4q | A4q A4e A4e A4q A4e A4e | A4q B4q C5q D5q | C5q A4q G4q E4q | D4h D4h' },
];

const DUR = { w: 48, 'h.': 36, h: 24, 'q.': 18, q: 12, 'e.': 9, e: 6, s: 3 };
const DUR_C = { 'h.': 24, h: 16, 'q.': 12, q: 8, 'e.': 6, e: 4, s: 2 };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Parse a tune into measures of {midi|null, ticks}. */
export function parseTune(t) {
  const compound = METERS[t.meter].compound;
  const table = compound ? DUR_C : DUR;
  return t.bars.split('|').map((bar) => bar.trim().split(/\s+/).map((tok) => {
    const m = tok.match(/^(r\d?|[A-G][#b]?\d)(w|h\.|h|q\.|q|e\.|e|s)$/);
    if (!m) throw new Error(`Bad token "${tok}" in ${t.title}`);
    const ticks = table[m[2]];
    if (m[1].startsWith('r')) return { midi: null, ticks };
    const p = m[1].match(/^([A-G])([#b]?)(\d)$/);
    const midi = 12 * (Number(p[3]) + 1) + PC[p[1]] + (p[2] === '#' ? 1 : p[2] === 'b' ? -1 : 0);
    return { midi, ticks };
  }));
}

/** Check bar lengths (first bar may be a pickup, last may be short). Returns list of problems. */
export function validateTune(t) {
  const bars = parseTune(t);
  const full = METERS[t.meter].beats * 12;
  const errs = [];
  bars.forEach((b, i) => {
    const sum = b.reduce((a, e) => a + e.ticks, 0);
    if (sum > full || (sum < full && i !== 0 && i !== bars.length - 1)) errs.push(`${t.title}: bar ${i + 1} has ${sum}/${full} ticks`);
  });
  return errs;
}

/**
 * A tune ready to use, transposed into `keyName` (or its home key) near a register centre.
 * Returns { title, by, key, meter, compound, measures: [[{midi, ticks, rest, letter, acc, step}]], notes }.
 */
export function prepareTune(t, keyName = null, center = 64) {
  const home = makeKey(t.key, t.mode);
  const key = keyName ? makeKey(keyName, t.mode) : home;
  let shift = mod(key.tonicPc - home.tonicPc, 12);
  const bars = parseTune(t);
  const all = bars.flat().filter((e) => e.midi != null).map((e) => e.midi);
  const mid = (Math.min(...all) + Math.max(...all)) / 2;
  while (mid + shift - center > 6) shift -= 12;
  while (mid + shift - center < -6) shift += 12;
  const measures = bars.map((b, mi) => {
    let start = 0;
    return b.map((e) => {
      const ev = { ticks: e.ticks, mi, start };
      start += e.ticks;
      if (e.midi == null) return { ...ev, rest: true };
      return { ...ev, ...spellInKey(key, e.midi + shift) };
    });
  });
  return { title: t.title, by: t.by, key, meter: t.meter, compound: METERS[t.meter].compound, measures, notes: measures.flat().filter((e) => !e.rest) };
}
