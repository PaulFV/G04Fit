/* ============================================================
   G04Fit — Musik zum Bildschirmschoner
   Aus, mitgelieferter Fitness-Beat oder eine eigene Playlist.
   Die eigenen Titel liegen nur auf diesem Gerät (IndexedDB) und
   werden nirgends hochgeladen.
   ============================================================ */
(function (G) {
  'use strict';

  var BEAT = 'assets/beat.wav?v=1';
  // Tondateien und Videos (von Videos läuft nur der Ton)
  var ACCEPT = 'audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.mp4,.m4v,.mov,.webm';
  var audio = null;    // ein einziges Element: Safari merkt sich daran die Erlaubnis zum Abspielen
  var queue = [];
  var at = 0;
  var run = 0;         // jede Wiedergabe bekommt eine Nummer; Stoppen macht alte ungültig
  var cache = null;    // zuletzt gelesene Playlist: so kann direkt beim Antippen abgespielt werden
  var held = false;    // angehalten (Pause), Titel und Stelle bleiben
  var failed = 0;      // nicht abspielbare Titel hintereinander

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

  /* ---------- Speicher: mehrere Playlists, alles nur auf diesem Gerät ---------- */
  var LIST_KEY = 'gofit.music.list';   // gerade gewählte Playlist

  function current() {
    try { return +localStorage.getItem(LIST_KEY) || 1; } catch (e) { return 1; }
  }
  function choose(id) {
    try { localStorage.setItem(LIST_KEY, String(id)); } catch (e) { /* gesperrter Speicher */ }
    cache = null;
  }
  function db() {
    return new Promise(function (ok, no) {
      var req = indexedDB.open('g04fit-media', 2);
      req.onupgradeneeded = function () {
        ['tracks', 'lists'].forEach(function (name) {
          if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id', autoIncrement: true });
        });
      };
      req.onsuccess = function () {
        // Gibt eine neuere Version die Datenbank frei, statt sie zu blockieren
        req.result.onversionchange = function () { req.result.close(); };
        ok(req.result);
      };
      req.onerror = function () { no(req.error); };
    });
  }
  function tx(store, mode, work) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(store, mode), result = work(t.objectStore(store));
        t.oncomplete = function () { d.close(); ok(result && result.result); };
        t.onerror = t.onabort = function () { d.close(); no(t.error); };
      });
    });
  }
  function all(store) {
    return tx(store, 'readonly', function (st) { return st.getAll(); }).then(function (rows) { return rows || []; });
  }
  /** Alle Playlists; die erste gibt es immer (auch für Titel aus früheren Versionen). */
  function lists() {
    return all('lists').then(function (rows) {
      if (rows.length) return rows;
      var first = { id: 1, name: 'Meine Playlist' };
      return tx('lists', 'readwrite', function (st) { st.put(first); }).then(function () { return [first]; });
    });
  }
  function inList(row, id) { return (row.list || 1) === id; }
  /** Die Titel der gewählten Playlist in ihrer Reihenfolge */
  function list() {
    var id = current();
    return all('tracks').then(function (rows) {
      var mine = rows.filter(function (r) { return inList(r, id); }).sort(function (x, y) { return x.pos - y.pos; });
      if (id === current()) cache = mine;
      return mine;
    });
  }
  function add(files) {
    var id = current();
    return list().then(function (rows) {
      var pos = rows.length ? rows[rows.length - 1].pos + 1 : 0;
      return tx('tracks', 'readwrite', function (st) {
        files.forEach(function (f) { st.add({ name: f.name.replace(/\.[^.]+$/, ''), blob: f, pos: pos++, list: id }); });
      });
    });
  }
  function remove(id) { return tx('tracks', 'readwrite', function (st) { st.delete(id); }); }
  function reorder(rows) {
    return tx('tracks', 'readwrite', function (st) { rows.forEach(function (r, i) { r.pos = i; st.put(r); }); });
  }
  function createList(name) {
    return lists().then(function (rows) {
      var id = rows.reduce(function (m, r) { return Math.max(m, r.id); }, 0) + 1;
      return tx('lists', 'readwrite', function (st) { st.put({ id: id, name: name }); }).then(function () { choose(id); });
    });
  }
  /** Löscht die gewählte Playlist samt Titeln; eine bleibt immer. */
  function removeList() {
    var id = current();
    return lists().then(function (rows) {
      if (rows.length < 2) return;
      return all('tracks').then(function (tracks) {
        return tx('tracks', 'readwrite', function (st) {
          tracks.forEach(function (t) { if (inList(t, id)) st.delete(t.id); });
        });
      }).then(function () {
        return tx('lists', 'readwrite', function (st) { st.delete(id); });
      }).then(function () {
        choose(rows.filter(function (r) { return r.id !== id; })[0].id);
      });
    });
  }
  function clear() {
    return tx('tracks', 'readwrite', function (st) { st.clear(); }).then(function () {
      return tx('lists', 'readwrite', function (st) { st.clear(); });
    });
  }

  /** Kann der Browser die Datei abspielen? Im Zweifel (keine Antwort) ja. */
  function playable(file) {
    return new Promise(function (ok) {
      var probe = new Audio(), url = URL.createObjectURL(file);
      function done(result) {
        clearTimeout(timer);
        probe.onloadedmetadata = probe.onerror = null;
        probe.removeAttribute('src');
        URL.revokeObjectURL(url);
        ok(result);
      }
      var timer = setTimeout(function () { done(true); }, 8000);
      probe.onloadedmetadata = function () { done(true); };
      probe.onerror = function () { done(false); };
      probe.preload = 'metadata';
      probe.src = url;
    });
  }

  /* ---------- Wiedergabe ---------- */
  function player() {
    if (!audio) {
      audio = new Audio();
      audio.addEventListener('ended', function () { failed = 0; next(); });
      // Ein Titel, der sich nicht abspielen lässt, wird übersprungen (höchstens einmal rundum)
      audio.addEventListener('error', function () { if (++failed < queue.length) next(); });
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
  function next(step) {
    if (!queue.length) return;
    at = (at + (step === -1 ? queue.length - 1 : 1)) % queue.length;
    held = false;
    var p = load(queue[at]);
    if (p && p.catch) p.catch(function () {});
    showState();
  }
  /** Startet `kind` ('beat' | 'own'), ohne Angabe die im Bildschirmschoner
      eingestellte Musik. Wird abgelehnt, wenn der Browser ohne Antippen nichts
      abspielen darf. Ergibt false, wenn es nichts abzuspielen gibt. */
  function start(kind) {
    var s = G.store.state.settings, mine = ++run;
    kind = kind || s.music;
    function begin(items) {
      if (mine !== run || !items.length) return false;
      queue = s.musicShuffle ? shuffled(items) : items.slice();
      at = 0;
      held = false;
      failed = 0;
      return load(queue[0]).then(function () {
        if (mine !== run) { player().pause(); return false; }
        showState();
        return true;
      });
    }
    if (kind !== 'beat' && kind !== 'own') return Promise.resolve(false);
    try {
      if (kind === 'beat') return Promise.resolve(begin([{ url: BEAT }]));
      if (cache && cache.length) return Promise.resolve(begin(cache));
    } catch (e) { return Promise.reject(e); }
    return list().then(begin);
  }
  function stop() {
    run++;
    held = false;
    queue = [];
    if (audio) { audio.pause(); release(); audio.removeAttribute('src'); }
    showState();
  }
  function isOn() { return !!queue.length; }
  function isPlaying() { return isOn() && !held; }
  /** Kachel im Training: starten, anhalten, weiterspielen. Gestartet wird die
      zuletzt gewählte Musik, beim ersten Mal der Fitness-Beat. */
  function toggle() {
    if (!isOn()) return start(G.store.state.settings.trainMusic || 'beat');
    held = !held;
    if (held) { player().pause(); return Promise.resolve(true); }
    return Promise.resolve(player().play()).then(function () { return true; });
  }
  function title() {
    if (!queue.length) return '';
    return queue[at].url ? 'Fitness-Beat' : queue[at].name;
  }

  /* ---------- Musik während des Trainings ---------- */
  /** Leiste am unteren Rand, nur im Bereich „Training“ (in den Einstellungen abschaltbar) */
  function showBar() {
    var bar = document.getElementById('musicBar'), s = G.store && G.store.state;
    var wanted = !!s && s.onboarded && s.settings.musicBar !== false &&
      !!(G.app && G.app.view && G.app.view() === 'workout');
    document.body.classList.toggle('has-musicbar', wanted);
    if (!wanted) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'musicBar';
      bar.className = 'music-bar';
      bar.innerHTML = '<span class="music-bar__note" aria-hidden="true">\u266A</span><button type="button" class="music-bar__next" data-bar="prev">\u23EE\uFE0E</button><button type="button" class="music-chip__btn" data-bar="toggle"></button>' +
        '<button type="button" class="music-bar__next" data-bar="next">\u23ED\uFE0E</button><span class="music-bar__title"></span><button type="button" class="music-bar__more" data-bar="more"></button>';
      bar.addEventListener('click', function (e) {
        var t = e.target.closest('[data-bar]');
        if (!t) return;
        var what = t.getAttribute('data-bar');
        if (what === 'more') openPanel(); else if (what === 'next') next(); else if (what === 'prev') next(-1); else control();
      });
      document.body.appendChild(bar);
    }
    var btn = bar.querySelector('[data-bar="toggle"]');
    btn.textContent = isPlaying() ? '\u23F8\uFE0E' : '\u25B6\uFE0E';
    btn.classList.toggle('is-playing', isPlaying());
    btn.setAttribute('aria-label', tr('Abspielen oder Pause'));
    // Nur während Musik läuft oder angehalten ist steht da, was es ist
    bar.querySelector('.music-bar__title').textContent = isOn() ? title() : '';
    var back = bar.querySelector('[data-bar="prev"]');
    back.disabled = !isOn();
    back.setAttribute('aria-label', tr('Voriger Titel'));
    var skip = bar.querySelector('[data-bar="next"]');
    skip.disabled = !isOn();
    skip.setAttribute('aria-label', tr('⏭ Nächster Titel').replace(/^\S+\s/, ''));
    var more = bar.querySelector('.music-bar__more');
    more.innerHTML = G.u.icon('more', 24);
    more.setAttribute('aria-label', tr('Wählen'));
  }
  function showState() {
    if (typeof document === 'undefined') return;
    showBar();
    var chip = document.querySelector('.music-chip b');
    if (chip) chip.textContent = tr(!isOn() ? 'Musik' : held ? 'Musik pausiert' : 'Musik an');
    var btn = document.querySelector('[data-act="music-toggle"]');
    if (btn) btn.textContent = isPlaying() ? '\u23F8\uFE0E' : '\u25B6\uFE0E';
    var now = document.getElementById('musicNow');
    if (now) now.textContent = isOn() ? '♪ ' + title() : tr('Keine Musik');
  }
  function openPanel() {
    list().then(showState, function () {});
    G.u.openSheet('Musik im Training',
      '<p class="music__now" id="musicNow"></p>' +
      '<div class="btn-row"><button type="button" class="btn btn--sm" data-m="beat">Fitness-Beat</button>' +
      '<button type="button" class="btn btn--sm" data-m="own">Meine Playlist</button></div>' +
      '<div class="btn-row music__controls"><button type="button" class="btn btn--sm" data-m="next">⏭ Nächster Titel</button>' +
      '<button type="button" class="btn btn--sm" data-m="stop">■ Stopp</button></div>' +
      '<div id="musicPanelList"></div>',
      function (body) {
        mountList(body.querySelector('#musicPanelList'));
        body.addEventListener('click', function (e) {
          var t = e.target.closest('[data-m]');
          if (!t) return;
          var what = t.getAttribute('data-m');
          if (what === 'stop') { stop(); showState(); return; }
          if (what === 'next') { next(); showState(); return; }
          G.store.state.settings.trainMusic = what;
          G.store.save();
          start(what).then(function (ok) {
            showState();
            if (!ok) G.u.toast('Musik', 'Füge zuerst Titel zur Playlist hinzu.', 'ok');
          }, function () { G.u.toast('Musik', 'Abspielen nicht möglich. Tippe noch einmal.', 'warn'); });
        });
        showState();
      });
  }

  /* ---------- Playlist in den Einstellungen ---------- */
  function tr(text) { return G.i18n ? G.i18n.translate(text) : text; }

  function mountList(el) {
    if (!el) return;
    el.innerHTML = '<div class="music__lists"><select class="select music__pick" aria-label="Playlist"></select>' +
      '<button type="button" class="btn btn--sm music__dellist">Liste löschen</button></div>' +
      '<div class="music__lists"><input class="input music__name" type="text" maxlength="30" placeholder="Name der neuen Liste">' +
      '<button type="button" class="btn btn--sm music__newlist">+ Neue Liste</button></div>' +
      '<label class="btn btn--sm music__add">+ Titel hinzufügen<input type="file" accept="' + ACCEPT + '" multiple hidden></label>' +
      '<p class="field__hint music__note">MP3, M4A, WAV, OGG, FLAC oder Videos (MP4, MOV, WEBM) – von Videos läuft nur der Ton. Die Titel bleiben auf diesem Gerät.</p>' +
      '<ol class="music__list"></ol>';
    var ol = el.querySelector('ol'), note = el.querySelector('.music__note'), rows = [];
    var pick = el.querySelector('.music__pick'), name = el.querySelector('.music__name'), del = el.querySelector('.music__dellist');
    var sure = false;

    function fail() { note.textContent = tr('Der Titel konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.'); }
    function askAgain(on) {
      sure = on;
      del.textContent = tr(on ? 'Wirklich löschen?' : 'Liste löschen');
      del.classList.toggle('btn--danger', on);
    }
    function draw() {
      askAgain(false);
      return lists().then(function (ls) {
        if (!ls.some(function (l) { return l.id === current(); })) choose(ls[0].id);
        pick.innerHTML = '';
        ls.forEach(function (l) {
          var o = document.createElement('option');
          o.value = l.id;
          o.textContent = l.id === 1 && l.name === 'Meine Playlist' ? tr(l.name) : l.name;
          o.selected = l.id === current();
          pick.appendChild(o);
        });
        del.disabled = ls.length < 2;
        return list();
      }).then(function (r) {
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
        if (G.i18n) G.i18n.apply(ol);
      });
    }
    /** Läuft gerade eine eigene Liste, spielt danach die neu gewählte */
    function switched() {
      var playing = isOn() && !queue[at].url;
      draw().then(function () {
        if (!playing) return;
        stop();
        if (rows.length) start('own').catch(function () {});
      }, fail);
    }
    pick.addEventListener('change', function () { choose(+pick.value); switched(); });
    el.querySelector('.music__newlist').addEventListener('click', function () {
      var text = name.value.trim();
      if (!text) { name.focus(); return; }
      name.value = '';
      createList(text).then(draw, fail);
    });
    del.addEventListener('click', function () {
      if (!sure) { askAgain(true); return; }
      removeList().then(switched, fail);
    });
    el.querySelector('input[type=file]').addEventListener('change', function () {
      var files = [].slice.call(this.files || []);
      this.value = '';
      if (!files.length) return;
      Promise.all(files.map(playable)).then(function (can) {
        var good = files.filter(function (f, i) { return can[i]; });
        var bad = files.filter(function (f, i) { return !can[i]; });
        return (good.length ? add(good) : Promise.resolve()).then(draw).then(function () {
          if (bad.length) note.textContent = tr('Nicht abspielbar:') + ' ' + bad.map(function (f) { return f.name; }).join(', ');
        });
      }).catch(fail);
    });
    ol.addEventListener('click', function (e) {
      var b = e.target.closest('[data-do]');
      if (!b) return;
      var i = +b.parentNode.getAttribute('data-i'), what = b.getAttribute('data-do');
      var job = what === 'del' ? remove(rows[i].id) : reorder(moved(rows, i, what === 'up' ? -1 : 1));
      job.then(draw, fail);
    });
    if (G.i18n) G.i18n.apply(el);
    draw().catch(fail);
  }

  var training = false;
  // „Alle Daten löschen“ entfernt auch die eigenen Titel
  if (G.store && G.store.subscribe) {
    G.store.subscribe(function (state, reason) {
      if (reason === 'wipe') { stop(); cache = null; clear().catch(function () {}); }
      // Training beendet oder abgebrochen: die Musik hört mit auf
      else if (/^session-(finished|abort)/.test(reason || '') || (training && !state.session)) stop();
      training = !!state.session;
      showState();
    });
  }

  /** Der Knopf auf der Kachel; meldet, wenn nichts abgespielt werden kann */
  function control() {
    toggle().then(function (ok) {
      showState();
      if (!ok) G.u.toast('Musik', 'Füge zuerst Titel zur Playlist hinzu.', 'ok');
    }, function () { showState(); G.u.toast('Musik', 'Abspielen nicht möglich. Tippe noch einmal.', 'warn'); });
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('load', function () { setTimeout(showState, 0); });
  }

  G.music = { start: start, stop: stop, isOn: isOn, isPlaying: isPlaying, control: control, openPanel: openPanel, showState: showState, mountList: mountList, moved: moved, shuffled: shuffled };
})(G04Fit);
