/** Public site — ride.html?id=…: one ride with its route, map, riders and calendar links. */
import * as R from './rides-core.js';
import { fetchRide } from './rides-data.js';
import { el, icon, stateChip, capacityBar, primaryAction } from './rides-ui.js';

const root = document.getElementById('ride-root');
const id = new URLSearchParams(location.search).get('id');

function show(title, ...content) {
  document.title = title + ' — PuneBikers';
  document.getElementById('ride-title').textContent = title;
  root.replaceChildren(...content);
  root.setAttribute('aria-busy', 'false');
}

const problem = (title, text, retry) => show(title, el('div', { class: 'list-message' },
  el('p', { text }),
  retry ? el('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: retry, text: 'Try again' }) : null,
  el('a', { class: 'btn btn-outline btn-sm', href: 'rides.html', text: 'See upcoming rides' })));

function downloadIcs(ride, url) {
  const href = URL.createObjectURL(new Blob([R.toIcs(ride, url)], { type: 'text/calendar;charset=utf-8' }));
  const a = el('a', { href, download: 'punebikers-ride.ics' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function routePanel(ride) {
  if (!ride.stops.length) return null;
  const last = ride.stops.length - 1;
  const role = i => (i === 0 ? 'Meeting point' : i === last ? 'Destination' : 'Halt');
  return el('section', { class: 'panel', 'aria-labelledby': 'route-title' },
    el('h2', { id: 'route-title', text: 'Route' }),
    el('ol', { class: 'route-stops' }, ride.stops.map((s, i) => el('li', {}, el('span', { class: 'route-stop-role', text: role(i) }), el('span', { text: s })))),
    el('iframe', { class: 'ride-map', title: 'Map of ' + ride.stops[last], src: R.mapEmbedUrl(ride.stops[last] + ', India'), loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade' }),
    el('a', { class: 'btn btn-outline btn-sm', href: R.routeUrl(ride.stops), target: '_blank', rel: 'noopener' }, icon('map'), 'Open route in Google Maps', el('span', { class: 'sr-only', text: ' (opens in a new tab)' })));
}

function ridersPanel(ride) {
  return el('section', { class: 'panel', 'aria-labelledby': 'riders-title' },
    el('h2', { id: 'riders-title', text: `Riders (${ride.riders.length})` }),
    ride.riders.length
      ? el('ul', { class: 'rider-names' }, ride.riders.map(r => el('li', {}, el('span', { text: r.name }), r.bike ? el('span', { class: 'rider-bike', text: r.bike }) : null)))
      : el('p', { class: 'panel-note', text: 'Nobody has signed up yet. Be the first.' }));
}

function render(ride) {
  const url = location.origin + location.pathname + '?id=' + encodeURIComponent(ride.id);
  const upcoming = !['over', 'cancelled'].includes(ride.state);
  const calendar = upcoming && ride.when && ride.state !== 'started';
  const heading = ride.state === 'cancelled' ? 'This ride was cancelled' : ride.state === 'over' ? 'This ride has finished' : null;

  show(ride.title, el('div', { class: 'ride-layout' },
    el('aside', { class: 'panel ride-summary', 'aria-label': 'Ride summary' },
      heading ? el('p', { class: 'panel-alert', text: heading }) : stateChip(ride),
      el('p', { class: 'ride-fact' }, icon('clock'), el('span', { text: ride.dateText || 'Date to be announced' })),
      ride.stops.length ? el('p', { class: 'ride-fact' }, icon('pin'), el('span', { text: 'Meet at ' + ride.stops[0] })) : null,
      ride.km ? el('p', { class: 'ride-fact' }, icon('ruler'), el('span', { text: R.formatKm(ride.km) })) : null,
      upcoming ? capacityBar(ride) : null,
      ride.notes ? el('p', { class: 'trip-notes', text: ride.notes }) : null,
      el('div', { class: 'ride-summary-actions' },
        upcoming ? primaryAction(ride) : el('a', { class: 'btn btn-primary btn-sm', href: 'rides.html', text: 'See upcoming rides' }),
        calendar ? el('a', { class: 'btn btn-outline btn-sm', href: R.googleCalendarUrl(ride, url), target: '_blank', rel: 'noopener' }, icon('calendar'), 'Google Calendar', el('span', { class: 'sr-only', text: ' (opens in a new tab)' })) : null,
        calendar ? el('button', { type: 'button', class: 'btn btn-outline btn-sm', onclick: () => downloadIcs(ride, url) }, icon('download'), 'Calendar file') : null,
        upcoming ? el('a', { class: 'btn btn-outline btn-sm', href: R.whatsappUrl(ride, url), target: '_blank', rel: 'noopener' }, icon('whatsapp'), 'Share on WhatsApp', el('span', { class: 'sr-only', text: ' (opens in a new tab)' })) : null)),
    el('div', { class: 'ride-main' }, [routePanel(ride), ridersPanel(ride)].filter(Boolean))));
}

async function load() {
  if (!R.isValidId(id)) { problem('Ride not found', 'This link doesn\'t point to a ride.'); return; }
  try {
    const raw = await fetchRide(id);
    if (raw) render(R.toRide(id, raw));
    else problem('Ride not found', 'This ride may have been removed.');
  } catch (err) {
    console.error('Could not load the ride:', err);
    problem('Couldn\'t load this ride', 'Check your connection and try again.', load);
  }
}

load();
