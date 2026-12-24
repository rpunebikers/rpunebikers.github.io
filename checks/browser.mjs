/** Shared by check-pages.mjs and check-live.mjs: opens the site's pages in a phone-sized Chrome. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TIMEOUT = 10_000;

const html = readdirSync(ROOT).filter(f => f.endsWith('.html') && f !== '404.html');
const redirectOf = file => (readFileSync(join(ROOT, file), 'utf8').match(/http-equiv="refresh" content="0;url=([^"]+)"/) || [])[1];
export const redirects = html.map(file => [file, redirectOf(file)]).filter(([, to]) => to);
export const pages = html.filter(file => !redirectOf(file));

/** CHROME_PATH picks a browser; otherwise the installed Google Chrome is used. */
export async function openBrowser() {
  const path = process.env.CHROME_PATH;
  if (path && !existsSync(path)) throw new Error('No browser at ' + path);
  const browser = await chromium.launch(path ? { executablePath: path } : { channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  context.setDefaultTimeout(TIMEOUT);
  return { browser, context };
}

/** Opens one page, waits until it has settled, runs `inspect`, and throws on any script error. */
export async function visit(context, url, { status = 200, strict = false, inspect } = {}) {
  const { origin } = new URL(url);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => {
    // Skip errors from other sites' scripts. A module that fails to load has no address in its stack.
    const stack = String(e.stack);
    if (stack.includes(origin) || !/https?:/.test(stack)) errors.push('script error: ' + e.message);
  });
  if (strict) {
    // Failed downloads are covered by the response check below.
    page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource') && m.location().url.startsWith(origin)) errors.push('console error: ' + m.text()); });
  }
  page.on('response', r => {
    if (r.url().startsWith(origin) && r.status() >= 400 && r.request() !== mainRequest(page, r)) errors.push(`${r.status()} for ${new URL(r.url()).pathname}`);
  });
  try {
    const response = await page.goto(url, { waitUntil: 'load' });
    if (response.status() !== status) throw new Error(`answered ${response.status()}, expected ${status}`);
    await page.locator('h1:visible').first().waitFor();
    await page.waitForFunction(() => ![...document.querySelectorAll('[aria-busy="true"]')].some(el => el.checkVisibility()));
    if (strict) await page.waitForLoadState('networkidle');
    if (inspect) await inspect(page);
    if (errors.length) throw new Error([...new Set(errors)].join('; '));
  } catch (err) {
    // A script error usually explains why the page never settled, so show it as well.
    throw new Error([...new Set([...errors, err.message.split('\n')[0]])].join('; '));
  } finally {
    await page.close();
  }
}

// The page itself is judged by `status`, so only the files it loads count as failed requests.
const mainRequest = (page, response) => {
  const request = response.request();
  return request.isNavigationRequest() && request.frame() === page.mainFrame() ? request : null;
};

export async function visitRedirect(context, base, from, to) {
  const page = await context.newPage();
  try {
    await page.goto(base + from, { waitUntil: 'commit' });
    await page.waitForURL(base + to);
  } finally {
    await page.close();
  }
}

/** Runs named checks one after another and sets the exit code. */
export async function report(checks, { attempts = 1, pause = 10_000 } = {}) {
  let failed = 0;
  for (const [name, run] of checks) {
    for (let attempt = 1; ; attempt++) {
      try {
        await run();
        console.log('ok      ' + name);
        break;
      } catch (err) {
        if (attempt < attempts) { await new Promise(r => setTimeout(r, pause)); continue; }
        failed++;
        console.log(`FAILED  ${name}: ${err.message}`);
        if (process.env.GITHUB_ACTIONS) console.log(`::error title=${name}::${err.message}`);
        break;
      }
    }
  }
  console.log(failed ? `\n${failed} of ${checks.length} checks failed` : `\nAll ${checks.length} checks passed`);
  if (failed) process.exitCode = 1;
}
