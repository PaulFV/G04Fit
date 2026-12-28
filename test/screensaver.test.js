'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Bildschirmschoner: erst nach der eingestellten Zeit, nie im Training, 0 = aus', () => {
  const G = {};
  const noop = () => {};
  const ctx = vm.createContext({
    G04Fit: G, Date, window: { addEventListener: noop }, document: { addEventListener: noop }, setInterval: noop
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'screensaver.js'), 'utf8'), ctx);
  const due = G.screensaver.due;
  assert.equal(due(119999, 0, 2, false), false);
  assert.equal(due(120000, 0, 2, false), true);
  assert.equal(due(999999, 0, 2, true), false);
  assert.equal(due(999999, 0, 0, false), false);
});
