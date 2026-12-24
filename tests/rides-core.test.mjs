// Run from the repo root: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../assets/js/rides-core.js';

const ist = s => Date.parse(s + '+05:30');
const NOW = ist('2026-12-24T10:00:00');
const at = (text, now = NOW) => { const d = R.parseDate(text, now); return d && d.at; };
const riders = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['Rider ' + i, { name: 'Rider ' + i, bike: 'Bike', registeredAt: i }]));
const ride = (over = {}, now = NOW) => R.toRide('r1', {
  rideName: 'Tamhini', meetingPoint: 'Baner', destination: 'Tamhini Ghat', rideDate: 'Sun 3 Jan, 5:30 AM', status: 'scheduled', ...over,
}, now);

test('reads ride times as Pune time and uses the weekday to pick the year', () => {
  assert.equal(at('Sun 3 Jan, 5:30 AM'), ist('2027-01-03T05:30:00'));
  assert.equal(at('Sun 6 Dec, 5:30 AM'), ist('2026-12-06T05:30:00'));
  assert.equal(at('Sun 13 Sep, 5:30 AM'), ist('2026-09-13T05:30:00')); // over 60 days old, still 2026
  assert.equal(at('3 Jan, 5:30 AM'), ist('2027-01-03T05:30:00'));      // no weekday: next year
});

test('reads the other stored formats and rejects nonsense', () => {
  for (const s of ['2026-12-27', '27/12/2026', 'December 27, 2026', 'Sun, 27 Dec 2026']) assert.equal(at(s), ist('2026-12-27T00:00:00'), s);
  assert.equal(at('2026-12-27T18:30'), ist('2026-12-27T18:30:00'));
  for (const s of ['', 'soon', '31 Feb 2026', '5 Nov, 13:00 PM', null]) assert.equal(R.parseDate(s, NOW), null, String(s));
});

test('availability shows what is left, not the cap', () => {
  assert.equal(R.availability(ride({ maxRiders: 12, registrations: riders(9) })), '3 spots left');
  assert.equal(R.availability(ride({ maxRiders: 12, registrations: riders(11) })), '1 spot left');
  assert.equal(R.availability(ride({ maxRiders: 12, registrations: riders(12) })), 'Full');
  assert.equal(R.availability(ride({ registrations: riders(2) })), '2 riders in');
  assert.equal(R.availability(ride()), 'Open to all');
});

test('hides past, completed and cancelled rides; sorts the rest by date', () => {
  const r = (name, rideDate, status) => ({ rideName: name, rideDate, status });
  const list = R.upcomingRides({
    a: r('later', 'Sun 10 Jan, 5:30 AM'), b: r('soon', 'Sun 27 Dec, 5:30 AM', 'scheduled'),
    c: r('past', 'Sun 6 Dec, 5:30 AM', 'scheduled'), d: r('off', 'Sun 3 Jan, 5:30 AM', 'cancelled'),
    e: r('done', 'Sun 3 Jan, 5:30 AM', 'completed'), f: r('undated', 'TBD'), g: null,
    h: r('today', 'Thu 24 Dec, 5:30 AM', 'scheduled'), i: r('trip', 'Tue 22 Dec, 5:30 AM', 'active'),
  }, NOW);
  assert.deepEqual(list.map(x => [x.title, x.state]), [
    ['trip', 'started'], ['today', 'started'], ['soon', 'open'], ['later', 'open'], ['undated', 'open'],
  ]);
  assert.deepEqual(R.upcomingRides(null), []);
});

test('blocks a registration only for a real reason', () => {
  assert.equal(R.registrationBlock(ride(), 'Asha'), '');
  assert.match(R.registrationBlock(ride({ maxRiders: 2, registrations: riders(2) }), 'Asha'), /full/);
  assert.match(R.registrationBlock(ride({ registrations: { 'A_ Rao': { name: 'A. Rao' } } }), 'A. Rao'), /already registered/);
  assert.match(R.registrationBlock(ride({ status: 'cancelled' })), /cancelled/);
  assert.match(R.registrationBlock(null), /no longer open/);
});

const FORM = { name: 'A. Rao', phone: '98765 43210', bike: 'Duke', email: '', instagram: '', message: '', experience: '', subject: '', gear: [] };

test('registration needs a name, a full phone number and a bike', () => {
  assert.deepEqual(R.checkRegistration(FORM), {});
  assert.deepEqual(Object.keys(R.checkRegistration({ ...FORM, name: '', phone: '123', bike: '', email: 'x' })), ['name', 'phone', 'bike', 'email']);
});

test('only name and bike are public; gear and experience reach organisers through notes', () => {
  const u = R.registrationUpdates('r1', { ...FORM, message: 'Hi', experience: 'Veteran', gear: ['Helmet: Full Face (X)', 'Boots: Riding Boots'] }, { uid: 'u1', now: 5 });
  assert.deepEqual(u, {
    'scheduledRides/r1/registrations/A_ Rao': { name: 'A. Rao', bike: 'Duke', registeredAt: 5 },
    'rideContacts/r1/A_ Rao': { updatedAt: 5, phone: '98765 43210', uid: 'u1', notes: 'Hi\nExperience: Veteran\nGear: Helmet: Full Face (X); Boots: Riding Boots' },
  });
});

test('distances use the Indian number format', () => assert.equal(R.formatKm(3200), '3,200 km'));

test('events: upcoming only, https links only, merged with rides by date', () => {
  const events = R.upcomingEvents({
    a: { title: 'Meetup', date: '2026-12-30T19:00', link: 'javascript:alert(1)' },
    b: { title: 'Old', date: '2026-11-01T19:00' }, c: { title: 'Off', date: '2026-12-30T19:00', status: 'cancelled' },
  }, NOW);
  assert.deepEqual(events.map(e => [e.title, e.link]), [['Meetup', '']]);
  assert.deepEqual(R.agenda([ride()], events).map(x => x.kind), ['event', 'ride']);
});

test('calendar file: UTC times, escaped text, folded lines', () => {
  const ics = R.toIcs(ride({ rideName: 'Rain, wind; fun', totalDistanceKm: 180, notes: 'x'.repeat(200) }), 'https://e.com/ride.html?id=r1', NOW);
  assert.match(ics, /DTSTART:20270103T000000Z\r\nDTEND:20270103T060000Z/);
  assert.match(ics, /SUMMARY:Rain\\, wind\\; fun/);
  assert.ok(ics.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75));
  assert.match(R.toIcs(ride({ rideDate: '2026-12-31' }), 'u', NOW), /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
});

test('route link keeps the meeting point, halts and destination', () => {
  const u = new URL(R.routeUrl(['Baner', 'Mulshi', 'Tamhini']));
  assert.deepEqual([u.searchParams.get('origin'), u.searchParams.get('waypoints'), u.searchParams.get('destination')], ['Baner', 'Mulshi', 'Tamhini']);
});
