// Accidental bookkeeping for engraved melodies.
import { keySigAccFor } from './theory.js';

/** Decide which accidentals must be printed. Accidentals last until the barline (event field `mi`). */
export function withDisplayAccidentals(key, notes) {
  let altered = {};
  let curM = null;
  return notes.map((n) => {
    if (n.mi !== curM) { altered = {}; curM = n.mi; }
    if (n.rest || n.placeholder || n.step == null) return n;
    const expected = n.step in altered ? altered[n.step] : keySigAccFor(key, n.letter);
    const show = n.acc !== expected ? n.acc : null;
    altered[n.step] = n.acc;
    return { ...n, showAcc: show };
  });
}

/** Same, for measures of events. */
export function measuresWithAccidentals(key, measures) {
  return measures.map((m, mi) => withDisplayAccidentals(key, m.map((e) => ({ ...e, mi }))));
}
