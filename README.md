# Ear Trainer

An all-in-one ear training web app, styled like a printed music edition. The notation is engraved with the Bravura SMuFL music font, using engravers' rules for beaming, stem direction, ledger lines, justified systems with line breaks, and measure numbers. Text is set in Old Standard TT. It's an app you can install on your phone, and it works offline. There's no build step and nothing to install: it's plain HTML, CSS and JavaScript ES modules.

## Exercises

| Area | Exercise | What it trains |
|---|---|---|
| Functional hearing | **Scale Degrees** | A cadence sets the key, then you name the degree of each note (Functional Ear Trainer style). |
| Functional hearing | **Chord Progressions** | Roman numerals in a key: diatonic, borrowed and secondary-dominant chords. |
| Functional hearing | **Harmonic Dictation** | Five modes: numerals *with inversions* (I⁶, V⁶₅, cadential ⁶₄…); notate the bass line; notate soprano *and* bass; identify cadences (authentic, half, plagal, deceptive); identify modulations (to V, IV, the relative minor). |
| Functional hearing | **Harmonize a Melody** | Choose a chord for each bar (or half-bar) of a real tune. The app marks clashes, plays your harmonization, and compares it with a suggested one. |
| Sight singing | **Progressive Sight Singing** | A 13-unit course after Carol Krueger's *Progressive Sight Singing*. See below. |
| Sight singing | **Vocal Drills** | Sing scale degrees, intervals, matched pitches or melodies, plus **chord roots or the bass line** while a progression plays. All graded through the microphone. |
| Dictation | **Melodic Dictation** | Pitches only, or **pitch and rhythm**: pick note values from a palette, and bars fill with barlines and rests. Graded separately for pitch and rhythm. |
| Dictation | **Rhythmic Dictation** | A count-in, then a rhythm you rebuild beat by beat. Simple and compound meters, up to syncopation and triplets. |
| Dictation | **Error Detection** | Follow the engraved score while it's played with mistakes, and tap the notes that were wrong in pitch or in rhythm. |
| Playing by ear | **Play by Ear** | 18 public-domain tunes, phrase by phrase. Find each phrase on the keyboard; it checks every note instantly and offers hints. The title can stay hidden until you finish (name that tune). |
| Playing by ear | **Transposition** | Hear a tune or a generated melody in one key, then play it back in another key, starting on the note given. |
| Intervals, chords & scales | **Intervals / Chord Qualities / Scales & Modes** | Melodic and harmonic intervals to two octaves, 31 chord types with inversions, and 31 scales. |
| Intervals, chords & scales | **Voicing & Texture** | Which chord member is on top, which is in the bass, close vs open spacing, and the tension on a dominant 7th (♭9, 9, ♯9, ♯11, ♭13, 13). |
| Rhythm, form & style | **Rhythm Tapping** | Read or echo a rhythm and tap it, with Takadimi syllables and millisecond timing. |
| Rhythm, form & style | **Form & Meter** | Generated pieces with accompaniment: name the meter, the phrase form (AABA, AABB, ABAB, ABAC, AAAB), or the mode over a drone. |
| Pitch & intonation | **Note Names / Pitch Discrimination** | Absolute-pitch training, and higher-or-lower judgements down to a few cents. |
| Pitch & intonation | **Intonation** | Sing degrees against a drone and get a cents readout against equal temperament or just intonation, plus a table of your sharp and flat tendencies. |

You can change each exercise's settings with the ⚙ button. Your choices are saved.

**Lessons**

Every study has a lesson: an illustrated reading page with engraved examples you can play. It opens from the **Lesson** link on the exercise page, from the contents, or from the **Lessons** tab. The lessons cover:
- Time signatures, note values, rests and Takadimi
- Intervals, with reference tunes
- Chord qualities and inversions
- Scales and modes
- Scale-degree function and tendency tones
- Diatonic harmony and harmonic function
- Figured bass, cadences and modulation
- Harmonizing a melody
- Dictation strategies
- Playing by ear and transposition, including the circle of fifths
- Movable-do solfège, conducting and a sight-singing routine (after Krueger)
- Voicing, intonation (equal temperament vs just intonation) and musical form

**Jazz**

- **Jazz Theory**, a nine-chapter course in the Lessons section. Examples play with a bass line, and with swing where it fits.
  1. Chord symbols and extensions
  2. The ii–V–I and guide tones
  3. Voicings: shell, rootless A/B, drop 2, quartal
  4. Chord–scale theory, including the melodic-minor modes
  5. Tritone subs, secondary dominants, backdoor and passing diminished chords
  6. The blues
  7. Forms, turnarounds and rhythm changes
  8. Swing and comping
  9. Improvisation basics: guide-tone lines, enclosures and the bebop scale
- **Jazz Harmony**, an ear-training study with four modes:
  - Name jazz chord qualities, played as rootless voicings over the bass.
  - Tell major from minor ii–V–Is, and spot the tritone sub, the backdoor and the deceptive ii–V.
  - Name the turnaround.
  - Hear swung vs straight eighths.

**Music history**

A 20-chapter survey at the level of an undergraduate music-history sequence, grouped by era. It runs through:
- Antiquity and chant
- Medieval polyphony and the ars nova
- Three Renaissance chapters and three Baroque chapters
- The Classical era and Beethoven
- Romanticism and nineteenth-century opera
- Modernism, between the wars, and music since 1945
- Jazz and American vernacular music
- Musics of the world (an introduction to ethnomusicology)

Each chapter has context, key genres and composers, engraved illustrations of the defining techniques, a listening list (about 150 works in all) and self-check questions. **History Review** drills all 98 questions with spaced repetition.

**Course of Study** lays out the whole app as a four-year degree plan, term by term, across theory, aural skills, sight singing and history.

**Also included**
- Adaptive practice: items you miss come up more often.
- Progress page: a 14-day activity chart and per-item accuracy, so you can see your weakest degrees, intervals and so on.
- Tools: piano, tonic drone, metronome and tuner.
- Settings: sampled grand piano (Salamander, which loads on first use and is then cached), a synth piano, electric piano, organ, strings and sine. Also A4 tuning, sharps or flats, numbers or solfège, voice range, and a light or dark theme.
- Backup and restore of all your data as a JSON file.
- Keyboard shortcuts on desktop: `1–9` to answer, `Space` or `R` to replay, `Enter` for the next question.

## Progressive Sight Singing

The course follows the teaching approach of Carol Krueger's *Progressive Sight Singing*. The melodies are generated by the app; none are taken from the book.

- **Units that add one thing at a time.** The pitch vocabulary grows in this order: do–re–mi; the pentachord; the full scale; low sol and low ti; compound meter; skips in the dominant (sol–ti–re–fa); skips in the subdominant (fa–la–do); subdivision; minor (with the raised leading tone); chromatic neighbours (fi, si, di, te); syncopation and triplets; the modes; and a final synthesis unit. Each melody uses only that unit's pitches, skips and rhythms, and ends on do.
- **Movable-do solfège** under the notes. You can choose do-based or la-based minor and modes, or use scale-degree numbers instead.
- **Takadimi** rhythm syllables: ta-di, ta-ka-di-mi and ta-ki-da for simple meter, and ta-va-ki-di-da-ma for compound.
- **A preparation routine before each melody:** find do on the staff, sing do–mi–sol–mi–do or hear a cadence, read the meter and beat unit, chant the rhythm, scan for skips (listed by measure, with the chord each skip outlines), then find the first pitch.
- **Conducting:** an animated beat-pattern diagram (2, 3 or 4) runs during the count-in and while you sing.
- **Four activities per unit:**
  - *Melody*: sight-sing in time with a metronome, with each note graded inside its beat, or at your own pace.
  - *Patterns*: tonal patterns to echo or read.
  - *Rhythm*: read and tap rhythms on Takadimi.
  - *Improvise*: answer a two-bar question phrase with your own phrase that ends on do. The app transcribes what you sang into solfège.

## Running it

It needs to be served over HTTP. On anything other than `localhost`, it must be HTTPS for the microphone and offline mode to work:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

### Putting it on your phone (GitHub Pages)

1. In the repo, go to **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, then pick the branch and `/ (root)`.
2. Open the resulting `https://<user>.github.io/<repo>/` URL on your phone.
3. Add it to your home screen. On iOS, that's Share → *Add to Home Screen*. On Android, it's ⋮ → *Install app*. It then runs full-screen and works offline.

Tips: on iOS, turn the ringer switch off silent, or raise the volume, if you hear nothing. For singing exercises, use headphones so the mic doesn't pick up the reference notes.

## Code layout

```
index.html, css/style.css, sw.js (offline cache), manifest.webmanifest
js/app.js         router, home, progress, settings
js/ui.js          DOM helpers, settings forms, generic quiz engine
js/audio.js       Web Audio: sampled/synth instruments, metronome, woodblock
js/theory.js      notes, keys, spelling, intervals, chords, scales, voice leading
js/melody.js      tonal melody generator
js/rhythm.js      rhythm cells, generator, notation renderer, playback
js/staff.js       SVG staff notation
js/pitch.js       YIN pitch detection from the microphone
js/exercises/*    one module per exercise
```

To add an exercise, export `{ id, title, icon, category, desc, defaults, settings, mount(root, settings) }` and register it in `js/app.js`. Most drills only need `runQuiz()` from `ui.js`.
