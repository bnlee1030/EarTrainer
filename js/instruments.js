// The recorded instruments: which notes each has samples of (in audio/<name>/), and the sounds offered in the settings.
const PC = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
const notes = (dir, names) => names.split(' ').map((n) => { const [, p, o] = n.match(/^([A-G]s?)(\d)$/); return { id: `${dir}/${n}`, midi: 12 * (Number(o) + 1) + PC[p] }; });

// solo: one note at a time in real life, so the piano plays the chords and cadences behind it
export const SAMPLED = {
  piano: { release: 0.35, notes: notes('piano', 'C1 Ds1 Fs1 A1 C2 Ds2 Fs2 A2 C3 Ds3 Fs3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5 A5 C6 Ds6 Fs6 A6 C7 Ds7') },
  guitar: { release: 0.25, notes: notes('guitar', 'E2 A2 Cs3 Fs3 B3 E4 A4 Cs5 Fs5') },
  harp: { release: 0.5, notes: notes('harp', 'D2 F2 A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 F6') },
  violin: { solo: true, release: 0.18, notes: notes('violin', 'G3 C4 E4 G4 C5 E5 G5 C6 E6 A6') },
  cello: { solo: true, release: 0.18, notes: notes('cello', 'C2 E2 Gs2 C3 E3 Gs3 C4 F4 C5') },
  flute: { solo: true, release: 0.15, notes: notes('flute', 'C4 E4 A4 C5 E5 A5 C6 E6 A6') },
  clarinet: { solo: true, release: 0.15, notes: notes('clarinet', 'D3 F3 As3 D4 F4 As4 D5 F5 As5 D6') },
  trumpet: { solo: true, release: 0.15, notes: notes('trumpet', 'F3 A3 Ds4 G4 D5 F5 A5') },
  saxophone: { solo: true, release: 0.15, notes: notes('saxophone', 'Cs3 E3 Gs3 C4 E4 Gs4 C5 E5 A5') },
};
export const SOUNDS = [['piano', 'Grand piano'], ['guitar', 'Classical guitar'], ['harp', 'Harp'], ['violin', 'Violin'], ['cello', 'Cello'], ['flute', 'Flute'], ['clarinet', 'Clarinet'], ['trumpet', 'Trumpet'], ['saxophone', 'Saxophone'],
  ['epiano', 'Electric piano (synthesised)'], ['organ', 'Organ (synthesised)'], ['strings', 'Strings (synthesised)'], ['synthpiano', 'Piano (synthesised)'], ['sine', 'Sine tone']];

/** The recording to use for a note: the instrument's own, or the piano's where the instrument cannot reach. */
export function sampledFor(inst, midi) {
  const n = SAMPLED[inst].notes;
  return inst !== 'piano' && (midi < n[0].midi - 4 || midi > n[n.length - 1].midi + 5) ? 'piano' : inst;
}
