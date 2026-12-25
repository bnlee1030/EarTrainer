// Offline support. Each version of the app is cached whole on install and always served from that cache, so files of
// two versions never mix. The browser looks for a new sw.js on each visit; the new version is used from the next one on.
// The piano samples are cached separately, so an update does not download them again.
// VERSION ends in a fingerprint of the files: run `npm run stamp` after changing any of them (a test checks it).
const VERSION = 'v26-34271db9';
const APP = 'shell-' + VERSION;
const SAMPLES = 'samples-1';

const list = (dir, ext, names) => names.split(' ').map((n) => `${dir}/${n}.${ext}`);
const SHELL = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  ...list('fonts', 'woff2', 'Bravura OldStandard-Regular OldStandard-Italic OldStandard-Bold'),
  ...list('js', 'js', 'app audio calculators content course-pages courses curriculum engrave entry explain glossary instruments keyboard lesson lessons-functional lessons-jazz lessons-rudiments lessons levels melody midi ministaff nav piano-input pitch rhythm spell staff storage styles syllables themes theory today tunes ui'),
  ...list('js/exercises', 'js', 'chords common counterpoint degrees dictation drill earplay errors form harmonize harmony histreview intervals intonation jazz keyharmony notenames pitchdiff progressions progressive reading rhythmdict rhythmtap scales singing style themes tools voicing written'),
  ...list('content', 'txt', 'h1 h2 h3 h4 h5 h6 c1 c2 c3 c4 c5 c6 c7 g1 r1 t1 t2 t3 t4 t5 t6 t7 t8 m1 m2 m3 m4 p1'),
];
const PIANO = list('audio/piano', 'mp3', 'A1 A2 A3 A4 A5 A6 C1 C2 C3 C4 C5 C6 C7 Ds1 Ds2 Ds3 Ds4 Ds5 Ds6 Ds7 Fs1 Fs2 Fs3 Fs4 Fs5 Fs6');

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  const keep = [APP, SAMPLES];
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// The page asks for this once it has settled, so the 5 MB of samples never delay the first visit.
self.addEventListener('message', (e) => {
  if (e.data !== 'cache-samples') return;
  e.waitUntil(caches.open(SAMPLES).then(async (c) => {
    for (const f of PIANO) if (!(await c.match(f))) await c.add(f).catch(() => {});
  }));
});

const store = (name, req, res) => {
  if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(name).then((c) => c.put(req, copy)).catch(() => {}); }
  return res;
};

const fromShell = async (req) => (await (await caches.open(APP)).match(req, { ignoreSearch: true })) || fetch(req);

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/audio/')) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => store(SAMPLES, e.request, r))));
  } else e.respondWith(fromShell(e.request));
});
