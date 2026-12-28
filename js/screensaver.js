/* ============================================================
   G04Fit — Bildschirmschoner
   Nach der eingestellten Zeit ohne Berührung läuft der
   Motivationsfilm im Vollbild; Antippen oder eine Taste beendet ihn.
   Während einer laufenden Einheit erscheint er nie.
   ============================================================ */
(function (G) {
  'use strict';

  var last = Date.now();
  var box = null;

  /** Ist der Schoner fällig? minutes = 0 heißt ausgeschaltet. */
  function due(now, since, minutes, training) {
    return minutes > 0 && !training && now - since >= minutes * 60000;
  }

  function tr(text) { return G.i18n ? G.i18n.translate(text) : text; }

  /** Der in den Einstellungen gewählte Film (Dashboard und Bildschirmschoner) */
  function film() {
    return G.store.state.settings.film === 'uebungen' ? 'assets/uebungen.mp4?v=1' : 'assets/motivation.mp4?v=2';
  }

  function clock() {
    var el = box && box.querySelector('b');
    if (!el) return;
    var d = new Date();
    el.textContent = d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function show() {
    if (box) return;
    box = document.createElement('div');
    box.id = 'screensaver';
    box.className = 'saver';
    box.setAttribute('role', 'button');
    box.setAttribute('tabindex', '0');
    box.innerHTML = '<video class="saver__film" src="' + film() + '" muted loop autoplay playsinline></video>' +
      '<b class="saver__time"></b><span class="saver__hint"></span>';
    box.querySelector('span').textContent = tr('Tippen zum Beenden');
    // Erst der vollständige Klick schließt: so trifft der Tipp nichts, was darunter liegt
    box.addEventListener('click', hide);
    document.body.appendChild(box);
    clock();
    var video = box.querySelector('video');
    video.muted = true;
    var playing = video.play();
    if (playing && playing.catch) playing.catch(function () {});
    startMusic();
  }

  /** Darf der Browser nicht von selbst abspielen, erscheint ein Knopf dafür. */
  function startMusic() {
    if (!G.music) return;
    var mine = box;
    G.music.start().catch(function () {
      if (box !== mine || box.querySelector('.saver__music')) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn saver__music';
      btn.textContent = tr('Musik starten');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();   // nur Musik starten, den Schoner offen lassen
        G.music.start().then(function () { btn.remove(); }, function () {});
      });
      box.appendChild(btn);
    });
  }

  function hide() {
    if (!box) return;
    box.remove();
    box = null;
    if (G.music) G.music.stop();
    last = Date.now();
  }

  function check() {
    if (box) { clock(); return; }
    var s = G.store.state;
    if (!s.onboarded || document.visibilityState === 'hidden') return;
    if (due(Date.now(), last, +s.settings.saverMinutes || 0, !!s.session)) show();
  }

  ['pointerdown', 'touchstart', 'wheel', 'scroll', 'input'].forEach(function (type) {
    window.addEventListener(type, function () { last = Date.now(); }, { capture: true, passive: true });
  });
  window.addEventListener('keydown', function (e) {
    last = Date.now();
    if (box) { e.preventDefault(); hide(); }
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { hide(); last = Date.now(); }
  });
  setInterval(check, 2000);

  G.screensaver = { due: due, show: show, hide: hide, film: film };
})(G04Fit);
