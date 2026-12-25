// Raises VERSION in sw.js if any file of the app has changed since it was last set. Run with `npm run stamp`.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url), SW = new URL('sw.js', root);

/** The constants at the top of sw.js, and the fingerprint its files have now. */
export function readShell() {
  const top = readFileSync(SW, 'utf8').split("self.addEventListener('install'")[0];
  const { VERSION, SHELL, PIANO } = new Function(`${top}; return { VERSION, SHELL, PIANO };`)();
  const hash = createHash('sha256').update(top.replace(/^const VERSION = .*$/m, ''));
  for (const f of SHELL) if (f !== './') hash.update(f).update(readFileSync(new URL(f, root)));
  return { VERSION, SHELL, PIANO, fingerprint: hash.digest('hex').slice(0, 8) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { VERSION, fingerprint } = readShell(), [, n, old] = VERSION.match(/^v(\d+)(?:-(\w+))?$/);
  if (old === fingerprint) console.log(`${VERSION} is up to date.`);
  else {
    const next = `v${Number(n) + 1}-${fingerprint}`;
    writeFileSync(SW, readFileSync(SW, 'utf8').replace(`const VERSION = '${VERSION}'`, `const VERSION = '${next}'`));
    console.log(`${VERSION} → ${next}`);
  }
}
