'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Zwei Schalter mit derselben id: nur der erste reagiert, der zweite ist tot.
test('Jeder Schalter in den Einstellungen hat eine eigene id', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'view-profile.js'), 'utf8');
  const ids = [...src.matchAll(/\bsw\('([A-Za-z0-9]+)',/g)].map((m) => m[1]);
  assert.ok(ids.length > 5);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});
