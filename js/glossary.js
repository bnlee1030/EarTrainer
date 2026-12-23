// The glossary: basic terms of the ear-training studies (below), every interval, chord and scale the app plays,
// and the key terms and term tables of all the courses.
import { h, clear } from './ui.js';
import { INTERVALS, CHORDS, SCALES } from './theory.js';
import { COURSES, CHAPTERS } from './courses.js';
import { loadCourse } from './content.js';
import { markup } from './lesson.js';

// lesson id, then its terms: "term :: definition"
const BASICS = {
  rhythmdict: `
beat :: the steady pulse you tap your foot to
tempo :: the speed of the beat, measured in beats per minute (bpm)
meter :: the grouping of beats into repeating patterns of strong and weak
bar (measure) :: one group of beats, written between two barlines
barline :: the vertical line that separates one bar from the next
time signature :: two numbers at the start of the staff; in simple meters the top one counts the beats in a bar and the bottom one names the note that gets a beat
simple meter :: a meter whose beats divide into two, such as 2/4, 3/4 or 4/4
compound meter :: a meter whose beats are dotted notes that divide into three, such as 6/8, 9/8 or 12/8
duple, triple, quadruple meter :: meter with two, three or four beats in a bar
common time :: another name for 4/4, written with a C
cut time (alla breve) :: 2/2: two half-note beats in a bar, written with a C and a stroke through it
whole note (semibreve) :: a note lasting four quarter-note beats
half note (minim) :: a note lasting two quarter-note beats
quarter note (crotchet) :: a note lasting a quarter of a whole note; the beat in 2/4, 3/4 and 4/4
eighth note (quaver) :: a note lasting half a quarter note
sixteenth note (semiquaver) :: a note lasting a quarter of a quarter note
rest :: a silence of a set length; each note value has a rest to match
dot :: a dot after a note adds half of the note's value: a dotted half lasts three quarters
tie :: a curved line joining two notes of the same pitch into one longer sound
beam :: the thick line joining eighths or shorter notes that belong to the same beat
triplet :: three equal notes in the time of two
syncopation :: emphasis on a weak beat or between beats, often with a note held across the beat
Takadimi :: a system of rhythm syllables in which each position within the beat has its own syllable; the beat is always *ta*
ta-di :: the Takadimi syllables for a beat divided into two equal parts
ta-ka-di-mi :: the Takadimi syllables for a beat divided into four equal parts
ta-ki-da :: the Takadimi syllables for a beat divided into three equal parts, as a triplet or in compound meter
ta-va-ki-di-da-ma :: the Takadimi syllables for the six subdivisions of a beat in compound meter
rhythmic dictation :: writing down a rhythm that you hear
count-in :: the beats sounded before the music begins, to give the tempo and meter`,
  rhythmtap: `
pulse :: another word for the beat, especially the steady one you feel inside while playing
division :: the first splitting of the beat: into two in simple meter, three in compound
subdivision :: the splitting of the division into smaller parts, such as sixteenths; feeling it silently keeps long notes and rests accurate
metronome :: a device that sounds a steady beat at a chosen tempo
latency :: the delay between a sound being sent and your hearing it, longest with Bluetooth headphones
downbeat :: the first and strongest beat of a bar
upbeat (pickup, anacrusis) :: a note or notes before the first downbeat of a phrase`,
  intervals: `
interval :: the distance between two pitches
melodic interval :: an interval whose notes sound one after the other
harmonic interval :: an interval whose notes sound together
half step (semitone) :: the smallest distance on the piano: from one key to the very next, black or white
whole step (whole tone) :: two half steps
quality :: the exact size of an interval (perfect, major, minor, augmented or diminished), or the type of a chord
augmented interval :: an interval a half step larger than major or perfect
diminished interval :: an interval a half step smaller than minor or perfect
consonance :: an interval or chord that sounds stable and at rest
dissonance :: an interval or chord that sounds tense and asks to move on
inversion of an interval :: moving the lower note up an octave, or the upper one down: a third becomes a sixth, and major becomes minor
compound interval :: an interval larger than an octave, such as a ninth or tenth
enharmonic :: sounding the same on the piano but written differently, as F♯ and G♭`,
  chords: `
chord :: three or more notes sounding together
triad :: a chord of three notes stacked in thirds: root, third and fifth
root :: the note a chord is built on and named after
third of a chord :: the chord note a third above the root; it decides between major and minor
fifth of a chord :: the chord note a fifth above the root
seventh chord :: a triad with a seventh above the root added
root position :: a chord with its root in the bass
first inversion :: a chord with its third in the bass
second inversion :: a chord with its fifth in the bass
third inversion :: a seventh chord with its seventh in the bass
arpeggio :: the notes of a chord played one after another
suspended (sus) chord :: a chord with a second or fourth in place of its third`,
  scales: `
scale :: an ordered series of pitches, rising or falling by step
mode :: a scale made from the notes of another by starting on a different degree; also the choice between major and minor
relative minor and major :: two keys that share a key signature but not a tonic, as C major and A minor
parallel minor and major :: two keys that share a tonic but not a key signature, as C major and C minor
characteristic note :: the note that tells a mode apart from plain major or minor, such as the raised fourth of Lydian
key signature :: the sharps or flats at the start of every staff that show which notes are altered throughout
accidental :: a sharp, flat or natural sign written before a note`,
  degrees: `
key :: the tonic and scale that a piece or passage is built on, such as D major
scale degree :: the position of a note in the scale, counted from the tonic as 1
tonic :: the first degree of the scale, its home note, and the chord built on it
supertonic :: the second degree of the scale
mediant :: the third degree of the scale
subdominant :: the fourth degree of the scale, and the chord built on it
dominant :: the fifth degree of the scale, and the chord built on it, which pulls towards the tonic
submediant :: the sixth degree of the scale
leading tone :: the seventh degree, a half step below the tonic and strongly drawn to it
subtonic :: the lowered seventh degree, a whole step below the tonic
tendency tone :: a degree that wants to move to a particular neighbour, as 7 to 1 or 4 to 3
functional hearing :: hearing notes and chords by their role in the key instead of as isolated pitches`,
  progressions: `
chord progression :: a series of chords
Roman numeral :: a label that names a chord by the scale degree of its root: capitals for major, lower case for minor
diatonic :: using only the notes of the key
chromatic :: using notes from outside the key
harmonic function :: the job a chord does in a key: tonic (rest), predominant (departure) or dominant (tension)
borrowed chord :: a chord taken from the parallel key, such as iv in a major key
secondary dominant :: the dominant of a chord other than the tonic, as V/V`,
  harmony: `
cadence :: the harmonic close of a phrase
authentic cadence :: a close from V to I
plagal cadence :: a close from IV to I, the "Amen" cadence
bass line :: the lowest part, which carries the harmony
soprano, alto, tenor, bass (SATB) :: the four standard voices, from highest to lowest
harmonic dictation :: writing down the chords that you hear, by numeral or by their outer voices`,
  harmonize: `
harmonise :: to choose chords that support a melody
chord tone :: a melody note that belongs to the chord beneath it
non-chord tone :: a melody note outside the chord beneath it, usually resolving by step
harmonic rhythm :: how often the chords change`,
  dictation: `
melodic dictation :: writing down a melody that you hear
contour :: the shape of a melody: where it rises, falls and turns
step and leap :: a step moves to the next note of the scale; a leap (or skip) jumps over one or more
motif :: a short idea that recurs and gives a melody its identity`,
  earplay: `
playing by ear :: finding music on an instrument from its sound alone, without notation
phrase :: a musical sentence, usually ending with a cadence or a breath`,
  transpose: `
transposition :: moving music to another key while keeping every interval the same
circle of fifths :: the twelve keys arranged by fifths, each step adding a sharp or removing a flat`,
  progressive: `
solfège :: singing notes to the syllables do, re, mi, fa, sol, la and ti
movable do :: solfège in which do is always the tonic, whatever the key
do-based minor :: minor sung with do as the tonic and lowered syllables: do re me fa sol le te
la-based minor :: minor sung with la as the tonic, using the syllables of the relative major
sight singing :: singing written music at first sight, without hearing it first
conducting pattern :: the path the hand traces to show the beats of a bar`,
  singing: `
audiate :: to hear music in the mind when none is sounding
register :: a part of the range of a voice or instrument, such as low or high`,
  voicing: `
voicing :: how the notes of a chord are spread out, and which is on top
close position :: chord notes packed as near together as possible, within an octave
open position :: chord notes spread wider than an octave
tension :: in jazz, a note added above a seventh chord: a 9th, 11th or 13th, natural or altered
texture :: how the parts of the music combine: one line, equal voices, or melody and accompaniment`,
  notenames: `
pitch :: how high or low a note sounds, set by the frequency of its vibration
octave :: the distance from a note to the next one with the same letter name; the upper vibrates twice as fast
middle C (C4) :: the C nearest the middle of the piano, written on the ledger line between the treble and bass staves
sharp :: ♯: raises a note by a half step
flat :: ♭: lowers a note by a half step
natural :: ♮: cancels a sharp or flat
absolute (perfect) pitch :: naming a note without hearing a reference first
relative pitch :: naming notes by their distance from a known one; the skill most ear training builds`,
  pitchdiff: `
frequency :: the number of vibrations per second, measured in hertz (Hz)
hertz (Hz) :: vibrations per second; A4 is usually tuned to 440 Hz
cent :: one hundredth of an equal-tempered half step`,
  intonation: `
intonation :: how accurately notes are in tune
drone :: a long held note, used as a reference for tuning
just intonation :: tuning by simple frequency ratios, so that chords sound without beats
tuner :: a device that shows how far a note is from its true pitch`,
  form: `
form :: the overall plan of a piece: what repeats, what contrasts and what returns
AABA form :: a tune that states a phrase twice, contrasts it, and returns to it; the "thirty-two-bar" song form
bridge :: the contrasting B section of a song form
swing :: playing pairs of eighths long–short; *straight* eighths are equal`,
  reading: `
staff :: the five lines on which music is written
clef :: the sign at the start of a staff that fixes which line stands for which note
treble clef (G clef) :: the clef that curls around the line for G4
bass clef (F clef) :: the clef whose dots enclose the line for F3
ledger line :: a short extra line for notes above or below the staff
grand staff :: the treble and bass staves joined for the piano
open score :: a score with a separate staff for each part
concert pitch :: the note that actually sounds, as against the one written for a transposing instrument`,
};

const plain = (t) => t.replace(/\*/g, '');
export const fold = (s) => plain(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/[’‘]/g, "'").toLowerCase().trim();
const sortKey = (s) => fold(s).replace(/^[^\p{L}\p{N}]+/u, '');
const letterOf = (s) => { const c = sortKey(s)[0]; return /[a-z]/.test(c || '') ? c.toUpperCase() : '#'; };

const CHORD_DEG = { 0: '1', 2: '2', 3: '♭3', 4: '3', 5: '4', 6: '♭5', 7: '5', 8: '♯5', 9: '6', 10: '♭7', 11: '7', 13: '♭9', 14: '9', 15: '♯9', 17: '11', 18: '♯11', 20: '♭13', 21: '13' };
const STEP = { 1: 'half', 2: 'whole', 3: 'one and a half', 4: 'two whole' };

/** The terms that need no course file: [{ term, def, href, source, group }]. */
export function basicTerms() {
  const at = (id, term, def) => ({ term, def, href: '#/learn/' + id, source: 'Lesson', group: 'Basics' });
  return [
    ...Object.entries(BASICS).flatMap(([id, t]) => t.trim().split('\n').map((l) => at(id, ...l.split(' :: ')))),
    ...INTERVALS.filter((i) => i.semis !== 12).map((i) => at('intervals', `${i.name} (${i.short})`, i.semis ? `an interval of ${i.semis} half step${i.semis > 1 ? 's' : ''}` : 'two notes of the same pitch')),
    ...Object.entries(CHORDS).map(([k, c]) => at('chords', `${c.name} chord`, `${c.sym ? `written C${c.sym}; ` : ''}built from the degrees ${c.iv.map((i) => (k === 'dim7' && i === 9 ? '♭♭7' : CHORD_DEG[i])).join(' ')} above its root`)),
    ...Object.values(SCALES).map((s) => at('scales', s.name.includes('(') ? s.name.replace(' (', ' scale (') : `${s.name} scale`, `${s.iv.length} notes to the octave; steps: ${s.iv.map((x, i) => STEP[(s.iv[i + 1] ?? 12) - x]).join(', ')}`)),
  ];
}

/** Terms in one course: its glossary entries, then rows of its term tables that those do not already cover. */
export function courseTerms(course, chapters) {
  const out = [], have = new Set();
  const add = (id, term, def) => { have.add(fold(term)); out.push({ term, def, href: '#/learn/' + id, source: CHAPTERS[id].title, group: course.group }); };
  for (const [id, blocks] of Object.entries(chapters)) for (const b of blocks) for (const [t, d] of b.terms || []) add(id, t, d);
  for (const [id, blocks] of Object.entries(chapters)) for (const { table } of blocks) {
    if (!table) continue;
    const { head, rows } = table, kind = head[0];
    if (!['Term', 'Mark', 'German', 'French'].includes(kind) && !(kind === 'English' && head.length === 4)) continue;
    for (const [t, ...d] of rows) {
      if (have.has(fold(t))) continue;
      add(id, t, kind === 'English' ? d.map((x, i) => `${head[i + 1]} *${plain(x)}*`).join(', ')
        : d.length > 1 ? d.map((x, i) => `${head[i + 1].toLowerCase()}: ${x}`).join('; ')
          : `${d[0]}${kind === 'German' || kind === 'French' ? ` (${kind})` : ''}`);
    }
  }
  return out;
}

/** One entry per term, A to Z, with every definition it has been given. */
export function mergeTerms(list) {
  const by = new Map();
  for (const { term, ...d } of list) {
    const k = fold(term);
    if (!by.has(k)) by.set(k, { term, key: k, defs: [] });
    by.get(k).defs.push(d);
  }
  return [...by.values()].sort((a, b) => (letterOf(a.term) === '#') - (letterOf(b.term) === '#') || sortKey(a.term).localeCompare(sortKey(b.term), 'en', { numeric: true }));
}

/** Entries matching a search: names that begin with it, then names that contain it, then definitions that mention it. */
export function searchTerms(entries, query) {
  const q = fold(query), names = [], within = [], mentions = [];
  for (const e of entries) {
    if (e.key.startsWith(q)) names.push(e);
    else if (e.key.includes(q)) within.push(e);
    else if (e.defs.some((d) => fold(d.def).includes(q))) mentions.push(e);
  }
  return { named: [...names, ...within], mentions };
}

export function glossaryPage(app, titleBlock, alive) {
  app.append(titleBlock('', 'Glossary', 'every term in the lessons and courses'));
  // the search is kept with the history entry, so it is still there when you come back from a chapter
  const kept = history.state?.glossary || {};
  const groups = ['Basics', ...new Set(COURSES.map((c) => c.group))];
  let all = basicTerms();
  const find = h('input', { type: 'search', placeholder: 'Find a term', 'aria-label': 'Find a term', autocapitalize: 'none', oninput: () => draw() });
  find.value = kept.q || '';
  const pick = h('select', { 'aria-label': 'Subject', onchange: () => draw() }, h('option', { value: '' }, 'All subjects'), groups.map((g) => h('option', { value: g, selected: g === kept.group }, g)));
  const count = h('p', { class: 'caption center', role: 'status' }), letters = h('nav', { class: 'letters', 'aria-label': 'Jump to a letter' }), list = h('div');
  let note = 'Loading the course terms…';
  const entry = (e) => [h('dt', { html: markup(e.term) }), e.defs.map((d) => h('dd', {}, h('span', { html: markup(d.def) }), ' ', h('a', { class: 'gl-src', href: d.href }, d.source)))];
  const dl = (es) => h('dl', { class: 'terms glossary' }, es.map(entry));
  const draw = () => {
    const q = find.value.trim(), group = pick.value;
    history.replaceState({ ...history.state, glossary: { q, group } }, '');
    const entries = mergeTerms(group ? all.filter((t) => t.group === group) : all);
    clear(list); clear(letters);
    let n = entries.length;
    if (q) {
      const { named, mentions } = searchTerms(entries, q);
      n = named.length + mentions.length;
      if (named.length) list.append(dl(named));
      if (mentions.length) list.append(h('h2', { class: 'lesson-h' }, 'Mentioned in the definition'), dl(mentions));
      if (!n) list.append(h('p', { class: 'caption center' }, 'No term here matches that.'));
    } else {
      const by = new Map();
      for (const e of entries) { const l = letterOf(e.term); if (!by.has(l)) by.set(l, []); by.get(l).push(e); }
      for (const [l, es] of by) {
        const head = h('h2', { class: 'gl-letter' }, l);
        letters.append(h('button', { 'aria-label': l === '#' ? 'Numbers and signs' : l, onclick: () => head.scrollIntoView({ block: 'start' }) }, l));
        list.append(head, dl(es));
      }
    }
    count.textContent = `${n} term${n === 1 ? '' : 's'}${note ? ' · ' + note : ''}`;
  };
  app.append(find, pick, count, letters, list);
  draw();
  Promise.allSettled(COURSES.map((c) => loadCourse(c.id).then((ch) => courseTerms(c, ch)))).then((res) => {
    if (!alive()) return;
    all = [...all, ...res.flatMap((r) => r.value || [])];
    const bad = res.filter((r) => r.status === 'rejected').length;
    note = bad ? `the terms of ${bad} course${bad > 1 ? 's' : ''} could not be loaded; open the glossary once while online` : '';
    draw();
  });
}
