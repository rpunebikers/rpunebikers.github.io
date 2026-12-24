/**
 * Public site — the two-step contact form.
 *   ?rideId=…  registers for that ride (saved straight to Firebase, no Reddit)
 *   otherwise  opens Reddit modmail with the message filled in, and keeps a copy for organisers
 */
import * as R from './rides-core.js';
import { fetchRide, saveRegistration, saveEnquiry } from './rides-data.js';
import { el } from './rides-ui.js';

const form = document.getElementById('contact-form');
const params = new URLSearchParams(location.search);
const rideId = R.isValidId(params.get('rideId')) ? params.get('rideId') : '';
const $ = id => document.getElementById(id);
const steps = [$('step-1'), $('step-2')];
const status = $('form-status');
const banner = $('ride-banner');
const submitBtn = $('submit-btn');
const submitLabel = rideId ? 'Register for this ride' : 'Continue to Reddit';

// ── Set-up for the chosen mode ──

function setBanner(...content) {
  banner.replaceChildren(...content);
  banner.hidden = false;
}

function setUpRide() {
  $('form-title').textContent = 'Register for a Ride';
  $('form-intro').textContent = 'Your name and bike appear on the public rider list. Only organisers can see everything else.';
  $('subject-group').remove();
  // The message is optional here, so it moves to the optional step.
  const message = $('message-group');
  message.querySelector('label').textContent = 'Notes for the organisers';
  message.querySelector('textarea').required = false;
  message.querySelector('textarea').placeholder = 'Joining from a different point? Riding with a pillion?';
  $('step-2-fields').append(message);
  for (const id of ['phone', 'bike']) {
    $(id).required = true;
    form.querySelector(`label[for="${id}"]`).append(el('span', { 'aria-hidden': 'true', text: ' *' }));
  }
  $('submit-note').textContent = 'Saved directly with the organisers. No Reddit account needed.';
  setBanner('Loading ride…');
  fetchRide(rideId).then(raw => {
    const ride = raw && R.toRide(rideId, raw);
    const block = R.registrationBlock(ride);
    if (block) closeForm(block, ride);
    else setBanner(el('strong', { text: ride.title }), el('span', { text: [ride.dateText, R.availability(ride)].filter(Boolean).join(' · ') }));
  }).catch(err => {
    // Registering checks the ride again, so a failed preview isn't fatal.
    console.error('Could not load the ride:', err);
    banner.hidden = true;
  });
}

function setUpEnquiry() {
  const wanted = params.get('subject');
  if ([...$('subject').options].some(o => o.value === wanted && !o.disabled)) $('subject').value = wanted;
  const about = params.get('ride') || params.get('event');
  if (!about) return;
  setBanner(el('span', { text: 'About:' }), el('strong', { text: about }));
  $('message').value = params.get('ride') ? `Is there a spot on ${about}?\n\n` : `I'd like to know more about ${about}.\n\n`;
}

function closeForm(reason, ride) {
  banner.hidden = true;
  form.replaceWith(el('div', { class: 'list-message' },
    el('p', { class: 'list-message-title', text: reason }),
    ride && ride.state === 'full' ? el('a', { class: 'btn btn-primary btn-sm', href: R.askUrl(ride), text: 'Ask about a spot' }) : null,
    el('a', { class: 'btn btn-outline btn-sm', href: 'rides.html', text: 'See upcoming rides' })));
}

// ── Steps ──

function goTo(index, focus = true) {
  steps.forEach((s, i) => { s.hidden = i !== index; });
  $('step-count').textContent = `Step ${index + 1} of 2`;
  $('step-name').textContent = index ? 'Riding and gear (optional)' : 'Your details';
  $('step-bar').style.transform = `scaleX(${(index + 1) / 2})`;
  if (focus) $('step-heading').focus();
}

// ── Values and errors ──

const value = id => ($(id) ? $(id).value.trim() : '');
const chosen = id => { const s = $(id); return s && s.value ? s.options[s.selectedIndex].text : ''; };

function values() {
  const gear = [['Helmet', 'helmet'], ['Jacket', 'jacket'], ['Pants', 'pants'], ['Boots', 'boots'], ['Gloves', 'gloves']]
    .filter(([, id]) => chosen(id))
    .map(([label, id]) => {
      const model = $(id + '-model').disabled ? '' : value(id + '-model');
      return `${label}: ${chosen(id)}${model ? ` (${model})` : ''}`;
    });
  return {
    name: value('name'), email: value('email'), phone: value('phone'), instagram: value('instagram'),
    bike: value('bike'), message: value('message'), experience: chosen('experience'), subject: chosen('subject'), gear,
  };
}

function setError(id, text) {
  const field = $(id);
  const error = $(id + '-error');
  if (!field || !error) return;
  error.textContent = text;
  if (text) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

const FIELDS = ['name', 'phone', 'email', 'subject', 'bike', 'message'];

/** Shows every problem at once and moves to the first one. Returns true when there are none. */
function validate() {
  const errors = rideId ? R.checkRegistration(values()) : R.checkEnquiry(values());
  FIELDS.forEach(id => setError(id, errors[id] || ''));
  const first = FIELDS.find(id => errors[id]);
  if (!first) return true;
  goTo(steps[1].contains($(first)) ? 1 : 0, false);
  $(first).focus();
  return false;
}

function setStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('is-error', isError);
}

function busy(on) {
  submitBtn.disabled = on;
  submitBtn.textContent = on ? 'Saving…' : submitLabel;
}

// ── Submit ──

/** Signing in is optional, so a slow or blocked sign-in script never holds up a registration. */
function session() {
  const timeout = new Promise(resolve => setTimeout(resolve, 4000, null));
  return Promise.race([window.PBUser ? window.PBUser.session().catch(() => null) : null, timeout]);
}

async function register(f) {
  busy(true);
  setStatus('');
  try {
    const raw = await fetchRide(rideId);
    const ride = raw && R.toRide(rideId, raw);
    const block = R.registrationBlock(ride, f.name);
    if (block) {
      if (R.registrationBlock(ride)) { closeForm(block, ride); return; }
      setError('name', block);
      goTo(0, false);
      $('name').focus();
      return;
    }
    const user = await session();
    await saveRegistration(R.registrationUpdates(rideId, f, { uid: user ? user.uid : '' }), user ? user.token : '');
    banner.hidden = true;
    const done = el('div', { class: 'list-message', tabindex: '-1' },
      el('p', { class: 'list-message-title', text: 'You\'re registered' }),
      el('p', { text: `${ride.title}${ride.dateText ? ', ' + ride.dateText : ''}.` }),
      el('a', { class: 'btn btn-primary btn-sm', href: R.rideUrl(rideId), text: 'Ride details and calendar' }));
    form.replaceWith(done);
    done.focus();
  } catch (err) {
    console.error('Ride registration failed:', err);
    setStatus(err.status === 401 || err.status === 403
      ? 'The registration wasn\'t accepted. You may already be registered under this name. If not, message the organisers on Instagram.'
      : 'Couldn\'t save your registration. Check your connection and try again.', true);
  } finally {
    busy(false);
  }
}

function enquire(f) {
  const url = 'https://www.reddit.com/message/compose/?to=/r/PuneBikers'
    + '&subject=' + encodeURIComponent(`[${f.subject}] — ${f.name}`)
    + '&message=' + encodeURIComponent(R.enquiryText(f));
  window.open(url, '_blank', 'noopener,noreferrer');
  saveEnquiry({
    name: f.name, email: f.email, phone: f.phone, bike: f.bike, experience: f.experience,
    subject: f.subject, ride: params.get('ride') || '', gear: f.gear,
    notes: f.instagram ? `${f.message}\nInstagram: ${f.instagram}` : f.message,
    registeredAt: Date.now(),
  }).catch(err => console.error('Could not keep a copy of the enquiry:', err));
  status.classList.remove('is-error');
  status.replaceChildren('Almost done: press Send on Reddit to deliver your message. ',
    el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: 'Open Reddit again' }));
}

// ── Google sign-in (user-auth.js): prefill, and say whether the sign-up will be linked ──

function showUser(user) {
  if (user) {
    if (!value('name') && user.displayName) $('name').value = user.displayName;
    if (!value('email') && user.email) $('email').value = user.email;
  }
  const hint = $('account-hint');
  if (!rideId || !hint) return;
  hint.hidden = false;
  if (user) hint.textContent = `Signed in as ${user.email || user.displayName}. This registration will be linked to your account.`;
  else hint.replaceChildren('Optional: ', el('button', { type: 'button', onclick: () => window.PBUser.signIn(), text: 'sign in with Google' }), ' to link this registration to your account.');
}

if (form) {
  if (rideId) setUpRide();
  else setUpEnquiry();
  submitBtn.textContent = submitLabel;
  goTo(0, false);

  $('next-btn').addEventListener('click', () => { if (validate()) goTo(1); });
  $('back-btn').addEventListener('click', () => goTo(0));
  FIELDS.forEach(id => $(id) && $(id).addEventListener('input', () => setError(id, '')));
  form.querySelectorAll('.gear-item select').forEach(s => s.addEventListener('change', () => {
    $(s.id + '-model').disabled = !s.value || s.value === 'none';
  }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (submitBtn.disabled || !validate()) return;
    // Enter on step 1 continues, like the button there.
    if (steps[1].hidden) { goTo(1); return; }
    if (rideId) register(values());
    else enquire(values());
  });
  document.addEventListener('pb:user', e => { if (form.isConnected) showUser(e.detail); });
}
