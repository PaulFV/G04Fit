/* ============================================================
   G04Fit v2.1.0 — Anwendung, Navigation, Start
   ============================================================ */
(function (G) {
  'use strict';
  var u = G.u;

  /* Die zehn Bereiche aus dem Konzept, Abschnitt 13 */
  var NAV = [
    { k: 'dashboard', n: 'Dashboard', ic: 'dashboard', tab: true },
    { k: 'workout', n: 'Training', ic: 'workout', tab: true },
    { k: 'progress', n: 'Fortschritt', ic: 'progress', tab: true },
    { k: 'settings', n: 'Einstellungen', ic: 'settings', tab: true }
  ];

  var current = 'dashboard';
  var currentParams = null;

  function themeIcon(theme) {
    if (theme === 'light') {
      return '<svg class="ui-icon icon-moon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M20.2 15.2A8 8 0 018.8 3.8 8.5 8.5 0 1020.2 15.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    }
    return '<img class="topbar__button-art" src="assets/header-sun.webp?v=2.7.0" alt="" aria-hidden="true">';
  }

  function menuIcon(open) {
    return open
      ? '<svg class="ui-icon icon-close" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
      : '<img class="topbar__button-art" src="assets/header-menu.webp?v=2.7.0" alt="" aria-hidden="true">';
  }

  function applyTheme(theme) {
    theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#F3F7F5' : '#05070A');
    var button = u.$('#themeBtn');
    if (button) {
      var isLight = theme === 'light';
      var label = isLight ? 'Dunklen Modus aktivieren' : 'Hellen Modus aktivieren';
      button.innerHTML = themeIcon(theme);
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    }
    return theme;
  }

  function setTheme(theme) {
    var selected = applyTheme(theme);
    G.store.state.settings.theme = selected;
    G.store.commit('theme');
  }

  /* ------------------------------------------------------------
     Navigation aufbauen
     ------------------------------------------------------------ */
  function buildNav() {
    var s = G.store.state;

    u.$('#nav').innerHTML = NAV.map(function (v) {
      var badge = '';
      if (v.k === 'workout' && s.session) badge = '<span class="nav__badge">läuft</span>';
      if ((v.k === 'coach' || v.k === 'settings') && G.coach.allowed()) {
        var n = G.coach.insights().filter(function (i) { return i.kind === 'warn'; }).length;
        if (n) badge = '<span class="nav__badge">' + n + '</span>';
      }
      return '<button class="nav__item" data-nav="' + v.k + '">' +
        u.icon(v.ic, 19) + '<span>' + u.esc(v.n) + '</span>' + badge + '</button>';
    }).join('');

    var tabKeys = ['dashboard', 'workout', 'progress', 'settings'];
    var tabNav = tabKeys.map(function (key) {
      for (var i = 0; i < NAV.length; i++) if (NAV[i].k === key) return NAV[i];
      return null;
    }).filter(function (v) { return v && v.tab; });
    u.$('#tabbar').innerHTML = tabNav.map(function (v) {
      return '<button class="tabbar__item" data-nav="' + v.k + '">' +
        '<img class="tabbar__art" src="assets/nav/nav-' + v.k + '.png?v=' + (v.k === 'settings' ? '2.8.254' : '2.4.1') + '" alt="" aria-hidden="true">' +
        '<span>' + u.esc(v.n) + '</span></button>';
    }).join('');

    markActive();
  }

  function markActive() {
    u.$$('[data-nav]').forEach(function (b) {
      var on = b.getAttribute('data-nav') === current;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /* ------------------------------------------------------------
     Kopfzeile und Seitenleiste
     ------------------------------------------------------------ */
  function updateChrome() {
    var s = G.store.state;
    var li = G.store.levelInfo();

    var chip = u.$('#streakChip');
    var streak = s.journey.streak;
    chip.innerHTML = '<img class="topbar__streak-art" src="assets/progress/stat-streak.png?v=2.7.0" alt="" aria-hidden="true"><span>' + streak + '</span>';
    chip.classList.toggle('is-hot', streak >= 3);
    var streakLabel = streak
      ? 'Trainingsserie: ' + streak + (streak === 1 ? ' Woche' : ' Wochen') + ' in Folge'
      : 'Noch keine Serie – trainiere diese Woche, um zu starten.';
    chip.title = streakLabel;
    chip.setAttribute('aria-label', streakLabel);

    u.$('#sideLevel').innerHTML =
      G.avatar.render(40, { ring: li.pct, level: li.level, action: true }) +
      '<div class="lvl-chip__meta" style="margin-left:6px"><b>' +
      u.esc(s.profile.name || 'Level ' + li.level) + '</b>' +
      '<span>' + u.esc(li.title) + ' · Level ' + li.level + '</span></div>';
  }

  /* ------------------------------------------------------------
     Ansicht wechseln
     ------------------------------------------------------------ */
  var lastView = null;

  function render(afterFn, quiet) {
    var view = G.views[current];
    if (!view) { current = 'dashboard'; view = G.views.dashboard; }

    if (lastView && lastView.unmount) {
      try { lastView.unmount(); } catch (e) { console.error(e); }
    }

    u.$('#viewTitle').textContent = typeof view.title === 'function' ? view.title() : view.title;
    // Lange Titel („Einstellungen“) auf dem Handy etwas kleiner statt abgeschnitten
    u.$('#viewTitle').classList.toggle('is-long', (u.$('#viewTitle').textContent || '').length > 11);
    var sub = typeof view.sub === 'function' ? view.sub() : (view.sub || '');
    u.$('#viewSub').textContent = sub;
    var title = typeof view.title === 'function' ? view.title() : view.title;
    document.title = 'G04Fit — ' + (G.i18n ? G.i18n.translate(title) : title);

    // #viewHost wird bei jedem render() durch einen frischen, leeren Klon
    // ersetzt (statt nur sein innerHTML zu ersetzen). Grund: mount() einer
    // View hängt per u.on(host, ...) Klick-/Input-Handler an genau dieses
    // Element; wäre es über die ganze App-Laufzeit dasselbe DOM-Element,
    // würden sich bei jedem erneuten Aufruf von render() (Tab-Wechsel,
    // "+ Satz", jede Aktion mit rerender()) weitere Handler dazu addieren,
    // ohne dass alte je entfernt werden — nach einigen Wechseln feuert dann
    // z. B. ein Klick mehrfach. Der Klon startet garantiert ohne jeden
    // zuvor angehängten Handler; die alten hängen zwar technisch noch am
    // alten (jetzt aus dem DOM entfernten) Knoten, bekommen aber nie wieder
    // ein echtes Klick-Event. Genau dieser Mechanismus stand hinter dem
    // Häkchen-Bug im Workout und betraf grundsätzlich jede View.
    var oldHost = u.$('#viewHost');
    var host = oldHost.cloneNode(false);
    host.innerHTML = view.render(currentParams) || '';
    // Neuaufbau innerhalb derselben Ansicht (+ Satz, Pause ändern …): ohne
    // Einblend-Animation, sonst blendet die ganze Seite aus und springt 14 px.
    if (quiet) host.classList.add('is-quiet');
    oldHost.replaceWith(host);

    if (view.mount) {
      try { view.mount(host); } catch (e) { console.error(e); }
    }
    lastView = view;

    // Navigationsknöpfe innerhalb einer Ansicht
    u.on(host, 'click', '[data-go]', function (e, t) {
      go(t.getAttribute('data-go'));
    });

    buildNav();
    updateChrome();
    // Die Musik-Leiste gehört nur zum Training
    if (G.music) G.music.showState();
    if (G.i18n) G.i18n.apply(document.body);
    if (afterFn) afterFn();
  }

  /* Journey ist ein Reiter in „Fortschritt“, die Übungen ein Reiter in
     „Training“ (20.10.2026). Alte Sprungziele (Links, #journey,
     #exercises) landen automatisch im passenden Reiter. */
  var ALIAS = {
    journey: { to: 'progress', tab: 'journey' },
    sync: { to: 'settings', tab: 'sync' },
    exercises: { to: 'workout', tab: 'uebungen' },
    profile: { to: 'settings', tab: 'profile' },
    coach: { to: 'settings', tab: 'coach' },
    reminders: { to: 'settings', tab: 'reminders' },
    privacy: { to: 'settings', tab: 'privacy' },
    feedback: { to: 'settings', tab: 'feedback' }
  };
  function resolve(key) {
    var a = ALIAS[key];
    if (!a) return key;
    var v = G.views[a.to];
    if (v && v.setTab) v.setTab(a.tab);
    return a.to;
  }

  function go(key, params) {
    var orig = key;
    key = resolve(key);
    if (!G.views[key]) return;
    // Einstellungen über die Navigation: immer auf der Übersichtsseite starten
    if (orig === 'settings' && current !== 'settings' && G.views.settings && G.views.settings.setTab) G.views.settings.setTab('home');
    current = key;
    currentParams = params || null;
    closeMobileNav();
    if (location.hash !== '#' + key) {
      history.replaceState(null, '', '#' + key);
    }
    render();
    var main = u.$('#main');
    if (main) main.scrollIntoView({ block: 'start' });
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  function rerender(afterFn) {
    currentParams = null;
    render(afterFn, true);
  }

  /* ------------------------------------------------------------
     Mobile Navigation
     ------------------------------------------------------------ */
  function openMobileNav() {
    var sidebar = u.$('.sidebar');
    sidebar.classList.add('is-open');
    var menu = u.$('#mobileMenuBtn');
    menu.innerHTML = menuIcon(true);
    menu.setAttribute('aria-label', 'Menü schließen');
    menu.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    u.$('#scrim').hidden = false;
  }
  function closeMobileNav() {
    var sb = u.$('.sidebar');
    if (sb) sb.classList.remove('is-open');
    var menu = u.$('#mobileMenuBtn');
    if (menu) {
      menu.innerHTML = menuIcon(false);
      menu.setAttribute('aria-label', 'Menü öffnen');
      menu.setAttribute('aria-expanded', 'false');
    }
    if (u.$('#sheet').hidden) document.body.style.overflow = '';
    if (u.$('#sheet').hidden) u.$('#scrim').hidden = true;
  }

  /* ------------------------------------------------------------
     Start
     ------------------------------------------------------------ */
  function boot() {
    G.store.load();
    var s = G.store.state;

    applyTheme(s.settings.theme);
    if (s.settings.reduceMotion) document.body.classList.add('no-motion');
    G.store.recomputeStreak();

    // Globale Ereignisse
    document.addEventListener('click', function (e) {
      var nav = e.target.closest('[data-nav]');
      if (nav) { go(nav.getAttribute('data-nav')); return; }

      // Avatar antippen öffnet überall die Bildauswahl
      var av = e.target.closest('[data-avatar-pick]');
      if (av) { e.preventDefault(); G.avatar.choose(); return; }
    });

    u.$('#mobileMenuBtn').addEventListener('click', openMobileNav);
    u.$('#themeBtn').addEventListener('click', function () {
      setTheme(G.store.state.settings.theme === 'light' ? 'dark' : 'light');
    });
    u.$('#privacyBtn').addEventListener('click', function () { go('privacy'); });
    u.$('#sheetClose').addEventListener('click', function () { u.closeSheet('user'); });
    u.$('#scrim').addEventListener('click', function () {
      if (!u.$('#sheet').hidden) u.closeSheet('user');
      closeMobileNav();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!u.$('#sheet').hidden) u.closeSheet('user');
        closeMobileNav();
      }
    });

    window.addEventListener('hashchange', function () {
      var k = location.hash.replace('#', '');
      if (k && ALIAS[k]) { go(k); return; }
      if (k && G.views[k] && k !== current) go(k);
    });

    // Ersteinrichtung oder App
    if (!s.onboarded) {
      G.onboarding.start();
      return;
    }

    u.$('#app').hidden = false;
    var start = resolve(location.hash.replace('#', ''));
    current = G.views[start] ? start : 'dashboard';
    render();
    if (G.intro) G.intro.play();
    // Einmal pro Woche: Rückblick auf die Vorwoche — erst nach der Start-Animation
    if (G.weekReview) (function waitIntro(n) {
      if (document.getElementById('intro') && n < 30) return setTimeout(function () { waitIntro(n + 1); }, 300);
      setTimeout(function () {
        // Höchstens ein Fenster pro Start: erst Wochen-Rückblick, sonst ggf. Sicherungs-Erinnerung
        var shown = G.weekReview.maybeShow();
        if (!shown && G.backup) G.backup.maybeRemind();
      }, 400);
    })(0);

    if (G.store.hasConsent('push')) G.reminders.start();

    // Cloud-Sync über die eigene Synology (nur mit Einwilligung und Einrichtung)
    if (G.syncCtl) { G.syncCtl.boot(); G.syncCtl.openFromLink(); }

    // Hinweis, falls der Browser nichts speichern darf
    if (!G.store.storageOk) {
      u.toast('Kein lokaler Speicher', 'Der Browser blockiert Website-Daten. G04Fit vergisst alles beim Schließen.', 'warn', 7000);
    }

    // Laufende Einheit aus einer früheren Sitzung
    if (s.session) {
      u.toast('Einheit fortsetzen', s.session.title + ' ist noch offen.', 'ok', 5000);
    }
  }

  /* ------------------------------------------------------------
     Service Worker (nur über http/https sinnvoll)
     ------------------------------------------------------------ */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;

    // Falls bereits eine ältere installierte G04Fit-Version läuft, übernimmt
    // der neue Worker sofort. Danach einmal neu laden, damit HTML, Daten und
    // Ansichten garantiert aus derselben Version stammen.
    var hadController = !!navigator.serviceWorker.controller;
    var reloadingForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) return;
      if (reloadingForUpdate) return;
      reloadingForUpdate = true;
      location.reload();
    });

    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (registration) {
      return registration.update();
    }).catch(function () { /* offline-Betrieb bleibt optional */ });
  }

  /* Als App installieren (übernommen aus G04TV, 21.10.2026):
     Chrome/Edge/Android liefern ein Installations-Ereignis, das der
     Knopf „Jetzt installieren“ auslöst. iPhone/iPad: Anleitung. */
  var installEvent = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvent = e;
    if (current === 'settings') rerender();
  });
  window.addEventListener('appinstalled', function () {
    installEvent = null;
    if (G.u && G.u.toast) G.u.toast('G04Fit wurde installiert', '', 'ok');
    if (current === 'settings') rerender();
  });
  function install() {
    if (!installEvent) return;
    installEvent.prompt();
    installEvent.userChoice.then(function () { installEvent = null; if (current === 'settings') rerender(); });
  }
  function isInstalled() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }

  G.app = {
    NAV: NAV,
    go: go,
    view: function () { return current; },
    rerender: rerender,
    setTheme: setTheme,
    install: install,
    canInstall: function () { return !!installEvent; },
    isInstalled: isInstalled,
    get current() { return current; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { boot(); registerSW(); });
  } else {
    boot(); registerSW();
  }
})(G04Fit);
