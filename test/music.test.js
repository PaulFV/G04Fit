'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Playlist: verschieben und mischen verlieren keinen Titel', () => {
  const G = {};
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'music.js'), 'utf8'), vm.createContext({ G04Fit: G, Math }));
  const plain = (v) => JSON.parse(JSON.stringify(v));
  assert.deepEqual(plain(G.music.moved(['a', 'b', 'c'], 2, -1)), ['a', 'c', 'b']);
  assert.deepEqual(plain(G.music.moved(['a', 'b', 'c'], 0, -1)), ['a', 'b', 'c']);
  const mixed = plain(G.music.shuffled(['a', 'b', 'c', 'd'], () => 0));
  assert.deepEqual([...mixed].sort(), ['a', 'b', 'c', 'd']);
  assert.notDeepEqual(mixed, ['a', 'b', 'c', 'd']);
});
