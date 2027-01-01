'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load() {
  const state = {
    settings: { restTimer: true, restSeconds: 90, reentry: true },
    profile: { mode: 'normal', experience: 'intermediate', weight: 80, startWeights: {} },
    history: []
  };
  const G = {
    u: {
      uid: () => 'x', today: () => '2026-12-26',
      clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
      roundWeight: (v, s) => Math.round(v / s) * s,
      sum: (a, f) => a.reduce((n, x) => n + (f ? f(x) : x), 0),
      fmt: String, fmtKg: String
    },
    store: { state, hasConsent: () => true, lastSessionFor: () => null, daysSinceLastWorkout: () => 0 },
    journey: { mode: () => ({ repShift: 0, sets: 3, restSec: 90, progRate: 1 }) }
  };
  const ctx = vm.createContext({ G04Fit: G, console });
  for (const f of ['data-exercises.js', 'coach.js', 'planner.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, { filename: f });
  }
  return G;
}
const plain = (v) => JSON.parse(JSON.stringify(v));

test('Wiederholen übernimmt Übungen, Sätze, Gewichte und Wiederholungen unverändert', () => {
  const G = load();
  const sets = [
    { weight: 60, reps: 12, targetReps: [8, 12], done: true },
    { weight: 62.5, reps: 9, targetReps: [8, 12], done: true },
    { weight: 55, reps: 7, targetReps: [8, 12], done: false }
  ];
  const prev = { id: 'alt', title: 'Brust', exercises: [{ exId: 'bench-bb', rest: 120, sets }] };
  const s = G.planner.buildRepeatSession(prev);
  assert.deepEqual(plain(s.exercises[0].sets.map((x) => [x.weight, x.reps, x.done])),
    [[60, 12, false], [62.5, 9, false], [55, 7, false]]);
  assert.equal(s.exercises[0].rest, 120);
  assert.equal(s.reentry, null);
});

test('Körpergewichtsübungen laufen mit Eigengewicht', () => {
  const G = load();
  for (const id of ['pushup', 'dip-chest', 'dip-heavy', 'bench-dip-triceps', 'pullup', 'pullup-assisted',
    'pullup-close-overhand', 'pullup-close-underhand', 'pullup-wide-overhand',
    'legraise', 'kneeraise-station', 'abs-side-bench']) {
    assert.equal(G.ex.ownWeight(G.ex.byId(id)), true, id);
    assert.equal(G.coach.suggestNext(id).weight, 0, id);
  }
  for (const id of ['bench-bb', 'pullup-wide-weighted', 'pullup-machine-kneeling', 'pullover', 'side-plank-db',
    'crunch', 'crunch-reverse', 'crunch-crisscross', 'crunch-side', 'situp-straight']) {
    assert.equal(G.ex.ownWeight(G.ex.byId(id)), false, id);
  }
  G.store.lastSessionFor = () => ({ session: {}, block: { sets: [{ weight: 20, reps: 8, done: true }] } });
  assert.equal(G.coach.suggestNext('dip-chest').weight, 0);
  const s = G.planner.buildRepeatSession({ exercises: [{ exId: 'dip-chest', sets: [{ weight: 20, reps: 8 }] }] });
  assert.equal(s.exercises[0].sets[0].weight, 0);
  // Selbst geändertes Eigengewicht bleibt beim Wiederholen erhalten
  const t = G.planner.buildRepeatSession({ exercises: [{ exId: 'dip-chest', sets: [{ body: 85, weight: 5, reps: 8 }] }] });
  assert.deepEqual(plain([t.exercises[0].sets[0].body, t.exercises[0].sets[0].weight]), [85, 5]);
});

test('Ohne Runden der Reihe nach, mit Runden im Kreis', () => {
  const G = load();
  const ex = (round, ...done) => ({ round, sets: done.map((d) => ({ done: !!d })) });
  assert.equal(G.planner.nextUp([ex(undefined, 1, 0), ex(undefined, 0, 0)]), 0);
  assert.equal(G.planner.nextUp([ex(1, 1, 0), ex(1, 0, 0), ex(2, 0)]), 1);
  assert.equal(G.planner.nextUp([ex(1, 1, 0), ex(1, 1, 0), ex(2, 0)]), 0);
  assert.equal(G.planner.nextUp([ex(1, 1, 1), ex(1, 1, 1), ex(2, 0)]), 2);
  assert.equal(G.planner.nextUp([ex(1, 1)]), -1);
});

test('Wiederholen behält die Runden', () => {
  const G = load();
  const s = G.planner.buildRepeatSession({ exercises: [
    { exId: 'dip-chest', round: 1, sets: [{ reps: 8 }] }, { exId: 'pushup', round: 2, sets: [{ reps: 8 }] }] });
  assert.deepEqual(plain(s.exercises.map((b) => b.round)), [1, 2]);
});

