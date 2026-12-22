// All lessons, keyed by exercise id.
import { rudiments } from './lessons-rudiments.js';
import { functional } from './lessons-functional.js';
import { JAZZ_OVERVIEW } from './lessons-jazz.js';

export const LESSONS = { ...rudiments, ...functional, jazz: JAZZ_OVERVIEW };
