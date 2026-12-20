/* ============================================================
   G04Fit — Cloud-Sync über die eigene Synology (Einstellungen)

   Steuerung (G.syncCtl) und Seite „Cloud-Sync“. Der Abgleich läuft
   Ende-zu-Ende verschlüsselt über einen WebDAV-Server, den du selbst
   betreibst (Anleitung: docs/SYNOLOGY_SYNC.md). Kern: js/sync-core.js,
   Zustandsbrücke: js/sync-store.js.
   ============================================================ */
(function (G) {
  'use strict';
  var u = G.u;
  G.views = G.views || {};
  var core = G.sync;

  var CFG_KEY = 'gofit.sync.cfg';
  var META_KEY = 'gofit.sync.meta';
  var USER_RE = /^[A-Za-z0-9._-]{3,32}$/;

  /* ---------- Texte (Deutsch ist die Quelle, Englisch kommt aus dieser Liste) ---------- */
  var EN = {
    'Cloud-Sync': 'Cloud sync',
    'Eigene Synology, Ende-zu-Ende verschlüsselt': 'Your own Synology, end-to-end encrypted',
    'Synchronisation einrichten': 'Set up synchronisation',
    'Gleiche Training, Gewichte und Profil zwischen deinen Geräten über deine eigene Synology ab. Auf dem Server liegen nur verschlüsselte Daten: Ohne dein Sync-Passwort kann niemand sie lesen, auch die Synology nicht.':
      'Keep workouts, weights and profile in step across your devices through your own Synology. Only encrypted data is stored on the server: nobody can read it without your sync password, not even the Synology.',
    'Server-Adresse': 'Server address',
    'Benutzername': 'User name',
    'Server-Passwort': 'Server password',
    'Zugang zum Server. Das ist nicht das Sync-Passwort.': 'Access to the server. This is not the sync password.',
    'Sync-Passwort': 'Sync password',
    'Wiederholen (nur beim ersten Gerät)': 'Repeat (first device only)',
    'Das Sync-Passwort verschlüsselt deine Daten und wird nirgends gespeichert. Auf dem ersten Gerät legst du es fest, auf jedem weiteren gibst du dasselbe ein. Geht es verloren, sind die Daten auf dem Server nicht mehr lesbar.':
      'The sync password encrypts your data and is never stored. You choose it on the first device and enter the same one on every other device. If you lose it, the data on the server can no longer be read.',
    'Einladung oder Link einfügen (optional)': 'Paste invitation or link (optional)',
    'Fügt Adresse, Benutzername und Server-Passwort ein.': 'Fills in address, user name and server password.',
    'Einladung erkannt': 'Invitation recognised',
    'Prüfe die Angaben und tippe auf „Verbinden“.': 'Check the details and tap “Connect”.',
    'Verbinden': 'Connect',
    'Verbinde …': 'Connecting …',
    'Das Prüfen des Passworts kann auf dem Handy bis zu 30 Sekunden dauern. Bitte nicht abbrechen.':
      'Checking the password can take up to 30 seconds on a phone. Please do not cancel.',
    'Auf dem iPhone sind Safari und die App vom Home-Bildschirm getrennt: Jedes hat seinen eigenen Speicher. Richte die Synchronisation dort ein, wo du trainierst. Wird die Home-Bildschirm-App gelöscht, ist ihr lokaler Stand weg; die Kopie auf dem Server bleibt und lässt sich nach dem erneuten Verbinden mit dem Sync-Passwort wiederherstellen.':
      'On iPhone, Safari and the Home Screen app are separate: each has its own storage. Set up synchronisation where you train. If you delete the Home Screen app its local data is gone; the copy on the server stays and can be restored by connecting again with the sync password.',
    'Verbunden': 'Connected',
    'Server': 'Server',
    'Benutzer': 'User',
    'Letzter Abgleich': 'Last sync',
    'noch nie': 'never',
    'gerade eben': 'just now',
    'Jetzt abgleichen': 'Sync now',
    'Gleiche ab …': 'Syncing …',
    'Trennen': 'Disconnect',
    'Zweites Gerät einrichten': 'Set up a second device',
    'Kopiert Link und Server-Passwort für DEIN anderes Gerät. Das Sync-Passwort gehört nicht dazu. Nur für deine eigenen Geräte: Wer das Server-Passwort kennt, hat Zugriff auf deinen Ordner. Andere Personen bekommen von dir einen eigenen Server-Zugang.':
      'Copies a link and the server password for YOUR other device. The sync password is not included. Only for your own devices: anyone who knows the server password can reach your folder. Other people get their own server access from you.',
    'Einrichtung kopieren': 'Copy setup',
    'Kopiert': 'Copied',
    'Einrichtung für das zweite Gerät liegt in der Zwischenablage. Danach löschen.': 'The setup for the second device is in the clipboard. Delete it afterwards.',
    'Letzter Fehler': 'Last error',
    'Synchronisation fehlgeschlagen': 'Synchronisation failed',
    'Synchronisation getrennt': 'Synchronisation disconnected',
    'Die Daten auf dem Server bleiben erhalten.': 'The data on the server is kept.',
    'Synchronisation trennen': 'Disconnect synchronisation',
    'Dieses Gerät gleicht nicht mehr ab. Die Daten auf dem Server und auf diesem Gerät bleiben erhalten.':
      'This device will stop syncing. The data on the server and on this device is kept.',
    'Abgeglichen': 'Synced',
    'Cloud-Sync einwilligen': 'Allow cloud sync',
    'Mit der Synchronisation werden die Bereiche, in die du eingewilligt hast (Profil, Historie), verschlüsselt an deinen eigenen Server gesendet. Es gibt keinen Dienst von G04Fit dazwischen. Du kannst die Einwilligung jederzeit unter „Datenschutz & Sicherung“ widerrufen.':
      'The areas you have consented to (profile, history) are sent encrypted to your own server. There is no G04Fit service in between. You can withdraw consent at any time under “Privacy & backup”.',
    'Einverstanden': 'Agree',
    'Zuerst einwilligen': 'Consent first',
    'Aktiviere unter „Datenschutz & Sicherung“ mindestens „Profil, Foto & Einstellungen speichern“ oder „Trainingshistorie & Rekorde“. Ohne gespeicherte Daten gibt es nichts abzugleichen.':
      'Under “Privacy & backup”, turn on at least “Save profile, photo & settings” or “Workout history & records”. Without stored data there is nothing to sync.',
    'Bitte Server-Adresse eingeben.': 'Please enter the server address.',
    'Bitte Benutzername und Server-Passwort eingeben.': 'Please enter user name and server password.',
    'Der Benutzername darf 3 bis 32 Zeichen haben: Buchstaben, Ziffern, Punkt, Strich und Unterstrich.':
      'The user name must be 3 to 32 characters: letters, digits, dot, dash and underscore.',
    'Bitte ein Sync-Passwort eingeben.': 'Please enter a sync password.',
    'Der Server ist nur mit https:// erreichbar. Bitte die Adresse mit https beginnen.':
      'The server is only reachable via https://. Please start the address with https.',
    'Hilfe': 'Help',
    'Tipp: Öffne im Browser': 'Tip: open in your browser',
    'Beim Passwort-Fehler: Auf einem zweiten Gerät gilt das Sync-Passwort des ERSTEN Geräts. Das Server-Passwort ist ein anderes und hilft hier nicht.':
      'If the password is rejected: on a second device the sync password of the FIRST device applies. The server password is a different one and does not help here.',
    'Das Sync-Passwort ist falsch.': 'The sync password is wrong.',
    'Das Sync-Passwort braucht mindestens 8 Zeichen.': 'The sync password needs at least 8 characters.',
    'Die beiden Sync-Passwörter stimmen nicht überein.': 'The two sync passwords do not match.',
    'Bitte eine gültige Server-Adresse eingeben.': 'Please enter a valid server address.',
    'Benutzername oder Passwort für den Server ist falsch.': 'The user name or password for the server is wrong.',
    'Server nicht erreichbar. Prüfe Adresse und Internetverbindung und ob der Sync-Dienst auf der Synology läuft.':
      'Server not reachable. Check the address, your internet connection and whether the sync service is running on the Synology.',
    'Die Daten wurden gleichzeitig geändert. Bitte erneut versuchen.': 'The data was changed at the same time. Please try again.',
    'Der Server hat die Anfrage abgelehnt.': 'The server rejected the request.',
    'Die Sync-Datei auf dem Server ist beschädigt.': 'The sync file on the server is damaged.',
    'Auf dem Server fehlt die Sync-Datei. Bitte die Synchronisation neu einrichten.': 'The sync file is missing on the server. Please set up synchronisation again.',
    'Die Daten auf dem Server gehören zu einem anderen Sync-Passwort. Bitte die Synchronisation neu einrichten.':
      'The data on the server belongs to a different sync password. Please set up synchronisation again.',
    'Technische Details': 'Technical details',
    'Anzeigen': 'Show',
    'Verbergen': 'Hide',

    /* Datenschutz & Sicherung */
    'Cloud-Sync über die eigene Synology': 'Cloud sync via your own Synology',
    'Profil, Gewichtsverlauf und Trainingshistorie (soweit du oben eingewilligt hast) werden Ende-zu-Ende verschlüsselt auf deinen eigenen Server übertragen und mit deinen anderen Geräten abgeglichen. Einen Dienst von G04Fit gibt es dabei nicht.':
      'Profile, weight history and workout history (as far as you consented above) are transferred end-to-end encrypted to your own server and synced with your other devices. There is no G04Fit service involved.',
    'Verschlüsselte Daten auf deinem Server; Server-Zugang und Sync-Schlüssel auf diesem Gerät':
      'Encrypted data on your server; server access and sync key on this device',
    'Wenn du den Cloud-Sync einschaltest (eigene Einwilligung), überträgt G04Fit die Bereiche, in die du eingewilligt hast (Profil und Einstellungen, Gewichtsverlauf, Trainings-Avatar, Trainingshistorie, Level und XP), verschlüsselt an den WebDAV-Server, den du selbst betreibst, zum Beispiel auf deiner Synology. Die Verschlüsselung (AES-256-GCM) findet auf deinem Gerät statt; der Schlüssel entsteht aus deinem Sync-Passwort, das weder gespeichert noch an den Server gesendet wird. Der Server und alle, die ihn betreiben oder mitlesen, sehen nur Chiffretext, Dateigrößen und Änderungszeitpunkte. Es gibt keinen Dienst von G04Fit dazwischen und keine Weitergabe an Dritte. Server-Adresse, Benutzername, Server-Passwort und der Sync-Schlüssel liegen im lokalen Speicher dieses Browsers (wie Profil und Historie, ebenfalls unverschlüsselt). Nicht übertragen werden die laufende Einheit, Erinnerungen und die Push-Anmeldung. Beim Widerruf der Einwilligung oder beim Trennen endet der Abgleich auf diesem Gerät; die Daten auf deinem Server löschst du dort selbst (Ordner G04Fit). Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).':
      'If you turn on cloud sync (separate consent), G04Fit transfers the areas you have consented to (profile and settings, weight history, training avatar, workout history, level and XP), encrypted, to the WebDAV server you run yourself, for example on your Synology. Encryption (AES-256-GCM) happens on your device; the key is derived from your sync password, which is neither stored nor sent to the server. The server and anyone who runs it or listens in only see ciphertext, file sizes and change times. There is no G04Fit service in between and no disclosure to third parties. Server address, user name, server password and the sync key are kept in this browser’s local storage (like profile and history, also unencrypted). The running workout, reminders and the push registration are not transferred. If you withdraw consent or disconnect, syncing stops on this device; you delete the data on your server yourself (folder G04Fit). The legal basis is your consent (Art. 6(1)(a) GDPR).'
  };
  if (G.i18n && G.i18n.extend) G.i18n.extend(EN);
  function tr(s) { return G.i18n ? G.i18n.translate(s) : s; }

  /* ---------- Speicher dieses Geräts ---------- */
  function readJson(key) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeJson(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* voll/gesperrt */ } }

  var adapter = core.createAdapter({
    core: core,
    state: function () { return G.store.state; },
    loadMeta: function () { return readJson(META_KEY) || {}; },
    saveMeta: function (m) { writeJson(META_KEY, m); },
    now: function () { return Date.now(); },
    checkRecord: function (exId, sets, day) { return G.store.checkRecord(exId, sets, day); },
    recomputeStreak: function () { return G.store.recomputeStreak(); },
    commit: function (reason) { G.store.commit(reason); }
  });

  /* ---------- Fehler ---------- */
  function errorOf(e) {
    if (e && e.name === 'SyncError') return e;
    return core.SyncError('server', 'Der Server hat die Anfrage abgelehnt.', String(e && e.message || e));
  }
  function helpFor(code) {
    if (code === 'bad-password') return 'Beim Passwort-Fehler: Auf einem zweiten Gerät gilt das Sync-Passwort des ERSTEN Geräts. Das Server-Passwort ist ein anderes und hilft hier nicht.';
    return '';
  }
  function showError(err, title) {
    var e = errorOf(err);
    var help = helpFor(e.code);
    u.openSheet(title || 'Synchronisation fehlgeschlagen',
      '<div class="stack"><div class="note note--danger">' + u.icon('warn', 18) + '<div>' +
      '<b>' + u.esc(tr(e.messageDe)) + '</b>' +
      (help ? '<p style="margin:8px 0 0">' + u.esc(tr(help)) + '</p>' : '') +
      (e.code === 'network' ? '<p class="small" style="margin:8px 0 0">' + u.esc(tr('Tipp: Öffne im Browser')) +
        ' <code>' + u.esc(serverBase()) + '__webdav__/health</code> → OK</p>' : '') +
      '</div></div>' +
      (e.details ? '<details><summary class="small muted">' + u.esc(tr('Technische Details')) + '</summary>' +
        '<p class="small muted" style="word-break:break-all">' + u.esc(e.details) + '</p></details>' : '') +
      '<div class="btn-row" style="justify-content:flex-end"><button class="btn btn--primary" data-act="ok">OK</button></div></div>',
      function (body) { body.querySelector('[data-act="ok"]').onclick = function () { u.closeSheet(); }; });
  }
  function serverBase() {
    var c = ctl.config();
    try { return core.normalizeUrl(c ? c.url : '').toString(); } catch (e) { return ''; }
  }

  /* ---------- Steuerung ---------- */
  var timer = null, debounceTimer = null, lastShownError = '', booted = false;
  var ctl = G.syncCtl = {
    busy: false,
    lastError: null,

    config: function () { return readJson(CFG_KEY); },
    connected: function () { return !!ctl.config() && G.store.hasConsent('sync'); },
    saveConfig: function (c) { writeJson(CFG_KEY, c); },

    transport: function (c) {
      return core.WebDavTransport({ url: c.url, username: c.user, password: c.pass });
    },

    /** Verbindet dieses Gerät und führt den ersten Abgleich aus. */
    connect: async function (f) {
      var transport = core.WebDavTransport({ url: f.url, username: f.user, password: f.pass });
      var res = await core.connect(transport, { password: f.syncPassword, repeat: f.repeat });
      var cfg = { url: f.url, user: f.user, pass: f.pass, key: res.key, device: res.device, last: null };
      ctl.saveConfig(cfg);
      try { localStorage.removeItem(META_KEY); } catch (e) { /* egal */ }
      try {
        await ctl.run(true, true);
      } catch (e) {
        ctl.disconnect(); // halb eingerichtet ist schlechter als gar nicht
        throw e;
      }
      ctl.start();
      return res;
    },

    disconnect: function () {
      ctl.stop();
      try { localStorage.removeItem(CFG_KEY); localStorage.removeItem(META_KEY); } catch (e) { /* egal */ }
      ctl.lastError = null; lastShownError = '';
    },

    /** Ein Abgleich. manual: Fehler sofort anzeigen. */
    run: async function (manual, rethrow) {
      var cfg = ctl.config();
      if (!cfg || !G.store.hasConsent('sync') || ctl.busy) return null;
      if (!manual && navigator.onLine === false) return null;
      ctl.busy = true; refreshStatus();
      try {
        var result = await core.sync(ctl.transport(cfg), cfg, adapter.getLocal, adapter.apply);
        var changed = adapter.finish(result);
        cfg.last = Date.now();
        ctl.saveConfig(cfg);
        ctl.lastError = null; lastShownError = '';
        ctl.busy = false;
        if (changed) refreshView();
        refreshStatus();
        return result;
      } catch (e) {
        ctl.busy = false;
        var err = errorOf(e);
        ctl.lastError = { code: err.code, message: err.messageDe, details: err.details, at: Date.now() };
        refreshStatus();
        // Jede Meldung sichtbar: bei Hand-Abgleich immer, im Hintergrund einmal je Fehler
        if (rethrow) throw err;
        if (manual || lastShownError !== err.messageDe) {
          lastShownError = err.messageDe;
          if (document.getElementById('sheet') && document.getElementById('sheet').hidden) showError(err);
        }
        return null;
      }
    },

    /** Zeitgeber starten: beim Start, alle 5 Minuten, beim Zurückkehren, nach Änderungen. */
    start: function () {
      if (timer) return;
      timer = setInterval(function () { ctl.run(false); }, 5 * 60 * 1000);
    },
    stop: function () {
      if (timer) { clearInterval(timer); timer = null; }
      if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
    },
    boot: function () {
      if (booted) return; booted = true;
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && ctl.connected()) ctl.run(false);
      });
      G.store.subscribe(function (s, reason) {
        if (reason === 'sync' || reason === 'consent' || !ctl.connected()) return;
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () { ctl.run(false); }, 8000);
      });
      if (ctl.connected()) { ctl.start(); setTimeout(function () { ctl.run(false); }, 2500); }
    }
  };

  /** Ansicht nach übernommenen Daten neu zeichnen – nie mitten in einer Eingabe oder laufenden Einheit. */
  function refreshView() {
    var a = document.activeElement;
    if (G.store.state.session) return;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    if (document.getElementById('sheet') && !document.getElementById('sheet').hidden) return;
    try { G.app.rerender(); } catch (e) { /* egal */ }
  }

  /* ---------- Einladung (Link + Zeile „Server-Passwort: …“) ---------- */
  function parseInvite(text) {
    var urls = String(text || '').match(/https?:\/\/[^\s<>"]+/g) || [];
    for (var i = 0; i < urls.length; i++) {
      var q;
      try { q = new URL(urls[i]).searchParams; } catch (e) { continue; }
      var server = q.get('sync'), user = q.get('user');
      if (!server || !user || !USER_RE.test(user)) continue;
      try { if (core.normalizeUrl(server).protocol !== 'https:') continue; } catch (e) { continue; }
      var pw = /(?:Server-Passwort|Server password):\s*(\S+)/i.exec(text);
      return { server: server.trim(), user: user, password: pw ? pw[1] : '' };
    }
    return null;
  }
  function launchInvite() {
    try { return parseInvite(location.href); } catch (e) { return null; }
  }
  function appUrl() { return location.origin + location.pathname; }
  function inviteMessage(cfg) {
    var link = appUrl() + '?sync=' + encodeURIComponent(cfg.url) + '&user=' + encodeURIComponent(cfg.user);
    return 'G04Fit – Synchronisation einrichten\n' + link + '\nServer-Passwort: ' + cfg.pass;
  }

  /* ---------- Seite ---------- */
  function ago(ts) {
    if (!ts) return tr('noch nie');
    var s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return tr('gerade eben');
    var d = new Date(ts);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  var prefill = null;

  /** Passwortfeld mit Knopf „Anzeigen / Verbergen“. */
  function pw(input) {
    return '<span class="pw">' + input +
      '<button type="button" class="pw__t" data-act="pw-toggle" aria-pressed="false">Anzeigen</button></span>';
  }

  function form() {
    var p = prefill || launchInvite() || {};
    return '<div class="card stack">' +
      '<h3 class="row" style="margin:0;gap:8px">' + u.icon('lock', 18) + '<span>Synchronisation einrichten</span></h3>' +
      '<p class="muted small" style="margin:0">Gleiche Training, Gewichte und Profil zwischen deinen Geräten über deine eigene Synology ab. ' +
      'Auf dem Server liegen nur verschlüsselte Daten: Ohne dein Sync-Passwort kann niemand sie lesen, auch die Synology nicht.</p>' +
      '<div class="field"><label for="syInvite">Einladung oder Link einfügen (optional)</label>' +
      '<textarea class="input" id="syInvite" rows="2" autocomplete="off" spellcheck="false"></textarea>' +
      '<span class="field__hint">Fügt Adresse, Benutzername und Server-Passwort ein.</span></div>' +
      '<div class="field"><label for="syUrl">Server-Adresse</label>' +
      '<input class="input" id="syUrl" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
      'placeholder="https://name.myfritz.net:7443" value="' + u.esc(p.server || '') + '"></div>' +
      '<div class="field"><label for="syUser">Benutzername</label>' +
      '<input class="input" id="syUser" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + u.esc(p.user || '') + '"></div>' +
      '<div class="field"><label for="syPass">Server-Passwort</label>' +
      pw('<input class="input" id="syPass" type="password" autocomplete="off" value="' + u.esc(p.password || '') + '">') +
      '<span class="field__hint">Zugang zum Server. Das ist nicht das Sync-Passwort.</span></div>' +
      '<div class="field"><label for="syKey">Sync-Passwort</label>' +
      pw('<input class="input" id="syKey" type="password" autocomplete="new-password">') + '</div>' +
      '<div class="field"><label for="syKey2">Wiederholen (nur beim ersten Gerät)</label>' +
      pw('<input class="input" id="syKey2" type="password" autocomplete="new-password">') +
      '<span class="field__hint">Das Sync-Passwort verschlüsselt deine Daten und wird nirgends gespeichert. Auf dem ersten Gerät legst du es fest, ' +
      'auf jedem weiteren gibst du dasselbe ein. Geht es verloren, sind die Daten auf dem Server nicht mehr lesbar.</span></div>' +
      '<div class="note note--neon">' + u.icon('info', 18) + '<div class="small">Auf dem iPhone sind Safari und die App vom Home-Bildschirm getrennt: ' +
      'Jedes hat seinen eigenen Speicher. Richte die Synchronisation dort ein, wo du trainierst. Wird die Home-Bildschirm-App gelöscht, ist ihr lokaler Stand weg; ' +
      'die Kopie auf dem Server bleibt und lässt sich nach dem erneuten Verbinden mit dem Sync-Passwort wiederherstellen.</div></div>' +
      '<p class="muted small" id="syBusy" hidden>Das Prüfen des Passworts kann auf dem Handy bis zu 30 Sekunden dauern. Bitte nicht abbrechen.</p>' +
      '<button class="btn btn--primary btn--block" type="button" id="syConnect" data-act="connect">' + u.icon('refresh', 16) + ' Verbinden</button>' +
      '</div>';
  }

  function status() {
    var cfg = ctl.config() || {};
    var host = ''; try { host = new URL(core.normalizeUrl(cfg.url)).host; } catch (e) { host = cfg.url || ''; }
    var err = ctl.lastError;
    return '<div class="card stack" id="syStatus">' +
      '<div class="row row--wrap" style="gap:8px"><span class="pill pill--neon">' + u.icon('check', 12) + 'Verbunden</span>' +
      '<span class="pill pill--muted tiny">' + u.esc(host) + '</span></div>' +
      '<div class="small muted"><span>Benutzer</span> <b>' + u.esc(cfg.user || '') + '</b> · <span>Letzter Abgleich</span> <b id="syLast">' + u.esc(ago(cfg.last)) + '</b></div>' +
      (err ? '<div class="note note--danger" id="syErr">' + u.icon('warn', 18) + '<div><b>' + u.esc(tr('Letzter Fehler')) + ':</b> ' +
        u.esc(tr(err.message)) + '</div></div>' : '') +
      '<div class="btn-row">' +
      '<button class="btn btn--primary" type="button" id="syNow" data-act="now"' + (ctl.busy ? ' disabled' : '') + '>' + u.icon('refresh', 16) + ' ' +
      (ctl.busy ? 'Gleiche ab …' : 'Jetzt abgleichen') + '</button>' +
      '<button class="btn btn--danger" type="button" data-act="off">' + u.icon('trash', 16) + ' Trennen</button></div>' +
      '</div>' +
      '<div class="card stack"><h3 class="row" style="margin:0;gap:8px">' + u.icon('share', 18) + '<span>Zweites Gerät einrichten</span></h3>' +
      '<p class="muted small" style="margin:0">Kopiert Link und Server-Passwort für DEIN anderes Gerät. Das Sync-Passwort gehört nicht dazu. ' +
      'Nur für deine eigenen Geräte: Wer das Server-Passwort kennt, hat Zugriff auf deinen Ordner. Andere Personen bekommen von dir einen eigenen Server-Zugang.</p>' +
      '<button class="btn" type="button" data-act="invite">' + u.icon('share', 16) + ' Einrichtung kopieren</button></div>';
  }

  function refreshStatus() {
    var btn = document.getElementById('syNow');
    if (btn) {
      btn.disabled = ctl.busy;
      btn.innerHTML = u.icon('refresh', 16) + ' ' + tr(ctl.busy ? 'Gleiche ab …' : 'Jetzt abgleichen');
    }
    var last = document.getElementById('syLast');
    var cfg = ctl.config();
    if (last && cfg) last.textContent = ago(cfg.last);
    var errEl = document.getElementById('syErr'), st = document.getElementById('syStatus');
    if (st) {
      if (ctl.lastError && !errEl) {
        var n = u.el('<div class="note note--danger" id="syErr">' + u.icon('warn', 18) + '<div><b>' + u.esc(tr('Letzter Fehler')) + ':</b> ' +
          u.esc(tr(ctl.lastError.message)) + '</div></div>');
        st.insertBefore(n, st.querySelector('.btn-row'));
      } else if (!ctl.lastError && errEl) errEl.remove();
    }
  }

  function field(host, id) { return host.querySelector('#' + id); }

  async function doConnect(host) {
    var url = field(host, 'syUrl').value.trim();
    var user = field(host, 'syUser').value.trim();
    var pass = field(host, 'syPass').value;
    var key = field(host, 'syKey').value;
    var key2 = field(host, 'syKey2').value;
    var s = G.store;

    function bad(msg) { showError(core.SyncError('input', msg), 'Synchronisation einrichten'); }
    if (!url) return bad('Bitte Server-Adresse eingeben.');
    var parsed;
    try { parsed = core.normalizeUrl(url); } catch (e) { return bad(e.messageDe); }
    if (parsed.protocol !== 'https:') return bad('Der Server ist nur mit https:// erreichbar. Bitte die Adresse mit https beginnen.');
    if (!user || !pass) return bad('Bitte Benutzername und Server-Passwort eingeben.');
    if (!USER_RE.test(user)) return bad('Der Benutzername darf 3 bis 32 Zeichen haben: Buchstaben, Ziffern, Punkt, Strich und Unterstrich.');
    if (!key) return bad('Bitte ein Sync-Passwort eingeben.');

    if (!s.hasConsent('profile') && !s.hasConsent('history')) {
      return u.openSheet('Zuerst einwilligen',
        '<div class="stack"><div class="note note--danger">' + u.icon('warn', 18) +
        '<div>Aktiviere unter „Datenschutz & Sicherung“ mindestens „Profil, Foto & Einstellungen speichern“ oder „Trainingshistorie & Rekorde“. ' +
        'Ohne gespeicherte Daten gibt es nichts abzugleichen.</div></div>' +
        '<div class="btn-row" style="justify-content:flex-end"><button class="btn btn--primary" data-act="ok">OK</button></div></div>',
        function (b) { b.querySelector('[data-act="ok"]').onclick = function () { u.closeSheet(); }; });
    }
    if (!s.hasConsent('sync')) {
      var ok = await u.confirmSheet({
        title: 'Cloud-Sync einwilligen', danger: false, ok: 'Einverstanden',
        body: 'Mit der Synchronisation werden die Bereiche, in die du eingewilligt hast (Profil, Historie), verschlüsselt an deinen eigenen Server gesendet. ' +
          'Es gibt keinen Dienst von G04Fit dazwischen. Du kannst die Einwilligung jederzeit unter „Datenschutz & Sicherung“ widerrufen.'
      });
      if (!ok) return;
      s.setConsent('sync', true);
    }

    var btn = field(host, 'syConnect'), busy = field(host, 'syBusy');
    btn.disabled = true; btn.textContent = tr('Verbinde …'); busy.hidden = false;
    try {
      await ctl.connect({ url: url, user: user, pass: pass, syncPassword: key, repeat: key2 });
      prefill = null;
      u.toast('Verbunden', 'Der erste Abgleich ist abgeschlossen.', 'ok');
      G.app.rerender();
    } catch (e) {
      btn.disabled = false; btn.innerHTML = u.icon('refresh', 16) + ' ' + tr('Verbinden'); busy.hidden = true;
      showError(e);
    }
  }

  G.views.sync = {
    title: 'Cloud-Sync',
    sub: 'Eigene Synology, Ende-zu-Ende verschlüsselt',
    render: function () {
      return ctl.connected() ? status() : form();
    },
    mount: function (host) {
      u.on(host, 'click', '[data-act="pw-toggle"]', function (e, t) {
        var input = t.parentNode.querySelector('input');
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        t.setAttribute('aria-pressed', String(show));
        t.textContent = tr(show ? 'Verbergen' : 'Anzeigen');
      });
      u.on(host, 'click', '[data-act="connect"]', function () { doConnect(host); });
      u.on(host, 'input', '#syInvite', function (e, t) {
        var inv = parseInvite(t.value);
        if (!inv) return;
        field(host, 'syUrl').value = inv.server;
        field(host, 'syUser').value = inv.user;
        if (inv.password) field(host, 'syPass').value = inv.password;
        t.value = '';
        u.toast('Einladung erkannt', 'Prüfe die Angaben und tippe auf „Verbinden“.', 'ok');
      });
      u.on(host, 'click', '[data-act="now"]', async function () {
        var r = await ctl.run(true);
        if (r) u.toast('Abgeglichen', '↑ ' + r.uploaded + ' · ↓ ' + r.downloaded + (r.deleted ? ' · ✕ ' + r.deleted : ''), 'ok');
      });
      u.on(host, 'click', '[data-act="off"]', async function () {
        var ok = await u.confirmSheet({
          title: 'Synchronisation trennen', ok: 'Trennen', danger: false,
          body: 'Dieses Gerät gleicht nicht mehr ab. Die Daten auf dem Server und auf diesem Gerät bleiben erhalten.'
        });
        if (!ok) return;
        ctl.disconnect();
        u.toast('Synchronisation getrennt', 'Die Daten auf dem Server bleiben erhalten.', 'ok');
        G.app.rerender();
      });
      u.on(host, 'click', '[data-act="invite"]', async function () {
        var cfg = ctl.config();
        if (!cfg) return;
        await u.copy(inviteMessage(cfg));
        u.toast('Kopiert', 'Einrichtung für das zweite Gerät liegt in der Zwischenablage. Danach löschen.', 'ok', 5000);
      });
    }
  };

  /** Seite ist mit „?sync=…&user=…“ geöffnet worden: nach dem Start dorthin springen. */
  ctl.openFromLink = function () {
    var inv = launchInvite();
    if (!inv || !G.store.state.onboarded || ctl.connected()) return;
    prefill = inv;
    if (G.views.settings && G.views.settings.setTab) G.views.settings.setTab('sync');
    setTimeout(function () { try { G.app.go('settings'); } catch (e) { /* egal */ } }, 600);
  };
})(G04Fit);
