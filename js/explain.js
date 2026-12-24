// Why a wrong answer was wrong: each function compares what was chosen with what was heard, in a sentence or two.
// The text appears while there is still a chance to try again, so it describes the right answer without naming it.
import { CHORDS, SCALES, INTERVALS, DEGREE_NUM, parseChord, chordLabel, mod } from './theory.js';
import { degLabel } from './exercises/common.js';

const half = (n) => (n === 1 ? 'a half step' : n === 2 ? 'a whole step' : n === 12 ? 'an octave' : `${n} half steps`);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

// ---------- scale degrees ----------
function pull(semis, mode) {
  const d = degLabel, minor = mode === 'minor';
  return [
    'is home, completely at rest', `presses down onto ${d(0)}`, `is a step from home and leans to ${d(0)}`,
    minor ? 'is at rest and gives the key its dark colour' : `is a darkened ${d(4)} that sinks to ${d(2)}`,
    minor ? `is too bright for this key and pushes up to ${d(5)}` : 'is at rest and gives the key its bright colour',
    `leans down to ${d(minor ? 3 : 4)}`, `strains up to ${d(7)}`, 'is steady and open, but not home', `sinks to ${d(7)}`,
    minor ? `climbs toward ${d(11)}` : `is wistful and leans down to ${d(7)}`,
    minor ? `is relaxed, a whole step under ${d(0)}` : `is relaxed and falls to ${d(9)}`, `pulls hard up to ${d(0)}, a half step away`,
  ][semis];
}
export const degree = (given, right, mode) => `${degLabel(given)} ${pull(given, mode)}. This note ${pull(right, mode)}.`;

// ---------- intervals ----------
const FEEL = ['the same note, higher up', 'a tight, grinding step', 'a plain step', 'gentle and dark', 'bright and sweet', 'open, like a call', 'tense and unsettled', 'open and solid', 'wide and bittersweet', 'wide and warm', 'wide and unresolved', 'just short of an octave, sharp and tense'];
export function interval(given, right) {
  const d = right - given;
  return `${INTERVALS[given].name}: ${FEEL[given % 12]}. This one is ${half(Math.abs(d))} ${d > 0 ? 'wider' : 'narrower'}: ${FEEL[right % 12]}${right > 12 && given <= 12 ? ', with an octave added' : ''}.`;
}

// ---------- chords ----------
const MEMBER = { 0: 'root', 2: '2nd', 3: '3rd', 4: '3rd', 5: '4th', 6: '5th', 7: '5th', 8: '5th', 9: '6th', 10: '7th', 11: '7th', 13: '9th', 14: '9th', 15: '9th', 17: '11th', 18: '11th', 20: '13th', 21: '13th' };
const members = (iv) => { const dim7 = iv.includes(6) && iv.includes(9); return new Map(iv.map((x) => [dim7 && x === 9 ? '7th' : MEMBER[x], x])); };
/** How chord b differs from chord a, both as half steps above the root: "the 3rd is a half step lower". */
export function chordChange(a, b) {
  const A = members(a), B = members(b), out = [];
  const added = [...B.keys()].filter((m) => !A.has(m)), gone = [...A.keys()].filter((m) => !B.has(m));
  for (const [m, x] of B) if (A.has(m) && A.get(m) !== x) out.push(`the ${m} is ${half(Math.abs(x - A.get(m)))} ${x > A.get(m) ? 'higher' : 'lower'}`);
  if (added.length && gone.length) out.push(`there is a ${list(added)} in place of the ${list(gone)}`);
  else if (added.length) out.push(`there is also a ${list(added)}`);
  else if (gone.length) out.push(`there is no ${list(gone)}`);
  return list(out);
}
export const chord = (given, right) => `Compared with ${CHORDS[given].name.toLowerCase()}, ${chordChange(CHORDS[given].iv, CHORDS[right].iv)}.`;
const IN_BASS = ['root', '3rd', '5th', '7th'];
export const inversion = (given, right) => `You chose the ${IN_BASS[given]} in the bass. Sing the lowest note, then find the root: here the bass is the ${IN_BASS[right]}.`;

// ---------- scales ----------
export function scaleOf(name, a, b) {
  const only = (x, y) => x.filter((n) => !y.includes(n)).map((n) => DEGREE_NUM[n]), plus = only(b, a), minus = only(a, b);
  return `Compared with ${name}, this scale has ${plus.length ? list(plus) : 'the same notes'}${minus.length ? `${plus.length ? ' and not ' : ' but no '}${list(minus)}` : plus.length ? ' as well' : ''}.`;
}
export const scale = (given, right) => scaleOf(SCALES[given].name, SCALES[given].iv, SCALES[right].iv);

// ---------- harmony ----------
const FN = { T: 'feels like home', PD: 'moves away from home', D: 'wants to go home', SD: 'pulls toward a chord other than home' };
export function numeral(mode, given, right) {
  const [a, b] = [given, right].map((id) => { const c = parseChord(mode, id), iv = CHORDS[c.q].iv; return { ...c, iv, bass: mod(c.root + iv[c.inv], 12), six4: /64$/.test(id) }; });
  const name = chordLabel(given), q = (c) => CHORDS[c.q].name.toLowerCase(), fn = (c) => FN[c.six4 ? 'D' : c.fn];
  if (a.bass !== b.bass) return `${name} has ${degLabel(a.bass)} in the bass and ${fn(a)}. Here the bass is ${degLabel(b.bass)}, and the chord ${fn(b)}.`;
  if (a.root === b.root) return `Right bass, ${degLabel(a.bass)}. Compared with ${name}, ${chordChange(a.iv, b.iv)}.`;
  return `Right bass, ${degLabel(a.bass)}, but the notes above it differ: ${name} is ${q(a)}, on ${degLabel(a.root)}; this chord is ${q(b)}, on ${degLabel(b.root)}.`;
}
const CADENCE = {
  PAC: ['ends V–I with the melody on 1', 'the bass goes 5–1 and the melody comes to rest on 1'], IAC: ['ends V–I, less firmly', 'it reaches home, but the melody stops off 1 or a chord is inverted'],
  HC: ['stops on V', 'the music stops in mid-air and wants to go on'], PC: ['ends IV–I', 'the bass falls 4–1, with no leading tone'], DC: ['goes from V to vi', 'V does not lead home: the bass steps up instead'],
};
export const cadence = (name, given, right) => `${/^[AEIOU]/.test(name) ? 'An' : 'A'} ${name.toLowerCase()} cadence ${CADENCE[given][0]}. Here ${CADENCE[right][1]}.`;
const MODULATION = {
  none: ['the last chord would be the first one again', 'the last chord is the home you started from'], V: ['home would move up a 5th', 'home has moved up a 5th, and a raised 4 appears on the way'],
  IV: ['home would move up a 4th', 'home has moved up a 4th, and a lowered 7 appears on the way'], vi: ['it would end in minor', 'the music ends on a minor chord'],
};
export const modulation = (given, right) => `For that, ${MODULATION[given][0]}. Here ${MODULATION[right][1]}.`;

// ---------- voicing ----------
const TENSION = { '♭9': 'dark, a half step above the root', 9: 'smooth, a whole step above the root', '♯9': 'bluesy, rubbing against the 3rd', '♯11': 'bright and floating, a tritone above the root', '♭13': 'dark, a half step above the 5th', 13: 'warm, a whole step above the 5th' };
export const tension = (given, right) => `${given} is ${TENSION[given]}. This one is ${TENSION[right]}.`;
const PART = ['sounds settled', 'is sweet, and tells major from minor', 'is open and plain', 'is restless'];
export const member = (given, right) => `The ${IN_BASS[given]} ${PART[given]}. This note ${PART[right]}: sing it, then sing down to the root.`;
export const spacing = (right) => (right === 'open' ? 'There are wide gaps between the upper notes here.' : 'The upper notes are packed within one octave here.');

// ---------- jazz ----------
/** Two progressions spelled in C: where do they part? */
export function changes(a, b) {
  const i = a.findIndex((x, k) => x !== b[k]);
  return `Listen to chord ${i + 1}. In C, your answer has ${a[i]} there; this one has ${b[i]}.`;
}
export const swing = (right) => (right === 'swing' ? 'The first note of each pair is about twice as long as the second.' : 'Both notes of each pair are the same length.');

// ---------- form ----------
const METER = { '2/4': 'strong, weak, strong, weak', '3/4': 'one strong beat and two light ones', '4/4': 'groups of four, with a lighter accent on 3', '6/8': 'two beats, each rolling in threes' };
export const meter = (given, right) => `${given} goes ${METER[given]}. This is ${METER[right]}.`;
export function phrases(given, right) {
  const at = (f, i) => { const j = f.lastIndexOf(f[i], i - 1); return i && j >= 0 ? `repeats phrase ${j + 1}` : 'is new'; };
  const i = [...given].findIndex((x, k) => x !== right[k]);
  return `Listen to phrase ${i + 1}: in ${given} it ${at(given, i)}, but here it ${at(right, i)}.`;
}

// ---------- pitch ----------
export const pitch = (name, given, right) => `This note is ${half(Math.abs(right - given))} ${right > given ? 'higher' : 'lower'} than ${name}.`;
