// Both looks of the NekoHub download page (index.html and classic.html): latest APK from GitHub, split-button menus, source tabs, NekoMix phone, mobile menu.
(() => {
  const REPO = 'PrathameshBelvalkar/nekohub-releases';
  const ALL = `https://github.com/${REPO}/releases?q=android-v&expanded=true`;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Split-button menus: the newest versions, then a link to all of them */
  const fillMenus = (releases) => {
    for (const menu of $$('[data-split-menu]')) {
      const items = releases.slice(0, 5).map((r, i) => {
        const a = document.createElement('a');
        a.href = r.apk;
        const v = document.createElement('span');
        v.textContent = `Version ${r.version}`;
        const d = document.createElement('span');
        d.textContent = i === 0 ? 'Latest' : r.date;
        a.append(v, d);
        return a;
      });
      const all = document.createElement('a');
      all.href = ALL;
      all.textContent = 'All versions on GitHub';
      items.push(all);
      items.forEach((a) => a.setAttribute('role', 'menuitem'));
      menu.replaceChildren(...items);
    }
  };

  // Works without the API: the links already point at the newest build when the page was published.
  fillMenus([{ version: document.querySelector('[data-version]')?.textContent || '', apk: document.querySelector('[data-apk-link]')?.href, date: '' }]);

  // The site's own /api/releases (cached by Cloudflare) first; GitHub's API, which limits each IP to
  // 60 calls an hour, only if that fails (e.g. when the page is opened from a plain file or another host).
  const fromSite = () => fetch('/api/releases', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
  const fromGitHub = () => fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((list) => list
      .filter((r) => !r.draft && !r.prerelease && r.tag_name.startsWith('android-v'))
      .map((r) => {
        const apk = r.assets.find((a) => a.name.endsWith('.apk'));
        return apk && { version: r.tag_name.slice('android-v'.length), apk: apk.browser_download_url, name: apk.name, notes: r.html_url, published: r.published_at };
      })
      .filter(Boolean)
      .sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true })));

  fromSite()
    .catch(fromGitHub)
    .then((list) => {
      const releases = list.map((r) => ({
        ...r,
        date: new Date(r.published).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }),
      }));
      if (!releases.length) return;
      const latest = releases[0];
      $$('[data-apk-link]').forEach((a) => (a.href = latest.apk));
      $$('[data-notes-link]').forEach((a) => (a.href = latest.notes));
      $$('[data-version]').forEach((el) => (el.textContent = latest.version));
      $$('[data-apk-name]').forEach((el) => (el.textContent = el.textContent.replace(/NekoHub-[\d.]+-android\.apk/, latest.name)));
      fillMenus(releases);
    })
    .catch(() => {});

  const splits = $$('[data-split]');
  const closeSplits = (except) => splits.forEach((s) => {
    if (s === except) return;
    s.querySelector('[data-split-menu]').hidden = true;
    const t = s.querySelector('[data-split-toggle]');
    t.setAttribute('aria-expanded', 'false');
    t.querySelector('use').setAttribute('href', '#ic-expand');
  });
  splits.forEach((split) => {
    const toggle = split.querySelector('[data-split-toggle]');
    const menu = split.querySelector('[data-split-menu]');
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = menu.hidden;
      closeSplits(split);
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('use').setAttribute('href', open ? '#ic-collapse' : '#ic-expand');
      if (open) menu.querySelector('a')?.focus();
    });
  });
  document.addEventListener('click', () => closeSplits());

  /* Mobile menu */
  const menuBtn = document.getElementById('menu-button');
  const menu = document.getElementById('menu');
  const setMenu = (open) => {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = splits.find((s) => !s.querySelector('[data-split-menu]').hidden);
    closeSplits();
    open?.querySelector('[data-split-toggle]').focus();
    if (!menu.hidden) { setMenu(false); menuBtn.focus(); }
  });

  /* Look switch: remember the choice, and keep the place on the page */
  $$('[data-look]').forEach((a) => a.addEventListener('click', () => {
    a.hash = location.hash;
    try { localStorage.setItem('look', a.dataset.look); } catch { /* private mode: the link still works */ }
  }));

  /* Sources: one panel at a time. Without JavaScript every panel shows, one under the other. */
  const tabs = $$('[role="tab"]');
  const showSource = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      panel.classList.toggle('enter', on && panel.hidden);
      panel.hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => showSource(tab));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      showSource(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  if (tabs.length) showSource(tabs[0]);

  /* NekoMix phone: swipe it, scroll it, or use the arrows */
  const feed = document.getElementById('reels');
  const reelName = document.getElementById('reel-name');
  const steps = $$('[data-reel-step]');
  if (feed) {
  const reelAt = () => Math.round(feed.scrollTop / feed.clientHeight);
  const updateReel = () => {
    const at = reelAt();
    const name = feed.children[at]?.dataset.reel;
    if (name && reelName.textContent !== name) reelName.textContent = name;
    steps.forEach((b) => (b.disabled = Number(b.dataset.reelStep) < 0 ? at === 0 : at === feed.children.length - 1));
  };
  feed.addEventListener('scroll', updateReel, { passive: true });
  steps.forEach((b) => b.addEventListener('click', () => {
    feed.scrollTo({ top: (reelAt() + Number(b.dataset.reelStep)) * feed.clientHeight, behavior: 'smooth' });
  }));
  updateReel();
  }

  /* Screenshots: filter with the connected button group, page with prev/next */
  // Classic page only
  const carousel = document.getElementById('carousel');
  const count = document.getElementById('shot-count');
  $$('[data-filter]').forEach((btn) => btn.addEventListener('click', () => {
    $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const f = btn.dataset.filter;
    let n = 0;
    for (const li of carousel.children) {
      const show = f === 'all' || li.dataset.cat === f;
      li.hidden = !show;
      n += show;
    }
    count.textContent = n;
    carousel.scrollTo({ left: 0 });
  }));
  $$('[data-scroll]').forEach((btn) => btn.addEventListener('click', () => {
    carousel.scrollBy({ left: Number(btn.dataset.scroll) * carousel.clientWidth * 0.8, behavior: 'smooth' });
  }));
  /* Demo video: a Video.js 10 player streaming HLS (adaptive quality). The player bundle loads on the
     first press of play, so it costs nothing for people who never watch. */
  const demoPlay = document.querySelector('[data-demo-play]');
  let demoReady = null;
  if (demoPlay) {
    demoPlay.addEventListener('click', async () => {
      demoPlay.disabled = true;
      try {
        demoReady ||= import('./vendor/videojs-player.js')
          .then(() => Promise.all(['video-player', 'video-skin', 'hls-video'].map((t) => customElements.whenDefined(t))))
          .catch((e) => { demoReady = null; throw e; });
        await demoReady;
        const video = document.querySelector('[data-demo-video]');
        video.preload = 'auto';
        demoPlay.hidden = true;
        await video.play();
      } catch (err) {
        console.error('Demo video failed to start', err);
        demoPlay.disabled = false;
        demoPlay.hidden = false;
      }
    });
  }
})();
