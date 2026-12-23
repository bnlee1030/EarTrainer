// Notes played on a MIDI piano or on the on-screen keys, with the connection button and status line.
import { h, clear, toast } from './ui.js';
import { keyboard } from './keyboard.js';
import { playNote, now } from './audio.js';
import { connectMidi, midiNames, midiSupported, onMidi } from './midi.js';

/**
 * opts: { lo, hi, sound: also sound the notes of the MIDI piano, onKey(midi) an on-screen key was pressed,
 *         onMidi({on, midi}, held) a key of the MIDI piano went down or up }
 */
export function pianoInput({ lo = 48, hi = 72, sound = false, onKey, onMidi: onNote }) {
  const status = h('p', { class: 'caption center' });
  const kb = keyboard({ lo, hi, onPress: (m) => { playNote(m, now(), 0.9); onKey(m); } });
  const draw = () => {
    clear(status);
    const names = midiNames();
    if (names.length) status.append(`Connected: ${names.join(', ')}. The on-screen keys work too.`);
    else if (!midiSupported()) status.append('This browser cannot use a MIDI piano (Chrome, Edge and Firefox can). Tap the keys instead.');
    else status.append(h('button', { class: 'chip', onclick: async () => {
      try { if (!(await connectMidi()).length) toast('No MIDI piano found. Plug it in and switch it on.'); } catch { toast('The browser did not allow access to MIDI.'); }
      draw();
    } }, 'Connect a MIDI piano'), 'or tap the keys.');
  };
  const off = onMidi({
    note(e, held) {
      if (e.on) { kb.flash(e.midi); if (sound) playNote(e.midi, now(), 0.9); }
      onNote(e, held);
    },
    change: draw,
  });
  draw();
  return { el: h('div', {}, status, h('div', { class: 'kbd-box' }, kb.el)), kb, stop: off };
}
