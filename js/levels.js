// Graded levels: each is a named patch over an exercise's settings. Passing = 85% of the last 20 answers at that level.
import { levelStatus, LEVEL_WINDOW, getStats } from './storage.js';

const POP = ['I', 'ii', 'IV', 'V', 'vi'];
export const LEVELS = {
  degrees: [
    ['Tonic triad: 1 3 5', { mode: 'major', degreeSet: 'triad', notes: 1, octaves: 1 }],
    ['1 to 5', { mode: 'major', degreeSet: 'lower', notes: 1, octaves: 1 }],
    ['The whole major scale', { mode: 'major', degreeSet: 'diatonic', notes: 1, octaves: 1 }],
    ['The minor scale', { mode: 'minor', degreeSet: 'diatonic', notes: 1, octaves: 1 }],
    ['Three notes, two octaves', { mode: 'mixed', degreeSet: 'diatonic', notes: 3, octaves: 2 }],
    ['All twelve degrees', { mode: 'mixed', degreeSet: 'chromatic', notes: 1, octaves: 2 }],
    ['Chromatic, three notes', { mode: 'mixed', degreeSet: 'chromatic', notes: 3, octaves: 2 }],
  ],
  intervals: [
    ['Five landmarks, ascending', { set: [2, 4, 5, 7, 12], dir: 'asc' }],
    ['Thirds & sixths, ascending', { set: [3, 4, 8, 9], dir: 'asc' }],
    ['All within the octave, ascending', { set: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dir: 'asc' }],
    ['All within the octave, descending', { set: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dir: 'desc' }],
    ['Harmonic', { set: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dir: 'harm' }],
    ['Compound, mixed directions', { set: [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24], dir: 'mixed' }],
  ],
  chords: [
    ['Major or minor', { set: ['maj', 'min'], inversions: 'root' }],
    ['The four triads', { set: ['maj', 'min', 'dim', 'aug'], inversions: 'root' }],
    ['Triads with inversions named', { set: ['maj', 'min', 'dim'], inversions: 'identify' }],
    ['Seventh chords', { set: ['maj7', 'dom7', 'min7', 'm7b5', 'dim7'], inversions: 'root' }],
    ['Seventh chords, inversions named', { set: ['maj7', 'dom7', 'min7', 'm7b5'], inversions: 'identify' }],
    ['Extended chords', { set: ['dom9', 'maj9', 'min9', '7b9', '7s9', '7s11', '7b13', 'dom13', 'maj13', 'min11'], inversions: 'root' }],
  ],
  scales: [
    ['Major and the minors', { set: ['major', 'natMinor', 'harmMinor', 'melMinor'] }],
    ['The modes', { set: ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'natMinor', 'locrian'] }],
    ['Pentatonic & symmetric', { set: ['majPent', 'minPent', 'blues', 'majBlues', 'wholeTone', 'dimHW'] }],
    ['Melodic-minor modes', { set: ['melMinor', 'dorianB2', 'lydAug', 'lydDom', 'mixB6', 'locrianN2', 'altered'] }],
  ],
  progressions: [
    ['I, IV and V', { mode: 'major', poolMajor: ['I', 'IV', 'V'] }],
    ['Adding ii and vi', { mode: 'major', poolMajor: POP }],
    ['Minor keys', { mode: 'minor', poolMinor: ['i', 'iv', 'V', 'VI', 'III', 'VII'] }],
    ['Secondary dominants', { mode: 'major', poolMajor: [...POP, 'V7/V', 'V7/vi', 'V7/ii', 'V7/IV'] }],
    ['Borrowed chords', { mode: 'major', poolMajor: ['I', 'IV', 'V', 'iv', '♭VI', '♭VII', '♭III'] }],
  ],
  harmony: [
    ['Name the cadence', { task: 'cadence', mode: 'major' }],
    ['Numerals with first inversions', { task: 'numerals', mode: 'major', poolMajor: ['I', 'I6', 'ii6', 'IV', 'IV6', 'V', 'V6', 'vi'] }],
    ['The cadential ⁶₄', { task: 'numerals', mode: 'major', poolMajor: ['I', 'I6', 'ii6', 'IV', 'I64', 'V', 'V7', 'vi'] }],
    ['Notate the bass', { task: 'bass', mode: 'major' }],
    ['Minor, with inversions', { task: 'numerals', mode: 'minor', poolMinor: ['i', 'i6', 'ii°6', 'iv', 'iv6', 'i64', 'V', 'V7', 'V65', 'VI'] }],
    ['Notate soprano and bass', { task: 'outer', mode: 'mixed' }],
    ['Hear the modulation', { task: 'modulation' }],
  ],
  dictation: [
    ['Five notes, by step', { rhythm: false, mode: 'major', length: 5, motion: 'stepwise', chromatic: false }],
    ['Seven notes, small leaps', { rhythm: false, mode: 'mixed', length: 7, motion: 'small', chromatic: false }],
    ['Two bars with rhythm', { rhythm: true, mode: 'major', level: 2, measures: 2, motion: 'stepwise', meter: '4/4', chromatic: false }],
    ['Four bars, mixed meters', { rhythm: true, mode: 'mixed', level: 3, measures: 4, motion: 'small', meter: 'mixed', chromatic: false }],
    ['Four bars, chromatic, leaps', { rhythm: true, mode: 'mixed', level: 4, measures: 4, motion: 'leaps', meter: 'mixed', chromatic: true }],
  ],
  rhythmdict: [
    ['Eighths in 4/4', { meter: '4/4', level: 2, measures: 2 }],
    ['Dotted rhythms & rests', { meter: '4/4', level: 3, measures: 2 }],
    ['6/8', { meter: '6/8', level: 3, measures: 2 }],
    ['Sixteenths', { meter: '4/4', level: 4, measures: 2 }],
    ['Syncopation', { meter: '4/4', level: 5, measures: 2 }],
    ['Triplets, four bars', { meter: '4/4', level: 6, measures: 4 }],
  ],
  rhythmtap: [
    ['Eighths in 4/4', { mode: 'read', meter: '4/4', level: 2, measures: 2 }],
    ['Dotted rhythms & rests', { mode: 'read', meter: '3/4', level: 3, measures: 2 }],
    ['6/8', { mode: 'read', meter: '6/8', level: 3, measures: 2 }],
    ['Sixteenths, four bars', { mode: 'read', meter: '4/4', level: 4, measures: 4 }],
    ['Syncopation, four bars', { mode: 'read', meter: '4/4', level: 5, measures: 4 }],
  ],
  errors: [
    ['One wrong pitch, two bars', { source: 'generated', kinds: 'pitch', errors: 1, measures: 2 }],
    ['Two wrong pitches, four bars', { source: 'generated', kinds: 'pitch', errors: 2, measures: 4 }],
    ['Pitch and rhythm, four bars', { source: 'generated', kinds: 'both', errors: 3, measures: 4 }],
  ],
  jazz: [
    ['Five basic sevenths', { task: 'qualities', set: ['maj7', 'm7', 'dom7', 'm7b5', 'dim7'] }],
    ['Major or minor ii–V–I', { task: 'cadence', cadences: ['major', 'minor'] }],
    ['Dominant colours', { task: 'qualities', set: ['dom7', 'dom13', 'sus', 'b9', 'alt', 's11'] }],
    ['Turnarounds', { task: 'turnaround' }],
  ],
  form: [
    ['Meter', { task: 'meter' }],
    ['Phrase form', { task: 'phrase' }],
    ['Mode over a drone', { task: 'mode' }],
  ],
  voicing: [
    ['The top note of a triad', { task: 'top', chords: 'triads' }],
    ['The bass of a triad', { task: 'bass', chords: 'triads' }],
    ['The bass of a 7th chord', { task: 'bass', chords: 'sevenths' }],
    ['Tensions on a dominant', { task: 'tension' }],
  ],
  written: [
    ['Key signatures', { topic: 'keys' }],
    ['Spelling intervals', { topic: 'intervals' }],
    ['Triads & seventh chords', { topic: 'chords' }],
    ['Roman numerals', { topic: 'roman' }],
    ['Chromatic harmony', { topic: 'chromatic' }],
    ['Set theory', { topic: 'sets' }],
    ['Twelve-tone rows', { topic: 'rows' }],
  ],
  reading: [
    ['The alto clef', { task: 'clefs', clefs: ['alto'] }],
    ['The tenor clef', { task: 'clefs', clefs: ['tenor'] }],
    ['All four clefs, mixed', { task: 'clefs', clefs: ['treble', 'alto', 'tenor', 'bass'] }],
    ['Play in alto & tenor clef', { task: 'play', clefs: ['alto', 'tenor'] }],
    ['Chords in a string quartet', { task: 'score', score: 'quartet' }],
    ['Transposing instruments', { task: 'transpose' }],
    ['Chords in a wind score', { task: 'score', score: 'winds' }],
  ],
  keyharmony: [
    ['Root-position chords', { task: 'numerals', pool: 'primary', mode: 'mixed', keys: 'easy' }],
    ['Inversions', { task: 'numerals', pool: 'inversions', mode: 'mixed', keys: 'easy' }],
    ['Cadences in the easy keys', { task: 'progression', bank: 'basic', mode: 'mixed', keys: 'easy' }],
    ['Figured bass', { task: 'figured', bank: 'basic', mode: 'mixed', keys: 'easy' }],
    ['Cadences in every key', { task: 'progression', bank: 'basic', mode: 'mixed', keys: 'all' }],
    ['Harmonise a melody', { task: 'melody', bank: 'basic', mode: 'mixed', keys: 'easy' }],
    ['Sevenths & chromatic chords', { task: 'progression', bank: 'full', mode: 'mixed', keys: 'easy' }],
    ['ii–V–I in every key', { task: 'lead', mode: 'mixed', keys: 'all' }],
  ],
  style: [
    ['Five styles far apart', { set: ['chant', 'renaissance', 'classical', 'impressionist', 'ragtime'] }],
    ['Before 1800', { set: ['chant', 'organum', 'renaissance', 'baroque', 'classical'] }],
    ['Baroque to Impressionist', { set: ['baroque', 'classical', 'romantic', 'late', 'impressionist'] }],
    ['Since 1900', { set: ['impressionist', 'atonal', 'neoclassical', 'ragtime', 'minimalist'] }],
    ['All twelve', { set: ['chant', 'organum', 'renaissance', 'baroque', 'classical', 'romantic', 'late', 'impressionist', 'atonal', 'neoclassical', 'ragtime', 'minimalist'] }],
  ],
  drill: [
    ['Notes on the staff', { task: 'noteId', clefs: ['treble', 'bass'], accidentals: false, ledger: 1 }],
    ['Notes on the keyboard', { task: 'kbReverse' }],
    ['Major key signatures', { task: 'keyId', keyMode: 'major' }],
    ['Naming intervals', { task: 'intId' }],
    ['Naming triads', { task: 'chordId', chords: ['maj', 'min', 'dim', 'aug'], inversions: false }],
    ['Major and minor scales', { task: 'scaleId', scales: ['major', 'natMinor', 'harmMinor', 'melMinor'] }],
    ['Writing key signatures', { task: 'keyMake', keyMode: 'both' }],
    ['Writing intervals', { task: 'intMake' }],
    ['Building triads', { task: 'chordMake', chords: ['maj', 'min', 'dim', 'aug'] }],
    ['Seventh chords, inverted', { task: 'chordId', chords: ['maj7', 'dom7', 'min7', 'm7b5', 'dim7'], inversions: true }],
  ],
  notenames: [
    ['C and G', { set: [0, 7], octaves: 2, timbre: 'global', wash: true, reference: false }],
    ['C, E and G', { set: [0, 4, 7], octaves: 2, timbre: 'global', wash: true, reference: false }],
    ['The white keys', { set: [0, 2, 4, 5, 7, 9, 11], octaves: 2, timbre: 'global', wash: true, reference: false }],
    ['All twelve', { set: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], octaves: 2, timbre: 'global', wash: true, reference: false }],
    ['All twelve, any instrument', { set: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], octaves: 3, timbre: 'random', wash: true, reference: false }],
  ],
  // a fixed difference: the changing one settles where you are right about two times in three
  pitchdiff: [50, 25, 15, 10, 6].map((c, i) => [`${c} cents${['', ', a quarter of a half step', '', '', ', about the smallest most ears can tell'][i]}`, { adapt: false, start: c }]),
  earplay: [
    ['Easy tunes in the home key', { tune: 'random', level: 1, keys: 'original', chunk: '2', firstGiven: true }],
    ['Easy tunes in any key', { tune: 'random', level: 1, keys: 'random', chunk: '2', firstGiven: true }],
    ['Harder tunes, two bars at a time', { tune: 'random', level: 2, keys: 'original', chunk: '2', firstGiven: true }],
    ['Four bars at a time, any key', { tune: 'random', level: 2, keys: 'random', chunk: '4', firstGiven: false }],
    ['All tunes, any key', { tune: 'random', level: 3, keys: 'random', chunk: '4', firstGiven: false }],
  ],
  transpose: [
    ['Easy tunes, first note given', { source: 'tunes', tune: 'random', level: 1, chunk: '2', firstGiven: true }],
    ['Harder tunes, two bars at a time', { source: 'tunes', tune: 'random', level: 2, chunk: '2', firstGiven: false }],
    ['New melodies', { source: 'generated', level: 2, measures: 2, chunk: '2', firstGiven: false }],
    ['All tunes, four bars at a time', { source: 'tunes', tune: 'random', level: 3, chunk: '4', firstGiven: false }],
  ],
  harmonize: [
    ['Tunes with I, IV and V', { source: 'tunes', chords: 'primary', perBar: 1 }],
    ['Tunes with every chord', { source: 'tunes', chords: 'all', perBar: 1 }],
    ['Melodies you do not know', { source: 'generated', chords: 'all', perBar: 1 }],
    ['Two chords a bar', { source: 'tunes', chords: 'all', perBar: 2 }],
  ],
  themes: [
    ['Name the era', { ask: 'era', score: false }],
    ['Name the composer', { ask: 'composer', score: false }],
    ['Name the work', { ask: 'work', score: false }],
  ],
  singing: [
    ['Match a pitch', { task: 'match' }],
    ['Sing 1, 3 and 5', { task: 'degree', mode: 'major', degreeSet: 'triad' }],
    ['Sing the major scale’s degrees', { task: 'degree', mode: 'major', degreeSet: 'diatonic' }],
    ['Small intervals, upward', { task: 'interval', intervals: [2, 3, 4, 5, 7], ivDir: 'up' }],
    ['Read five notes by step', { task: 'melody', mode: 'major', length: 5, motion: 'stepwise', chromatic: false }],
    ['Read eight notes, major or minor', { task: 'melody', mode: 'mixed', length: 8, motion: 'small', chromatic: false }],
    ['Sing the roots of chords', { task: 'roots', mode: 'major', rootsWhat: 'root', rootsPool: 'basic' }],
  ],
  intonation: [
    ['1, 3 and 5 within 25 cents', { degrees: 'triad', reference: 'equal', tolerance: 25 }],
    ['The major scale within 20 cents', { degrees: 'diatonic', reference: 'equal', tolerance: 20 }],
    ['The major scale within 12 cents', { degrees: 'diatonic', reference: 'equal', tolerance: 12 }],
    ['Pure thirds and fifths', { degrees: 'triad', reference: 'just', tolerance: 10 }],
  ],
  counterpoint: [
    ['First species above', { species: 1, place: 'above' }],
    ['First species below', { species: 1, place: 'below' }],
    ['Second species', { species: 2, place: 'above' }],
  ],
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Index of the level these settings correspond to, or null if they have been customised. */
export function levelOf(exId, s) {
  const i = (LEVELS[exId] || []).findIndex(([, patch]) => Object.entries(patch).every(([k, v]) => same(Array.isArray(v) ? v.slice().sort() : v, Array.isArray(s[k]) ? s[k].slice().sort() : s[k])));
  return i < 0 ? null : i;
}
export const passed = (exId, level) => (exId === 'progressive' ? unitPassed(level) : levelStatus(exId, level).passed);
/** First level not yet passed (or null when all are). */
export function nextLevel(exId) {
  const l = LEVELS[exId];
  if (!l) return null;
  const i = l.findIndex((_, k) => !levelStatus(exId, k).passed);
  return i < 0 ? null : i;
}
/** A sight-singing unit counts as passed once two of its last three melodies reached 85%. */
export function unitPassed(u) {
  const r = getStats().ex.progressive?.items?.[`unit:${u}`]?.r || [];
  return r.length >= 3 && r.slice(-3).reduce((a, b) => a + b, 0) >= 2;
}
export { LEVEL_WINDOW };
