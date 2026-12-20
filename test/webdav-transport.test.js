'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const core = require('../js/sync-core.js');

function server() {
  const files = new Map(); let n = 0; const seen = [];
  const srv = http.createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    seen.push(req.method + ' ' + path);
    if (req.headers.authorization !== 'Basic ' + Buffer.from('paul:geheim').toString('base64')) { res.writeHead(401); return res.end(); }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const f = files.get(path);
      if (req.method === 'MKCOL') { if (files.has(path)) { res.writeHead(405); return res.end(); } files.set(path, { dir: true }); res.writeHead(201); return res.end(); }
      if (req.method === 'GET') { if (!f || f.dir) { res.writeHead(404); return res.end(); } res.writeHead(200, { ETag: f.etag }); return res.end(f.body); }
      if (req.method === 'PUT') {
        if (req.headers['if-none-match'] === '*' && f) { res.writeHead(412); return res.end(); }
        if (req.headers['if-match'] && (!f || f.etag !== req.headers['if-match'])) { res.writeHead(412); return res.end(); }
        files.set(path, { body: Buffer.concat(chunks), etag: '"' + (++n) + '"' }); res.writeHead(201); return res.end();
      }
      res.writeHead(405); res.end();
    });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, seen, url: 'http://127.0.0.1:' + srv.address().port })));
}

test('WebDAV: Auth, 404, MKCOL, If-Match/If-None-Match', async () => {
  const { srv, url } = await server();
  try {
    const t = core.WebDavTransport({ url, username: 'paul', password: 'geheim' });
    assert.equal(await t.get('G04Fit/data.json'), null);
    await t.ensureFolder('G04Fit'); await t.ensureFolder('G04Fit'); // zweites Mal: 405 ist in Ordnung
    await t.put('G04Fit/data.json', new Uint8Array([1, 2, 3]), { ifNoneMatch: true });
    await assert.rejects(() => t.put('G04Fit/data.json', new Uint8Array([9]), { ifNoneMatch: true }), (e) => e.code === 'conflict');
    const got = await t.get('G04Fit/data.json');
    assert.deepEqual([...got.bytes], [1, 2, 3]);
    assert.ok(got.etag);
    await t.put('G04Fit/data.json', new Uint8Array([4]), { ifMatch: got.etag });
    await assert.rejects(() => t.put('G04Fit/data.json', new Uint8Array([5]), { ifMatch: got.etag }), (e) => e.code === 'conflict');

    const bad = core.WebDavTransport({ url, username: 'paul', password: 'falsch' });
    await assert.rejects(() => bad.get('G04Fit/data.json'), (e) => e.code === 'auth');
  } finally { srv.close(); }
});

test('WebDAV: nicht erreichbarer Server ergibt eine verständliche Meldung', async () => {
  const t = core.WebDavTransport({ url: 'http://127.0.0.1:9', username: 'a', password: 'b' });
  await assert.rejects(() => t.get('x'), (e) => e.code === 'network' && /nicht erreichbar/.test(e.messageDe));
});

test('WebDAV: kompletter Abgleich über HTTP', async () => {
  const { srv, url } = await server();
  try {
    const t = core.WebDavTransport({ url, username: 'paul', password: 'geheim' });
    const cfg = await core.connect(t, { password: 'passwort123', repeat: 'passwort123' });
    const store = { 'doc:x': { u: 5, v: { a: 1 } } };
    await core.sync(t, cfg, () => ({ items: store }), () => {});
    const got = {};
    const t2 = core.WebDavTransport({ url, username: 'paul', password: 'geheim' });
    const cfg2 = await core.connect(t2, { password: 'passwort123' });
    await core.sync(t2, cfg2, () => ({ items: {} }), (k, e) => { got[k] = e; });
    assert.deepEqual(got['doc:x'].v, { a: 1 });
  } finally { srv.close(); }
});
