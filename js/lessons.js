// All lessons, keyed by exercise id.
import { rudiments } from './lessons-rudiments.js';
import { functional } from './lessons-functional.js';
import { JAZZ_OVERVIEW } from './lessons-jazz.js';

export const LESSONS = {
  ...rudiments, ...functional, jazz: JAZZ_OVERVIEW,
  histreview: { subtitle: 'the music-history survey', blocks: [
    { p: 'History Review drills the self-check questions from every chapter of the **Music History** survey. Read the chapters first — each has context, key works, engraved illustrations and a listening list — then use this study to keep the facts fresh. Questions you miss come back more often.' },
    { p: '[[history|Open the Music History chapters]]' },
    { practice: 'histreview', label: 'Start the review' },
  ] },
};
