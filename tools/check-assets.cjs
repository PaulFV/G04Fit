'use strict';
// Prüft die statische Web-App: Alle in index.html eingebundenen Dateien existieren und
// stehen im Service Worker (sonst fehlen sie offline); alle Dateien im Service Worker existieren.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const problems = [];

const html = read('index.html');
const linked = [];
for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) linked.push(m[1]);
for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) linked.push(m[1]);
const strip = (p) => p.split('?')[0].replace(/^\.\//, '');

const sw = read('sw.js');
const block = /var ASSETS = \[([\s\S]*?)\];/.exec(sw);
if (!block) problems.push('sw.js: ASSETS-Liste nicht gefunden');
const assets = block ? [...block[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean) : [];

for (const l of linked) {
  if (/^https?:/.test(l)) continue;
  const f = strip(l);
  if (!fs.existsSync(path.join(root, f))) problems.push('index.html verweist auf fehlende Datei: ' + f);
  else if (!assets.includes(f)) problems.push('nicht im Service Worker (offline fehlt sie): ' + f);
}
for (const a of assets) {
  if (!fs.existsSync(path.join(root, a))) problems.push('sw.js listet fehlende Datei: ' + a);
}

// Jede Datei, die der Browser lädt, muss syntaktisch lesbar sein.
const { execFileSync } = require('node:child_process');
for (const l of linked) {
  const f = strip(l);
  if (/\.js$/.test(f) && fs.existsSync(path.join(root, f))) {
    try { execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' }); }
    catch (e) { problems.push('Syntaxfehler in ' + f + '\n' + String(e.stderr || e.message)); }
  }
}

if (problems.length) {
  console.error(problems.map((p) => '✖ ' + p).join('\n'));
  process.exit(1);
}
console.log('OK: ' + linked.length + ' eingebundene Dateien, ' + assets.length + ' im Service Worker.');
