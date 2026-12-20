'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const o = require('../js/sync-owner.js');

const MAIN = 'g04fit', PASS = 'MainPassword123456';

test('Einzelbenutzer: keine Zusatz-Ordner, keine Sperrregel', () => {
  const c = o.compose({ username: MAIN, password: PASS });
  assert.ok(c.includes("SYNC_USER: 'g04fit'"));
  assert.ok(c.includes('directory: /data\n'));
  assert.ok(!c.includes('/data/users'));
  assert.ok(!c.includes('rules:'));
  assert.ok(!c.includes('SYNC_USER_1'));
  assert.ok(c.includes("SYNC_ORIGIN: 'https://paulfv.github.io'"));
});

test('Einzelbenutzer-Projekt: eigener Container, Port und eigenes Volume für G04Fit', () => {
  const c = o.compose({ username: 'g04fit', password: '<dein Server-Passwort>' });
  const D = '$$';
  const expected = [
    'services:',
    '  g04fit-sync:',
    '    image: ghcr.io/hacdias/webdav:v6',
    '    container_name: g04fit-sync',
    '    restart: unless-stopped',
    '    ports:',
    '      - "127.0.0.1:6066:6066"',
    '    volumes:',
    '      - g04fit-sync-data:/data',
    '    environment:',
    "      SYNC_USER: 'g04fit'",
    "      SYNC_PASSWORD: '<dein Server-Passwort>'",
    "      SYNC_ORIGIN: 'https://paulfv.github.io'",
    '    entrypoint:',
    '      - /bin/sh',
    '      - -c',
    '      - |',
    '        set -e',
    '        HASH="' + D + '(printf \'%s\\n\' "' + D + 'SYNC_PASSWORD" | webdav bcrypt)"',
    '        CFG=/tmp/webdav.yml',
    '        touch "' + D + 'CFG" 2>/dev/null || CFG=/data/.webdav.yml',
    '        cat > "' + D + 'CFG" <<EOF',
    '        address: 0.0.0.0',
    '        port: 6066',
    '        directory: /data',
    '        behind_proxy: true',
    '        permissions: CRUD',
    '        users:',
    '          - username: "' + D + 'SYNC_USER"',
    '            password: "{bcrypt}' + D + 'HASH"',
    '        cors:',
    '          enabled: true',
    '          credentials: true',
    '          allowed_origins:',
    '            - "' + D + 'SYNC_ORIGIN"',
    '          exposed_headers:',
    '            - ETag',
    '        EOF',
    '        exec webdav -c "' + D + 'CFG"',
    '',
    'volumes:',
    '  g04fit-sync-data:',
    ''
  ].join('\n');
  assert.equal(c.slice(c.indexOf('services:')), expected);
});

test('weitere Personen: eigener Ordner, eigenes Passwort, Hauptbenutzer gesperrt', () => {
  const c = o.compose({
    username: MAIN, password: PASS,
    extraUsers: [{ username: 'anna', password: 'AnnaPassword123456' }, { username: 'ben.k', password: 'BenPassword123456' }]
  });
  assert.ok(c.includes("SYNC_USER_1: 'anna'"));
  assert.ok(c.includes("SYNC_PASSWORD_1: 'AnnaPassword123456'"));
  assert.ok(c.includes("SYNC_USER_2: 'ben.k'"));
  assert.ok(c.includes('mkdir -p "/data/users/$$SYNC_USER_1"'));
  assert.ok(c.includes('HASH_2="$$(printf'));
  assert.ok(c.includes('directory: "/data/users/$$SYNC_USER_1"'));
  assert.ok(c.includes('directory: "/data/users/$$SYNC_USER_2"'));
  assert.ok(c.includes('- path: /users/\n'));
  assert.ok(c.includes('permissions: none'));
  assert.equal(c.split('directory: /data\n').length - 1, 1, 'Hauptbenutzer bleibt im Wurzelordner');
});

test('Dollarzeichen und Apostroph im Passwort werden für Compose/YAML geschützt', () => {
  const c = o.compose({ username: MAIN, password: PASS, extraUsers: [{ username: 'anna', password: "A$b'c" }] });
  assert.ok(c.includes("SYNC_PASSWORD_1: 'A$$b''c'"));
});

test('doppelte, ungültige und zu viele Benutzer werden abgelehnt', () => {
  const x = (extra) => () => o.compose({ username: MAIN, password: PASS, extraUsers: extra });
  assert.throws(x([{ username: 'G04FIT', password: 'x'.repeat(24) }]), /doppelt/);
  assert.throws(x([{ username: 'anna', password: 'x' }, { username: 'Anna', password: 'y' }]), /doppelt/);
  assert.throws(x([{ username: '...', password: 'x'.repeat(24) }]), /Ungültig/);
  assert.throws(x([{ username: 'a b', password: 'x'.repeat(24) }]), /Ungültig/);
  const many = Array.from({ length: o.MAX_EXTRA + 1 }, (_, i) => ({ username: 'person' + i, password: 'x'.repeat(24) }));
  assert.throws(x(many), /Höchstens/);
  assert.doesNotThrow(x(many.slice(0, o.MAX_EXTRA)));
});

test('Benutzername aus dem Namen vorschlagen', () => {
  assert.equal(o.suggestUser('Anna Müller'), 'anna.mller');
  assert.equal(o.suggestUser('  Ben K  '), 'ben.k');
  assert.equal(o.suggestUser('!!'), '');
  assert.equal(o.suggestUser('ab'), '');
  assert.equal(o.suggestUser('x'.repeat(40)).length, 32);
});

test('Passwort-Erzeugung: Länge, erlaubte Zeichen, unterschiedlich', () => {
  const rb = (n) => new Uint8Array(crypto.randomBytes(n));
  const a = o.generatePassword(rb), b = o.generatePassword(rb);
  assert.equal(a.length, 20);
  assert.match(a, /^[A-Za-z0-9]+$/);
  assert.notEqual(a, b);
  assert.equal(o.generatePassword(rb, 32).length, 32);
});

test('Einladung: Link ohne Passwort, Nachricht mit eigener Passwort-Zeile, Rundlauf', () => {
  const msg = o.inviteMessage({ appUrl: 'https://paulfv.github.io/G04Fit/', server: 'https://nas.example:7443', user: 'anna', password: 'Geh3imPass' });
  const link = msg.split('\n')[1];
  assert.ok(!link.includes('Geh3imPass'), 'Passwort nie im Link');
  assert.ok(msg.includes('\nServer-Passwort: Geh3imPass'));
  assert.deepEqual(o.parseInvite(msg), { server: 'https://nas.example:7443', user: 'anna', password: 'Geh3imPass' });
  assert.deepEqual(o.parseInvite(link), { server: 'https://nas.example:7443', user: 'anna', password: '' });
});

test('Einladung: nur https-Server und gültige Benutzernamen', () => {
  assert.equal(o.parseInvite('https://x.test/?sync=http%3A%2F%2Fnas.example&user=anna'), null);
  assert.equal(o.parseInvite('https://x.test/?sync=https%3A%2F%2Fnas.example&user=a%20b'), null);
  assert.equal(o.parseInvite('kein Link'), null);
  assert.equal(o.parseInvite('Hallo https://x.test/?foo=1 und https://x.test/?sync=nas.example&user=ben').user, 'ben');
});
