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
  themes: { subtitle: 'the listening exam', blocks: [
    { p: 'Music-history courses traditionally include a listening test: you hear a few seconds and identify the piece. This study uses the opening notes of famous public-domain works, played by the app, so you learn them **as melodies**. To know the works themselves, follow the listening lists in the [[history|history courses]].' },
    { list: ['Guess the **era** first, from the shape of the melody: triadic and balanced, or chromatic and long-breathed?', 'Then the **composer**, then the **work**. Set which one to name in the settings.', 'Afterwards, listen to a real recording of anything you missed.'] },
    { practice: 'themes' },
  ] },
};
