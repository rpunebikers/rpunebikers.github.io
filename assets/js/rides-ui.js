/** Public site — ride and event cards, used by Home, Rides and Events. */
import * as R from './rides-core.js';
import { fetchRides, fetchEvents } from './rides-data.js';

const EMOJI_ICON = {
  '🏍️': 'motorbike', '🌿': 'leaf', '🌄': 'mountain', '🏞️': 'mountain', '🌊': 'beach', '🏔️': 'mountain',
  '🏕️': 'tent', '🏰': 'fortress', '🕌': 'monument', '🌴': 'beach', '🏜️': 'cactus', '💧': 'droplet',
  '🦅': 'feather', '💨': 'wind', '🌙': 'moon',
};
export const rideIcon = ride => EMOJI_ICON[ride.emoji] || 'motorbike';

/** el('a', { class: 'x', href: '…', text: 'hi' }, child, …) — never parses HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', 'assets/images/icons.svg#tabler-' + name);
  svg.append(use);
  return svg;
}

const CHIP = { open: 'is-open', full: 'is-full', started: 'is-live', planning: 'is-soon' };
export const stateChip = ride => el('span', { class: 'chip ' + (CHIP[ride.state] || ''), text: R.availability(ride) });

export function capacityBar(ride) {
  if (!ride.max) return null;
  const taken = Math.min(ride.riders.length, ride.max);
  const bar = el('span', { class: 'capacity-fill' });
  bar.style.transform = `scaleX(${taken / ride.max})`;
  return el('div', { class: 'capacity' + (ride.state === 'full' ? ' is-full' : '') },
    el('p', { class: 'capacity-label', text: `${ride.riders.length} of ${ride.max} riders` }),
    el('span', { class: 'capacity-track', 'aria-hidden': 'true' }, bar));
}

/** Register when it's open, otherwise the most useful thing the visitor can still do. */
export function primaryAction(ride) {
  if (ride.state === 'open') return el('a', { class: 'btn btn-primary btn-sm', href: R.registerUrl(ride), 'aria-label': 'Register for ' + ride.title, text: 'Register' });
  if (ride.state === 'full') return el('a', { class: 'btn btn-outline btn-sm', href: R.askUrl(ride), 'aria-label': 'Ask organisers about a spot on ' + ride.title, text: 'Ask about a spot' });
  return null;
}

function dateTile(when) {
  if (!when) return null;
  return el('span', { class: 'date-tile', 'aria-hidden': 'true' },
    el('span', { class: 'date-tile-day', text: String(R.istParts(when.at).day) }),
    el('span', { class: 'date-tile-month', text: R.monthName(when.at) }));
}

function rideCard(ride) {
  return el('article', { class: 'trip-card' },
    el('header', { class: 'trip-head' },
      dateTile(ride.when) || el('span', { class: 'date-tile' }, icon(rideIcon(ride))),
      el('div', { class: 'trip-heading' },
        el('h3', {}, el('a', { href: R.rideUrl(ride.id), text: ride.title })),
        el('p', { class: 'trip-when', text: ride.dateText || 'Date to be announced' })),
      stateChip(ride)),
    ride.stops.length ? el('p', { class: 'trip-line' }, icon('pin'), el('span', { text: [ride.stops[0], ride.stops[ride.stops.length - 1]].filter((s, i, a) => i === 0 || s !== a[0]).join(' → ') })) : null,
    ride.km ? el('p', { class: 'trip-line' }, icon('ruler'), el('span', { text: R.formatKm(ride.km) })) : null,
    capacityBar(ride),
    el('div', { class: 'trip-actions' },
      primaryAction(ride),
      el('a', { class: 'btn btn-outline btn-sm', href: R.rideUrl(ride.id), 'aria-label': 'Details of ' + ride.title, text: 'Details' })));
}

function eventCard(event) {
  const external = Boolean(event.link);
  return el('article', { class: 'trip-card' },
    el('header', { class: 'trip-head' },
      dateTile(event.when),
      el('div', { class: 'trip-heading' },
        el('h3', { text: event.title }),
        el('p', { class: 'trip-when', text: event.dateText })),
      el('span', { class: 'chip is-soon', text: event.type })),
    event.place ? el('p', { class: 'trip-line' }, icon('pin'), el('span', { text: event.place })) : null,
    event.notes ? el('p', { class: 'trip-notes', text: event.notes }) : null,
    el('div', { class: 'trip-actions' },
      el('a', { class: 'btn btn-outline btn-sm', href: R.eventUrl(event), target: external ? '_blank' : null, rel: external ? 'noopener' : null,
        'aria-label': (external ? 'More about ' : 'Ask about ') + event.title + (external ? ' (opens in a new tab)' : ''),
        text: external ? 'More info' : 'Ask about this' })));
}

const message = (title, text, retry) => el('div', { class: 'list-message' },
  el('p', { class: 'list-message-title', text: title }),
  el('p', { text }),
  retry ? el('button', { type: 'button', class: 'btn btn-outline btn-sm', onclick: retry, text: 'Try again' }) : null);

/** <div data-trips="rides|agenda" data-limit="3"> */
async function fill(box) {
  const withEvents = box.dataset.trips === 'agenda';
  const limit = Number(box.dataset.limit) || Infinity;
  box.setAttribute('aria-busy', 'true');
  try {
    const [rides, events] = await Promise.all([fetchRides(), withEvents ? fetchEvents() : null]);
    const list = R.agenda(R.upcomingRides(rides), R.upcomingEvents(events)).slice(0, limit);
    box.replaceChildren(...(list.length
      ? list.map(({ kind, item }) => (kind === 'ride' ? rideCard(item) : eventCard(item)))
      : [message('Nothing scheduled right now', 'New rides appear here as soon as organisers post them. Follow @r.pune.bikers on Instagram for a heads-up.')]));
  } catch (err) {
    console.error('Could not load upcoming rides:', err);
    box.replaceChildren(message('Couldn\'t load upcoming rides', 'Check your connection and try again.', () => fill(box)));
  } finally {
    box.setAttribute('aria-busy', 'false');
  }
}

document.querySelectorAll('[data-trips]').forEach(fill);
