/**
 * After-merge check: waits until GitHub Pages serves exactly the files in this checkout,
 * then opens the live pages. Read-only: anything but a plain read is blocked in the browser.
 * The logs are public, so never print ride or rider details here.
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, openBrowser, pages, redirects, report, visit, visitRedirect } from './browser.mjs';

const BASE = process.env.SITE_URL || 'https://rpunebikers.github.io/';
const WAIT_MINUTES = Number(process.env.WAIT_MINUTES || 15);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ── 1. Wait for the new version ──

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
// The Reddit stats job rewrites its file on its own schedule.
const files = git('ls-files', '-z', '*.html', 'assets').split('\0').filter(f => f && f !== 'assets/data/reddit-stats.json');

async function isLive(file) {
  try {
    const res = await fetch(`${BASE}${file}?check=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
    const body = Buffer.from(await res.arrayBuffer());
    return res.ok && body.equals(await readFile(join(ROOT, file)));
  } catch {
    return false;
  }
}

const deadline = Date.now() + WAIT_MINUTES * 60_000;
let missing = files;
for (;;) {
  const live = await Promise.all(missing.map(isLive));
  missing = missing.filter((_, i) => !live[i]);
  if (!missing.length || Date.now() > deadline) break;
  console.log(`Waiting for GitHub Pages: ${missing.length} of ${files.length} files not updated yet`);
  await sleep(15_000);
}
if (missing.length) {
  const text = `The live site still doesn't match this version after ${WAIT_MINUTES} minutes: ${missing.join(', ')}`;
  console.log(process.env.GITHUB_ACTIONS ? '::error title=New version is not live::' + text : text);
  process.exit(1);
}
console.log(`The new version is live (${files.length} files match)\n`);

// ── 2. Open it ──

const { browser, context } = await openBrowser();
await context.routeWebSocket(/.*/, ws => ws.close());
await context.route('**/*', route => (['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort()));
// Google Maps and fonts are Google's to keep up, not this site's.
await context.route(/^https:\/\/(maps|www|fonts)\.(google|googleapis|gstatic)\.com\/(maps|css2|s\/)/, route => route.abort());

let firstRide = null;
const listLoaded = async page => {
  if (await page.getByText('Couldn\'t load upcoming rides').count()) throw new Error('the rides could not be read from the database');
  // No upcoming rides is fine: the page then says so in a .list-message.
  if (!await page.locator('[data-trips] .trip-card, [data-trips] .list-message').count()) throw new Error('the ride list is empty');
};

await report([
  ...pages.map(file => [file + ' opens', () => visit(context, BASE + file)]),
  ...redirects.map(([from, to]) => [`${from} leads to ${to}`, () => visitRedirect(context, BASE, from, to)]),
  ['a wrong address shows the 404 page', () => visit(context, BASE + 'no-such-page', { status: 404 })],
  ['Home loads the ride list', () => visit(context, BASE, { inspect: listLoaded })],
  ['Rides loads the ride list', () => visit(context, BASE + 'rides.html', {
    inspect: async page => {
      await listLoaded(page);
      const link = page.locator('[data-trips] a[href^="ride.html?id="]').first();
      if (await link.count()) firstRide = await link.getAttribute('href');
    },
  })],
  ['a ride page opens', async () => {
    if (!firstRide) { console.log('        (no upcoming rides, so there is no ride page to open)'); return; }
    await visit(context, BASE + firstRide, {
      inspect: async page => {
        if (!await page.locator('.ride-summary').count()) throw new Error('the ride did not load');
      },
    });
  }],
], { attempts: 3 });

await browser.close();
