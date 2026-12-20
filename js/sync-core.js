/* ============================================================
   G04Fit — Synchronisation: Kern (Verschlüsselung, WebDAV, Abgleich)

   Läuft im Browser (window.G04Fit.sync) und in Node (Tests, module.exports).
   Vorbild ist G04Passwort (Flutter); das Dateiformat ist bewusst ähnlich,
   aber eigenständig: Ordner "G04Fit/" auf demselben WebDAV-Server.

     G04Fit/data.json        key    – Sync-Schlüssel, mit dem Sync-Passwort verpackt
                             check  – bekannter Text, mit dem Sync-Schlüssel verschlüsselt
                             items  – Schlüssel → { u: Änderungszeit, d: gelöscht,
                                                    p: verschlüsselter Inhalt, f: Datei }
     G04Fit/files/<name>.bin verschlüsselte Dateien (z. B. das Avatar-Foto)

   Der Server sieht nur Chiffretext (AES-256-GCM). Das Sync-Passwort wird nie
   gespeichert und nie an den Server gesendet; daraus entsteht per PBKDF2 nur
   der Schlüssel, der den zufälligen Sync-Schlüssel verpackt.
   ============================================================ */
(function (root, factory) {
  var wc = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto : require('node:crypto').webcrypto;
  var api = factory(wc);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.G04Fit = root.G04Fit || {}; root.G04Fit.sync = Object.assign(root.G04Fit.sync || {}, api); }
})(typeof self !== 'undefined' ? self : this, function (webcrypto) {
  'use strict';

  var FORMAT = 'g04fit-sync';
  var VERSION = 1;
  var FOLDER = 'G04Fit';
  var DOC = FOLDER + '/data.json';
  var FILES = FOLDER + '/files';
  var KDF_ITER = 600000;
  var AAD_KEY = 'g04fit:sync-key:v1';
  var PLAIN_CHECK = 'g04fit:sync-check:v1';
  var MIN_PASSWORD = 8;

  /* ---------- Fehler ---------- */
  /** code: auth | network | conflict | bad-password | mismatch | short | corrupt | other-vault | missing | server */
  function SyncError(code, messageDe, details) {
    var e = new Error(messageDe);
    e.name = 'SyncError';
    e.code = code;
    e.messageDe = messageDe;
    e.details = details || '';
    return e;
  }

  /* ---------- Hilfen ---------- */
  var enc = new TextEncoder(), dec = new TextDecoder();

  function b64(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function unb64(str) {
    var s = atob(str), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function randomBytes(n) { return webcrypto.getRandomValues(new Uint8Array(n)); }
  function randomId() { return b64(randomBytes(9)).replace(/\+/g, '-').replace(/\//g, '_'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /** JSON mit sortierten Schlüsseln: gleicher Inhalt ergibt immer denselben Text. */
  function stable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; })
      .map(function (k) { return JSON.stringify(k) + ':' + stable(v[k]); }).join(',') + '}';
  }
  /** Kurzer Fingerabdruck (FNV-1a, zwei Läufe) – nur zum Erkennen von Änderungen. */
  function hash(v) {
    var s = typeof v === 'string' ? v : stable(v), a = 0x811c9dc5, b = 0x01000193 ^ s.length;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193) >>> 0;
      b = Math.imul(b ^ c, 0x85ebca6b) >>> 0;
    }
    return a.toString(36) + b.toString(36) + s.length.toString(36);
  }

  /* ---------- Verschlüsselung ---------- */
  function importKey(raw, usages) {
    return webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, usages || ['encrypt', 'decrypt']);
  }
  /** Schlüssel aus Passwort (PBKDF2-SHA256). Dauert auf dem Handy einige Sekunden. */
  async function deriveWrapKey(password, salt, iter) {
    var base = await webcrypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return webcrypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  /** iv(12) + Chiffretext. */
  async function encryptBytes(key, bytes, aad) {
    var iv = randomBytes(12);
    var ct = new Uint8Array(await webcrypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv, additionalData: enc.encode(aad || '') }, key, bytes));
    var out = new Uint8Array(12 + ct.length);
    out.set(iv, 0); out.set(ct, 12);
    return out;
  }
  async function decryptBytes(key, data, aad) {
    if (data.length < 28) throw new Error('zu kurz');
    return new Uint8Array(await webcrypto.subtle.decrypt(
      { name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: enc.encode(aad || '') }, key, data.subarray(12)));
  }
  async function encryptJson(key, value, aad) { return b64(await encryptBytes(key, enc.encode(JSON.stringify(value)), aad)); }
  async function decryptJson(key, text, aad) { return JSON.parse(dec.decode(await decryptBytes(key, unb64(text), aad))); }

  /* ---------- WebDAV ---------- */
  function normalizeUrl(input) {
    var s = String(input || '').trim();
    if (!s) throw SyncError('server', 'Bitte eine gültige Server-Adresse eingeben.');
    if (s.indexOf('://') < 0) s = 'https://' + s;
    if (s.charAt(s.length - 1) !== '/') s += '/';
    var url;
    try { url = new URL(s); } catch (e) { throw SyncError('server', 'Bitte eine gültige Server-Adresse eingeben.'); }
    if (!url.hostname) throw SyncError('server', 'Bitte eine gültige Server-Adresse eingeben.');
    return url;
  }

  function WebDavTransport(opts) {
    var base = normalizeUrl(opts.url);
    var fetchFn = opts.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    var authHeader = 'Basic ' + b64(enc.encode(opts.username + ':' + opts.password));

    function uri(path, noCache) {
      var u = new URL(path, base);
      if (noCache) u.searchParams.set('nc', String(Date.now()));
      return u.toString();
    }
    async function send(method, path, extra) {
      extra = extra || {};
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 60000) : null;
      try {
        return await fetchFn(uri(path, extra.noCache), {
          method: method,
          headers: Object.assign({ Authorization: authHeader }, extra.headers || {}),
          body: extra.body,
          cache: 'no-store',
          signal: ctl ? ctl.signal : undefined
        });
      } catch (e) {
        throw SyncError('network',
          'Server nicht erreichbar. Prüfe Adresse und Internetverbindung und ob der Sync-Dienst auf der Synology läuft.',
          String(e && e.message || e));
      } finally { if (timer) clearTimeout(timer); }
    }
    function check(r) {
      if (r.status === 401 || r.status === 403) throw SyncError('auth', 'Benutzername oder Passwort für den Server ist falsch.');
      if (r.status === 412) throw SyncError('conflict', 'Die Daten wurden gleichzeitig geändert. Bitte erneut versuchen.');
      if (r.status >= 300) throw SyncError('server', 'Der Server hat die Anfrage abgelehnt.', 'HTTP ' + r.status);
    }
    return {
      host: base.host,
      async get(path) {
        var r = await send('GET', path, { noCache: true });
        if (r.status === 404) return null;
        check(r);
        return { bytes: new Uint8Array(await r.arrayBuffer()), etag: r.headers.get('etag') };
      },
      async put(path, bytes, o) {
        o = o || {};
        var h = { 'Content-Type': 'application/octet-stream' };
        if (o.ifMatch) h['If-Match'] = o.ifMatch;
        if (o.ifNoneMatch) h['If-None-Match'] = '*';
        check(await send('PUT', path, { body: bytes, headers: h }));
      },
      async ensureFolder(path) {
        var r = await send('MKCOL', path.charAt(path.length - 1) === '/' ? path : path + '/');
        if (r.status === 405 || r.status === 301) return; // gibt es schon
        check(r);
      }
    };
  }

  /* ---------- Server-Datei ---------- */
  function parseDoc(bytes) {
    var j;
    try { j = JSON.parse(dec.decode(bytes)); } catch (e) { j = null; }
    if (!j || j.format !== FORMAT || typeof j.items !== 'object' || !j.items) {
      throw SyncError('corrupt', 'Die Sync-Datei auf dem Server ist beschädigt.');
    }
    return j;
  }
  function encodeDoc(doc) {
    doc.updated = new Date().toISOString();
    return enc.encode(JSON.stringify(doc));
  }
  function filePath(name) { return FILES + '/' + name + '.bin'; }
  function fileName(key) { return key.replace(/^file:/, '').replace(/[^A-Za-z0-9._-]/g, '_'); }

  /* ---------- Verbinden ---------- */
  /**
   * Verbindet dieses Gerät mit dem Server.
   * Ist der Server leer, wird mit [password] (und [repeat]) ein neuer Sync-Schlüssel
   * angelegt. Liegt dort schon eine Sync-Datei, öffnet [password] den vorhandenen
   * Schlüssel (falsches Passwort → Fehler 'bad-password').
   * Rückgabe: { key: base64 des Sync-Schlüssels, device, created }.
   */
  async function connect(transport, o) {
    var password = String(o.password || '');
    if (password.length < MIN_PASSWORD) {
      throw SyncError('short', 'Das Sync-Passwort braucht mindestens ' + MIN_PASSWORD + ' Zeichen.');
    }
    await transport.ensureFolder(FOLDER);
    await transport.ensureFolder(FILES);
    var remote = await transport.get(DOC);
    var device = randomId();

    if (!remote) {
      if (o.repeat !== undefined && o.repeat !== password) {
        throw SyncError('mismatch', 'Die beiden Sync-Passwörter stimmen nicht überein.');
      }
      var raw = randomBytes(32), salt = randomBytes(16);
      var wrapKey = await deriveWrapKey(password, salt, KDF_ITER);
      var syncKey = await importKey(raw);
      var doc = {
        format: FORMAT, version: VERSION,
        key: {
          device: device, salt: b64(salt), iter: KDF_ITER,
          wrapped: b64(await encryptBytes(wrapKey, raw, AAD_KEY))
        },
        check: b64(await encryptBytes(syncKey, enc.encode(PLAIN_CHECK), 'check')),
        items: {}
      };
      await transport.put(DOC, encodeDoc(doc), { ifNoneMatch: true });
      return { key: b64(raw), device: device, created: true };
    }

    var existing = parseDoc(remote.bytes);
    if (!existing.key) throw SyncError('corrupt', 'Die Sync-Datei auf dem Server ist beschädigt.');
    var rawKey;
    try {
      var wk = await deriveWrapKey(password, unb64(existing.key.salt), existing.key.iter || KDF_ITER);
      rawKey = await decryptBytes(wk, unb64(existing.key.wrapped), AAD_KEY);
    } catch (e) {
      throw SyncError('bad-password', 'Das Sync-Passwort ist falsch.');
    }
    return { key: b64(rawKey), device: device, created: false };
  }

  /* ---------- Abgleich ---------- */
  /**
   * Ein Abgleich.
   *   cfg.key        Sync-Schlüssel (base64)
   *   getLocal()     liefert { items: { schlüssel: { u, d?, v?, bytes? } } }
   *                  (wird bei jedem Versuch neu aufgerufen)
   *   apply(key, e)  übernimmt einen neueren Eintrag vom Server:
   *                  e = { u, d } | { u, v } | { u, bytes }
   * Pro Eintrag gewinnt die neuere Änderung (u = Millisekunden); Löschungen
   * reisen als Eintrag mit d:true. Schreibt zwei Geräte gleichzeitig, meldet
   * der Server 412 (If-Match) und der Abgleich läuft erneut.
   */
  async function sync(transport, cfg, getLocal, apply) {
    for (var attempt = 0; ; attempt++) {
      try { return await run(transport, cfg, getLocal, apply); }
      catch (e) {
        if (!(e && e.code === 'conflict') || attempt >= 3) throw e;
        await sleep(300 + Math.floor(Math.random() * 700));
      }
    }
  }

  async function run(transport, cfg, getLocal, apply) {
    var result = { downloaded: 0, uploaded: 0, deleted: 0 };
    var key = await importKey(unb64(cfg.key));
    var remote = await transport.get(DOC);
    if (!remote) {
      throw SyncError('missing', 'Auf dem Server fehlt die Sync-Datei. Bitte die Synchronisation neu einrichten.');
    }
    var doc = parseDoc(remote.bytes);
    if (doc.check) {
      try { await decryptBytes(key, unb64(doc.check), 'check'); }
      catch (e) {
        throw SyncError('other-vault',
          'Die Daten auf dem Server gehören zu einem anderen Sync-Passwort. Bitte die Synchronisation neu einrichten.');
      }
    }

    var local = (await getLocal()).items;
    var changed = false, pending = [];
    var keys = {};
    Object.keys(doc.items).forEach(function (k) { keys[k] = 1; });
    Object.keys(local).forEach(function (k) { keys[k] = 1; });

    for (var k of Object.keys(keys)) {
      var r = doc.items[k], l = local[k];
      var lt = l ? l.u : -1;
      // Ein Eintrag, den dieses Gerät noch nie abgeglichen hat (l.fresh), gibt dem
      // Server-Stand Vorrang – sonst überschreibt ein frisch installiertes Gerät
      // mit seinem leeren Profil das echte. Nur eine Löschung auf dem Server
      // löscht keine lokalen, noch nie abgeglichenen Daten.
      var remoteWins = !!r && !(l && l.fresh && r.d) && (r.u > lt || !!(l && l.fresh));
      var localWins = !!l && (!r || r.u < l.u || !!(l.fresh && r.d));
      if (remoteWins) {
        if (r.d) {
          if (l && !l.d) result.deleted++;
          pending.push([k, { u: r.u, d: true }]);
        } else if (r.f) {
          var file = await transport.get(filePath(fileName(k)));
          if (!file) continue;
          try {
            pending.push([k, { u: r.u, bytes: await decryptBytes(key, file.bytes, 'sync-file:' + k) }]);
            result.downloaded++;
          } catch (e) { /* beschädigte Datei: lokalen Stand behalten */ }
        } else if (r.p) {
          try {
            pending.push([k, { u: r.u, v: await decryptJson(key, r.p, 'sync-item:' + k) }]);
            result.downloaded++;
          } catch (e) { /* beschädigter Eintrag: lokalen Stand behalten */ }
        }
      } else if (localWins) {
        if (l.d) {
          doc.items[k] = { u: l.u, d: true };
        } else if (l.bytes) {
          await transport.put(filePath(fileName(k)), await encryptBytes(key, l.bytes, 'sync-file:' + k));
          doc.items[k] = { u: l.u, f: 1 };
        } else {
          doc.items[k] = { u: l.u, p: await encryptJson(key, l.v, 'sync-item:' + k) };
        }
        result.uploaded++;
        changed = true;
      }
    }

    if (changed) await transport.put(DOC, encodeDoc(doc), { ifMatch: remote.etag || undefined });
    for (var i = 0; i < pending.length; i++) await apply(pending[i][0], pending[i][1]);
    return result;
  }

  return {
    FORMAT: FORMAT, VERSION: VERSION, FOLDER: FOLDER, DOC: DOC, FILES: FILES,
    KDF_ITER: KDF_ITER, MIN_PASSWORD: MIN_PASSWORD,
    SyncError: SyncError, WebDavTransport: WebDavTransport, normalizeUrl: normalizeUrl,
    connect: connect, sync: sync,
    stable: stable, hash: hash, b64: b64, unb64: unb64, randomId: randomId,
    _crypto: { encryptJson: encryptJson, decryptJson: decryptJson, importKey: importKey }
  };
});
