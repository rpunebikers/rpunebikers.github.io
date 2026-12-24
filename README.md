# PuneBikers — rpunebikers.github.io

Premium motorcycle touring community website for PuneBikers, Pune's riding brotherhood.

## Pages

- `index.html` — Homepage: hero, featured rides, next events and rides (live)
- `rides.html` — Hub with three tabs: Our Story, Routes, Rides (live upcoming rides + filterable archive). `about.html` and `routes.html` only redirect here
- `ride.html?id=…` — One ride: details, live availability, route map, rider list, add to calendar, share on WhatsApp
- `events.html` — Meetups and workshops added in the dashboard, plus upcoming rides
- `gallery.html` — Photo gallery with category filter and lightbox
- `members.html` — Core team
- `contact.html` — Contact details and the two-step form (ride registration with `?rideId=…`, otherwise an enquiry)
- `admin.html` — Organiser dashboard, independent of the public pages
- `privacy.html` — Privacy Policy (covers this website and the Android app)
- `terms.html` — Terms of Service (covers this website and the Android app)

## Tech Stack

- HTML5, CSS3, Vanilla JavaScript
- Google Fonts: Bebas Neue + Inter
- GitHub Pages hosting

## Design

Dark and light themes (saved choice, then device setting, then dark) · Glassmorphism UI · WCAG 2.2 AA accessible · Mobile-first · Reduced-motion support

## Public site code

- `assets/js/rides-core.js` — pure rules: dates (IST), ride state, availability, calendar files, form checks. Tested by `node --test tests/*.test.mjs`
- `assets/js/rides-data.js` — all public Firebase reads and writes
- `assets/js/rides-ui.js` — ride and event cards; fills any `[data-trips="rides|agenda"]` element
- `assets/js/ride-page.js`, `past-rides.js`, `contact-form.js`, `gallery.js`, `not-found.js` — one per page feature
- `assets/js/app.js` — shared navigation, theme, tabs, search. `theme-init.js` sets the theme before first paint

Past rides, routes, members and gallery items are still written in the HTML.

## Firebase

The site shares the `rpbmodapp-478617` Realtime Database with the [rpbmodapp](https://github.com/pranavpankhawala/rpbmodapp) Android app:

- Home, Rides, Events and `ride.html` read `scheduledRides/` (public read)
- Home and Events read `communityEvents/`, which organisers edit in the dashboard's Events tab. **It needs a rule in `rpbmodapp/database.rules.json`** (public read, organiser write). Without the rule the site shows rides only and the dashboard says what is missing
- The rider limit is checked in the browser just before saving. Rules cannot count children, so two people saving at the same moment can still go one over
- `contact.html?rideId=…` sends one atomic PATCH: `scheduledRides/{rideId}/registrations/{name}` gets only `name`, `bike`, `registeredAt` (public — `rides.html` lists it), and email / phone / Instagram / notes (including gear and riding experience) go to `rideContacts/{rideId}/{name}` (create-only, admins read). The rules reject any other field in the public entry.
- `contact.html` enquiries append to `registrations/` (create-only; admins read)
- `admin.html` — the **organiser dashboard** (stat tiles; ride cards with fill bars, edit / share / cancel / delete; riders drawer with call, WhatsApp, waitlist promotion and CSV export; all-riders table; website enquiries with a handled toggle; community events; organiser list). It is self-contained: `assets/admin/admin.css`, `admin-ui.js` (rendering), `admin-logic.js` (pure rules — `node --test tests/*.test.mjs`) and `admin-data.js` (all Firebase access); it does not load the public site's `style.css` or `app.js`. Organisers **Sign in with Google**. Access is the same `admins/` email list the app uses: a listed, verified Google account claims `adminUids/{uid}` on first sign-in (the rules allow nothing else), and any other account is signed out
- `assets/js/user-auth.js` — optional rider **Sign in with Google** on public pages (navbar button). Signed-in ride registrations prefill name/email, send the ID token, and store the rider's `uid` on their `rideContacts` record so it is linked to their account. Independent of `admin.html`.

Google sign-in needs, in Firebase Console → Authentication: the Google provider enabled, and `rpunebikers.github.io` under **Settings → Authorized domains**. Register a **Web app** (Project settings) and put its `apiKey` / `appId` in `assets/js/firebase-config.js` if the current Android key is restricted to Android apps.

The database security rules live **only** in `rpbmodapp/database.rules.json` and are deployed from that repo (`firebase deploy --only database`). Don't keep a copy here — the last deploy wins, so two copies overwrite each other.

## Checks

- **Every pull request** (`check-pull-request.yml`): runs `tests/`, which also looks for broken links, files and icons, then `checks/check-pages.mjs` opens every page at phone size with sample rides. Firebase is faked.
- **Every merge to `main`** (`check-live-site.yml`): `checks/check-live.mjs` waits until GitHub Pages serves the merged files, then opens the live pages and confirms the ride list loads. It only reads, and having no upcoming rides or events is not a failure. It can also be started by hand from the Actions tab.

To run them locally: `npm install --no-save --no-package-lock playwright-core`, then `node checks/check-pages.mjs`. They use the installed Google Chrome, or the browser at `CHROME_PATH`.

## Legal

`privacy.html` and `terms.html` are the canonical policy URLs for both the website and the app (Play Console, OAuth consent screen and the app's login screen all link here). When you change either document, update its "Last updated" date and bump `LegalLinks.VERSION` in the app so signed-in riders are asked to accept the new version.
