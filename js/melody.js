// Tonal melody generator used by dictation & sight singing.
import { degreeMidi, spellDegree, spelledNote, mod } from './theory.js';

const MOTION = {
  stepwise: [[1, 6], [2, 1.2], [0, 0.4]],
  small: [[1, 4], [2, 3], [3, 1.4], [0, 0.4]],
  leaps: [[1, 3], [2, 2], [3, 1.6], [4, 1.6], [5, 0.7], [7, 0.6], [0, 0.3]],
};
export const RANGES = { narrow: [0, 4], octave: [0, 7], wide: [-3, 9] };

function weighted(pairs) {
  let r = Math.random() * pairs.reduce((a, p) => a + p[1], 0);
  for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; }
  return pairs[pairs.length - 1][0];
}

export function generateMelody(key, tonicMidi, { length = 6, motion = 'stepwise', range = 'octave', chromatic = false, endTonic = true, startTonicTriad = true, leadingTone = true } = {}) {
  const [lo, hi] = RANGES[range];
  const idxs = [];
  const starts = [0, 2, 4, 7].filter((i) => i >= lo && i <= hi);
  idxs.push(startTonicTriad ? starts[Math.floor(Math.random() * starts.length)] : lo + Math.floor(Math.random() * (hi - lo + 1)));
  let lastLeap = 0;
  while (idxs.length < length) {
    const cur = idxs[idxs.length - 1];
    const opts = [];
    for (const [size, w] of MOTION[motion]) {
      for (const dir of size === 0 ? [0] : [1, -1]) {
        const n = cur + size * dir;
        if (n < lo || n > hi) continue;
        let weight = w;
        if (Math.abs(lastLeap) >= 3 && size > 0 && Math.sign(dir) === Math.sign(lastLeap)) weight *= 0.25; // leap recovery
        if (Math.abs(lastLeap) >= 3 && size === 1 && Math.sign(dir) !== Math.sign(lastLeap)) weight *= 2;
        if (mod(n, 7) === 6 && size >= 4) weight *= 0.4; // avoid leaping to leading tone
        opts.push([n, weight]);
      }
    }
    const n = weighted(opts);
    lastLeap = n - cur;
    idxs.push(n);
  }
  if (endTonic && length >= 2) {
    const prev = idxs[length - 2];
    const tonics = [-7, 0, 7, 14].filter((t) => t >= lo && t <= hi);
    let best = tonics.reduce((a, b) => (Math.abs(b - prev) < Math.abs(a - prev) ? b : a));
    if (Math.abs(best - prev) > 4 && length >= 3) {
      idxs[length - 2] = best + (prev > best ? 1 : -1);
      if (idxs[length - 2] > hi || idxs[length - 2] < lo) idxs[length - 2] = best + (prev > best ? -1 : 1);
    }
    idxs[length - 1] = best;
  }
  // alterations
  const alts = idxs.map(() => 0);
  for (let i = 0; i < idxs.length - 1; i++) {
    const d = mod(idxs[i], 7);
    const next = idxs[i + 1];
    if (leadingTone && key.mode === 'minor' && d === 6 && next === idxs[i] + 1) alts[i] = 1; // leading tone
    else if (chromatic && i > 0 && Math.random() < 0.3) {
      const wholeUp = key.scale[mod(idxs[i] + 1, 7)] - key.scale[d];
      const gapUp = mod(wholeUp, 12) === 2;
      const gapDown = mod(key.scale[d] - key.scale[mod(idxs[i] - 1, 7)], 12) === 2;
      if (next === idxs[i] + 1 && gapUp) alts[i] = 1;
      else if (next === idxs[i] - 1 && gapDown) alts[i] = -1;
    }
  }
  return idxs.map((idx, i) => {
    const midi = degreeMidi(key, tonicMidi, idx, alts[i]);
    const sp = spellDegree(key, idx, alts[i]);
    return { ...spelledNote(midi, sp.letter, sp.acc), idx, alt: alts[i], semis: mod(midi - tonicMidi, 12) };
  });
}
