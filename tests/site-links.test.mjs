/** Every link, script, image and icon that points inside this site must exist. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://rpunebikers.github.io/';
const read = file => readFileSync(join(ROOT, file), 'utf8');
const list = (dir, ext) => readdirSync(join(ROOT, dir)).filter(f => f.endsWith(ext)).map(f => join(dir, f));

const pages = list('.', '.html');
const scripts = [...list('assets/js', '.js'), ...list('assets/admin', '.js')];
const styles = [...list('assets/css', '.css'), ...list('assets/admin', '.css')];

const idsByFile = new Map();
function hasTarget(file, id) {
  if (!idsByFile.has(file)) idsByFile.set(file, new Set([...read(file).matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  const ids = idsByFile.get(file);
  return ids.has(id) || ids.has('tab-' + id); // rides.html#about opens the tab with id "tab-about"
}

/** Returns what is wrong with a link found in `from`, or null. */
function problem(from, link) {
  const base = SITE + from;
  const url = new URL(link.replaceAll('&amp;', '&'), base);
  if (!url.href.startsWith(SITE)) return null;
  const file = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
  if (!existsSync(join(ROOT, file))) return `${from}: ${link} (no such file)`;
  const id = decodeURIComponent(url.hash.slice(1));
  if (id && /\.(html|svg)$/.test(file) && !hasTarget(file, id)) return `${from}: ${link} (nothing there is called "${id}")`;
  return null;
}

const check = (from, links) => links.map(link => problem(from, link)).filter(Boolean);

test('links, scripts and images in the pages exist', () => {
  const broken = pages.flatMap(page => {
    const html = read(page).replace(/<!--[\s\S]*?-->/g, '');
    return check(page, [...html.matchAll(/\s(?:href|src|content)="([^"]*)"/g)]
      .filter(([attr, value]) => !attr.trim().startsWith('content') || value.startsWith(SITE))
      .map(m => m[1]));
  });
  assert.deepEqual(broken, []);
});

test('files used by the stylesheets exist', () => {
  const broken = styles.flatMap(css =>
    check(css, [...read(css).matchAll(/url\(\s*['"]?([^'")]+)/g)].map(m => m[1])));
  assert.deepEqual(broken, []);
});

test('pages, modules and icons named in the scripts exist', () => {
  const broken = scripts.flatMap(js => {
    const code = read(js);
    const find = re => [...code.matchAll(re)].map(m => m[1]);
    return [
      ...check(js, find(/from\s+'(\.[^']+)'/g)),
      // Page and icon links are resolved from the page, not from the script.
      ...check('', find(/['"`]([a-z0-9-]+\.html(?:#[a-z-]+)?)/g)),
      ...check('', find(/\bicon\('([a-z0-9-]+)'\)/g).map(name => 'assets/images/icons.svg#tabler-' + name)),
      ...check('', find(/(assets\/images\/icons\.svg#tabler-[a-z0-9-]*[a-z0-9])(?=["'`])/g)),
    ].map(p => (p.startsWith(':') ? js + p : p));
  });
  assert.deepEqual(broken, []);
});
