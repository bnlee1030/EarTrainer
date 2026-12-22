// Introduction to the jazz ear-training study. The chapters themselves are in content/t6.txt.
import { courseById } from './courses.js';

export const JAZZ_OVERVIEW = {
  subtitle: 'jazz harmony by ear',
  blocks: [
    { p: 'This study trains your ear for the sounds described in the [[course:t6|Jazz Theory]] course:' },
    { ordered: true, list: courseById.t6.chapters.map(([id, title, sub]) => `[[${id}|${title}]] — ${sub}`) },
    { p: 'In the exercise you can identify **jazz chord qualities** (voiced the way a pianist would, over a bass note), tell **major from minor ii–V–Is** and their substitutes (tritone sub, backdoor), name **turnarounds**, and decide whether eighth notes are **swung or straight**.' },
    { practice: 'jazz', label: 'Practise jazz harmony' },
  ],
};
