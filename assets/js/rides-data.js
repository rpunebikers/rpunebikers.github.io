/** Public site — the only module that reads from or writes to Firebase over REST. */

const base = () => (window.PB_FIREBASE && window.PB_FIREBASE.databaseURL) || '';

async function getJson(path) {
  const res = await fetch(`${base()}/${path}.json`, { cache: 'no-store' });
  if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
  return res.json();
}

export const fetchRides = () => getJson('scheduledRides');
export const fetchRide = id => getJson('scheduledRides/' + id);

/** Events are optional: until the database rules allow reading them, the list is simply empty. */
export const fetchEvents = () => getJson('communityEvents').catch(err => {
  if (err.status !== 401 && err.status !== 403) console.error('Could not load events:', err);
  return null;
});

async function send(method, path, body) {
  const res = await fetch(`${base()}/${path}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
}

export const saveRegistration = (updates, token) =>
  send('PATCH', '.json' + (token ? '?auth=' + encodeURIComponent(token) : ''), updates);

export const saveEnquiry = enquiry => send('POST', 'registrations.json', enquiry);
