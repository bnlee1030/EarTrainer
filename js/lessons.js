// All lessons, keyed by exercise id.
import { rudiments } from './lessons-rudiments.js';
import { functional } from './lessons-functional.js';
import { JAZZ_OVERVIEW } from './lessons-jazz.js';

export const LESSONS = {
  ...rudiments, ...functional, jazz: JAZZ_OVERVIEW,
  histreview: { subtitle: 'how the review cards work', blocks: [
    { p: 'Course Review turns every chapter you have read into cards: its self-check questions and its key terms. Cards follow a **spaced-repetition** schedule. A card you miss returns after about ten minutes; each time you get it right the gap grows — 1 day, 3 days, a week, then 16, 35 and 90 days.' },
    { h: 'Getting the most from it' },
    { list: ['Read a chapter, answer its questions, and press **Mark as read**.', 'Do the due cards **every day**, even if only for five minutes. The schedule depends on it.', 'Say the answer to yourself **before** looking at the options. Recalling is what builds memory; recognising is much weaker.', 'Exam mistakes are added automatically.'] },
    { p: '[[history|Music History courses]] · [[curriculum|Course of Study]]' },
    { practice: 'histreview', label: 'Start the review' },
  ] },
  written: { subtitle: 'reading, spelling and analysing on the page', blocks: [
    { p: 'These drills generate endless examples of the skills that written theory assumes. Aim for speed as well as accuracy: a fluent musician names a key signature or a triad in about a second.' },
    { table: { head: ['Topic', 'Read first'], rows: [['Key signatures', '[[transpose|Transposition]] (circle of fifths)'], ['Intervals, triads & 7th chords', '[[intervals|Intervals]], [[chords|Chord Qualities]]'], ['Roman numerals', '[[t1-inversion|First Inversion & Figured Bass]], [[t1-seventh|Seventh Chords]]'], ['Chromatic chords', '[[t2-applied|Applied Chords]] to [[t2-aug6|Augmented-Sixth Chords]]'], ['Set classes', '[[t5-sets|Pitch-Class Sets]]'], ['Rows', '[[t5-rows|Twelve-Tone Technique]]']] } },
    { h: 'Working method' },
    { list: ['**Intervals**: count letters first (that gives the number), then semitones (that gives the quality).', '**Chords**: stack the notes in thirds; the bottom one is the root, whatever is in the bass.', '**Roman numerals**: name the root’s scale degree, then the quality, then the figures.', '**Chromatic chords**: find the altered note and ask where it wants to go.'], ordered: true },
    { practice: 'written' },
  ] },
  counterpoint: { subtitle: 'writing one good line against another', blocks: [
    { p: 'You are given a **cantus firmus**, a slow, plain melody. Write a line against it, and the app checks it by the rules students have used since Fux’s *Gradus ad Parnassum* (1725). The courses explain the reasons: [[t3-line|Melody & Cantus Firmus]] and [[t3-species12|First & Second Species]].' },
    { h: 'The rules in brief' },
    { list: ['Vertical intervals on each downbeat are consonant: 3, 5, 6, 8 and their compounds. The fourth counts as a dissonance.', 'Begin and end on a perfect consonance; approach the end with the leading tone moving by step.', 'No parallel fifths or octaves, and no direct ones with a leap in the upper voice.', 'Prefer contrary motion; use no more than three thirds or sixths in a row.', 'Move mostly by step; no melodic tritones or sevenths; turn back after a large leap.', 'In second species, a dissonance may appear on the second half of the bar only as a passing note.'] },
    { tip: 'Write the last two bars first, then the opening, then aim for one high point in between.' },
    { practice: 'counterpoint' },
  ] },
  reading: { subtitle: 'clefs, transposition and open score', blocks: [
    { p: 'Pianists read two clefs all day and then meet a string quartet or an orchestral score, where the viola uses a third clef, the cello visits a fourth, and half the winds sound something other than what is written. This study trains those skills one at a time.' },
    { h: 'The C clefs' },
    { p: 'The C clef points at **middle C**. In the **alto clef** (viola) middle C is the middle line; in the **tenor clef** (high cello, bassoon and trombone) it is the fourth line. Learn a few landmarks and read by distance from them. Working out every note from the treble clef is slow, and it breaks down at speed.' },
    { table: { head: ['Clef', 'Bottom line', 'Middle line', 'Top line'], rows: [['Treble', 'E4', 'B4', 'F5'], ['Alto', 'F3', '**C4**', 'G4'], ['Tenor', 'D3', 'A3', 'E4'], ['Bass', 'G2', 'D3', 'A3']] } },
    { h: 'Transposing instruments' },
    { p: 'The name of the instrument tells you what sounds when it plays a written C: a clarinet **in B♭** sounds B♭, a horn **in F** sounds F. So read a B♭ part down a major second and an F horn down a perfect fifth. The chapters [[m1-winds|Woodwinds]] and [[m1-brass|Brass]] explain why.' },
    { h: 'Reading a chord in score' },
    { list: ['Read the **bass** first: it decides the inversion and often the harmony.', 'Read upward, skipping doubled notes, until you have three or four different letters.', 'Stack the letters in thirds to find the root, then check the accidentals for the quality.', 'With transposing parts, change those notes to concert pitch before you stack anything.'], ordered: true },
    { tip: 'Do the *play a line* task on your piano. Clefs are learned when the hand goes to the key without the name of the note in between.' },
    { p: 'Then try real scores: a slow movement of a Haydn quartet, viola part alone; then viola and cello; then all four. See [[m2-keyboard|Keyboard Skills]].' },
    { practice: 'reading' },
  ] },
  keyharmony: { subtitle: 'harmony under the fingers', blocks: [
    { p: 'Conservatories examine keyboard harmony because it proves that you can *use* theory in time. As a pianist you have an advantage, and probably a gap: the fingers know pieces, but not always what chord they are playing. Here you make the chords yourself, and the app checks each one.' },
    { h: 'Connecting your piano' },
    { p: 'Any digital piano or keyboard with USB or Bluetooth MIDI will do. Open the app in **Chrome or Edge** on a computer or an Android device, press *Connect a MIDI piano*, and allow access. Safari, and so every browser on an iPhone or iPad, does not support MIDI on web pages; there, tap the on-screen keys. With the on-screen keys, tap all the notes, then wait a moment or press *Check*.' },
    { h: 'What counts as right' },
    { list: ['The **lowest note** must be the bass that the numeral or figure asks for.', 'Every chord tone must be there. In a seventh chord the fifth may be left out.', 'Spacing and doubling are free, so you can play three notes in the right hand and one in the left.', 'After a progression the app looks for **parallel fifths and octaves** between chords with the same number of notes. It mentions them but does not mark them wrong.'] },
    { h: 'How to practise' },
    { list: ['Say the numeral aloud, find the bass, then the nearest right-hand shape.', 'Keep **common tones** in the same finger and move the others by step.', 'When a progression is easy in C and G, change the setting to **all keys**. Think in numerals, not letters.', 'For figured bass, read the figure as a distance above the bass. No figure means root position; an accidental alone changes the **third**.', 'For ii–V–I, play the root in the left hand and the 3rd and 7th in the right. The 7th of each chord falls a step to the 3rd of the next.'], ordered: true },
    { p: 'Theory: [[t1-inversion|First Inversion & Figured Bass]], [[t2-applied|Applied Chords]], [[jazz-251|ii–V–I]]. For playing from patterns as eighteenth-century students did, take the course [[course:t7|Partimento & Galant Schemata]].' },
    { practice: 'keyharmony' },
  ] },
  style: { subtitle: 'placing music you have never heard', blocks: [
    { p: 'Entrance and graduation exams often play an unknown piece and ask for its period, genre and a likely composer. Nobody expects a lucky guess: you are marked on the **evidence**. The excerpts here were composed for this app, so you cannot know them already. You have to listen to how they work.' },
    { h: 'Questions to ask, in order' },
    { list: ['**Texture**: one line, equal voices, or melody and accompaniment?', '**Rhythm**: free, steadily driving, in balanced phrases, or syncopated?', '**Harmony**: modal, clearly tonal, chromatic, or without a key?', '**Cadences**: frequent and clear, or avoided?', '**Range and touch**: would this suit a voice, a harpsichord, or a pedalled piano?'], ordered: true },
    { h: 'Pairs that are easily confused' },
    { table: { head: ['Pair', 'What to listen for'], rows: [['Renaissance / medieval polyphony', 'full triads against bare fifths and octaves'], ['Baroque / Classical', 'one continuous rhythm against short phrases with rests'], ['Classical / neoclassical', 'cadences that behave against cadences with a wrong note in them'], ['Early / late Romantic', 'a clear key under a decorated tune against harmony that keeps moving on'], ['Impressionist / late Romantic', 'chords as colour, moving in parallel, against chords that want to resolve']] } },
    { tip: 'After each answer, tap another style to hear it next to the one you were given. Then follow one of the links and find the same marks in a real piece.' },
    { practice: 'style' },
  ] },
  themes: { subtitle: 'the listening exam', blocks: [
    { p: 'Music-history courses traditionally include a listening test: you hear a few seconds and identify the piece. This study uses the opening notes of famous public-domain works, played by the app, so you learn them **as melodies**. To know the works themselves, follow the listening lists in the [[history|history courses]].' },
    { list: ['Guess the **era** first, from the shape of the melody: triadic and balanced, or chromatic and long-breathed?', 'Then the **composer**, then the **work**. Set which one to name in the settings.', 'Afterwards, listen to a real recording of anything you missed.'] },
    { practice: 'themes' },
  ] },
};
