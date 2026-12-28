/* ============================================================
   G04Fit — Musik zum Bildschirmschoner
   Aus, mitgelieferter Fitness-Beat oder eine eigene Playlist.
   Die eigenen Titel liegen nur auf diesem Gerät (IndexedDB) und
   werden nirgends hochgeladen.
   ============================================================ */
(function (G) {
  'use strict';

  var BEAT = 'assets/beat.wav?v=1';
  var audio = null;    // ein einziges Element: Safari merkt sich daran die Erlaubnis zum Abspielen
  var queue = [];
  var at = 0;
  var run = 0;         // jede Wiedergabe bekommt eine Nummer; Stoppen macht alte ungültig

  /* ---------- Reihenfolge (reine Logik) ---------- */
  function moved(list, index, step) {
    var to = index + step, out = list.slice();
    if (to < 0 || to >= out.length || index < 0 || index >= out.length) return out;
    out.splice(to, 0, out.splice(index, 1)[0]);
    return out;
  }
  function shuffled(list, random) {
    var out = list.slice(), rnd = random || Math.random;
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), t = out[i];
      out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  /* ---------- Speicher ---------- */
  function db() {
    return new Promise(function (ok, no) {
      var req = indexedDB.open('g04fit-media', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('tracks', { keyPath: 'id', autoIncrement: true }); };
      req.onsuccess = function () { ok(req.result); };
      req.onerror = function () { no(req.error); };
    });
  }
  function tx(mode, work) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction('tracks', mode), result = work(t.objectStore('tracks'));
        t.oncomplete = function () { d.close(); ok(result && result.result); };
        t.onerror = t.onabort = function () { d.close(); no(t.error); };
      });
    });
  }
  function list() {
    return tx('readonly', function (st) { return st.getAll(); }).then(function (rows) {
      return (rows || []).sort(function (a, b) { return a.pos - b.pos; });
    });
  }
  function add(files) {
    return list().then(function (rows) {
      var pos = rows.length ? rows[rows.length - 1].pos + 1 : 0;
      return tx('readwrite', function (st) {
        files.forEach(function (f) { st.add({ name: f.name.replace(/\.[^.]+$/, ''), blob: f, pos: pos++ }); });
      });
    });
  }
  function remove(id) { return tx('readwrite', function (st) { st.delete(id); }); }
  function clear() { return tx('readwrite', function (st) { st.clear(); }); }
  function reorder(rows) {
    return tx('readwrite', function (st) { rows.forEach(function (r, i) { r.pos = i; st.put(r); }); });
  }

  /* ---------- Wiedergabe ---------- */
  function player() {
    if (!audio) {
      audio = new Audio();
      audio.addEventListener('ended', next);
    }
    return audio;
  }
  function release() {
    if (audio && /^blob:/.test(audio.src)) URL.revokeObjectURL(audio.src);
  }
  function load(item) {
    var a = player();
    release();
    a.loop = !!item.url && queue.length === 1;
    a.src = item.url || URL.createObjectURL(item.blob);
    if (!item.url && queue.length === 1) a.loop = true;
    return a.play();
  }
  function next() {
    if (!queue.length) return;
    at = (at + 1) % queue.length;
    var p = load(queue[at]);
    if (p && p.catch) p.catch(function () {});
  }
  /** Startet die eingestellte Musik. Wird abgelehnt, wenn der Browser ohne
      Antippen nichts abspielen darf. Ergibt false, wenn nichts eingestellt ist. */
  function start() {
    var s = G.store.state.settings, mine = ++run;
    if (s.music !== 'beat' && s.music !== 'own') return Promise.resolve(false);
    var source = s.music === 'beat' ? Promise.resolve([{ url: BEAT }]) : list();
    return source.then(function (items) {
      if (mine !== run || !items.length) return false;
      queue = s.musicShuffle ? shuffled(items) : items;
      at = 0;
      return load(queue[0]).then(function () {
        if (mine !== run) { player().pause(); return false; }
        return true;
      });
    });
  }
  function stop() {
    run++;
    queue = [];
    if (audio) { audio.pause(); release(); audio.removeAttribute('src'); }
  }

  /* ---------- Playlist in den Einstellungen ---------- */
  function tr(text) { return G.i18n ? G.i18n.translate(text) : text; }

  function mountList(el) {
    if (!el) return;
    el.innerHTML = '<label class="btn btn--sm music__add">+ Titel hinzufügen<input type="file" accept="audio/*" multiple hidden></label>' +
      '<p class="field__hint music__note">Die Titel bleiben auf diesem Gerät.</p><ol class="music__list"></ol>';
    var ol = el.querySelector('ol'), note = el.querySelector('.music__note'), rows = [];

    function fail() { note.textContent = tr('Der Titel konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.'); }
    function draw() {
      return list().then(function (r) {
        rows = r;
        ol.innerHTML = '';
        rows.forEach(function (row, i) {
          var li = document.createElement('li');
          li.className = 'music__row';
          li.innerHTML = '<span></span>' +
            '<button type="button" data-do="up" aria-label="Nach oben"' + (i ? '' : ' disabled') + '>▲</button>' +
            '<button type="button" data-do="down" aria-label="Nach unten"' + (i < rows.length - 1 ? '' : ' disabled') + '>▼</button>' +
            '<button type="button" data-do="del" aria-label="Entfernen">✕</button>';
          li.querySelector('span').textContent = row.name;
          li.setAttribute('data-i', i);
          ol.appendChild(li);
        });
        if (G.i18n) G.i18n.apply(el);
      });
    }
    el.querySelector('input').addEventListener('change', function () {
      var files = [].slice.call(this.files || []);
      this.value = '';
      if (files.length) add(files).then(draw, fail);
    });
    ol.addEventListener('click', function (e) {
      var b = e.target.closest('[data-do]');
      if (!b) return;
      var i = +b.parentNode.getAttribute('data-i'), what = b.getAttribute('data-do');
      var job = what === 'del' ? remove(rows[i].id) : reorder(moved(rows, i, what === 'up' ? -1 : 1));
      job.then(draw, fail);
    });
    draw().catch(fail);
  }

  // „Alle Daten löschen“ entfernt auch die eigenen Titel
  if (G.store && G.store.subscribe) {
    G.store.subscribe(function (state, reason) {
      if (reason === 'wipe') { stop(); clear().catch(function () {}); }
    });
  }

  G.music = { start: start, stop: stop, mountList: mountList, moved: moved, shuffled: shuffled };
})(G04Fit);
