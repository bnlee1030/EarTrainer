// Shared helpers for exercises.
import { getSettings } from '../storage.js';
import { DEGREE_NUM, DEGREE_SOLFEGE, KEY_NAMES, makeKey, randomKey, pick, CADENCES, voiceProgression } from '../theory.js';
import { playVoicedProgression, now } from '../audio.js';

export function degLabel(semis) {
  const mode = getSettings().degreeLabels;
  if (mode === 'solfege') return DEGREE_SOLFEGE[semis];
  return DEGREE_NUM[semis];
}
export function degSub(semis) {
  return getSettings().degreeLabels === 'both' ? DEGREE_SOLFEGE[semis] : null;
}

export const KEY_FIELDS = [
  { key: 'mode', label: 'Mode', type: 'seg', options: [['major', 'Major'], ['minor', 'Minor'], ['mixed', 'Both']] },
  { key: 'keyChoice', label: 'Key', type: 'select', options: [['random', 'Random'], ...KEY_NAMES.major.map((k) => [k, k])] },
  { key: 'changeEvery', label: 'Change key every … questions', type: 'number', min: 1, max: 30, when: (s) => s.keyChoice === 'random' },
];

/** Maintains the session's current key, changing every N questions. Returns {key, changed}. */
export function sessionKey(s, session) {
  const d = session.data;
  const mode = s.mode === 'mixed' ? pick(['major', 'minor']) : s.mode;
  const flip = s.mode === 'mixed' && s.keyChoice !== 'random'; // a fixed tonic: major or minor, drawn afresh each time
  if (!d.key || flip || (s.keyChoice === 'random' && session.count % s.changeEvery === 0) || (s.mode !== 'mixed' && d.key.mode !== s.mode)) {
    const prev = d.key;
    if (s.keyChoice === 'random') d.key = randomKey(mode, prev);
    else {
      // fixed tonic letter; for minor use the same tonic name
      d.key = makeKey(s.keyChoice, mode);
    }
    return { key: d.key, changed: !prev || prev.name !== d.key.name || prev.mode !== d.key.mode };
  }
  return { key: d.key, changed: false };
}

export function playCadence(key, type = 'I-IV-V-I', t = now(), step = 0.75) {
  // modes borrow the cadence of the major or minor key on the same tonic (enough to establish the tonic)
  const k = key.mode === 'major' || key.mode === 'minor' ? key : makeKey(key.name, key.scale[2] === 3 ? 'minor' : 'major');
  const ids = CADENCES[type][k.mode];
  const prog = voiceProgression(k, ids, 64);
  return playVoicedProgression(prog, t, step);
}

/** Midi pitch range for singing according to global voice range. */
export function voiceCenter() {
  return { low: 50, mid: 57, high: 66 }[getSettings().voiceRange] || 57;
}
