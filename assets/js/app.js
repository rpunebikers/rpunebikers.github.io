/* PuneBikers — app.js */

(() => {
  'use strict';

  // ── Tabler Icons sprite (assets/images/icons.svg) ──
  const icon = (name) =>
    '<svg class="icon" aria-hidden="true"><use href="assets/images/icons.svg#tabler-' + name + '"></use></svg>';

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

    const closeMenu = () => {
      toggle.setAttribute('aria-expanded', 'false');
      navLinks.classList.remove('open');
      document.body.style.overflow = '';
    };
    navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) { closeMenu(); toggle.focus(); }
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

  // ── Theme toggle ──
  const themeToggle = document.getElementById('theme-toggle');
  const isLight = () => document.documentElement.dataset.theme === 'light';
  const syncThemeToggle = () => {
    if (!themeToggle) return;
    themeToggle.innerHTML = isLight() ? icon('sun') : icon('moon');
    themeToggle.setAttribute('aria-label', isLight() ? 'Switch to dark theme' : 'Switch to light theme');
  };
  syncThemeToggle();
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = isLight() ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('pb-theme', next); } catch (e) { /* storage blocked */ }
      syncThemeToggle();
    });
  }

  // ── Gallery lightbox (basic) — items without a photo yet are skipped ──
  document.querySelectorAll('.gallery-item, .full-gallery-item').forEach(item => {
    if (!item.querySelector('img')) return; // icon placeholder: nothing to open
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

  // ══════════════════════════════════════════════════════════
  //  PRANAV-INSPIRED UX LAYER
  //  Injected chrome + interactions. Skipped when
  //  body[data-chrome="off"]. All styling lives in style.css.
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
        '<a href="rides.html">See the next rides</a>' +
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

  // The phone "Join" bar waits until the page's own buttons have scrolled away.
  const joinBar = document.querySelector('.mobile-join-cta');
  const updateBtt = () => {
    const scrolled = window.scrollY;
    const total = document.documentElement.scrollHeight - window.innerHeight;
    const progress = total > 0 ? scrolled / total : 0;
    ringFill.style.strokeDashoffset = circumference * (1 - progress);
    btt.classList.toggle('visible', scrolled > 400);
    if (joinBar) joinBar.classList.toggle('visible', scrolled > 400);
  };
  window.addEventListener('scroll', updateBtt, { passive: true });
  btt.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

  // ── Reddit stats — read from pre-fetched JSON (refreshed by GitHub Actions).
  //    Reddit sends no CORS headers, so the browser can't query it directly. ──
  const redditCountEl = document.querySelector('.hero-stat-num[data-reddit-live]');
  if (redditCountEl) {
    const applyCount = (count, suffix, fresh) => {
      redditCountEl.dataset.count = count;
      redditCountEl.dataset.suffix = suffix;
      buildOdometer(redditCountEl);
      const liveEl = redditCountEl.closest('.hero-stat')?.querySelector('.reddit-live');
      if (liveEl && fresh) liveEl.style.display = 'inline-flex';
    };
    const applyOnline = (online) => {
      const stat = document.getElementById('reddit-online-stat');
      const num = document.getElementById('reddit-online-num');
      if (!stat || !num) return;
      num.textContent = online;
      stat.style.display = '';
    };
    const applyStats = (subs, online, updated) => {
      if (!subs) return false;
      const count = subs >= 1000 ? (Math.floor(subs / 100) / 10).toFixed(1) : subs;
      const suffix = subs >= 1000 ? 'k+' : '+';
      // "Live" only while the GitHub Action is actually refreshing the numbers.
      const fresh = Date.now() / 1000 - (updated || 0) < 24 * 3600;
      applyCount(count, suffix, fresh);
      if (online && fresh) applyOnline(online);
      return true;
    };
    fetch('assets/data/reddit-stats.json?_=' + Math.floor(Date.now() / 300000))
      .then(r => r.json())
      .then(d => applyStats(d?.subscribers, d?.active_user_count, d?.updated))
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
      dot.addEventListener('click', e => {
        e.preventDefault();
        const el = targets[i];
        if (el) window.scrollTo({ top: el.offsetTop - 100, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });
  }

  // ── Print routes ──
  document.querySelectorAll('.print-btn').forEach(b => b.addEventListener('click', () => window.print()));

  // ── Page tabs (combined hub) ──
  const pageTabs = document.querySelectorAll('.page-tab-btn');
  if (pageTabs.length) {
    const VALID = ['about', 'routes', 'rides'];
    const switchTab = id => {
      pageTabs.forEach(t => {
        const on = t.dataset.tab === id;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      document.querySelectorAll('.page-tab-section').forEach(s =>
        s.classList.toggle('active', s.id === 'tab-' + id)
      );
      history.replaceState(null, '', location.pathname + (id !== 'rides' ? '#' + id : ''));
      updateNavActive();
    };
    pageTabs.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    pageTabs.forEach((btn, i) => btn.addEventListener('keydown', e => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: pageTabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      const target = pageTabs[(next + pageTabs.length) % pageTabs.length];
      switchTab(target.dataset.tab);
      target.focus();
    }));
    const fromHash = () => {
      const hash = location.hash.slice(1);
      switchTab(VALID.includes(hash) ? hash : 'rides');
    };
    window.addEventListener('hashchange', fromHash); // "About" in the menu while already on this page
    fromHash();
  }
})();
