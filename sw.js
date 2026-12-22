// Offline support: app shell cached on install; samples & fonts cached at runtime.
const VERSION = 'v7';
const SHELL = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'fonts/Bravura.woff2', 'fonts/OldStandard-Regular.woff2', 'fonts/OldStandard-Italic.woff2', 'fonts/OldStandard-Bold.woff2',
  'js/engrave.js', 'js/syllables.js', 'js/curriculum.js', 'js/exercises/progressive.js', 'js/entry.js', 'js/tunes.js', 'js/lesson.js', 'js/lessons.js', 'js/lessons-rudiments.js', 'js/lessons-functional.js', 'js/lessons-jazz.js', 'js/exercises/jazz.js', 'js/history.js', 'js/history-1.js', 'js/history-2.js', 'js/history-3.js', 'js/exercises/histreview.js', 'js/curriculum-page.js',
  'js/exercises/harmony.js', 'js/exercises/harmonize.js', 'js/exercises/earplay.js', 'js/exercises/voicing.js', 'js/exercises/form.js', 'js/exercises/intonation.js', 'js/exercises/errors.js',
  'js/app.js', 'js/ui.js', 'js/audio.js', 'js/storage.js', 'js/theory.js', 'js/staff.js', 'js/keyboard.js', 'js/melody.js', 'js/pitch.js', 'js/rhythm.js',
  'js/exercises/common.js', 'js/exercises/degrees.js', 'js/exercises/intervals.js', 'js/exercises/chords.js', 'js/exercises/scales.js',
  'js/exercises/progressions.js', 'js/exercises/notenames.js', 'js/exercises/pitchdiff.js', 'js/exercises/dictation.js',
  'js/exercises/singing.js', 'js/exercises/rhythmdict.js', 'js/exercises/rhythmtap.js', 'js/exercises/tools.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open('shell-' + VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== 'shell-' + VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    // network-first for the app itself so updates arrive; fall back to cache offline
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone(); caches.open('shell-' + VERSION).then((c) => c.put(e.request, copy)); return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else if (/tonejs\.github\.io|fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open('assets').then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
  }
});
