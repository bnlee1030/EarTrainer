// Short examples for "Name the Style". They were composed for this app to show the marks of each style plainly;
// they are not quotations, so a style must be recognised by how the music works and not by the tune.
// STYLES: id -> [name, period, what gives it away, real works to hear next]
export const STYLES = {
  chant: ['Plainchant', 'Medieval', 'one unaccompanied line, free rhythm, a church mode, mostly steps', ['Puer natus est nobis chant', 'Ubi caritas chant']],
  organum: ['Medieval polyphony', 'Medieval', 'bare fifths and octaves on the strong beats, a slow or patterned tenor', ['Pérotin Viderunt omnes', 'Machaut Messe de Nostre Dame Kyrie']],
  renaissance: ['Renaissance polyphony', 'Renaissance', 'equal voices entering in imitation, triads, prepared suspensions, no driving beat', ['Josquin Ave Maria virgo serena', 'Palestrina Missa Papae Marcelli Kyrie']],
  baroque: ['Baroque', 'Baroque', 'one rhythm kept going, sequences, a walking or driving bass, one mood', ['Bach Invention No. 8 in F', 'Handel Suite in E Harmonious Blacksmith']],
  classical: ['Classical', 'Classical', 'balanced short phrases, broken-chord accompaniment, clear cadences, slow harmonic change', ['Mozart Piano Sonata K. 545', 'Haydn Piano Sonata in C Hob. XVI:35']],
  romantic: ['Early Romantic piano', 'Romantic', 'a long singing melody over a wide, pedalled left hand, expressive appoggiaturas', ['Chopin Nocturne Op. 9 No. 2', 'Field Nocturne No. 5']],
  late: ['Late Romantic', 'Late Romantic', 'chromatic inner lines, half-diminished and altered chords, cadences put off', ['Wagner Tristan Prelude', 'Wolf Verborgenheit']],
  impressionist: ['Impressionist', 'Early 20th century', 'chords moving in parallel, whole-tone or pentatonic colour, little pull to a key', ['Debussy Voiles', 'Debussy La cathédrale engloutie']],
  atonal: ['Free atonal & twelve-tone', '20th century', 'no key centre, wide leaps, dissonance that does not resolve, short gestures', ['Schoenberg Six Little Piano Pieces Op. 19', 'Webern Variations Op. 27']],
  neoclassical: ['Neoclassical', '20th century', 'old forms and clean rhythm with "wrong" notes, dry texture, sudden key shifts', ['Stravinsky Pulcinella Suite', 'Prokofiev Classical Symphony']],
  ragtime: ['Ragtime', 'Around 1900', 'a syncopated right hand against a steady "oom-pah" left hand', ['Joplin Maple Leaf Rag', 'Lamb American Beauty Rag']],
  minimalist: ['Minimalist', 'Late 20th century', 'a small pattern repeated with slight changes, steady pulse, very slow harmony', ['Glass Opening from Glassworks', 'Reich Piano Phase']],
};

// accompaniment figures
const alb = (a, b, c) => `${a}e ${c}e ${b}e ${c}e`; // Alberti bass, two beats
const wide = (a, b, c, d) => `${a}e ${b}e ${c}e ${d}e ${c}e ${b}e`; // a nocturne left hand, three beats
const pah = (b1, c1, b2, c2) => `${b1}e [${c1}]e ${b2}e [${c2}]e`; // ragtime left hand, one bar of 2/4
const rep = (x, n) => Array(n).fill(x).join(' ');

// [style, options, upper staff, lower staff (or null)]
export const EXCERPTS = [
  ['chant', { tempo: 100 }, 'D4q F4e E4e D4q C4q D4e E4e F4q G4e F4e E4e D4e D4h rq F4q G4e A4e G4q F4e G4e E4q D4q C4e E4e D4h', null],
  ['chant', { tempo: 96 }, 'G4q A4e B4e C5q B4e A4e B4q G4q rq B4q D5q C5e B4e A4q B4e A4e G4e F4e G4h rq G4e A4e G4q F4q A4e B4e G4h', null],
  ['chant', { tempo: 104 }, 'E4q F4e G4e A4q G4e F4e G4q E4q rq G4q A4e C5e B4e A4e G4q A4e G4e F4q E4h rq D4q F4e G4e F4e E4e D4q E4h', null],
  ['organum', { meter: '4/4', tempo: 84 }, 'D4q E4q F4q E4q | G4q F4q E4q D4q | A4q G4q F4q E4q | G4q E4q D4h', 'G3q A3q Bb3q A3q | C4q Bb3q A3q G3q | D4q C4q Bb3q A3q | C4q A3q G3h'],
  ['organum', { meter: '6/8', tempo: 92 }, '[D4A4]q [E4B4]e [F4C5]q [E4B4]e | [D4A4]q [C4G4]e [D4A4]q. | [F4C5]q [E4B4]e [D4A4]q [C4G4]e | [D4A4]h.', 'D3q. D3q. | D3q. D3q. | F3q. C3q. | D3h.'],
  ['organum', { meter: '3/4', tempo: 88 }, 'A4e B4e C5e B4e A4e G4e | A4e G4e F4e E4e D4e E4e | F4e G4e A4e G4e F4e E4e | D4h.', 'D3h. | D3h. | F3h. | [D3A3]h.'],
  ['renaissance', { meter: '4/4', tempo: 84 }, 'rw | rh D5h | D5q E5q F5h | E5q D5h C#5q | D5w', 'D4h D4q E4q | F4h E4q D4q | [A3F4]h [D3A3]h | [G3Bb3]h [A3E4]h | [D3A3]w'],
  ['renaissance', { meter: '4/4', tempo: 80, key: 'G' }, 'G4h A4q B4q | C5h B4h | A4q B4q C5q A4q | B4q A4h G4q | [D4A4]h [D4B4]h | [C4A4]h [B3G4]h', 'rw | G3h A3q B3q | C4h A3h | G3q D4q [C3E3]h | [D3F#3]h [G3D4]h | [D3F#3]h [G2D3]h'],
  ['renaissance', { meter: '4/4', tempo: 86, key: 'F' }, 'rh C5h | C5q D5q Bb4q C5q | A4q F5h E5q | F5h E5q D5q | C5w', 'F4h F4q G4q | Eb4q F4q G4q E4q | F4q D4q [Bb3G4]h | [A3F4]h [G3Bb3]h | [F3A3]w'],
  ['baroque', { meter: '4/4', tempo: 92, key: 'B♭' }, 'D5s Bb4s A4s G4s D5s Bb4s A4s G4s Eb5s C5s Bb4s A4s Eb5s C5s Bb4s A4s | D5s Bb4s A4s G4s D5s Bb4s A4s G4s C5s A4s G4s F#4s C5s A4s G4s F#4s | G4s Bb4s D5s G5s F5s D5s Bb4s F5s E5s C5s G4s E5s Eb5s C5s A4s Eb5s | D5s Bb4s G4s Bb4s A4s F#4s D4s F#4s G4h', 'G3e D3e G3e Bb3e C4e G3e C4e C3e | G3e D3e Bb2e G2e A2e D3e F#3e D3e | G3e G2e Bb2e D3e C3e E3e F3e F2e | Bb2e G2e D3e D2e G2h'],
  ['baroque', { meter: '3/4', tempo: 100, key: 'D' }, 'F#5e E5s D5s A5e F#5e D5e A4e | B4e G5e E5e C#5e A4e G5e | F#5e D5e B4e F#5e E5e D5e | C#5e E5s D5s C#5e B4e A4q', 'D3q F#3q D3q | G3q E3q A3q | B3q G3q E3q | A3q E3q A2q'],
  ['baroque', { meter: '4/4', tempo: 100, key: 'C' }, 'G5s F5s E5s D5s E5e C5e F5s E5s D5s C5s D5e B4e | E5s D5s C5s B4s C5e A4e D5s C5s B4s A4s B4e G4e | C5e E5e D5e C5e B4e D5e C5e B4e | A4s B4s C5s A4s B4s G4s A4s B4s C5h', 'C3e C4e G3e E3e D3e D4e G3e B3e | C3e C4e A3e F3e B2e B3e E3e G3e | A3e E3e F3e F#3e G3e F3e E3e D3e | F3e D3e G3e G2e C3h'],
  ['classical', { meter: '4/4', tempo: 116 }, 'E5h G5q E5q | D5q. E5e D5h | F5h A5q F5q | E5q. D5e C5q rq', `${alb('C4', 'E4', 'G4')} ${alb('C4', 'E4', 'G4')} | ${alb('B3', 'D4', 'G4')} ${alb('B3', 'D4', 'G4')} | ${alb('C4', 'F4', 'A4')} ${alb('C4', 'F4', 'A4')} | ${alb('C4', 'E4', 'G4')} [C4E4]q rq`],
  ['classical', { meter: '3/4', tempo: 112, key: 'G' }, 'D5q B4q G4q | A4e B4e C5q rq | C5q A4q F#4q | G4e A4e B4q rq | D5q G5q F#5q | E5q D5q C5q | B4q. C5s B4s A4q | G4h rq', '[G3B3]q [G3B3]q [G3B3]q | [F#3C4]q [F#3C4]q rq | [D3C4]q [D3C4]q [D3C4]q | [G3B3]q [G3B3]q rq | [G3B3]q [G3B3]q [G3D4]q | [C4E4]q [B3D4]q [A3C4]q | [D3G3B3]h [D3F#3C4]q | [G3B3]h rq'],
  ['classical', { meter: '2/4', tempo: 88, key: 'B♭' }, 'F4e | Bb4q D5e. C5s | Bb4e A4e rq | C5q Eb5e. D5s | C5e Bb4e rq | D5e F5e Eb5e C5e | Bb4q A4q | Bb4q re', `re | ${alb('Bb3', 'D4', 'F4')} | ${alb('A3', 'C4', 'F4')} | ${alb('A3', 'Eb4', 'F4')} | ${alb('Bb3', 'D4', 'F4')} | ${alb('Bb3', 'D4', 'F4')} | [F3D4]q [F3Eb4]q | [Bb3D4]q re`],
  ['romantic', { meter: '3/4', tempo: 76, key: 'E♭' }, 'G5h F5e Eb5e | D5e Eb5e C5h | F5q. G5e Ab5e F5e | D5q Eb5h', `${wide('Eb2', 'Bb2', 'G3', 'Bb3')} | ${wide('C2', 'G2', 'Eb3', 'G3')} | ${wide('F2', 'C3', 'Ab3', 'C4')} | Bb1e Bb2e Ab3e D4e [Eb2G3Bb3]q`],
  ['romantic', { meter: '3/4', tempo: 69, key: 'D♭' }, 'F5h. | Ab5q Gb5e F5e Eb5e F5e | Db5h Bb4q | C5q. Bb4e Ab4q', `${wide('Db2', 'Ab2', 'F3', 'Ab3')} | ${wide('Gb2', 'Db3', 'Bb3', 'Db4')} | ${wide('Eb2', 'Bb2', 'Gb3', 'Bb3')} | ${wide('Ab1', 'Eb3', 'Gb3', 'C4')}`],
  ['romantic', { meter: '3/4', tempo: 72, key: 'E', mode: 'minor' }, 'B4q G5q. F#5e | E5e F#5e D#5q E5q | C5q A5q. G5e | F#5q B4h', `${wide('E2', 'B2', 'G3', 'B3')} | ${wide('C2', 'G2', 'E3', 'G3')} | ${wide('A1', 'E3', 'A3', 'C4')} | ${wide('B1', 'F#2', 'D#3', 'A3')}`],
  ['late', { meter: '6/8', tempo: 46 }, 'rq. rq G4e | Eb5q. D5q C#5e | [G#4D5]q. D#5q E5e | [A4F5]h. | [G4E5]q [Ab4F5]e [A4F#5]q.', 'rh. | [C3Gb3Bb3]h. | [E3G#3B3]h. | [D3A3C4]q. [Db3Ab3Cb4]q. | [C3Bb3]q. [B2A3D#4]q.'],
  ['late', { meter: '4/4', tempo: 56, key: 'D♭' }, '[F4Ab4]h [Fb4A4]q [F4Bb4]q | [Gb4C5]h [G4Db5]q [Ab4D5]q | [Bb4Eb5]q. [A4E5]e [Ab4F5]h | [G4Db5]q [Gb4C5]q [F4Bb4]h', '[Db3Ab3Cb4]h [C3G3Bb3]q [Bb2Ab3D4]q | [Eb3Bb3Db4]h [E3Bb3Db4]q [F3Cb4]q | [Gb3Bb3Db4]h [F3Bb3D4]h | [Eb3Bb3Db4]q [Ab2Gb3C4]q [Bb2Ab3D4]h'],
  ['late', { meter: '3/4', tempo: 58, key: 'A' }, '[C#5E5]h [C5F#5]q | [B4G5]q. [A#4F#5]e [A4F5]q | [G#4E5]q [G4Eb5]q [F#4D5]q | [F4B4D5]h.', '[A2E3G3]h [D3A3]q | [E3G#3D4]q. [F#3E4]e [B2F3D#4]q | [E3B3D4]q [Eb3Bb3Db4]q [D3A3C4]q | [G2F3B3]h.'],
  ['impressionist', { meter: '4/4', tempo: 58 }, '[E5G#5C6]q [D5F#5Bb5]q [C5E5G#5]h | [D5F#5Bb5]q [E5G#5C6]q [F#5Bb5D6]h | [E5G#5C6]q [D5F#5Bb5]e [C5E5G#5]e [Bb4D5F#5]h', '[C2C3]w | [C2C3]w | [C2C3]w'],
  ['impressionist', { meter: '4/4', tempo: 60 }, '[G4B4D5G5]q [A4C5E5A5]q [D4F4A4D5]h | [G4B4D5G5]q [A4C5E5A5]q [B4D5F5B5]q [D5F5A5D6]q | [C5E5G5C6]q [B4D5F5B5]q [A4C5E5A5]q [G4B4D5G5]q', '[G2D3]w | [G2D3]w | [C2G2]w'],
  ['impressionist', { meter: '3/4', tempo: 66, key: 'G♭' }, 'Db5q. Bb4e Gb4e Eb4e | Gb4e Bb4e Db5h | Eb5e Db5e Bb4e Ab4e Gb4e Ab4e | Bb4h.', 'rh. | [Cb3Gb3Eb4]h. | [Gb2Db3Bb3]h. | [Ab2Eb3Gb3Cb4]h [Gb2Db3Bb3]q'],
  ['atonal', { meter: '4/4', tempo: 66 }, 're F#5e. C4s re rq [B4Eb5]q | rh A5e rq G#3e | Bb4s E5s re rq [C#5G5]h', '[C3F3B3]q rh Bb2e re | E3e Eb4e rq [D3G#3C#4]q rq | rq F2q re C4e [F#3B3]q'],
  ['atonal', { meter: '3/4', tempo: 72 }, 'E5e D#4e rq C6e. B4s | rq G#4e A5e re F4e | D5q. C#4e G5e F#4e', 'rq [F2C#3]q re Bb3e | G3e Eb2e rh | [Bb2E3A3]h [G#3B3]q'],
  ['atonal', { meter: '4/4', tempo: 54 }, '[A4F#5B5]w | [A4F#5B5]h re D#5s E5s rq | rq G#4e. A3s rh | rh [A4F#5B5]h', 'rq [G3C4F4]h. | rh rq C#2e D3e | [Bb2Eb3Ab3]h. rq | [G3C4F4]w'],
  ['neoclassical', { meter: '2/4', tempo: 112 }, 'C5e E5s D5s C5e G4e | A4e C5e B4e D#5e | E5e G5s F5s E5e C5e | Db5e F5e Ab5q | G5e E5s D5s C5e B4e | C5e G4e C5q', '[C3G3]e re [C3G3]e re | [F3E4]e re [G3C4]e re | [C3B3]e re [C3G3]e re | [Db3Ab3]e re [Db3C4]e re | [G2F3]e re [G2D3]e re | [C3D3G3]e re [C3E3G3]q'],
  ['neoclassical', { meter: '3/4', tempo: 104, key: 'G' }, 'D5e G5e F#5e D5e B4e G4e | A4e B4e C5e D5e E5q | Eb5e Bb5e Ab5e G5e F5e Eb5e | D5e C5e B4e A4e G4q', '[G3D4]q [F3C4]q [G3D4]q | [C3G3]q [D3A3]q [C#3A3]q | [Eb3Bb3]q [Ab3D4]q [Bb2F3]q | [D3A3]e re [D3C4]e re [G2D3A3]q'],
  ['neoclassical', { meter: '4/4', tempo: 96, key: 'D' }, 'A5q D5e. E5s F#5e E5e D5q | G5q C5e. D5s E5e D5e C5q | F5e E5e F5e G5e Ab5q F#5q | E5e C#5s D5s E5e G5e F#5q rq', '[D3A3]e [F#3A3]e [D3G3]e [F#3A3]e [D3A3]e [F#3A3]e [D3G3]e [F#3A3]e | [C3G3]e [E3G3]e [C3F#3]e [E3G3]e [C3G3]e [E3G3]e [C3F3]e [E3G3]e | [Bb2F3]e [D3F3]e [Bb2E3]e [D3F3]e [B2F3]e [D3F3]e [D3A3]q | [A2G3]e [E3G3]e [A2G#3]e [E3G3]e [D3E3A3]q rq'],
  ['ragtime', { meter: '2/4', tempo: 84 }, 'G4s C5s E5s C5e E5s C5e | D5s F5s E5s D5e C5s A4e | G4s C5s E5s C5e E5s G5e | F5s D5s B4s D5e. C5e', `${pah('C3', 'G3C4E4', 'G2', 'G3C4E4')} | ${pah('F2', 'A3C4F4', 'F#2', 'A3C4Eb4')} | ${pah('G2', 'G3C4E4', 'E3', 'G3C4E4')} | ${pah('G2', 'G3B3F4', 'C3', 'G3C4E4')}`],
  ['ragtime', { meter: '2/4', tempo: 80, key: 'A♭' }, 'Eb5s Ab4s C5s Eb5e C5s Ab4e | F5s Bb4s Db5s F5e Db5s Bb4e | G4s Bb4s Db5s Eb5e Db5s G4e | Ab4s C5s Eb5s Ab5e. Ab5e', `${pah('Ab2', 'C4Eb4', 'Eb2', 'C4Eb4')} | ${pah('Bb2', 'Bb3Db4', 'F2', 'Bb3Db4')} | ${pah('Eb3', 'Bb3Db4', 'Eb2', 'G3Db4')} | ${pah('Ab2', 'C4Eb4', 'Ab2', 'C4Eb4')}`],
  ['ragtime', { meter: '2/4', tempo: 88, key: 'F' }, 'C5s A4s C5s F5e D5s C5e | B4s D5s G5s D5e B4s G4e | Bb4s C5s E5s C5e Bb4s G4e | A4s C5s F5s C5e A4s F4e', `${pah('F2', 'A3C4', 'C3', 'A3C4')} | ${pah('G2', 'B3F4', 'D3', 'B3F4')} | ${pah('C3', 'Bb3E4', 'G2', 'Bb3E4')} | ${pah('F2', 'A3C4', 'F2', 'A3C4')}`],
  ['minimalist', { meter: '4/4', tempo: 132 }, `${rep('E4s G4s B4s D5s', 4)} | ${rep('E4s G4s B4s D5s', 4)} | ${rep('E4s G4s C5s D5s', 4)} | ${rep('E4s G4s C5s D5s', 4)}`, '[E3B3]w | [E3B3]w | [C3G3]w | [C3G3]w'],
  ['minimalist', { meter: '4/4', tempo: 120, key: 'A♭' }, `${rep('C5et Ab4et F4et', 4)} | ${rep('C5et Ab4et F4et', 4)} | ${rep('C5et Ab4et Eb4et', 4)} | ${rep('Bb4et G4et Eb4et', 4)}`, `${rep('F3e C4e', 4)} | ${rep('F3e C4e', 4)} | ${rep('Ab2e Eb3e', 4)} | ${rep('Eb3e Bb3e', 4)}`],
  ['minimalist', { meter: '6/8', tempo: 100, key: 'D' }, `${rep('F#4s A4s B4s D5s B4s A4s', 2)} | ${rep('F#4s A4s B4s D5s B4s A4s', 2)} | ${rep('F#4s A4s B4s E5s B4s A4s', 2)} | ${rep('F#4s A4s C#5s E5s C#5s A4s', 2)}`, 'B2e F#3e B2e F#3e B2e F#3e | B2e F#3e B2e F#3e B2e F#3e | B2e F#3e B2e F#3e B2e F#3e | B2e F#3e B2e F#3e B2e F#3e'],
];
