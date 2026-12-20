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
    'Ich bin der Besitzer der Synology': 'I own the Synology',
    'Andere Personen einladen und das Projekt für den Container Manager erzeugen. Nur du brauchst das.':
      'Invite other people and create the project for Container Manager. Only you need this.',
    'Das erzeugte Projekt ersetzt das bisherige auf der Synology.': 'The generated project replaces the existing one on the Synology.',
    'Trage deshalb alle Personen ein, auch die, die du schon in G04Passwort angelegt hast. Wer fehlt, verliert den Zugang zum Server.':
      'So enter all people, including those you already created in G04Passwort. Anyone missing loses access to the server.',
    'Server-Adresse für die Einladungen': 'Server address for the invitations',
    'Dein Benutzername auf dem Server': 'Your user name on the server',
    'Dein Server-Passwort': 'Your server password',
    'Kommt in das Projekt. Es wird nicht gespeichert.': 'Goes into the project. It is not stored.',
    'Eingeladene Personen': 'Invited people',
    'Lade …': 'Loading …',
    'Noch niemand. Jede Person bekommt einen eigenen Server-Zugang, einen eigenen Ordner und ein eigenes Sync-Passwort.':
      'Nobody yet. Each person gets their own server access, their own folder and their own sync password.',
    'Einladung kopieren': 'Copy invitation',
    'Passwort': 'Password',
    'Person hinzufügen': 'Add person',
    'Projekt für die Synology anzeigen': 'Show project for the Synology',
    'Die Liste der eingeladenen Personen ist nicht lesbar.': 'The list of invited people cannot be read.',
    'Der Schlüssel dieses Geräts fehlt, zum Beispiel weil die Browserdaten gelöscht wurden. Die Passwörter stehen noch im Projekt auf der Synology. Du kannst die Liste verwerfen und die Personen neu eintragen.':
      'This device’s key is missing, for example because browser data was deleted. The passwords are still in the project on the Synology. You can discard the list and enter the people again.',
    'Liste verwerfen': 'Discard list',
    'Die nicht lesbare Liste wird gelöscht. Die Personen musst du danach neu eintragen.': 'The unreadable list will be deleted. You will have to enter the people again afterwards.',
    'Verwerfen': 'Discard',
    'Name': 'Name',
    'Benutzername auf dem Server': 'User name on the server',
    'Server-Passwort der Person': 'Server password of the person',
    'Wird automatisch erzeugt. Du kannst es ändern oder neu erzeugen.': 'Generated automatically. You can change it or generate a new one.',
    'Neu erzeugen': 'Generate new',
    'Hinzufügen': 'Add',
    'Bitte einen Namen eingeben.': 'Please enter a name.',
    'Das Server-Passwort braucht mindestens 12 Zeichen.': 'The server password needs at least 12 characters.',
    'Das Server-Passwort darf keine Leerzeichen enthalten.': 'The server password must not contain spaces.',
    'Ein Benutzername kommt doppelt vor (Groß- und Kleinschreibung zählt nicht).': 'A user name appears twice (upper and lower case do not count as different).',
    'Es sind höchstens 8 weitere Personen möglich.': 'At most 8 more people are possible.',
    'Ein Benutzername ist ungültig: 3 bis 32 Zeichen aus Buchstaben, Ziffern, Punkt, Strich und Unterstrich.':
      'A user name is invalid: 3 to 32 characters of letters, digits, dot, dash and underscore.',
    'Bitte zuerst deinen eigenen Benutzernamen eintragen.': 'Please enter your own user name first.',
    'Bitte deinen Benutzernamen und dein Server-Passwort eintragen. Sie kommen in das Projekt.': 'Please enter your user name and your server password. They go into the project.',
    'Bitte die Server-Adresse für die Einladungen eintragen. Sie muss mit https beginnen.': 'Please enter the server address for the invitations. It must start with https.',
    'Projekt für die Synology': 'Project for the Synology',
    'Enthält alle Passwörter im Klartext. Nur in den Container Manager einfügen und nirgends sonst ablegen.':
      'Contains all passwords in plain text. Only paste it into Container Manager and store it nowhere else.',
    'Text kopieren.': 'Copy the text.',
    'Danach jeder Person die Einladung schicken (Knopf „Einladung kopieren“).': 'Then send each person the invitation (button “Copy invitation”).',
    'Kopieren': 'Copy',
    'Das Projekt liegt in der Zwischenablage. Danach löschen.': 'The project is in the clipboard. Delete it afterwards.',
    'Einladung kopiert': 'Invitation copied',
    'Schick sie der Person (z. B. per WhatsApp) und lösche sie danach.': 'Send it to the person (e.g. via WhatsApp) and delete it afterwards.',
    'Person entfernen': 'Remove person',
    'Entfernen': 'Remove',
    'Fehler': 'Error',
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
  function parseInvite(text) { return core.parseInvite(text); }
  function launchInvite() {
    try { return core.parseInvite(location.href); } catch (e) { return null; }
  }
  function appUrl() { return location.origin + location.pathname; }
  function inviteMessage(cfg) {
    return core.inviteMessage({ appUrl: appUrl(), server: cfg.url, user: cfg.user, password: cfg.pass });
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


  /* ---------- Besitzer der Synology: Personen einladen ---------- */
  var PEOPLE_KEY = 'gofit.sync.people';
  var OWNER_FLAG = 'gofit.sync.owner';
  var PEOPLE_AAD = 'g04fit:sync-people:v1';
  var own = { people: [], loaded: false, error: null, fields: {}, shown: {} };

  /* Die Liste der eingeladenen Personen (Name, Benutzername, Server-Passwort) liegt verschlüsselt im
     lokalen Speicher. Der Schlüssel ist ein nicht auslesbarer WebCrypto-Schlüssel in IndexedDB: Wer nur
     den localStorage (oder einen Export davon) sieht, kann die Passwörter nicht lesen. */
  function idbOpen() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('g04fit-sync', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('keys'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  async function deviceKey() {
    var db = await idbOpen();
    var existing = await new Promise(function (res, rej) {
      var q = db.transaction('keys').objectStore('keys').get('people');
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { rej(q.error); };
    });
    if (existing) return existing;
    var key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await new Promise(function (res, rej) {
      var tx = db.transaction('keys', 'readwrite');
      tx.objectStore('keys').put(key, 'people');
      tx.oncomplete = function () { res(); };
      tx.onerror = function () { rej(tx.error); };
    });
    return key;
  }
  async function loadPeople() {
    var raw = null;
    try { raw = localStorage.getItem(PEOPLE_KEY); } catch (e) { /* gesperrt */ }
    if (!raw) return [];
    var j = await core._crypto.decryptJson(await deviceKey(), raw, PEOPLE_AAD);
    return Array.isArray(j.people) ? j.people : [];
  }
  async function savePeople(list) {
    if (!list.length) { try { localStorage.removeItem(PEOPLE_KEY); } catch (e) { /* egal */ } return; }
    var text = await core._crypto.encryptJson(await deviceKey(), { people: list }, PEOPLE_AAD);
    localStorage.setItem(PEOPLE_KEY, text);
  }
  function ownerOn() { try { return localStorage.getItem(OWNER_FLAG) === '1'; } catch (e) { return false; } }

  function ownVal(k) {
    var cfg = ctl.config() || {};
    var d = { server: cfg.url || '', user: cfg.user || 'g04sync', pass: cfg.pass || '' };
    return own.fields[k] !== undefined ? own.fields[k] : d[k];
  }

  function ownerShell() {
    return '<div class="card stack" id="syOwner"></div>';
  }
  function ownerHtml() {
    var on = ownerOn();
    var h = '<label class="switch" style="padding:0"><input type="checkbox" id="syOwnerSw"' + (on ? ' checked' : '') + '>' +
      '<span class="switch__track"></span><span class="switch__label"><b>Ich bin der Besitzer der Synology</b>' +
      '<span>Andere Personen einladen und das Projekt für den Container Manager erzeugen. Nur du brauchst das.</span></span></label>';
    if (!on) return h;
    h += '<div class="note note--danger">' + u.icon('warn', 18) + '<div class="small"><b>Das erzeugte Projekt ersetzt das bisherige auf der Synology.</b> ' +
      'Trage deshalb <b>alle</b> Personen ein, auch die, die du schon in G04Passwort angelegt hast. Wer fehlt, verliert den Zugang zum Server.</div></div>';
    if (own.error) {
      h += '<div class="note note--danger" id="syOwnerErr">' + u.icon('warn', 18) + '<div><b>' + u.esc(tr('Die Liste der eingeladenen Personen ist nicht lesbar.')) + '</b>' +
        '<p class="small" style="margin:6px 0 0">' + u.esc(tr('Der Schlüssel dieses Geräts fehlt, zum Beispiel weil die Browserdaten gelöscht wurden. Die Passwörter stehen noch im Projekt auf der Synology. Du kannst die Liste verwerfen und die Personen neu eintragen.')) + '</p>' +
        '<p class="small muted" style="margin:6px 0 0;word-break:break-all">' + u.esc(own.error) + '</p>' +
        '<button class="btn btn--danger" type="button" data-act="people-reset" style="margin-top:10px">' + u.icon('trash', 16) + ' Liste verwerfen</button></div></div>';
      return h;
    }
    h += '<div class="field"><label for="ownServer">Server-Adresse für die Einladungen</label>' +
      '<input class="input" id="ownServer" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://name.myfritz.net:7443" value="' + u.esc(ownVal('server')) + '"></div>' +
      '<div class="field"><label for="ownUser">Dein Benutzername auf dem Server</label>' +
      '<input class="input" id="ownUser" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + u.esc(ownVal('user')) + '"></div>' +
      '<div class="field"><label for="ownPass">Dein Server-Passwort</label>' +
      pw('<input class="input" id="ownPass" type="password" autocomplete="off" value="' + u.esc(ownVal('pass')) + '">') +
      '<span class="field__hint">Kommt in das Projekt. Es wird nicht gespeichert.</span></div>';
    h += '<h4 style="margin:6px 0 0">Eingeladene Personen</h4>';
    if (!own.loaded) h += '<p class="muted small">Lade …</p>';
    else if (!own.people.length) h += '<p class="muted small" style="margin:0">Noch niemand. Jede Person bekommt einen eigenen Server-Zugang, einen eigenen Ordner und ein eigenes Sync-Passwort.</p>';
    own.people.forEach(function (x, i) {
      h += '<div class="own-p"><div class="own-p__t"><b>' + u.esc(x.name) + '</b><span class="small muted">' + u.esc(x.username) +
        (own.shown[i] ? ' · ' + u.esc(x.password) : '') + '</span></div><div class="own-p__b">' +
        '<button class="btn btn--sm" type="button" data-act="p-invite" data-i="' + i + '">' + u.icon('share', 14) + ' Einladung kopieren</button>' +
        '<button class="btn btn--sm" type="button" data-act="p-show" data-i="' + i + '">' + (own.shown[i] ? 'Verbergen' : 'Passwort') + '</button>' +
        '<button class="btn btn--sm btn--danger" type="button" data-act="p-del" data-i="' + i + '">' + u.icon('trash', 14) + '</button></div></div>';
    });
    h += '<div class="btn-row">' +
      '<button class="btn" type="button" data-act="p-add"' + (own.people.length >= core.MAX_EXTRA ? ' disabled' : '') + '>Person hinzufügen</button>' +
      '<button class="btn btn--primary" type="button" data-act="p-project">Projekt für die Synology anzeigen</button></div>';
    return h;
  }

  async function ownerRender(host, reload) {
    var box = host.querySelector('#syOwner');
    if (!box) return;
    if (reload && ownerOn()) {
      try { own.people = await loadPeople(); own.error = null; }
      catch (e) { own.error = String(e && e.message || e); }
      own.loaded = true;
    }
    box.innerHTML = ownerHtml();
    if (G.i18n) G.i18n.apply(box);
  }

  function inputError(msg) { showError(core.SyncError('input', msg), 'Fehler'); }
  function checkMessage(e) {
    var m = String(e && e.message || e);
    if (/doppelt/.test(m)) return 'Ein Benutzername kommt doppelt vor (Groß- und Kleinschreibung zählt nicht).';
    if (/Höchstens/.test(m)) return 'Es sind höchstens 8 weitere Personen möglich.';
    return 'Ein Benutzername ist ungültig: 3 bis 32 Zeichen aus Buchstaben, Ziffern, Punkt, Strich und Unterstrich.';
  }
  function randomBytes(n) { return crypto.getRandomValues(new Uint8Array(n)); }

  function personSheet(host) {
    var suggested = core.generatePassword(randomBytes);
    u.openSheet('Person hinzufügen',
      '<div class="stack">' +
      '<div class="field"><label for="pName">Name</label><input class="input" id="pName" type="text" autocomplete="off"></div>' +
      '<div class="field"><label for="pUser">Benutzername auf dem Server</label>' +
      '<input class="input" id="pUser" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></div>' +
      '<div class="field"><label for="pPass">Server-Passwort der Person</label>' +
      pw('<input class="input" id="pPass" type="text" autocomplete="off" value="' + u.esc(suggested) + '">') +
      '<span class="field__hint">Wird automatisch erzeugt. Du kannst es ändern oder neu erzeugen.</span></div>' +
      '<div class="note note--danger" id="pErr" hidden></div>' +
      '<div class="btn-row" style="justify-content:flex-end"><button class="btn" type="button" data-act="p-gen">Neu erzeugen</button>' +
      '<button class="btn btn--primary" type="button" data-act="p-ok">Hinzufügen</button></div></div>',
      function (body) {
        var name = body.querySelector('#pName'), user = body.querySelector('#pUser'), pass = body.querySelector('#pPass');
        var touched = false;
        pass.type = 'text'; // zuerst sichtbar: die Person braucht es gleich
        body.querySelector('.pw__t').textContent = tr('Verbergen');
        body.querySelector('.pw__t').setAttribute('aria-pressed', 'true');
        user.addEventListener('input', function () { touched = true; });
        name.addEventListener('input', function () { if (!touched) user.value = core.suggestUser(name.value); });
        body.querySelector('.pw__t').onclick = function () {
          var show = pass.type === 'password';
          pass.type = show ? 'text' : 'password';
          this.textContent = tr(show ? 'Verbergen' : 'Anzeigen');
          this.setAttribute('aria-pressed', String(show));
        };
        body.querySelector('[data-act="p-gen"]').onclick = function () { pass.value = core.generatePassword(randomBytes); };
        body.querySelector('[data-act="p-ok"]').onclick = async function () {
          var err = body.querySelector('#pErr');
          function bad(m) { err.hidden = false; err.innerHTML = u.icon('warn', 18) + '<div>' + u.esc(tr(m)) + '</div>'; if (G.i18n) G.i18n.apply(err); }
          var n = name.value.trim(), un = user.value.trim(), pa = pass.value;
          if (!n) return bad('Bitte einen Namen eingeben.');
          if (!pa || pa.length < 12) return bad('Das Server-Passwort braucht mindestens 12 Zeichen.');
          if (/\s/.test(pa)) return bad('Das Server-Passwort darf keine Leerzeichen enthalten.');
          var next = own.people.concat([{ name: n, username: un, password: pa }]);
          try { core.checkUsers(ownVal('user'), next); } catch (e) { return bad(checkMessage(e)); }
          try { await savePeople(next); }
          catch (e) { return bad('Die Liste konnte nicht gespeichert werden: ' + String(e && e.message || e)); }
          own.people = next;
          u.closeSheet();
          ownerRender(host);
        };
      });
  }

  function projectSheet() {
    var server = ownVal('server'), user = ownVal('user').trim(), pass = ownVal('pass');
    if (!user || !pass) return inputError('Bitte deinen Benutzernamen und dein Server-Passwort eintragen. Sie kommen in das Projekt.');
    var text;
    try { text = core.compose({ username: user, password: pass, extraUsers: own.people.map(function (x) { return { username: x.username, password: x.password }; }) }); }
    catch (e) { return inputError(checkMessage(e)); }
    u.openSheet('Projekt für die Synology',
      '<div class="stack">' +
      '<div class="note note--danger">' + u.icon('warn', 18) + '<div class="small">Enthält alle Passwörter im Klartext. Nur in den Container Manager einfügen und nirgends sonst ablegen.</div></div>' +
      '<ol class="small" style="margin:0;padding-left:20px;line-height:1.6">' +
      '<li>Text kopieren.</li>' +
      '<li>Synology: <b>Container Manager → Projekt</b> → das Projekt <code>g04sync</code> → <b>Aktion → Bearbeiten</b> (neu: <b>Erstellen</b>).</li>' +
      '<li>Inhalt der <code>docker-compose.yml</code> durch den kopierten Text ersetzen und das Projekt <b>neu erstellen</b>.</li>' +
      '<li>Danach jeder Person die Einladung schicken (Knopf „Einladung kopieren“).</li></ol>' +
      '<pre class="own-pre" id="projText"></pre>' +
      '<div class="btn-row" style="justify-content:flex-end"><button class="btn btn--primary" type="button" data-act="p-copy">' + u.icon('share', 16) + ' Kopieren</button></div></div>',
      function (body) {
        body.querySelector('#projText').textContent = text;
        body.querySelector('[data-act="p-copy"]').onclick = async function () {
          await u.copy(text);
          u.toast('Kopiert', 'Das Projekt liegt in der Zwischenablage. Danach löschen.', 'ok', 5000);
        };
      });
  }

  function mountOwner(host) {
    ownerRender(host, true);
    u.on(host, 'change', '#syOwnerSw', function (e, t) {
      try { localStorage.setItem(OWNER_FLAG, t.checked ? '1' : '0'); } catch (err) { /* egal */ }
      ownerRender(host, true);
    });
    u.on(host, 'input', '#ownServer, #ownUser, #ownPass', function (e, t) {
      own.fields[{ ownServer: 'server', ownUser: 'user', ownPass: 'pass' }[t.id]] = t.value.trim();
    });
    u.on(host, 'click', '[data-act="p-add"]', function () {
      var user = ownVal('user').trim();
      if (!core.isValidUser(user)) return inputError('Bitte zuerst deinen eigenen Benutzernamen eintragen.');
      personSheet(host);
    });
    u.on(host, 'click', '[data-act="p-project"]', projectSheet);
    u.on(host, 'click', '[data-act="p-show"]', function (e, t) {
      var i = +t.getAttribute('data-i'); own.shown[i] = !own.shown[i]; ownerRender(host);
    });
    u.on(host, 'click', '[data-act="p-invite"]', async function (e, t) {
      var x = own.people[+t.getAttribute('data-i')];
      var server = ownVal('server');
      if (!x) return;
      try { if (core.normalizeUrl(server).protocol !== 'https:') throw new Error('http'); }
      catch (err) { return inputError('Bitte die Server-Adresse für die Einladungen eintragen. Sie muss mit https beginnen.'); }
      await u.copy(core.inviteMessage({ appUrl: appUrl(), server: server, user: x.username, password: x.password }));
      u.toast('Einladung kopiert', 'Schick sie der Person (z. B. per WhatsApp) und lösche sie danach.', 'ok', 5000);
    });
    u.on(host, 'click', '[data-act="p-del"]', async function (e, t) {
      var i = +t.getAttribute('data-i'), x = own.people[i];
      if (!x) return;
      var ok = await u.confirmSheet({
        title: 'Person entfernen', ok: 'Entfernen',
        body: '„' + u.esc(x.name) + '“ wird aus der Liste gestrichen. Der Zugang endet erst, wenn du das Projekt neu erzeugst und auf der Synology ersetzt. Ihr Ordner auf dem Server bleibt liegen, bis du ihn löschst.'
      });
      if (!ok) return;
      var next = own.people.filter(function (_, k) { return k !== i; });
      try { await savePeople(next); } catch (err) { return inputError('Die Liste konnte nicht gespeichert werden: ' + String(err && err.message || err)); }
      own.people = next; own.shown = {};
      ownerRender(host);
    });
    u.on(host, 'click', '[data-act="people-reset"]', async function () {
      var ok = await u.confirmSheet({ title: 'Liste verwerfen', ok: 'Verwerfen', body: 'Die nicht lesbare Liste wird gelöscht. Die Personen musst du danach neu eintragen.' });
      if (!ok) return;
      try { localStorage.removeItem(PEOPLE_KEY); } catch (err) { /* egal */ }
      own.people = []; own.error = null; own.loaded = true;
      ownerRender(host);
    });
  }

  G.views.sync = {
    title: 'Cloud-Sync',
    sub: 'Eigene Synology, Ende-zu-Ende verschlüsselt',
    render: function () {
      return (ctl.connected() ? status() : form()) + ownerShell();
    },
    mount: function (host) {
      mountOwner(host);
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
    setTimeout(function () { try { G.app.go('sync'); } catch (e) { /* egal */ } }, 600);
  };
})(G04Fit);
