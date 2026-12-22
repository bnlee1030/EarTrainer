// All lessons, keyed by exercise id.
import { rudiments } from './lessons-rudiments.js';
import { functional } from './lessons-functional.js';

export const LESSONS = { ...rudiments, ...functional };
