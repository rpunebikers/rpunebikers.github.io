/* PuneBikers — app.js */

(() => {
  'use strict';

  // ── HTML-escaping for any dynamic text going into innerHTML ──
  const escapeHtml = (str) => String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  // ── Tabler Icons sprite (assets/images/icons.svg) ──
  const icon = (name) =>
    '<svg class="icon" aria-hidden="true"><use href="assets/images/icons.svg#tabler-' + name + '"></use></svg>';

  // ride.emoji (assets/data/rides.json) → sprite icon key, so the data file
  // doesn't need to change when the icon set changes.
  const RIDE_EMOJI_ICON = {
    '🏍️': 'motorbike', '🌿': 'leaf', '🌄': 'mountain', '🏞️': 'mountain',
    '🌊': 'beach', '🏔️': 'mountain', '🏕️': 'tent', '🏰': 'fortress',
    '🕌': 'monument', '🌴': 'beach', '🏜️': 'cactus', '💧': 'droplet',
    '🦅': 'feather', '💨': 'wind', '🌙': 'moon',
  };
  const rideIcon = (emoji) => icon(RIDE_EMOJI_ICON[emoji] || 'motorbike');

  // ── Shared ride-card flip scaffolding. Moves the card's existing children
  // into a ".ride-card-front" pane and hands the caller an empty back pane
  // to fill in (map preview, rider list, ...); wires up the flip-on-click. ──
  const initFlipCard = (card, { backClass, pinHeight, buildBack, onFlip }) => {
    const naturalHeight = pinHeight ? card.offsetHeight : 0;
    card.classList.add('flip-enabled');
    const inner = document.createElement('div');
    inner.className = 'ride-card-inner';
    const front = document.createElement('div');
    front.className = 'ride-card-front';
    while (card.firstChild) front.appendChild(card.firstChild);

    const back = document.createElement('div');
    back.className = backClass;
    buildBack(back, front);

    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);
    if (pinHeight && naturalHeight > 0) card.style.height = naturalHeight + 'px';

    card.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      const flipping = !card.classList.contains('flipped');
      if (onFlip) onFlip(flipping, front, back);
      card.classList.toggle('flipped');
    });
  };

  // ── Navbar scroll effect ──
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    const onScroll = () => {
      navbar.classList.toggle('scrolled', window.scrollY > 30);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ── Mobile nav toggle ──
  const toggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');
  if (toggle && navLinks) {
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      navLinks.classList.toggle('open', !expanded);
      document.body.style.overflow = expanded ? '' : 'hidden';
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', 'false');
        navLinks.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  // ── Active nav link (hash-aware, updates on tab switch) ──
  const updateNavActive = () => {
    const path = window.location.pathname;
    const hash = window.location.hash; // '' or '#about' etc.
    document.querySelectorAll('.nav-links a').forEach(link => {
      const href = link.getAttribute('href');
      const hashIdx = href.indexOf('#');
      const hrefPath = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
      const hrefHash = hashIdx >= 0 ? href.slice(hashIdx) : null;

      const pathOk = path === hrefPath || path.endsWith('/' + hrefPath);
      // links with a hash only match when hash matches;
      // links without a hash only match when there's no current hash
      const hashOk = hrefHash !== null ? hash === hrefHash : hash === '';

      const active = pathOk && hashOk;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };
  updateNavActive();

  // ── Intersection Observer — fade-up animations ──
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.fade-up').forEach(el => io.observe(el));
  } else {
    document.querySelectorAll('.fade-up').forEach(el => el.classList.add('visible'));
  }

  // ── Digital odometer ──
  const buildOdometer = el => {
    const raw = String(el.dataset.count);
    const target = parseFloat(raw);
    const suffix = el.dataset.suffix || '';
    if (isNaN(target)) return;

    const wrap = document.createElement('span');
    wrap.className = 'odo-wrap';

    const reels = [];
    raw.split('').forEach(ch => {
      if (ch === '.') {
        const dot = document.createElement('span');
        dot.textContent = '.';
        dot.style.cssText = 'display:inline-block;line-height:1;margin:0 0.05em;';
        wrap.appendChild(dot);
        return;
      }
      const slot = document.createElement('span');
      slot.className = 'odo-digit';
      const reel = document.createElement('span');
      reel.className = 'odo-reel';
      for (let n = 0; n <= 9; n++) {
        const s = document.createElement('span');
        s.textContent = n;
        reel.appendChild(s);
      }
      slot.appendChild(reel);
      wrap.appendChild(slot);
      reels.push({ reel, d: parseInt(ch, 10), delay: reels.length * 0.07 });
    });

    if (suffix) {
      const s = document.createElement('span');
      s.textContent = suffix;
      wrap.appendChild(s);
    }

    el.textContent = '';
    el.appendChild(wrap);
    el.style.visibility = 'visible';

    requestAnimationFrame(() => requestAnimationFrame(() => {
      reels.forEach(({ reel, d, delay }) => {
        reel.style.transitionDelay = delay + 's';
        reel.style.transform = 'translateY(-' + d + 'em)';
      });
    }));
  };

  const counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    if ('IntersectionObserver' in window) {
      const counterIO = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          buildOdometer(entry.target);
          counterIO.unobserve(entry.target);
        });
      }, { threshold: 0.5 });
      counters.forEach(el => counterIO.observe(el));
    } else {
      counters.forEach(buildOdometer);
    }
  }

  // ── Filter buttons (rides page) — year + distance ──
  const yearBtns = document.querySelectorAll('.filter-btn[data-filter]');
  const distBtns = document.querySelectorAll('.filter-btn[data-dist]');
  if (yearBtns.length) {
    let activeYear = 'all';
    let activeDist = 'all';

    const parseKm = card => {
      if (card.dataset.km) return parseInt(card.dataset.km, 10) || 0;
      const txt = card.querySelector('.ride-card-meta')?.textContent || '';
      const m = txt.match(/([\d,]+)\s*km/i);
      return m ? parseInt(m[1].replace(/,/g, ''), 10) : 0;
    };
    const distOk = (km, f) => {
      if (f === 'all') return true;
      if (f === 'short') return km > 0 && km < 200;
      if (f === 'mid')   return km >= 200 && km < 300;
      if (f === 'long')  return km >= 300;
      return true;
    };
    const applyFilters = () => {
      document.querySelectorAll('.ride-card').forEach(card => {
        const yearMatch = activeYear === 'all' || card.dataset.type === activeYear;
        const distMatch = distOk(parseKm(card), activeDist);
        card.style.display = yearMatch && distMatch ? '' : 'none';
      });
    };

    yearBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        yearBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        activeYear = btn.dataset.filter;
        applyFilters();
      });
    });
    distBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        distBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        activeDist = btn.dataset.dist;
        applyFilters();
      });
    });
  }

  // ── Theme toggle ──
  const themeToggle = document.getElementById('theme-toggle');
  const applyTheme = theme => {
    if (theme === 'light') {
      document.documentElement.dataset.theme = 'light';
    } else {
      delete document.documentElement.dataset.theme;
    }
    if (themeToggle) themeToggle.innerHTML = theme === 'light' ? icon('sun') : icon('moon');
  };
  applyTheme(localStorage.getItem('pb-theme') || 'dark');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      localStorage.setItem('pb-theme', next);
      applyTheme(next);
    });
  }

  // ── Gallery lightbox (basic) ──
  document.querySelectorAll('.gallery-item').forEach(item => {
    item.setAttribute('tabindex', '0');
    item.setAttribute('role', 'button');
    item.setAttribute('aria-label', item.querySelector('.gallery-overlay span')?.textContent || 'View photo');

    const open = () => {
      const label = item.querySelector('.gallery-overlay span')?.textContent || '';
      const overlay = document.createElement('div');
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', label);
      overlay.style.cssText = `
        position:fixed;inset:0;z-index:9000;
        background:rgba(0,0,0,0.92);
        display:flex;align-items:center;justify-content:center;
        padding:2rem;cursor:zoom-out;
      `;
      const img = item.querySelector('img');
      if (img) {
        const fullImg = document.createElement('img');
        fullImg.src = img.src;
        fullImg.alt = img.alt;
        fullImg.style.cssText = 'max-width:100%;max-height:90vh;border-radius:8px;object-fit:contain;';
        overlay.appendChild(fullImg);
      } else {
        const msg = document.createElement('p');
        msg.style.cssText = 'color:#fff;font-size:1.2rem;text-align:center;';
        msg.textContent = label || 'Gallery image';
        overlay.appendChild(msg);
      }
      const closeBtn = document.createElement('button');
      closeBtn.innerHTML = icon('x');
      closeBtn.setAttribute('aria-label', 'Close');
      closeBtn.style.cssText = `
        position:absolute;top:1.5rem;right:1.5rem;
        background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.2);
        color:#fff;font-size:1.25rem;width:44px;height:44px;border-radius:50%;
        cursor:pointer;display:flex;align-items:center;justify-content:center;
      `;
      overlay.appendChild(closeBtn);
      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';
      closeBtn.focus();

      const close = () => {
        overlay.remove();
        document.body.style.overflow = '';
        item.focus();
      };
      closeBtn.addEventListener('click', close);
      overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
      document.addEventListener('keydown', function esc(e) {
        if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
      });
    };

    item.addEventListener('click', open);
    item.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });

  // ── Contact form → Reddit modmail ──
  const form = document.querySelector('.contact-form');
  if (form) {
    const urlParams = new URLSearchParams(location.search);
    // Pre-fill subject from URL param (?subject=ride etc.)
    const subjectParam = urlParams.get('subject');
    if (subjectParam) {
      const sel = form.querySelector('#subject');
      if (sel) {
        const match = Array.from(sel.options).find(o => o.value === subjectParam);
        if (match) sel.value = match.value;
      }
    }
    // Gear brand/model inputs: enabled only when a gear option (other than "None") is picked
    const syncGearModels = () => {
      form.querySelectorAll('.gear-item select').forEach(gearSel => {
        const modelInput = form.querySelector(`#${gearSel.id}-model`);
        if (modelInput) modelInput.disabled = !gearSel.value || gearSel.value === 'none';
      });
    };
    form.querySelectorAll('.gear-item select').forEach(gearSel => gearSel.addEventListener('change', syncGearModels));
    form.addEventListener('reset', () => setTimeout(syncGearModels));
    syncGearModels();

    // Pre-fill ride name when coming from a ride registration button
    const rideParam   = urlParams.get('ride');
    const rideIdParam0 = urlParams.get('rideId');
    if (rideParam) {
      const banner = document.getElementById('ride-banner');
      if (banner) {
        banner.style.display = 'flex';
        banner.innerHTML = '<span>' + icon('motorbike') + '</span><span>Registering for: <strong>' + escapeHtml(rideParam) + '</strong></span>';
      }
      const msgField = form.querySelector('#message');
      if (msgField && !msgField.value) {
        msgField.value = 'I\'d like to register for: ' + rideParam + '\n\n';
        msgField.setSelectionRange(msgField.value.length, msgField.value.length);
      }
    }
    // Switch button label and hint for ride registrations (no Reddit needed)
    if (rideIdParam0) {
      const submitBtn  = document.getElementById('contact-submit-btn');
      const submitNote = document.getElementById('contact-submit-note');
      if (submitBtn)  submitBtn.textContent  = 'Register for Ride';
      if (submitNote) submitNote.textContent = 'Your details are saved directly — no Reddit account needed.';
    }

    // Optional Google sign-in (assets/js/user-auth.js): prefill, and say whether the
    // registration will be linked to the rider's account.
    const accountHint = document.getElementById('account-hint');
    document.addEventListener('pb:user', ev => {
      const user = ev.detail;
      if (user) {
        const nameField = form.querySelector('#name');
        const mailField = form.querySelector('#email');
        if (nameField && !nameField.value && user.displayName) nameField.value = user.displayName;
        if (mailField && !mailField.value && user.email) mailField.value = user.email;
      }
      if (!accountHint || !rideIdParam0) return;
      accountHint.hidden = false;
      if (user) {
        accountHint.textContent = 'Signed in as ' + (user.email || user.displayName) +
          ' — this registration will be linked to your account.';
      } else {
        accountHint.innerHTML = 'Optional: <button type="button">sign in with Google</button> to link this registration to your account.';
        accountHint.querySelector('button').addEventListener('click', () => window.PBUser && window.PBUser.signIn());
      }
    });

    form.addEventListener('submit', e => {
      e.preventDefault();

      // Required-field validation
      const required = form.querySelectorAll('[required]');
      let valid = true;
      required.forEach(field => {
        field.style.borderColor = '';
        if (!field.value.trim()) {
          field.style.borderColor = '#e8520a';
          valid = false;
        }
      });
      // Email format validation
      const emailField = form.querySelector('#email');
      if (emailField && emailField.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailField.value.trim())) {
        emailField.style.borderColor = '#e8520a';
        valid = false;
      }
      if (!valid) return;

      const val = id => form.querySelector(`#${id}`)?.value.trim() || '';
      const sel = id => { const el = form.querySelector(`#${id}`); return el?.options[el.selectedIndex]?.value ? el.options[el.selectedIndex].text : ''; };

      const name       = val('name');
      const email      = val('email');
      const phone      = val('phone');
      const instagram  = val('instagram');
      const subjectTxt = sel('subject') || 'General Enquiry';
      const bike       = val('bike');
      const experience = sel('experience');
      const helmet     = sel('helmet');
      const jacket     = sel('jacket');
      const pants      = sel('pants');
      const boots      = sel('boots');
      const gloves     = sel('gloves');
      const message    = val('message');

      const gear = (label, choice, id) => {
        if (!choice) return null;
        const model = form.querySelector(`#${id}-model`)?.disabled ? '' : val(`${id}-model`);
        return model ? `${label}: ${choice} (${model})` : `${label}: ${choice}`;
      };
      const gearLines = [
        gear('Helmet', helmet, 'helmet'),
        gear('Jacket', jacket, 'jacket'),
        gear('Pants',  pants,  'pants'),
        gear('Boots',  boots,  'boots'),
        gear('Gloves', gloves, 'gloves'),
      ].filter(Boolean);

      const body = [
        name       ? `Name: ${name}`                        : null,
        email      ? `Email: ${email}`                      : null,
        phone      ? `Phone / WhatsApp: ${phone}`           : null,
        bike       ? `Motorcycle: ${bike}`                  : null,
        experience ? `Riding Experience: ${experience}`     : null,
        gearLines.length ? `\nSafety Gear:\n${gearLines.join('\n')}` : null,
        '',
        message,
      ].filter(l => l !== null).join('\n');

      const _params = new URLSearchParams(location.search);
      const rideParam = _params.get('ride') || '';
      const rideIdParam = _params.get('rideId') || '';

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.style.background = '#22c55e';

      const resetBtn = (label) => {
        btn.textContent = label;
        btn.disabled = false;
        btn.style.background = '';
      };

      if (rideIdParam) {
        // Ride registration — save directly to Firebase, no Reddit
        const _fbConf = window.PB_FIREBASE;
        if (_fbConf && _fbConf.databaseURL && !_fbConf.databaseURL.includes('YOUR-PROJECT') && /^[A-Za-z0-9_-]+$/.test(rideIdParam)) {
          // Key matches mod app's sanitizeKey(name): replace Firebase-illegal chars with _
          const nameKey = name.replace(/\./g, '_').replace(/#/g, '_').replace(/\$/g, '_')
            .replace(/\[/g, '_').replace(/\]/g, '_').replace(/\//g, '_').trim();
          // scheduledRides is public (rides.html lists it), so only name + bike go there.
          // Contact details go to rideContacts, which only organisers can read. One atomic PATCH.
          const now = Date.now();
          const contact = { updatedAt: now };
          if (email) contact.email = email;
          if (phone) contact.phone = phone;
          if (instagram) contact.instagram = instagram;
          if (message) contact.notes = message;
          // Signed in with Google (user-auth.js)? Send the ID token and link the record to the account.
          // Signing in is optional, so a slow or blocked SDK never holds up the registration.
          const noSession = new Promise(resolve => setTimeout(() => resolve(null), 4000));
          Promise.race([window.PBUser ? window.PBUser.session().catch(() => null) : null, noSession])
            .then(sess => {
              if (sess) contact.uid = sess.uid;
              return fetch(_fbConf.databaseURL + '/.json' + (sess ? '?auth=' + encodeURIComponent(sess.token) : ''), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  ['scheduledRides/' + rideIdParam + '/registrations/' + nameKey]: { name, bike, registeredAt: now },
                  ['rideContacts/' + rideIdParam + '/' + nameKey]: contact,
                }),
              });
            })
            .then(res => {
              if (!res.ok) throw new Error('HTTP ' + res.status);
              btn.textContent = 'Registered!';
              setTimeout(() => {
                resetBtn('Register for Ride');
                form.reset();
                required.forEach(f => f.style.borderColor = '');
              }, 3000);
            })
            .catch(err => {
              console.error('Ride registration failed:', err);
              resetBtn('Register for Ride');
              showToast('Could not save your registration — please try again.');
            });
        } else {
          resetBtn('Register for Ride');
          showToast('Registration is temporarily unavailable — please try again later.');
        }
      } else {
        // Group joining / general enquiry — open Reddit modmail
        const subject = `[${subjectTxt}] — ${name}`;
        const redditUrl = 'https://www.reddit.com/message/compose/'
          + '?to=/r/PuneBikers'
          + '&subject=' + encodeURIComponent(subject)
          + '&message=' + encodeURIComponent(body);
        window.open(redditUrl, '_blank', 'noopener,noreferrer');

        const _fbConf = window.PB_FIREBASE;
        if (_fbConf && _fbConf.databaseURL && !_fbConf.databaseURL.includes('YOUR-PROJECT')) {
          fetch(_fbConf.databaseURL + '/registrations.json', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name, email, phone, bike, experience,
              subject: subjectTxt,
              ride: rideParam,
              gear: gearLines,
              notes: message,
              registeredAt: Date.now(),
            }),
          }).catch(err => console.error('Failed to log enquiry to Firebase:', err));
        }

        btn.textContent = 'Opening Reddit…';
        setTimeout(() => {
          resetBtn('Send via Reddit');
          form.reset();
          required.forEach(f => f.style.borderColor = '');
        }, 3000);
      }
    });
  }

  // ══════════════════════════════════════════════════════════
  //  PRANAV-INSPIRED UX LAYER
  //  Injected chrome + interactions. Skipped on admin / 404
  //  (body[data-chrome="off"]). All styling lives in style.css.
  // ══════════════════════════════════════════════════════════
  const chromeEnabled = document.body && document.body.dataset.chrome !== 'off';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Shared toast helper (also reused by copy buttons)
  const showToast = (msg) => {
    let toast = document.querySelector('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.innerHTML = '<span class="toast-ico">' + icon('check') + '</span><span class="toast-text"></span>';
      document.body.appendChild(toast);
    }
    toast.querySelector('.toast-text').textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('show'), 1900);
  };

  // Copy-to-clipboard for any [data-copy] element
  document.querySelectorAll('[data-copy]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const text = el.dataset.copy || el.textContent.trim();
      const done = () => showToast('Copied: ' + text);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {});
      } else {
        const ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (_) {}
        ta.remove();
      }
    });
  });

  if (chromeEnabled) {
    // ── Announcement banner (dismissal persists) ──
    if (localStorage.getItem('pb-banner-dismissed') !== '1') {
      const banner = document.createElement('div');
      banner.className = 'pb-banner';
      banner.setAttribute('role', 'region');
      banner.setAttribute('aria-label', 'Announcement');
      banner.innerHTML =
        '<span class="pb-banner-dot" aria-hidden="true"></span>' +
        '<span>New rides drop regularly — see what’s rolling out next.</span>' +
        '<a href="rides.html#section-upcoming">View rides ↗</a>' +
        '<button class="pb-banner-close" aria-label="Dismiss announcement">×</button>';
      document.body.prepend(banner);
      document.body.classList.add('has-banner');
      banner.querySelector('.pb-banner-close').addEventListener('click', () => {
        localStorage.setItem('pb-banner-dismissed', '1');
        document.body.classList.remove('has-banner');
        banner.remove();
      });
    }

    // ── Scroll-progress bar ──
    const progress = document.createElement('div');
    progress.id = 'scroll-progress';
    document.body.appendChild(progress);
    const updateProgress = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const p = total > 0 ? Math.min(window.scrollY / total, 1) : 0;
      progress.style.transform = 'scaleX(' + p + ')';
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();

    // ── Cursor glow (pointer only, no reduced-motion) ──
    if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
      const glow = document.createElement('div');
      glow.id = 'cursor-glow';
      document.body.appendChild(glow);
      window.addEventListener('pointermove', (e) => {
        glow.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
        glow.style.opacity = '1';
      }, { passive: true });
      window.addEventListener('pointerleave', () => { glow.style.opacity = '0'; });
    }

    // ── Discover in-page sections (shared by dots + palette) ──
    const scrollToEl = (el) => {
      if (!el) return;
      const bannerH = document.body.classList.contains('has-banner') ? 42 : 0;
      const y = el.getBoundingClientRect().top + window.scrollY - 90 - bannerH;
      window.scrollTo({ top: Math.max(y, 0), behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    const getSections = () => {
      const out = [];
      document.querySelectorAll('main section').forEach((sec, i) => {
        if (sec.offsetParent === null && !sec.classList.contains('page-tab-section')) return; // hidden
        if (sec.closest('.legal-doc')) return; // legal pages have their own table of contents
        let labelId = sec.getAttribute('aria-labelledby');
        let heading = labelId ? document.getElementById(labelId) : sec.querySelector('h2, h1');
        if (!heading) return;
        let label = heading.textContent.replace(/\s+/g, ' ').trim();
        if (!label) return;
        if (label.length > 22) label = label.slice(0, 21).trim() + '…';
        if (!sec.id) sec.id = 'sec-' + i;
        out.push({ id: sec.id, label, el: sec });
      });
      // De-dupe by label, cap for a tidy rail
      const seen = new Set();
      return out.filter(s => !seen.has(s.label) && seen.add(s.label)).slice(0, 9);
    };

    // ── Section-dot navigator (skip if the rides page already has its TOC) ──
    if (!document.querySelector('.rides-toc')) {
      const sections = getSections();
      if (sections.length > 2) {
        const rail = document.createElement('nav');
        rail.className = 'section-dots';
        rail.setAttribute('aria-label', 'Page sections');
        sections.forEach(s => {
          const dot = document.createElement('a');
          dot.className = 'section-dot';
          dot.href = '#' + s.id;
          dot.dataset.label = s.label;
          dot.setAttribute('aria-label', s.label);
          dot.addEventListener('click', (e) => { e.preventDefault(); scrollToEl(s.el); });
          rail.appendChild(dot);
        });
        document.body.appendChild(rail);
        const dots = Array.from(rail.querySelectorAll('.section-dot'));
        const spy = () => {
          let idx = 0;
          sections.forEach((s, i) => {
            if (window.scrollY + 160 >= s.el.getBoundingClientRect().top + window.scrollY) idx = i;
          });
          dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        };
        window.addEventListener('scroll', spy, { passive: true });
        spy();
      }
    }

    // ── Command palette ──
    const PAGES = [
      { icon: icon('home'), label: 'Home', href: 'index.html' },
      { icon: icon('motorbike'), label: 'Rides', href: 'rides.html' },
      { icon: icon('camera'), label: 'Gallery', href: 'gallery.html' },
      { icon: icon('calendar'), label: 'Events', href: 'events.html' },
      { icon: icon('fuel'), label: 'E0 Fuel Finder', href: 'e0-finder.html' },
      { icon: icon('users'), label: 'Members', href: 'members.html' },
      { icon: icon('mail'), label: 'Contact', href: 'contact.html' },
      { icon: icon('shield'), label: 'Privacy Policy', href: 'privacy.html' },
      { icon: icon('book'), label: 'Terms of Service', href: 'terms.html' },
    ];
    const cmdk = document.createElement('div');
    cmdk.className = 'cmdk-backdrop';
    cmdk.innerHTML =
      '<div class="cmdk" role="dialog" aria-modal="true" aria-label="Command palette">' +
        '<div class="cmdk-input">' +
          '<span class="cmdk-ico" aria-hidden="true">' + icon('search') + '</span>' +
          '<input type="text" id="cmdkInput" placeholder="Jump to a page or section…" autocomplete="off" aria-label="Search">' +
          '<kbd>esc</kbd>' +
        '</div>' +
        '<div class="cmdk-list" id="cmdkList"></div>' +
      '</div>';
    document.body.appendChild(cmdk);
    const cmdkInput = cmdk.querySelector('#cmdkInput');
    const cmdkList = cmdk.querySelector('#cmdkList');

    const buildCommands = () => {
      const cmds = [];
      PAGES.forEach(p => cmds.push({ ...p, group: 'Pages', action: () => { location.href = p.href; } }));
      getSections().forEach(s => cmds.push({
        icon: '→', label: s.label, group: 'On this page',
        action: () => scrollToEl(s.el),
      }));
      cmds.push({ icon: icon('moon'), label: 'Toggle light / dark theme', group: 'Actions',
        action: () => document.getElementById('theme-toggle')?.click() });
      return cmds;
    };
    let cmdItems = [], cmdActiveIdx = 0;

    const renderCmdk = (q) => {
      const query = (q || '').toLowerCase().trim();
      const all = buildCommands();
      const filtered = query
        ? all.filter(c => c.label.toLowerCase().includes(query))
        : all;
      cmdItems = filtered;
      cmdActiveIdx = 0;
      if (!filtered.length) {
        cmdkList.innerHTML = '<div class="cmdk-empty">No matches.</div>';
        return;
      }
      let html = '', lastGroup = null;
      filtered.forEach((c, i) => {
        if (c.group !== lastGroup) { html += '<div class="cmdk-group-title">' + c.group + '</div>'; lastGroup = c.group; }
        html += '<div class="cmdk-item" role="option" data-idx="' + i + '"' +
          (i === 0 ? ' aria-selected="true"' : '') + '>' +
          '<span class="cmdk-item-ico" aria-hidden="true">' + c.icon + '</span>' +
          '<span>' + c.label + '</span></div>';
      });
      cmdkList.innerHTML = html;
      cmdkList.querySelectorAll('.cmdk-item').forEach(item => {
        item.addEventListener('click', () => runCmd(parseInt(item.dataset.idx, 10)));
        item.addEventListener('mousemove', () => setCmdActive(parseInt(item.dataset.idx, 10)));
      });
    };
    const setCmdActive = (idx) => {
      cmdActiveIdx = idx;
      cmdkList.querySelectorAll('.cmdk-item').forEach(el => {
        const on = parseInt(el.dataset.idx, 10) === idx;
        el.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) el.scrollIntoView({ block: 'nearest' });
      });
    };
    const runCmd = (idx) => { const c = cmdItems[idx]; if (c) { closeCmdk(); c.action(); } };
    const openCmdk = () => {
      cmdk.classList.add('open');
      document.body.style.overflow = 'hidden';
      cmdkInput.value = '';
      renderCmdk('');
      setTimeout(() => cmdkInput.focus(), 20);
    };
    const closeCmdk = () => { cmdk.classList.remove('open'); document.body.style.overflow = ''; };
    cmdkInput.addEventListener('input', () => renderCmdk(cmdkInput.value));
    cmdkInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setCmdActive(Math.min(cmdActiveIdx + 1, cmdItems.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setCmdActive(Math.max(cmdActiveIdx - 1, 0)); }
      else if (e.key === 'Enter') { e.preventDefault(); runCmd(cmdActiveIdx); }
    });
    cmdk.addEventListener('click', (e) => { if (e.target === cmdk) closeCmdk(); });

    // Nav trigger button (if the page rendered one)
    document.querySelectorAll('.cmdk-trigger').forEach(b => b.addEventListener('click', openCmdk));

    // ── Keyboard-shortcuts modal ──
    const help = document.createElement('div');
    help.className = 'help-backdrop';
    help.innerHTML =
      '<div class="help-modal" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">' +
        '<div class="help-header"><span class="help-title">Keyboard Shortcuts</span><kbd class="pb-key">esc</kbd></div>' +
        '<div class="help-list">' +
          '<div class="help-section">Global</div>' +
          '<div class="help-item"><span>Command palette</span><kbd class="pb-key">⌘ K / S</kbd></div>' +
          '<div class="help-item"><span>This help</span><kbd class="pb-key">?</kbd></div>' +
          '<div class="help-item"><span>Open terminal</span><kbd class="pb-key">`</kbd></div>' +
          '<div class="help-item"><span>Close / dismiss</span><kbd class="pb-key">esc</kbd></div>' +
          '<div class="help-section">In palette</div>' +
          '<div class="help-item"><span>Navigate</span><kbd class="pb-key">↑ ↓</kbd></div>' +
          '<div class="help-item"><span>Open</span><kbd class="pb-key">↵</kbd></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(help);
    const openHelp = () => { help.classList.add('open'); document.body.style.overflow = 'hidden'; };
    const closeHelp = () => { help.classList.remove('open'); document.body.style.overflow = ''; };
    help.addEventListener('click', (e) => { if (e.target === help) closeHelp(); });

    // ── Terminal easter egg ──
    const term = document.createElement('div');
    term.className = 'terminal-backdrop';
    term.innerHTML =
      '<div class="terminal-win" role="dialog" aria-modal="true" aria-label="Terminal">' +
        '<div class="terminal-bar">' +
          '<span class="terminal-dots"><span></span><span></span><span></span></span>' +
          '<span class="terminal-title">rider@punebikers ~</span>' +
          '<button class="terminal-close" aria-label="Close terminal">×</button>' +
        '</div>' +
        '<div class="terminal-body" id="terminalBody"></div>' +
        '<div class="terminal-prompt-row">' +
          '<span class="terminal-ps">rider@punebikers ~ %</span>' +
          '<input class="terminal-input" id="terminalInput" type="text" autocomplete="off" ' +
            'autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="type a command…">' +
        '</div>' +
      '</div>';
    document.body.appendChild(term);
    const termBody = term.querySelector('#terminalBody');
    const termInput = term.querySelector('#terminalInput');
    const termPrint = (html) => { const p = document.createElement('div'); p.innerHTML = html; termBody.appendChild(p); termBody.scrollTop = termBody.scrollHeight; };
    const TERM_CMDS = {
      help: () => termPrint('<span class="t-muted">Commands:</span> <span class="t-accent">help rides join gallery members contact theme clear</span>'),
      rides: () => { termPrint('Loading rides…'); setTimeout(() => location.href = 'rides.html', 350); },
      gallery: () => { termPrint('Opening gallery…'); setTimeout(() => location.href = 'gallery.html', 350); },
      members: () => { termPrint('Opening members…'); setTimeout(() => location.href = 'members.html', 350); },
      contact: () => { termPrint('Opening contact…'); setTimeout(() => location.href = 'contact.html', 350); },
      join: () => { termPrint('🏍️ Two wheels. One tribe. Redirecting…'); setTimeout(() => location.href = 'contact.html', 400); },
      theme: () => { document.getElementById('theme-toggle')?.click(); termPrint('<span class="t-primary">Theme toggled.</span>'); },
      clear: () => { termBody.innerHTML = ''; },
      whoami: () => termPrint('<span class="t-accent">a rider of r/PuneBikers</span>'),
    };
    const runTermCmd = (raw) => {
      const cmd = raw.trim().toLowerCase();
      if (!cmd) return;
      termPrint('<span class="t-primary">rider@punebikers ~ %</span> ' + raw.replace(/</g, '&lt;'));
      if (TERM_CMDS[cmd]) TERM_CMDS[cmd]();
      else termPrint('<span class="t-muted">command not found: ' + cmd.replace(/</g, '&lt;') + ' — try </span><span class="t-accent">help</span>');
    };
    const openTerm = () => {
      term.classList.add('open'); document.body.style.overflow = 'hidden';
      if (!termBody.childElementCount) {
        termPrint('<span class="t-primary">r/PuneBikers</span> — Two Wheels. One Tribe.');
        termPrint('<span class="t-muted">Type </span><span class="t-accent">help</span><span class="t-muted"> to get started.</span>');
      }
      setTimeout(() => termInput.focus(), 20);
    };
    const closeTerm = () => { term.classList.remove('open'); document.body.style.overflow = ''; };
    term.querySelector('.terminal-close').addEventListener('click', closeTerm);
    term.addEventListener('click', (e) => { if (e.target === term) closeTerm(); });
    termInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { runTermCmd(termInput.value); termInput.value = ''; }
    });

    // ── Global keyboard shortcuts ──
    const anyOpen = () => cmdk.classList.contains('open') || help.classList.contains('open') || term.classList.contains('open');
    const closeAll = () => { closeCmdk(); closeHelp(); closeTerm(); };
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); anyOpen() ? closeAll() : openCmdk(); return; }
      if (e.key === 'Escape') { if (anyOpen()) { e.preventDefault(); closeAll(); } return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 's' || e.key === 'S') { e.preventDefault(); openCmdk(); }
      else if (e.key === '?') { e.preventDefault(); anyOpen() ? closeAll() : openHelp(); }
      else if (e.key === '`') { e.preventDefault(); anyOpen() ? closeAll() : openTerm(); }
    });
  } // end chromeEnabled

  // ── Back to top ──
  const btt = document.createElement('button');
  btt.className = 'back-to-top';
  btt.setAttribute('aria-label', 'Back to top');
  btt.innerHTML = `<svg class="btt-ring" viewBox="0 0 54 54" aria-hidden="true">
    <circle class="btt-ring-track" cx="27" cy="27" r="24"/>
    <circle class="btt-ring-fill"  cx="27" cy="27" r="24"/>
  </svg><span class="btt-arrow">${icon('arrow-up')}</span>`;
  document.body.appendChild(btt);

  const ringFill = btt.querySelector('.btt-ring-fill');
  const circumference = 2 * Math.PI * 24; // ≈ 150.80
  ringFill.style.strokeDasharray  = circumference;
  ringFill.style.strokeDashoffset = circumference;

  const updateBtt = () => {
    const scrolled = window.scrollY;
    const total = document.documentElement.scrollHeight - window.innerHeight;
    const progress = total > 0 ? scrolled / total : 0;
    ringFill.style.strokeDashoffset = circumference * (1 - progress);
    btt.classList.toggle('visible', scrolled > 400);
  };
  window.addEventListener('scroll', updateBtt, { passive: true });
  btt.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // ── Reddit stats — read from pre-fetched JSON (refreshed by GitHub Actions).
  //    Reddit sends no CORS headers, so the browser can't query it directly. ──
  const redditCountEl = document.querySelector('.hero-stat-num[data-reddit-live]');
  if (redditCountEl) {
    const applyCount = (count, suffix) => {
      redditCountEl.dataset.count = count;
      redditCountEl.dataset.suffix = suffix;
      buildOdometer(redditCountEl);
      const liveEl = redditCountEl.closest('.hero-stat')?.querySelector('.reddit-live');
      if (liveEl) liveEl.style.display = 'inline-flex';
    };
    const applyOnline = (online) => {
      const stat = document.getElementById('reddit-online-stat');
      const num = document.getElementById('reddit-online-num');
      if (!stat || !num) return;
      num.textContent = online;
      stat.style.display = '';
    };
    const applyStats = (subs, online) => {
      if (!subs) return false;
      const count = subs >= 1000 ? (Math.floor(subs / 100) / 10).toFixed(1) : subs;
      const suffix = subs >= 1000 ? 'k+' : '+';
      applyCount(count, suffix);
      if (online) applyOnline(online);
      return true;
    };
    fetch('assets/data/reddit-stats.json?_=' + Math.floor(Date.now() / 300000))
      .then(r => r.json())
      .then(d => applyStats(d?.subscribers, d?.active_user_count))
      .catch(() => {});
  }

  // ── Rides page dot TOC ──
  const ridesToc = document.querySelector('.rides-toc');
  if (ridesToc) {
    const dots = Array.from(ridesToc.querySelectorAll('.rides-toc-dot'));
    const targets = dots.map(d => document.getElementById(d.dataset.target)).filter(Boolean);

    const setActive = () => {
      let idx = 0;
      targets.forEach((el, i) => {
        if (window.scrollY + 180 >= el.offsetTop) idx = i;
      });
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    };

    window.addEventListener('scroll', setActive, { passive: true });
    setActive();

    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const el = targets[i];
        if (el) window.scrollTo({ top: el.offsetTop - 100, behavior: 'smooth' });
      });
    });
  }

  // ── Page tabs (combined hub) ──
  const pageTabs = document.querySelectorAll('.page-tab-btn');
  if (pageTabs.length) {
    const VALID = ['about', 'routes', 'rides'];
    const switchTab = id => {
      pageTabs.forEach(t => t.classList.toggle('active', t.dataset.tab === id));
      document.querySelectorAll('.page-tab-section').forEach(s =>
        s.classList.toggle('active', s.id === 'tab-' + id)
      );
      history.replaceState(null, '', location.pathname + (id !== 'rides' ? '#' + id : ''));
      updateNavActive();
    };
    pageTabs.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    const hash = location.hash.replace('#', '');
    switchTab(VALID.includes(hash) ? hash : 'rides');
  }

  // ── Upcoming rides — load from rides.json and render ──
  const upcomingContainer = document.getElementById('upcoming-rides-container');
  if (upcomingContainer) {
    const STAGGER = ['fade-up', 'fade-up stagger-1', 'fade-up stagger-2', 'fade-up stagger-3'];
    const STATUS_LABEL = { open: 'Upcoming', full: 'Full', planning: 'Coming Soon', cancelled: 'Cancelled' };
    const STATUS_COLOR = { open: 'var(--clr-accent)', full: '#e8520a', planning: '#888', cancelled: '#555' };

    const renderRideCard = (ride, idx) => {
      const km = ride.distance >= 1000
        ? (ride.distance / 1000).toFixed(1).replace(/\.0$/, '') + ',000'
        : ride.distance;
      const status = ride.status || 'open';
      const label = STATUS_LABEL[status] || 'Upcoming';
      const color = STATUS_COLOR[status] || STATUS_COLOR.open;
      const isOpen = status === 'open';

      const waText = encodeURIComponent(
        '🏍️ Upcoming Ride: ' + ride.title +
        '\n📍 ' + ride.location +
        (km ? '\n📏 ' + km + ' km' : '') + ' | 📅 ' + ride.date +
        '\nDetails: https://rpunebikers.github.io/rides.html'
      );
      const registerUrl = 'contact.html?subject=ride&ride=' + encodeURIComponent(ride.title) + (ride._fbKey ? '&rideId=' + encodeURIComponent(ride._fbKey) : '');

      const halts = Array.isArray(ride.halts) ? ride.halts.filter(Boolean) : [];
      const hasSplitRoute = ride.startPoint && ride.endPoint && ride.startPoint !== ride.endPoint;
      let routeHtml;
      if (hasSplitRoute) {
        // Meeting point → intermediate halts → end destination
        let points = '<span class="ride-meta-point ride-meta-start" title="Meeting point: ' + escapeHtml(ride.startPoint) + '">' + escapeHtml(ride.startPoint) + '</span>';
        halts.forEach(h => {
          points += '<span class="ride-meta-point ride-meta-halt" title="Halt: ' + escapeHtml(h) + '">' + escapeHtml(h) + '</span>';
        });
        points += '<span class="ride-meta-point ride-meta-end" title="Destination: ' + escapeHtml(ride.endPoint) + '">' + escapeHtml(ride.endPoint) + '</span>';
        routeHtml = '<div class="ride-meta-route ride-meta-route--split">' + points + '</div>';
      } else {
        routeHtml = '<div class="ride-meta-route">' +
            '<span class="ride-meta-point ride-meta-end" title="' + escapeHtml(ride.location) + '">' + icon('pin') + ' ' + escapeHtml(ride.location) + '</span>' +
          '</div>';
      }

      // Assembly date & time (time to gather at the meeting point) — shown above the start point
      const assemblyHtml = ride.date
        ? '<div class="ride-meta-assembly">' +
            '<span class="ride-meta-assembly-label">' + icon('clock') + ' Assembly</span>' +
            '<span class="ride-meta-assembly-time">' + escapeHtml(ride.date) + '</span>' +
          '</div>'
        : '';

      const article = document.createElement('article');
      article.className = 'ride-card ' + (STAGGER[idx % STAGGER.length] || 'fade-up');
      article.dataset.type = ride.type || 'general';
      article.dataset.km = String(ride.distance || 0);
      article.innerHTML =
        '<div class="ride-card-thumb">' +
          '<div class="ride-card-placeholder" aria-hidden="true">' + rideIcon(ride.emoji) + '</div>' +
          '<span class="ride-card-badge" style="background:' + color + ';color:#000;">' + label + '</span>' +
          (ride.spots ? '<span class="ride-spots-badge">' + escapeHtml(String(ride.spots)) + ' spots</span>' : '') +
        '</div>' +
        '<div class="ride-card-body">' +
          '<h3 class="ride-card-title">' + escapeHtml(ride.title) + '</h3>' +
          '<div class="ride-card-meta">' +
            assemblyHtml +
            routeHtml +
            (km ? '<div class="ride-meta-pills"><span>' + icon('ruler') + ' ' + escapeHtml(String(km)) + ' km</span></div>' : '') +
          '</div>' +
          (ride.notes ? '<p class="ride-card-desc" style="font-size:0.78rem;">' + escapeHtml(ride.notes) + '</p>' : '') +
          '<div class="ride-card-actions">' +
            (isOpen
              ? '<a href="' + registerUrl + '" class="btn btn-primary btn-sm">Register</a>'
              : '<span class="btn btn-sm ride-btn-disabled">' + label + '</span>') +
            '<a href="https://wa.me/?text=' + waText + '" class="wa-share-btn" target="_blank" rel="noopener" aria-label="Share on WhatsApp">' + icon('whatsapp') + ' Share</a>' +
          '</div>' +
        '</div>';
      return article;
    };

    const fbConf = window.PB_FIREBASE;
    const ridesUrl = (fbConf && fbConf.databaseURL && !fbConf.databaseURL.includes('YOUR-PROJECT'))
      ? fbConf.databaseURL + '/scheduledRides.json'
      : 'assets/data/rides.json';

    const haversineKm = (lat1, lng1, lat2, lng2) => {
      const R = 6371, toRad = x => x * Math.PI / 180;
      const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
      const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2;
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const normaliseRides = (data, fromFirebase) => {
      if (fromFirebase) {
        if (!data) return [];
        return Object.entries(data)
          .filter(([, r]) => r.status !== 'cancelled' && r.status !== 'completed')
          .map(([id, r]) => {
            // Prefer totalDistanceKm (real road distance via Google Directions API)
            // Fall back to Haversine straight-line sum if not available
            let distance = r.totalDistanceKm ? Math.round(r.totalDistanceKm) : (r.distance || 0);
            if (!distance && r.startLat && r.startLng && r.endLat && r.endLng) {
              const coords = [[r.startLat, r.startLng]];
              if (Array.isArray(r.haltCoords)) {
                r.haltCoords.forEach(c => {
                  // haltCoords are stored as "lat,lng" strings by the mod app
                  if (typeof c !== 'string') return;
                  const parts = c.split(',');
                  const lat = parseFloat(parts[0]);
                  const lng = parseFloat(parts[1]);
                  if (!isNaN(lat) && !isNaN(lng)) coords.push([lat, lng]);
                });
              }
              coords.push([r.endLat, r.endLng]);
              for (let i = 1; i < coords.length; i++) {
                distance += haversineKm(coords[i-1][0], coords[i-1][1], coords[i][0], coords[i][1]);
              }
              distance = Math.round(distance);
            }
            return {
              _fbKey:    id,
              title:     r.rideName || '',
              location:  r.meetingPoint
                ? (r.destination && r.destination !== r.meetingPoint
                    ? r.meetingPoint + ' → ' + r.destination
                    : r.meetingPoint)
                : (r.destination || ''),
              startPoint: r.meetingPoint || '',
              endPoint:   r.destination  || '',
              halts:      Array.isArray(r.haltPoints)
                ? r.haltPoints.filter(h => typeof h === 'string' && h.trim())
                : [],
              distance,
              date:      r.rideDate   || '',
              emoji:     r.emoji      || '🏍️',
              status:    (r.status === 'scheduled' || r.status === 'active') ? 'open' : (r.status || 'open'),
              spots:     r.maxRiders  || 0,
              notes:     r.notes      || '',
              type:      r.type       || 'general',
              sortOrder: r.sortOrder  || 0,
              registrations: Object.values(r.registrations || {})
                .filter(reg => reg && reg.name)
                .sort((a, b) => (a.registeredAt || 0) - (b.registeredAt || 0))
                .map(reg => ({ name: reg.name, bike: reg.bike || '' })),
            };
          })
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || (a.date || '').localeCompare(b.date || ''));
      }
      return data.upcoming || [];
    };

    const setupRiderFlip = (card, regs) => {
      card.classList.add('flip-riders');
      initFlipCard(card, {
        backClass: 'ride-card-back ride-card-back--riders',
        pinHeight: true, // pin to natural height so the flip back panel matches
        buildBack: (back) => {
          const hdr = document.createElement('p');
          hdr.className = 'ride-reg-header';
          hdr.innerHTML = regs.length
            ? icon('motorbike') + ' ' + regs.length + (regs.length === 1 ? ' rider' : ' riders') + ' registered'
            : icon('motorbike') + ' No registrations yet';
          back.appendChild(hdr);

          if (regs.length) {
            const ul = document.createElement('ul');
            ul.className = 'ride-reg-list';
            regs.forEach(reg => {
              const li = document.createElement('li');
              li.className = 'ride-reg-item';
              li.innerHTML = '<span class="ride-reg-name">' + escapeHtml(reg.name) + '</span>' +
                (reg.bike ? '<span class="ride-reg-bike">' + escapeHtml(reg.bike) + '</span>' : '');
              ul.appendChild(li);
            });
            back.appendChild(ul);
          }

          const hint = document.createElement('div');
          hint.className = 'ride-card-map-label';
          hint.textContent = 'tap again to close';
          back.appendChild(hint);
        },
      });
    };

    fetch(ridesUrl)
      .then(r => r.json())
      .then(data => {
        const fromFb = ridesUrl !== 'assets/data/rides.json';
        const rides = normaliseRides(data, fromFb);
        upcomingContainer.innerHTML = '';
        if (!rides.length) {
          upcomingContainer.innerHTML = '<p style="color:var(--clr-text-muted);">No upcoming rides listed yet. Check back soon.</p>';
          return;
        }
        const cards = rides.map((ride, i) => {
          const card = renderRideCard(ride, i);
          upcomingContainer.appendChild(card);
          return card;
        });
        if ('IntersectionObserver' in window) {
          const io = new IntersectionObserver(entries => {
            entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
          }, { threshold: 0.1 });
          upcomingContainer.querySelectorAll('.fade-up').forEach(el => io.observe(el));
        } else {
          upcomingContainer.querySelectorAll('.fade-up').forEach(el => el.classList.add('visible'));
        }
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          cards.forEach((card, i) => setupRiderFlip(card, rides[i].registrations || []));
        }
      })
      .catch(() => {
        upcomingContainer.innerHTML = '<p style="color:var(--clr-text-muted);">Could not load upcoming rides.</p>';
      });
  }

  // ── Card flip → map preview (skipped for prefers-reduced-motion) ──
  if (!reduceMotion) {
    document.querySelectorAll('.ride-card').forEach(card => {
      let q = '';
      initFlipCard(card, {
        backClass: 'ride-card-back',
        buildBack: (back, front) => {
          // Derive the route's stops so we can show a map pin AND offer turn-by-turn
          // directions. Prefer an explicit end-point/📍 meta span; otherwise split the
          // title on hyphens ("Pune - X - Y - Pune"): drop the "Pune" bookends (that's
          // home — the rider's live location replaces it), the last remaining segment
          // is the destination and any earlier segments are intermediate waypoints.
          const locationSpan = front.querySelector('.ride-meta-end') ||
            Array.from(front.querySelectorAll('.ride-card-meta span'))
              .find(s => s.textContent.trim().startsWith('📍'));
          const rawTitle = front.querySelector('.ride-card-title')?.textContent.trim() || '';
          let stops;
          if (locationSpan) {
            stops = [locationSpan.textContent.replace('📍', '').trim()];
          } else {
            stops = rawTitle.split(/\s*[-–]\s*/)
              .map(s => s.trim())
              .filter(s => s && !/^pune$/i.test(s));
          }
          if (!stops.length) stops = [rawTitle];
          const dest = stops[stops.length - 1];
          const waypoints = stops.slice(0, -1);
          const place = s => encodeURIComponent(s + ', Maharashtra, India');
          q = place(dest);

          // Google Maps Universal URL: origin omitted → the rider's current location.
          // travelmode=two-wheeler = motorcycle routing (supported in India).
          let dirUrl = 'https://www.google.com/maps/dir/?api=1&destination=' + q +
            '&travelmode=two-wheeler';
          if (waypoints.length) {
            dirUrl += '&waypoints=' + waypoints.map(place).join('|');
          }

          const iframe = document.createElement('iframe');
          iframe.title = 'Map: ' + dest;
          iframe.loading = 'lazy';
          iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');

          const dirBtn = document.createElement('a');
          dirBtn.className = 'ride-card-dir-btn';
          dirBtn.href = dirUrl;
          dirBtn.target = '_blank';
          dirBtn.rel = 'noopener';
          dirBtn.innerHTML = icon('motorbike') + ' Directions from my location';

          const label = document.createElement('div');
          label.className = 'ride-card-map-label';
          label.innerHTML = icon('pin') + ' ' + escapeHtml(dest) + ' · tap again to close';

          back.appendChild(iframe);
          back.appendChild(dirBtn);
          back.appendChild(label);
        },
        onFlip: (flipping, front, back) => {
          const iframe = back.querySelector('iframe');
          if (flipping && iframe && !iframe.src) {
            iframe.src = 'https://maps.google.com/maps?q=' + q + '&output=embed&z=11';
          }
        },
      });
    });
  }

  // Shared icon helpers, reused by admin.html's own inline script.
  window.PB_ICON = icon;
  window.PB_RIDE_ICON = rideIcon;
})();
