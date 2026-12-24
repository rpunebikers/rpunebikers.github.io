/**
 * Public site — ride and event rules (no DOM, no network).
 * Unit-tested with `node --test tests/*.test.mjs`. Independent of assets/admin/.
 */

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const IST_OFFSET = 330 * MIN; // ride times are always Pune time, wherever the visitor is
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// ── Dates ─────────────────────────────────────────────────────────────────────

/** Epoch ms for a wall-clock time in Pune, or null when the date doesn't exist. */
function ist(y, mo, d, h = 0, mi = 0) {
  if (h > 23 || mi > 59) return null;
  const utc = new Date(Date.UTC(y, mo, d, h, mi));
  if (utc.getUTCMonth() !== mo || utc.getUTCDate() !== d) return null;
  return utc.getTime() - IST_OFFSET;
}

/** The date parts of an epoch ms, as read in Pune. */
export function istParts(ms) {
  const d = new Date(ms + IST_OFFSET);
  return {
    year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate(),
    hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay(),
  };
}

/**
 * Parses the date strings stored on rides. The app's main format has no year
 * ("Sun 3 Nov, 5:30 AM"), so the weekday picks the year; without a usable weekday
 * the date is taken as this year, or next year if it is over 60 days in the past.
 * Returns { at, hasTime } or null.
 */
export function parseDate(text, now = Date.now()) {
  if (typeof text !== 'string') return null;
  const s = text.trim();
  const done = (at, hasTime) => (at === null ? null : { at, hasTime });
  let m;

  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?$/))) {
    return done(ist(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)), Boolean(m[4]));
  }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return done(ist(+m[3], +m[2] - 1, +m[1]), false);
  if ((m = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})$/))) {
    const month = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
    return month < 0 ? null : done(ist(+m[3], month, +m[2]), false);
  }

  m = s.match(/^(?:([A-Za-z]{3,9}),?\s+)?(\d{1,2})\s+([A-Za-z]{3,9})\.?(?:\s+(\d{4}))?(?:,?\s+(\d{1,2}):(\d{2})\s*([AaPp][Mm])?)?$/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[3].slice(0, 3).toLowerCase());
  if (month < 0) return null;
  let hour = +(m[5] || 0);
  if (m[7]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (m[7].toLowerCase() === 'pm' ? 12 : 0);
  }
  const make = year => ist(year, month, +m[2], hour, +(m[6] || 0));
  const hasTime = Boolean(m[5]);
  if (m[4]) return done(make(+m[4]), hasTime);

  const thisYear = istParts(now).year;
  const weekday = m[1] ? WEEKDAYS.indexOf(m[1].slice(0, 3).toLowerCase()) : -1;
  if (weekday >= 0) {
    const match = [thisYear - 1, thisYear, thisYear + 1].map(make)
      .filter(at => at !== null && istParts(at).weekday === weekday)
      .sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
    if (match !== undefined) return done(match, hasTime);
  }
  const at = make(thisYear);
  return done(at !== null && now - at > 60 * DAY ? make(thisYear + 1) : at, hasTime);
}

const pad = n => String(n).padStart(2, '0');
const cap = s => s[0].toUpperCase() + s.slice(1);

/** "Sun 3 Jan 2027, 5:30 AM" */
export function formatDate({ at, hasTime }) {
  const p = istParts(at);
  const date = `${cap(WEEKDAYS[p.weekday])} ${p.day} ${cap(MONTHS[p.month])} ${p.year}`;
  return hasTime ? `${date}, ${p.hour % 12 || 12}:${pad(p.minute)} ${p.hour < 12 ? 'AM' : 'PM'}` : date;
}

export const monthName = ms => cap(MONTHS[istParts(ms).month]);

/** Over? Timed items stay listed for 12 hours after the start, untimed ones until the day ends. */
const isOver = (when, now) => Boolean(when) && now > when.at + (when.hasTime ? 12 * HOUR : DAY);

// ── Rides ─────────────────────────────────────────────────────────────────────

function straightLineKm(points) {
  const rad = x => x * Math.PI / 180;
  let km = 0;
  for (let i = 1; i < points.length; i++) {
    const [[lat1, lng1], [lat2, lng2]] = [points[i - 1], points[i]];
    const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
    km += 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return Math.round(km);
}

/** Road distance when the app stored one, else a straight-line estimate from the coordinates. */
function rideDistance(r) {
  const stored = Math.round(Number(r.totalDistanceKm || r.distance || 0));
  if (stored > 0) return stored;
  if (!(r.startLat && r.startLng && r.endLat && r.endLng)) return 0;
  const halts = (Array.isArray(r.haltCoords) ? r.haltCoords : [])
    .filter(c => typeof c === 'string') // stored as "lat,lng" by the app
    .map(c => c.split(',').map(parseFloat))
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
  return straightLineKm([[r.startLat, r.startLng], ...halts, [r.endLat, r.endLng]]);
}

/**
 * View model for one ride. `state` is what a visitor can do:
 * open | full | started | planning | cancelled | over
 */
export function toRide(id, raw, now = Date.now()) {
  const r = raw || {};
  const riders = Object.values(r.registrations || {})
    .filter(e => e && e.name)
    .sort((a, b) => (a.registeredAt || 0) - (b.registeredAt || 0))
    .map(e => ({ name: String(e.name), bike: String(e.bike || '') }));
  const max = Number(r.maxRiders) > 0 ? Math.floor(Number(r.maxRiders)) : 0;
  const when = parseDate(r.rideDate, now);
  const status = String(r.status || 'scheduled');
  const live = status === 'active';

  let state = 'open';
  if (status === 'cancelled') state = 'cancelled';
  // A live ride can run for days, but a forgotten one shouldn't stay up for ever.
  else if (status === 'completed' || (live ? when && now > when.at + 14 * DAY : isOver(when, now))) state = 'over';
  else if (live || (when && when.hasTime && now > when.at)) state = 'started';
  else if (status === 'planning') state = 'planning';
  else if (status === 'full' || (max && riders.length >= max)) state = 'full';

  const start = String(r.meetingPoint || '');
  const end = String(r.destination || '');
  return {
    id,
    title: String(r.rideName || 'Untitled ride'),
    emoji: String(r.emoji || ''),
    notes: String(r.notes || ''),
    when,
    dateText: when ? formatDate(when) : String(r.rideDate || ''),
    stops: [start, ...(Array.isArray(r.haltPoints) ? r.haltPoints : []), end]
      .filter(p => typeof p === 'string' && p.trim())
      .filter((p, i, all) => i === 0 || p !== all[i - 1]),
    km: rideDistance(r),
    max,
    riders,
    left: max ? Math.max(0, max - riders.length) : null,
    state,
    keys: Object.keys(r.registrations || {}),
  };
}

const byDate = (a, b) => (a.when ? a.when.at : Infinity) - (b.when ? b.when.at : Infinity) || a.title.localeCompare(b.title);

/** Rides a visitor should see, soonest first. */
export function upcomingRides(data, now = Date.now()) {
  return Object.entries(data || {})
    .filter(([, r]) => r && typeof r === 'object')
    .map(([id, r]) => toRide(id, r, now))
    .filter(r => r.state !== 'cancelled' && r.state !== 'over')
    .sort(byDate);
}

/** "3 left", "Full", "8 riders in" — always the live figure, never the cap. */
export function availability(ride) {
  if (ride.state === 'started') return 'Ride started';
  if (ride.state === 'planning') return 'Coming soon';
  if (ride.state === 'full') return 'Full';
  if (ride.left !== null) return `${ride.left} ${ride.left === 1 ? 'spot' : 'spots'} left`;
  const n = ride.riders.length;
  return n ? `${n} ${n === 1 ? 'rider' : 'riders'} in` : 'Open to all';
}

export const formatKm = km => Number(km).toLocaleString('en-IN') + ' km';

// ── Community events (meetups, workshops) — managed in the dashboard ──────────

export function upcomingEvents(data, now = Date.now()) {
  return Object.entries(data || {})
    .filter(([, e]) => e && typeof e === 'object' && e.title)
    .map(([id, e]) => {
      const when = parseDate(e.date, now);
      return {
        id,
        title: String(e.title),
        type: String(e.type || 'Meetup'),
        place: String(e.place || ''),
        notes: String(e.notes || ''),
        link: /^https:\/\//i.test(e.link || '') ? String(e.link) : '',
        when,
        dateText: when ? formatDate(when) : '',
        cancelled: e.status === 'cancelled',
      };
    })
    .filter(e => e.when && !e.cancelled && !isOver(e.when, now))
    .sort(byDate);
}

/** Rides and events in one date-ordered list: [{ kind, item }]. */
export function agenda(rides, events) {
  return [...rides.map(item => ({ kind: 'ride', item })), ...events.map(item => ({ kind: 'event', item }))]
    .sort((a, b) => byDate(a.item, b.item));
}

// ── Links ─────────────────────────────────────────────────────────────────────

export const rideUrl = id => 'ride.html?id=' + encodeURIComponent(id);
export const registerUrl = ride =>
  'contact.html?subject=ride&ride=' + encodeURIComponent(ride.title) + '&rideId=' + encodeURIComponent(ride.id);
/** No rideId: this opens a normal enquiry to the organisers. */
export const askUrl = ride => 'contact.html?subject=ride&ride=' + encodeURIComponent(ride.title);
export const eventUrl = event => event.link || 'contact.html?subject=event&event=' + encodeURIComponent(event.title);

/** Firebase keys can't contain / and friends, so a valid id never needs escaping. */
export const isValidId = id => /^[A-Za-z0-9_-]+$/.test(id || '');

/** Google Maps route from the meeting point through the halts. */
export function routeUrl(stops) {
  const p = new URLSearchParams({ api: '1', destination: stops[stops.length - 1], travelmode: 'two-wheeler' });
  if (stops.length > 1) p.set('origin', stops[0]);
  if (stops.length > 2) p.set('waypoints', stops.slice(1, -1).join('|'));
  return 'https://www.google.com/maps/dir/?' + p;
}

export const mapEmbedUrl = place => 'https://maps.google.com/maps?output=embed&z=11&q=' + encodeURIComponent(place);

export function whatsappUrl(ride, pageUrl) {
  return 'https://wa.me/?text=' + encodeURIComponent([
    '🏍️ ' + ride.title,
    ride.stops.length ? '📍 ' + ride.stops.join(' → ') : '',
    ride.dateText ? '📅 ' + ride.dateText : '',
    ride.km ? '📏 ' + formatKm(ride.km) : '',
    pageUrl,
  ].filter(Boolean).join('\n'));
}

// ── Calendar ──────────────────────────────────────────────────────────────────

const stampUtc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
const stampDay = ms => { const p = istParts(ms); return `${p.year}${pad(p.month + 1)}${pad(p.day)}`; };

/** Rides have no stored end time: estimate one from the distance, between 4 and 12 hours. */
function span(ride) {
  if (!ride.when.hasTime) return { from: stampDay(ride.when.at), to: stampDay(ride.when.at + DAY), allDay: true };
  const hours = Math.min(12, Math.max(4, Math.round((ride.km || 0) / 30)));
  return { from: stampUtc(ride.when.at), to: stampUtc(ride.when.at + hours * HOUR), allDay: false };
}

const calendarText = (ride, pageUrl) => [
  ride.stops.length ? 'Route: ' + ride.stops.join(' → ') : '',
  ride.notes, 'The end time is an estimate.', pageUrl,
].filter(Boolean).join('\n');

export function googleCalendarUrl(ride, pageUrl) {
  const { from, to } = span(ride);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE', text: ride.title, dates: `${from}/${to}`,
    details: calendarText(ride, pageUrl), location: ride.stops[0] || '',
  });
}

export function toIcs(ride, pageUrl, now = Date.now()) {
  const { from, to, allDay } = span(ride);
  const esc = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\r?\n/g, '\\n');
  // RFC 5545: lines are at most 75 octets; continuation lines start with a space.
  const fold = line => {
    const out = [];
    let cur = '', bytes = 0;
    for (const ch of line) {
      const n = new TextEncoder().encode(ch).length;
      if (bytes + n > 74) { out.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += n;
    }
    return [...out, cur].join('\r\n');
  };
  const kind = allDay ? ';VALUE=DATE' : '';
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PuneBikers//Rides//EN', 'BEGIN:VEVENT',
    `UID:${ride.id}@rpunebikers.github.io`, `DTSTAMP:${stampUtc(now)}`,
    `DTSTART${kind}:${from}`, `DTEND${kind}:${to}`,
    `SUMMARY:${esc(ride.title)}`, `LOCATION:${esc(ride.stops[0] || '')}`,
    `DESCRIPTION:${esc(calendarText(ride, pageUrl))}`, `URL:${pageUrl}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

// ── Registration ──────────────────────────────────────────────────────────────

/** Same key the app uses for a rider: Firebase-illegal characters become "_". */
export const riderKey = name => name.replace(/[.#$[\]/]/g, '_').trim();

export function checkRegistration(f) {
  const errors = {};
  if (!f.name) errors.name = 'Enter your name.';
  if (!f.phone) errors.phone = 'Enter your phone number so organisers can reach you.';
  else if (f.phone.replace(/\D/g, '').length < 10) errors.phone = 'Enter the full phone number, with at least 10 digits.';
  if (!f.bike) errors.bike = 'Enter the motorcycle you will ride.';
  if (f.email && !isEmail(f.email)) errors.email = 'Enter a valid email address, or leave it empty.';
  return errors;
}

export function checkEnquiry(f) {
  const errors = {};
  if (!f.name) errors.name = 'Enter your name.';
  if (!f.subject) errors.subject = 'Choose a subject.';
  if (!f.message) errors.message = 'Write a short message.';
  if (f.email && !isEmail(f.email)) errors.email = 'Enter a valid email address, or leave it empty.';
  return errors;
}

const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/** Why this person can't register right now, or '' when they can. */
export function registrationBlock(ride, name) {
  if (!ride || ride.state === 'over') return 'This ride is no longer open for registration.';
  if (ride.state === 'cancelled') return 'This ride has been cancelled.';
  if (ride.state === 'started') return 'This ride has already started.';
  if (ride.state === 'planning') return 'Registration for this ride isn\'t open yet.';
  if (ride.state === 'full') return 'This ride is full.';
  if (name && ride.keys.includes(riderKey(name))) {
    return `“${name}” is already registered for this ride. If that isn't you, add your surname or an initial.`;
  }
  return '';
}

/**
 * One atomic write: name and bike are public, everything else goes to rideContacts,
 * which only organisers can read. Experience and gear travel inside `notes`, because the
 * database rules only allow the fields that already exist.
 */
export function registrationUpdates(rideId, f, { uid = '', now = Date.now() } = {}) {
  const contact = { updatedAt: now, phone: f.phone };
  if (f.email) contact.email = f.email;
  if (f.instagram) contact.instagram = f.instagram;
  const notes = [
    f.message,
    f.experience ? 'Experience: ' + f.experience : '',
    f.gear.length ? 'Gear: ' + f.gear.join('; ') : '',
  ].filter(Boolean).join('\n');
  if (notes) contact.notes = notes;
  if (uid) contact.uid = uid;
  const key = riderKey(f.name);
  return {
    [`scheduledRides/${rideId}/registrations/${key}`]: { name: f.name, bike: f.bike, registeredAt: now },
    [`rideContacts/${rideId}/${key}`]: contact,
  };
}

/** The message organisers get through Reddit modmail. */
export function enquiryText(f) {
  return [
    `Name: ${f.name}`,
    f.email && `Email: ${f.email}`,
    f.phone && `Phone / WhatsApp: ${f.phone}`,
    f.instagram && `Instagram: ${f.instagram}`,
    f.bike && `Motorcycle: ${f.bike}`,
    f.experience && `Riding experience: ${f.experience}`,
    f.gear.length && `\nSafety gear:\n${f.gear.join('\n')}`,
    '\n' + f.message,
  ].filter(Boolean).join('\n');
}
