// Where you have been: names the page the back button leads to, and puts you back where you were on it.
// Each history entry carries its position in the trail ({ et: n }); the trail itself lasts as long as the browser tab.
const KEY = 'eartrainer.trail';
let trail = [], cur = -1;
try { trail = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { /* start afresh */ }
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(trail)); } catch { /* only the labels are lost */ } };

export const norm = (hash) => hash.replace(/^#?\/?/, '').replace(/\/$/, '');
/** Moving between the levels or parts of one study does not count as leaving it. */
export const pageKey = (path) => (path.startsWith('ex/') ? path.split('/').slice(0, 2).join('/') : path);

/** The last entry before `at` that shows a different page, or -1. */
export function backIndex(list, at) {
  let i = at - 1;
  while (i >= 0 && (!list[i] || pageKey(list[i].path) === pageKey(list[at].path))) i--;
  return i;
}

/** Remember how far down the current page is scrolled. */
export function leave() { if (trail[cur]) { trail[cur].y = Math.round(window.scrollY); save(); } }

/** Record the page now in the address bar. Returns how far down it was when last seen (0 if new). */
export function arrive(path) {
  const at = history.state?.et;
  if (at == null) {
    cur++;
    trail = trail.slice(0, cur);
    history.replaceState({ ...history.state, et: cur }, '');
  } else cur = at;
  const y = trail[cur]?.path === path ? trail[cur].y : 0;
  trail[cur] = { path, y };
  save();
  return y;
}

/** The path of the page the back button leads to, or null. */
export function previous() { const i = backIndex(trail, cur); return i < 0 ? null : trail[i].path; }
export function goBack() { const i = backIndex(trail, cur); if (i < 0) return false; history.go(i - cur); return true; }
/** The most recent page among `paths` on the way here. */
export const lastOf = (paths) => trail.slice(0, cur + 1).findLast((e) => e && paths.includes(e.path))?.path;

/** Scroll to y, waiting a moment for pages that load their text. Stops if the reader scrolls or leaves. */
export function restoreScroll(y, alive) {
  window.scrollTo(0, y);
  if (!y) return;
  const until = performance.now() + 3000, stop = new AbortController();
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, () => stop.abort(), { signal: stop.signal, passive: true });
  const step = () => {
    if (stop.signal.aborted || !alive()) return;
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    if (Math.abs(window.scrollY - y) <= 1 || performance.now() > until) stop.abort(); else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
