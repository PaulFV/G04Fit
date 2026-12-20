'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../js/sync-core.js');
const { createAdapter } = require('../js/sync-store.js');

/* ---------- Fake-Server mit ETag und If-Match ---------- */
function fakeServer(opts) {
  opts = opts || {};
  const files = new Map();
  let etag = 0;
  const log = [];
  return {
    files, log,
    transport() {
      return {
        host: 'fake',
        async get(path) {
          const f = files.get(path);
          return f ? { bytes: f.bytes, etag: f.etag } : null;
        },
        async put(path, bytes, o) {
          o = o || {};
          const f = files.get(path);
          if (o.ifNoneMatch && f) throw core.SyncError('conflict', 'x');
          if (o.ifMatch && (!f || f.etag !== o.ifMatch)) throw core.SyncError('conflict', 'x');
          if (opts.beforePut) opts.beforePut(path);
          files.set(path, { bytes: new Uint8Array(bytes), etag: '"' + (++etag) + '"' });
          log.push(path);
        },
        async ensureFolder() {}
      };
    }
  };
}

/* ---------- Simuliertes Gerät ---------- */
function device(name, start) {
  const state = Object.assign({
    consent: { profile: true, history: true, ai: false, push: false },
    profile: { name: '', weight: null, weightLog: [], avatar: null, avatarFull: null, locale: name === 'A' ? 'de' : 'en' },
    settings: { theme: 'dark', restSeconds: 90 },
    journey: { xp: 0, completed: 0, streak: 0, bestStreak: 0, lastWorkoutDay: null },
    history: [], records: {}
  }, start || {});
  let meta = {}, now = 1000;
  const d = {
    name, state,
    cfg: null,
    tick(n) { now += (n || 1000); },
    adapter: createAdapter({
      core,
      state: () => state,
      loadMeta: () => JSON.parse(JSON.stringify(meta)),
      saveMeta: (m) => { meta = JSON.parse(JSON.stringify(m)); },
      now: () => now,
      checkRecord: (exId, sets, day) => { state.records[exId] = { day }; },
      recomputeStreak: () => {},
      commit: () => {}
    }),
    async connect(server, pw, repeat) {
      d.cfg = await core.connect(server.transport(), { password: pw, repeat });
    },
    async sync(server) {
      const r = await core.sync(server.transport(), d.cfg, () => d.adapter.getLocal(), d.adapter.apply);
      d.adapter.finish(r);
      return r;
    },
    meta: () => meta
  };
  return d;
}
const session = (id, day, extra) => Object.assign({
  id, day, title: 'T', finishedAt: day + 'T10:00:00.000Z',
  exercises: [{ exId: 'bench', sets: [{ weight: 50, reps: 8, done: true }] }]
}, extra);

test('Server sieht nur Chiffretext', async () => {
  const srv = fakeServer(), a = device('A');
  a.state.history.push(session('s1', '2026-01-02', { title: 'Geheimes Brusttraining' }));
  a.state.profile.name = 'Paul Geheim';
  await a.connect(srv, 'passwort123', 'passwort123');
  await a.sync(srv);
  const raw = Buffer.from(srv.files.get(core.DOC).bytes).toString('utf8');
  assert.ok(!raw.includes('Geheim'));
  assert.ok(!raw.includes('Brusttraining'));
  assert.ok(raw.includes('g04fit-sync'));
});

test('zwei Geräte: Einheiten, Gewicht und Profil gleichen sich ab', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  a.state.history.push(session('s1', '2026-01-02'));
  a.state.profile.weightLog.push({ date: '2026-01-02', weight: 80 });
  a.state.profile.name = 'Paul';
  a.state.journey.xp = 120; a.state.journey.completed = 1;
  await a.connect(srv, 'passwort123', 'passwort123');
  await a.sync(srv);

  await b.connect(srv, 'passwort123');
  const rb = await b.sync(srv);
  assert.equal(b.state.history.length, 1);
  assert.equal(b.state.history[0].id, 's1');
  assert.deepEqual(b.state.profile.weightLog, [{ date: '2026-01-02', weight: 80 }]);
  assert.equal(b.state.profile.name, 'Paul', 'frisches Gerät übernimmt das Profil vom Server');
  assert.equal(b.state.profile.locale, 'en', 'Sprache bleibt pro Gerät');
  assert.equal(b.state.journey.xp, 120);
  assert.ok(b.state.records.bench, 'Rekord aus übernommener Einheit');
  assert.ok(rb.downloaded >= 3);

  // B trainiert, A holt es ab
  b.tick(); b.state.history.push(session('s2', '2026-01-05'));
  b.state.journey.xp = 200; b.state.journey.completed = 2;
  await b.sync(srv);
  a.tick(5000);
  await a.sync(srv);
  assert.deepEqual(a.state.history.map(h => h.id), ['s1', 's2']);
  assert.equal(a.state.journey.xp, 200);
});

test('Löschen reist als Lösch-Kennzeichen und kommt nicht zurück', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  a.state.history.push(session('s1', '2026-01-02'), session('s2', '2026-01-03'));
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  await b.connect(srv, 'passwort123'); await b.sync(srv);
  assert.equal(b.state.history.length, 2);

  a.tick(); a.state.history = a.state.history.filter(h => h.id !== 's1');
  await a.sync(srv);
  b.tick(5000); await b.sync(srv);
  assert.deepEqual(b.state.history.map(h => h.id), ['s2']);

  // erneuter Abgleich bringt s1 nicht zurück
  a.tick(); await a.sync(srv); b.tick(); await b.sync(srv);
  assert.deepEqual(a.state.history.map(h => h.id), ['s2']);
  assert.deepEqual(b.state.history.map(h => h.id), ['s2']);
});

test('gleicher Eintrag auf beiden Geräten geändert: die neuere Änderung gewinnt', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  a.state.profile.name = 'Start';
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  await b.connect(srv, 'passwort123'); await b.sync(srv);

  a.tick(1000); a.state.profile.name = 'Von A';
  b.tick(9000); b.state.profile.name = 'Von B (neuer)';
  await a.sync(srv);
  await b.sync(srv);
  a.tick(20000); await a.sync(srv);
  assert.equal(a.state.profile.name, 'Von B (neuer)');
  assert.equal(b.state.profile.name, 'Von B (neuer)');
});

test('gleichzeitiges Schreiben (If-Match) wird erkannt und zusammengeführt', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  await b.connect(srv, 'passwort123'); await b.sync(srv);

  a.tick(); a.state.history.push(session('a1', '2026-02-01'));
  b.tick(); b.state.history.push(session('b1', '2026-02-02'));

  // A liest den Stand, dann schreibt B dazwischen: A hat einen veralteten ETag.
  const stale = await srv.transport().get(core.DOC);
  await b.sync(srv);
  const tr = srv.transport();
  let reads = 0;
  const raced = {
    host: 'x', ensureFolder: tr.ensureFolder, put: tr.put,
    async get(p) { if (p === core.DOC && ++reads === 1) return stale; return tr.get(p); }
  };
  const r = await core.sync(raced, a.cfg, () => a.adapter.getLocal(), a.adapter.apply);
  a.adapter.finish(r);
  assert.ok(reads >= 2, 'zweiter Versuch nach 412');
  b.tick(5000); await b.sync(srv);
  assert.deepEqual(a.state.history.map(h => h.id).sort(), ['a1', 'b1']);
  assert.deepEqual(b.state.history.map(h => h.id).sort(), ['a1', 'b1']);
});

test('falsches Sync-Passwort wird abgelehnt', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  await assert.rejects(() => b.connect(srv, 'falschfalsch'), (e) => e.code === 'bad-password');
});

test('neues Passwort: zu kurz und Wiederholung muss stimmen', async () => {
  const srv = fakeServer(), a = device('A');
  await assert.rejects(() => a.connect(srv, 'kurz', 'kurz'), (e) => e.code === 'short');
  await assert.rejects(() => a.connect(srv, 'passwort123', 'passwort124'), (e) => e.code === 'mismatch');
});

test('Sync-Datei mit anderem Schlüssel wird erkannt', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  srv.files.clear();
  await b.connect(srv, 'andereskennwort', 'andereskennwort');
  await assert.rejects(() => a.sync(srv), (e) => e.code === 'other-vault');
});

test('ohne Einwilligung in die Historie werden keine Einheiten übertragen', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  a.state.history.push(session('s1', '2026-01-02'));
  a.state.consent.history = false;
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  b.state.consent.history = false;
  await b.connect(srv, 'passwort123'); await b.sync(srv);
  assert.equal(b.state.history.length, 0);
  const raw = Buffer.from(srv.files.get(core.DOC).bytes).toString('utf8');
  assert.ok(!raw.includes('session:'));
});

test('Widerruf der Historie löscht nicht auf dem Server, spätere Einwilligung holt alles zurück', async () => {
  const srv = fakeServer(), a = device('A');
  a.state.history.push(session('s1', '2026-01-02'));
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  a.state.consent.history = false; a.state.history = [];
  a.tick(); await a.sync(srv);
  a.state.consent.history = true;
  a.tick(); await a.sync(srv);
  assert.deepEqual(a.state.history.map(h => h.id), ['s1']);
});

test('Avatar wird als eigene verschlüsselte Datei übertragen', async () => {
  const srv = fakeServer(), a = device('A'), b = device('B');
  a.state.profile.avatar = 'data:image/png;base64,AAAA';
  a.state.profile.avatarFull = 'data:image/png;base64,BBBB';
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  assert.ok(srv.files.has(core.FILES + '/avatar.bin'));
  const doc = Buffer.from(srv.files.get(core.DOC).bytes).toString('utf8');
  assert.ok(!doc.includes('AAAA'));
  await b.connect(srv, 'passwort123'); await b.sync(srv);
  assert.equal(b.state.profile.avatar, 'data:image/png;base64,AAAA');
  assert.equal(b.state.profile.avatarFull, 'data:image/png;base64,BBBB');
});

test('zweiter Abgleich ohne Änderung lädt nichts hoch', async () => {
  const srv = fakeServer(), a = device('A');
  a.state.history.push(session('s1', '2026-01-02'));
  await a.connect(srv, 'passwort123', 'passwort123'); await a.sync(srv);
  const before = srv.log.length;
  a.tick(); const r = await a.sync(srv);
  assert.equal(r.uploaded, 0);
  assert.equal(srv.log.length, before);
});

test('normalizeUrl ergänzt https und Schrägstrich', () => {
  assert.equal(core.normalizeUrl('nas.example.com:7443').toString(), 'https://nas.example.com:7443/');
  assert.throws(() => core.normalizeUrl('  '), (e) => e.code === 'server');
});
