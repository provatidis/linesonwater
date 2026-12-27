import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// The app is a first page, a page to sit together, and nothing else. The in flow timer that was
// here before is gone, and no page may lead to it or to anything else that is not there.
const base = new URL('../dist/', import.meta.url);
const files = readdirSync(base, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
  .map(entry => `${entry.parentPath ?? entry.path}/${entry.name}`.replace(/\/+/g, '/').slice(base.pathname.length));
const read = path => readFileSync(new URL(path, base), 'utf8');

// `water/index.html` only sends visitors of the trial address on to the first page.
assert.deepEqual(files.filter(path => path.endsWith('.html')).sort(), ['index.html', 'sit/index.html', 'water/index.html']);

const written = files.filter(path => /\.(html|css|mjs|js|webmanifest)$/.test(path));
const used = new Set(['index.html', 'sit/index.html', 'water/index.html', 'sw.js', 'water/sw.js', 'app.mjs']);
for (const path of written) {
  const text = read(path);
  if (path !== 'app.mjs') assert.doesNotMatch(text, /\bin flow\b|timer\/|styles\.css/i, `${path} still speaks of the timer`);
  const here = new URL(path, 'http://x/');
  const parts = [
    ...text.matchAll(/(?:from |import\()'(\.[^']+)'/g),
    ...(path.endsWith('.html') ? text.matchAll(/(?:href|src)="(?!data:|https?:|#)([^"]+)"/g) : []),
    ...(path.endsWith('.css') ? text.matchAll(/url\((?!["']?data:)["']?([^)"']+)/g) : []),
    ...text.matchAll(/visit\('([^']+)'/g),
  ];
  for (const [, to] of parts) {
    // An address that a page visits starts from the page, not from the script.
    const found = new URL(to, text.includes(`visit('${to}'`) ? 'http://x/' : here).pathname.slice(1).replace(/^$|\/$/, end => `${end}index.html`);
    assert.ok(existsSync(new URL(found, base)), `${path} leads to ${to}, which is not there`);
    used.add(found);
  }
}
// And nothing lies around that no page uses.
assert.deepEqual(written.filter(path => !used.has(path) && !path.endsWith('.webmanifest')), []);

console.log('Passed: two pages, every link and part in place, and nothing left of the timer.');
