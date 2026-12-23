// A MIDI keyboard, where the browser supports one (Chrome, Edge and Firefox; not Safari).
let access = null, asking = null;
const listeners = new Set(), held = new Set();

const inputs = () => (access ? [...access.inputs.values()].filter((i) => i.state !== 'disconnected') : []);
export const midiSupported = () => typeof navigator !== 'undefined' && !!navigator.requestMIDIAccess;
export const midiNames = () => inputs().map((i) => i.name || 'MIDI keyboard');

/** Decode a MIDI message: { on, midi } for a note, otherwise null (a note-on of velocity 0 is a release). */
export function decode([status, midi, vel]) {
  const kind = status & 0xf0;
  if (kind !== 0x90 && kind !== 0x80) return null;
  return { on: kind === 0x90 && vel > 0, midi };
}

function wire() {
  inputs().forEach((i) => {
    i.onmidimessage = (e) => {
      const m = decode(e.data);
      if (!m) return;
      if (m.on) held.add(m.midi); else held.delete(m.midi);
      listeners.forEach((l) => l.note && l.note(m, [...held].sort((a, b) => a - b)));
    };
  });
}

/** Ask for access (the browser shows its own prompt once). Resolves to the names of the keyboards found. */
export async function connectMidi() {
  if (!midiSupported()) return [];
  if (!access) {
    asking ||= navigator.requestMIDIAccess().finally(() => { asking = null; });
    access = await asking;
    access.onstatechange = () => { held.clear(); wire(); listeners.forEach((l) => l.change && l.change(midiNames())); };
  }
  wire();
  return midiNames();
}

/** Listen for notes: { note({on, midi}, heldNotes), change(names) }. Returns a function that stops listening. */
export function onMidi(l) { listeners.add(l); return () => listeners.delete(l); }
