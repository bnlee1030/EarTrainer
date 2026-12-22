// Course of Study: the whole app laid out as a four-year undergraduate sequence.
import { h } from './ui.js';
import { markup } from './lesson.js';

const L = (id, label) => `[[${id}|${label}]]`;
const X = (id, label) => `[[ex:${id}|${label}]]`;

const PLAN = [
  ['Year One', [
    ['Autumn', {
      theory: `${L('rhythmdict', 'Rhythm & meter')}, ${L('intervals', 'Intervals')}, ${L('scales', 'Scales & modes')}, ${L('notenames', 'Note names')}`,
      aural: `${X('degrees', 'Scale Degrees')} (1–3–5, then diatonic), ${X('intervals', 'Intervals')} (within the octave), ${X('rhythmdict', 'Rhythmic Dictation')} I–II, ${X('rhythmtap', 'Rhythm Tapping')}`,
      singing: `${X('progressive', 'Progressive Sight Singing')}, units I–IV`,
      history: `${L('hist-intro', 'Studying Music History')}; ${L('hist-antiquity', 'Antiquity & Chant')}; ${L('hist-medieval', 'Medieval Song & Polyphony')}; ${L('hist-arsnova', 'Ars Nova')}`,
    }],
    ['Spring', {
      theory: `${L('chords', 'Chords')}, ${L('degrees', 'Scale-degree function')}, ${L('progressions', 'Diatonic harmony')}, ${L('harmonize', 'Harmonizing a melody')}`,
      aural: `${X('chords', 'Chord Qualities')} (triads), ${X('progressions', 'Chord Progressions')} (I IV V vi), ${X('dictation', 'Melodic Dictation')} (pitch only), ${X('harmonize', 'Harmonize a Melody')}`,
      singing: 'Progressive Sight Singing, units V–VII; Vocal Drills: degrees and intervals',
      history: `${L('hist-renaissance1', 'Early Renaissance')}; ${L('hist-renaissance2', 'Josquin & Palestrina')}; ${L('hist-renaissance3', 'Madrigal & instruments')}`,
    }],
  ]],
  ['Year Two', [
    ['Autumn', {
      theory: `${L('harmony', 'Inversions, figured bass & cadences')}, ${L('voicing', 'Voicing')}, ${L('dictation', 'Dictation strategies')}`,
      aural: `${X('harmony', 'Harmonic Dictation')} (numerals, bass line, cadences), ${X('dictation', 'Melodic Dictation')} with rhythm, ${X('errors', 'Error Detection')}, ${X('chords', 'Chord Qualities')} (7th chords & inversions)`,
      singing: 'Progressive Sight Singing, units VIII–IX; Vocal Drills: chord roots and bass lines',
      history: `${L('hist-baroque1', 'Early Baroque')}; ${L('hist-baroque2', 'Baroque opera & oratorio')}; ${L('hist-baroque3', 'Bach & instrumental music')}`,
    }],
    ['Spring', {
      theory: `${L('harmony', 'Modulation')}, ${L('form', 'Form & phrase structure')}, ${L('transpose', 'Transposition & keys')}`,
      aural: `${X('harmony', 'Harmonic Dictation')} (outer voices, modulation), ${X('form', 'Form & Meter')}, ${X('earplay', 'Play by Ear')}, ${X('transpose', 'Transposition')}`,
      singing: 'Progressive Sight Singing, units X–XI',
      history: `${L('hist-classical', 'The Classical era')}; ${L('hist-beethoven', 'Beethoven')}`,
    }],
  ]],
  ['Year Three', [
    ['Autumn', {
      theory: `Jazz Theory: ${L('jazz-symbols', 'chord symbols')}, ${L('jazz-251', 'ii–V–I')}, ${L('jazz-voicings', 'voicings')}, ${L('jazz-scales', 'chord–scale theory')}`,
      aural: `${X('jazz', 'Jazz Harmony')} (qualities, ii–V types), ${X('voicing', 'Voicing & Texture')} (tensions), ${X('scales', 'Scales & Modes')} (melodic-minor modes)`,
      singing: 'Progressive Sight Singing, unit XII (modes)',
      history: `${L('hist-romantic1', 'Early Romanticism')}; ${L('hist-opera19', '19th-century opera')}; ${L('hist-romantic2', 'Late Romanticism & nationalism')}`,
    }],
    ['Spring', {
      theory: `Jazz Theory: ${L('jazz-reharm', 'reharmonization')}, ${L('jazz-blues', 'blues')}, ${L('jazz-forms', 'forms')}, ${L('jazz-swing', 'swing')}, ${L('jazz-improv', 'improvisation')}`,
      aural: `${X('jazz', 'Jazz Harmony')} (turnarounds, swing), ${X('intervals', 'Intervals')} (compound), ${X('chords', 'Chord Qualities')} (extensions)`,
      singing: 'Progressive Sight Singing, unit XIII (synthesis), in all keys',
      history: `${L('hist-modern1', 'Debussy, Schoenberg, Stravinsky')}; ${L('hist-modern2', 'Between the wars')}`,
    }],
  ]],
  ['Year Four', [
    ['Autumn', {
      theory: `${L('intonation', 'Intonation & tuning')}, ${L('pitchdiff', 'Pitch discrimination')}`,
      aural: `${X('intonation', 'Intonation')}, ${X('pitchdiff', 'Pitch Discrimination')}, ${X('notenames', 'Note Names')}; ${X('harmony', 'Harmonic Dictation')} with the full chord pool`,
      singing: 'Sight singing in all keys at faster tempos; improvisation in every unit',
      history: `${L('hist-postwar', 'Music since 1945')}; ${L('hist-american', 'Jazz & American vernacular music')}`,
    }],
    ['Spring', {
      theory: 'Review every lesson; teach a concept to someone else',
      aural: 'Mixed review across all studies; aim for 90%+ on the Progress page',
      singing: 'Prepare and sing unfamiliar melodies at sight, with no preparation time',
      history: `${L('hist-world', 'Musics of the World')}; ${X('histreview', 'History Review')} across all eras`,
    }],
  ]],
];

export function renderCurriculum(app, { titleBlock }) {
  app.append(titleBlock('', 'Course of Study', 'the whole app as a four-year undergraduate sequence'));
  app.append(h('div', { class: 'lesson' },
    h('p', { class: 'lesson-p', html: markup('Music degrees at leading conservatories and universities share a common core: **theory** (rudiments, diatonic and chromatic harmony, form, jazz and post-tonal theory), **aural skills** (dictation, sight singing, keyboard), and **music history** (a survey from chant to the present, plus world and vernacular musics). This plan sequences everything in the app the way such a programme would — about four to six hours a week per term. Move faster or slower as you like; the Progress page shows where you stand.') }),
  ));
  for (const [year, terms] of PLAN) {
    app.append(h('h2', { class: 'lesson-h' }, year));
    for (const [term, t] of terms) {
      app.append(h('div', { class: 'table-wrap' }, h('table', { class: 'lesson-table plan' },
        h('thead', {}, h('tr', {}, h('th', { colspan: 2 }, term))),
        h('tbody', {}, [['Theory', t.theory], ['Aural skills', t.aural], ['Sight singing', t.singing], ['History', t.history]].map(([k, v]) => h('tr', {}, h('td', { class: 'plan-k' }, k), h('td', { html: markup(v) })))))));
    }
  }
  app.append(h('h2', { class: 'lesson-h' }, 'Beyond this app'));
  app.append(h('div', { class: 'lesson' },
    h('p', { class: 'lesson-p', html: markup('A degree also involves things an app can only support, not replace: **lessons on your instrument or voice**, playing in **ensembles**, **keyboard skills** (harmonising and reading at the piano), **composition** and arranging, and **writing** about music. Pair this course with regular performing, and with listening to every work on the history listening lists.') })));
}
