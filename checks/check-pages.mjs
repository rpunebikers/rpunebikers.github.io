/**
 * Pull request check: serves this folder and opens every page with sample rides.
 * Nothing leaves the machine: Firebase is faked and every other outside request is blocked.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { ROOT, openBrowser, pages, redirects, report, visit, visitRedirect } from './browser.mjs';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const send = async (status, file) => {
    const body = await readFile(join(ROOT, file));
    res.writeHead(status, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  };
  await send(200, path === '/' ? 'index.html' : path).catch(() => send(404, '404.html'));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ── Sample data, in the shape the app stores ──

const inDays = n => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10) + ' 05:30';
const rider = { name: 'Test Rider', bike: 'Test Bike', registeredAt: 1 };
const ride = (rideName, extra) => ({
  rideName, rideDate: inDays(7), status: 'scheduled', meetingPoint: 'Chandani Chowk', destination: 'Tamhini Ghat',
  haltPoints: ['Mulshi'], totalDistanceKm: 120, maxRiders: 5, registrations: { a: rider }, ...extra,
});
const DATA = {
  scheduledRides: {
    open1: ride('Sample open ride'),
    full1: ride('Sample full ride', { maxRiders: 1 }),
    off1: ride('Sample cancelled ride', { status: 'cancelled' }),
    past1: ride('Sample past ride', { rideDate: inDays(-30) }),
  },
  communityEvents: { e1: { title: 'Sample meetup', type: 'Meetup', date: inDays(10), place: 'Pune' } },
};

// A signed-out visitor, as far as the pages can tell.
const FAKE_FIREBASE = `window.firebase = window.firebase || (() => {
  const auth = { onAuthStateChanged: cb => { setTimeout(() => cb(null)); return () => {}; }, getRedirectResult: async () => ({ user: null }) };
  const app = name => ({ name, auth: () => auth, database: () => ({}) });
  return { apps: [], auth: () => auth, app: () => app('[DEFAULT]'), initializeApp: (cfg, name) => app(name) };
})();`;

const { browser, context } = await openBrowser();
const writes = [];
let firebaseIsDown = false;
await context.routeWebSocket(/.*/, ws => ws.close());
await context.route(url => !url.href.startsWith(BASE), route => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.hostname.endsWith('.firebasedatabase.app')) {
    if (request.method() !== 'GET') { writes.push(request.method() + ' ' + url.pathname); return route.abort(); }
    if (firebaseIsDown) return route.abort();
    const value = url.pathname.replace(/^\/|\.json$/g, '').split('/').reduce((node, key) => node?.[key], DATA);
    return route.fulfill({ json: value ?? null, headers: { 'Access-Control-Allow-Origin': '*' } });
  }
  if (url.href.startsWith('https://www.gstatic.com/firebasejs/')) return route.fulfill({ contentType: 'text/javascript', body: FAKE_FIREBASE });
  return route.abort();
});

// ── Checks ──

const strict = { strict: true };
const shows = (...texts) => async page => { for (const t of texts) await page.getByText(t).first().waitFor(); };
const hides = async (page, ...texts) => { for (const t of texts) assert.equal(await page.getByText(t).count(), 0, `"${t}" should not be listed`); };
const open = (path, inspect, extra) => () => visit(context, BASE + path, { ...strict, inspect, ...extra });

await report([
  ...pages.map(file => [file + ' opens without errors', open(file)]),
  ...redirects.map(([from, to]) => [`${from} leads to ${to}`, () => visitRedirect(context, BASE, from, to)]),
  ['a wrong address shows the 404 page', open('no-such-page', shows('Road Not Found'), { status: 404 })],
  ['Rides lists upcoming rides only', open('rides.html', async page => {
    await shows('Sample open ride', 'Sample full ride')(page);
    await hides(page, 'Sample cancelled ride', 'Sample past ride');
  })],
  ['Home lists rides and events', open('index.html', shows('Sample open ride', 'Sample meetup'))],
  ['Events lists rides and events', open('events.html', shows('Sample open ride', 'Sample meetup'))],
  ['a ride page shows its route, map and riders', open('ride.html?id=open1', async page => {
    await shows('Sample open ride', 'Tamhini Ghat', 'Test Rider')(page);
    await page.locator('iframe.ride-map').waitFor({ state: 'attached' });
  })],
  ['a missing ride says so', open('ride.html?id=nope', shows('Ride not found'))],
  ['the join form opens for a ride', open('contact.html?rideId=open1', shows('Register for a Ride', 'Sample open ride'))],
  ['Rides explains when the database is down', async () => {
    firebaseIsDown = true;
    // The page logs the failure on purpose, so console errors are expected here.
    try { await visit(context, BASE + 'rides.html', { inspect: shows('Couldn\'t load upcoming rides') }); } finally { firebaseIsDown = false; }
  }],
  ['opening pages never writes to the database', async () => assert.deepEqual(writes, [])],
]);

await browser.close();
server.close();
