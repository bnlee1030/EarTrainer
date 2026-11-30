# Ear Trainer

An all-in-one ear training web app. It installs on your phone like a native app and works offline. There's no build step and nothing to install: it's plain HTML, CSS and JavaScript ES modules.

## Exercises

| Area | Exercise | What it trains |
|---|---|---|
| Functional hearing | **Scale Degrees** | A cadence sets the key, then you name the degree of each note (Functional Ear Trainer style). Covers major/minor, diatonic or chromatic degrees, 1–6 notes per question, 1–3 octaves, a resolution to the tonic after each answer, and key changes every N questions. When you pick a wrong answer, it plays the note you picked. |
| Functional hearing | **Chord Progressions** | Roman-numeral dictation in a key, using diatonic, 7th, borrowed (iv, ♭VI, ♭VII, ♭II) and secondary-dominant chords. Progressions are generated with functional harmony and voice-led. |
| Dictation | **Melodic Dictation** | A cadence, then a tonal melody. You enter it on a piano keyboard and see your answer next to the correct one on a staff. |
| Dictation | **Rhythmic Dictation** | A count-in, then a rhythm. You rebuild it beat by beat from rhythm cells. Supports 2/4, 3/4, 4/4, 6/8, 9/8 and 12/8, with six difficulty levels up to syncopation and triplets. |
| Intervals & chords | **Intervals** | Ascending, descending and harmonic intervals, up to two octaves. |
| Intervals & chords | **Chord Qualities** | Triads, sus chords, eleven kinds of 7th chord, 6ths and extensions. Can also ask you to name the inversion. |
| Intervals & chords | **Scales & Modes** | 31 scales: the modes, harmonic and melodic minor, the melodic-minor modes, pentatonics and blues, symmetric scales and exotic scales. |
| Rhythm | **Rhythm Tapping** | Read a rhythm (or echo one you heard) and tap it. You're graded per note, with your average early/late offset and how consistent you were. |
| Singing | **Sight Singing** | The microphone grades you live as you sing melodies from notation, scale degrees, intervals or matched pitches. Shows a tuner needle and a pitch trace. |
| Pitch | **Note Names** | Absolute-pitch training. Start with two notes and add more. Optional "wash" notes between questions and several timbres. |
| Pitch | **Pitch Discrimination** | Higher or lower? It adapts down to a few cents. |

You can change each exercise's settings with the ⚙ button. Your choices are saved.

**Also included**
- Adaptive practice: items you miss come up more often.
- Progress page: a 14-day activity chart and per-item accuracy, so you can see your weakest degrees, intervals and so on.
- Tools: piano, tonic drone, metronome and tuner.
- Settings: sampled grand piano (Salamander, which loads on first use and is then cached), a synth piano, electric piano, organ, strings and sine. Also A4 tuning, sharps or flats, numbers or solfège, voice range, and a light or dark theme.
- Backup and restore of all your data as a JSON file.
- Keyboard shortcuts on desktop: `1–9` to answer, `Space` or `R` to replay, `Enter` for the next question.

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
