/* ============================================================
   G04Fit — Cloud-Sync: Besitzer der Synology (Personen einladen)

   Reine Logik ohne Oberfläche, aus G04Passwort übernommen
   (synology_setup.dart, sync_invite.dart). G04Fit hat einen EIGENEN
   Server-Container (g04fit-sync, Port 6066), unabhängig von G04Passwort:

   - Compose-Projekt für den Container Manager erzeugen: ein Server-Benutzer
     pro Person, jede mit eigenem Ordner (/data/users/<name>), CORS nur für
     die App. Der Hauptbenutzer bleibt im Wurzelordner des Volumes und darf
     die Ordner der anderen nicht sehen.
   - Einladungsnachricht: Link mit Server und Benutzername (nie mit
     Passwort) und eine eigene Zeile „Server-Passwort: …“.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.G04Fit = root.G04Fit || {}; root.G04Fit.sync = Object.assign(root.G04Fit.sync || {}, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var APP_ORIGIN = 'https://paulfv.github.io';
  var IMAGE = 'ghcr.io/hacdias/webdav:v6';
  var PORT = 6066;
  var MAX_EXTRA = 8;
  var USER_RE = /^[A-Za-z0-9._-]{3,32}$/;

  function isValidUser(name) {
    return USER_RE.test(name) && /[A-Za-z0-9]/.test(name);
  }

  /** Benutzername aus dem Namen der Person (klein, Leerzeichen → Punkt); leer, wenn nichts Brauchbares bleibt. */
  function suggestUser(name) {
    var cleaned = String(name || '').trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
    var cut = cleaned.length > 32 ? cleaned.slice(0, 32) : cleaned;
    return isValidUser(cut) ? cut : '';
  }

  /** Einfach gequoteter YAML-Text, `$` für Docker Compose verdoppelt. */
  function yaml(value) {
    return "'" + String(value).replace(/'/g, "''").replace(/\$/g, function () { return '$$'; }) + "'"; // Funktion: '$$' bleibt wörtlich zwei Zeichen
  }

  /** Prüft Hauptbenutzer und weitere Personen; wirft bei ungültigem Namen, Doppelten oder zu vielen. */
  function checkUsers(username, extraUsers) {
    extraUsers = extraUsers || [];
    if (extraUsers.length > MAX_EXTRA) throw new Error('Höchstens ' + MAX_EXTRA + ' weitere Benutzer');
    var seen = {};
    [username].concat(extraUsers.map(function (u) { return u.username; })).forEach(function (name) {
      if (!isValidUser(name)) throw new Error('Ungültiger Benutzername: ' + name);
      var k = String(name).toLowerCase();
      if (seen[k]) throw new Error('Benutzername doppelt: ' + name);
      seen[k] = true;
    });
    return extraUsers;
  }

  /**
   * Das Compose-Projekt für Container Manager → Projekt → Erstellen.
   * username/password: Hauptbenutzer (Wurzelordner). extraUsers: [{ username, password }].
   * Ohne weitere Personen ist das Ergebnis das Einzelbenutzer-Projekt.
   */
  function compose(o) {
    var extras = checkUsers(o.username, o.extraUsers);
    var origin = o.origin || APP_ORIGIN;
    var env = '', hashes = '', users = '';
    extras.forEach(function (x, i) {
      var n = i + 1;
      env += '      SYNC_USER_' + n + ': ' + yaml(x.username) + '\n' +
             '      SYNC_PASSWORD_' + n + ': ' + yaml(x.password) + '\n';
      hashes += '        mkdir -p "/data/users/$$SYNC_USER_' + n + '"\n' +
                '        HASH_' + n + '="$$(printf \'%s\\n\' "$$SYNC_PASSWORD_' + n + '" | webdav bcrypt)"\n';
      users += '          - username: "$$SYNC_USER_' + n + '"\n' +
               '            password: "{bcrypt}$$HASH_' + n + '"\n' +
               '            directory: "/data/users/$$SYNC_USER_' + n + '"\n';
    });
    var deny = extras.length ? '            rules:\n              - path: /users/\n                permissions: none\n' : '';
    return [
      '# G04Fit – Sync-Server (Synology Container Manager > Projekt "g04fit")',
      '# Speichert nur verschlüsselte Daten. Passwörter nicht weitergeben.',
      'services:',
      '  g04fit-sync:',
      '    image: ' + IMAGE,
      '    container_name: g04fit-sync',
      '    restart: unless-stopped',
      '    ports:',
      '      - "127.0.0.1:' + PORT + ':' + PORT + '"',
      '    volumes:',
      '      - g04fit-sync-data:/data',
      '    environment:',
      '      SYNC_USER: ' + yaml(o.username),
      '      SYNC_PASSWORD: ' + yaml(o.password),
      '      SYNC_ORIGIN: ' + yaml(origin) + '\n' + env + '    entrypoint:',
      '      - /bin/sh',
      '      - -c',
      '      - |',
      '        set -e',
      '        HASH="$$(printf \'%s\\n\' "$$SYNC_PASSWORD" | webdav bcrypt)"',
      hashes + '        CFG=/tmp/webdav.yml',
      '        touch "$$CFG" 2>/dev/null || CFG=/data/.webdav.yml',
      '        cat > "$$CFG" <<EOF',
      '        address: 0.0.0.0',
      '        port: ' + PORT,
      '        directory: /data',
      '        behind_proxy: true',
      '        permissions: CRUD',
      '        users:',
      '          - username: "$$SYNC_USER"',
      '            password: "{bcrypt}$$HASH"',
      deny + users + '        cors:',
      '          enabled: true',
      '          credentials: true',
      '          allowed_origins:',
      '            - "$$SYNC_ORIGIN"',
      '          exposed_headers:',
      '            - ETag',
      '        EOF',
      '        exec webdav -c "$$CFG"',
      '',
      'volumes:',
      '  g04fit-sync-data:',
      ''
    ].join('\n');
  }

  /** Zufälliges Server-Passwort (ohne Zeichen, die in YAML oder Compose Ärger machen). */
  function generatePassword(randomBytes, length) {
    var alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var n = length || 20, out = '', bytes = randomBytes(n * 2), i = 0;
    while (out.length < n) {
      if (i >= bytes.length) { bytes = randomBytes(n * 2); i = 0; }
      var b = bytes[i++];
      if (b < 256 - (256 % alphabet.length)) out += alphabet.charAt(b % alphabet.length);
    }
    return out;
  }

  /** Link zur App mit Server und Benutzername (nie mit Passwort). */
  function inviteLink(appUrl, server, user) {
    return appUrl + '?sync=' + encodeURIComponent(server) + '&user=' + encodeURIComponent(user);
  }

  /** Nachricht für eine Person: Link plus eigene Zeile mit dem Server-Passwort. */
  function inviteMessage(o) {
    return (o.title || 'G04Fit – Synchronisation einrichten') + '\n' +
      inviteLink(o.appUrl, o.server, o.user) + '\nServer-Passwort: ' + o.password;
  }

  /** Erster gültiger Einladungslink im Text (nur https-Server, gültiger Benutzername) oder null. */
  function parseInvite(text) {
    text = String(text || '');
    var urls = text.match(/https?:\/\/[^\s<>"]+/g) || [];
    for (var i = 0; i < urls.length; i++) {
      var q;
      try { q = new URL(urls[i]).searchParams; } catch (e) { continue; }
      var server = q.get('sync'), user = q.get('user');
      if (!server || !user || !isValidUser(user)) continue;
      try {
        var s = server.trim();
        if (s.indexOf('://') < 0) s = 'https://' + s;
        if (new URL(s).protocol !== 'https:') continue;
      } catch (e) { continue; }
      var pw = /(?:Server-Passwort|Server password):\s*(\S+)/i.exec(text);
      return { server: server.trim(), user: user, password: pw ? pw[1] : '' };
    }
    return null;
  }

  return {
    APP_ORIGIN: APP_ORIGIN, MAX_EXTRA: MAX_EXTRA, USER_RE: USER_RE,
    isValidUser: isValidUser, suggestUser: suggestUser, checkUsers: checkUsers, compose: compose,
    generatePassword: generatePassword, inviteLink: inviteLink, inviteMessage: inviteMessage, parseInvite: parseInvite
  };
});
