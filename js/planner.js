/* ============================================================
   G04Fit — Wochenplanung

   Konzept Abschnitt 1: G04Fit erstellt Wochenpläne für die
   Schwerpunkte Brust, Rücken, Bauch, Bizeps, Trizeps, Schulter.
   Der Split richtet sich nach der Anzahl der Trainingstage.
   ============================================================ */
(function (G) {
  'use strict';

  var u = G.u;
  function st() { return G.store.state; }

  /* ---------- Split-Vorlagen ---------- */
  var SPLITS = {
    2: [
      { key: 'full-a', name: 'Ganzkörper A', muscles: ['chest', 'back', 'abs'] },
      { key: 'full-b', name: 'Ganzkörper B', muscles: ['shoulders', 'biceps', 'triceps', 'legs'] }
    ],
    3: [
      { key: 'push', name: 'Push · Brust & Trizeps', muscles: ['chest', 'triceps', 'shoulders'] },
      { key: 'pull', name: 'Pull · Rücken & Bizeps', muscles: ['back', 'biceps'] },
      { key: 'core', name: 'Schulter, Bauch & Beine', muscles: ['shoulders', 'abs', 'legs'] }
    ],
    4: [
      { key: 'chest', name: 'Brust & Trizeps', muscles: ['chest', 'triceps'] },
      { key: 'back', name: 'Rücken & Bizeps', muscles: ['back', 'biceps'] },
      { key: 'shoulder', name: 'Schulter', muscles: ['shoulders'] },
      { key: 'core', name: 'Bauch, Arme & Beine', muscles: ['abs', 'biceps', 'triceps', 'legs'] }
    ],
    5: [
      { key: 'chest', name: 'Brust', muscles: ['chest'] },
      { key: 'back', name: 'Rücken', muscles: ['back'] },
      { key: 'shoulder', name: 'Schulter', muscles: ['shoulders'] },
      { key: 'arms', name: 'Arme', muscles: ['biceps', 'triceps'] },
      { key: 'core', name: 'Bauch, Beine & Restvolumen', muscles: ['abs', 'legs', 'chest'] }
    ],
    6: [
      { key: 'chest', name: 'Brust', muscles: ['chest'] },
      { key: 'back', name: 'Rücken', muscles: ['back'] },
      { key: 'shoulder', name: 'Schulter', muscles: ['shoulders'] },
      { key: 'biceps', name: 'Bizeps', muscles: ['biceps'] },
      { key: 'triceps', name: 'Trizeps', muscles: ['triceps'] },
      { key: 'abs', name: 'Bauch & Beine', muscles: ['abs', 'legs'] }
    ]
  };

  function maxLevel(experience) {
    return experience === 'advanced' ? 3 : experience === 'intermediate' ? 2 : 1;
  }

  /** Grundübungen zuerst, danach Isolation */
  var COMPOUND = ['pressflat', 'pressover', 'row', 'pulldown', 'dip', 'legpress'];
  function isCompound(ex) { return COMPOUND.indexOf(ex.pattern) >= 0; }

  /**
   * Übungsauswahl für einen Trainingstag.
   * Schwerpunktgruppen aus dem Profil bekommen eine Übung mehr.
   */
  function pickExercises(dayTpl, opts) {
    opts = opts || {};
    var s = st();
    var lvl = maxLevel(s.profile.experience);
    var focus = s.profile.focus || [];
    var perMuscle = dayTpl.muscles.length >= 3 ? 2 : (dayTpl.muscles.length === 2 ? 3 : 4);
    var chosen = [];

    dayTpl.muscles.forEach(function (m, mi) {
      var pool = G.ex.byMuscle(m).filter(function (e) { return e.level <= lvl; });
      if (!pool.length) pool = G.ex.byMuscle(m);

      // Grundübungen nach vorn, innerhalb der Gruppen stabil rotieren
      pool.sort(function (a, b) {
        var d = (isCompound(b) ? 1 : 0) - (isCompound(a) ? 1 : 0);
        if (d) return d;
        return a.level - b.level;
      });

      var n = perMuscle + (focus.indexOf(m) >= 0 ? 1 : 0);
      // Rotationsversatz, damit nicht jede Woche identisch trainiert wird
      var off = ((opts.rotate || 0) + mi) % Math.max(1, pool.length);
      var take = [];
      for (var i = 0; i < pool.length && take.length < n; i++) {
        var e = pool[(i + (i === 0 ? 0 : off)) % pool.length];
        if (take.indexOf(e) < 0) take.push(e);
      }
      chosen = chosen.concat(take);
    });

    // Doppelte entfernen, Grundübungen an den Anfang
    var seen = {}, out = [];
    chosen.forEach(function (e) { if (!seen[e.id]) { seen[e.id] = 1; out.push(e); } });
    out.sort(function (a, b) { return (isCompound(b) ? 1 : 0) - (isCompound(a) ? 1 : 0); });
    return out;
  }

  /* ------------------------------------------------------------
     Wochenplan
     ------------------------------------------------------------ */
  function weekPlan(weekStartIso, rotate) {
    var s = st();
    var days = (s.profile.trainingDays || []).slice().sort(function (a, b) { return a - b; });
    if (!days.length) days = [1, 3, 5];

    var tpl = SPLITS[u.clamp(days.length, 2, 6)] || SPLITS[3];
    var start = weekStartIso || u.weekStart();
    rotate = rotate == null ? weekIndex(start) : rotate;

    return days.map(function (wd, i) {
      var offset = (wd + 6) % 7; // Montag = 0
      var iso = u.addDays(start, offset);
      var t = tpl[i % tpl.length];
      return {
        day: iso,
        weekday: wd,
        key: t.key,
        name: t.name,
        muscles: t.muscles,
        exercises: pickExercises(t, { rotate: rotate + i }).map(function (e) { return e.id; })
      };
    });
  }

  /** Fortlaufende Wochennummer seit dem Profilbeginn – steuert die Rotation */
  function weekIndex(weekStartIso) {
    var created = st().createdAt ? u.isoDay(new Date(st().createdAt)) : u.today();
    var d = u.daysBetween(u.weekStart(created), weekStartIso || u.weekStart());
    return Math.max(0, Math.floor(d / 7));
  }

  /** Der Plan für heute, falls heute ein Trainingstag ist */
  function todayPlan() {
    var plan = weekPlan();
    var t = u.today();
    return plan.filter(function (p) { return p.day === t; })[0] || null;
  }

  /** Nächster geplanter Trainingstag ab heute (auch in der Folgewoche) */
  function nextPlan() {
    var t = u.today();
    var thisWeek = weekPlan().filter(function (p) { return p.day >= t; });
    if (thisWeek.length) return thisWeek[0];
    var next = weekPlan(u.addDays(u.weekStart(), 7));
    return next[0] || null;
  }

  /* ------------------------------------------------------------
     Einheit aus einem Tagesplan aufbauen
     ------------------------------------------------------------ */
  function buildSession(dayPlan, opts) {
    opts = opts || {};
    var s = st();
    var re = G.coach.allowed() ? G.coach.reentry() : null;
    var factor = (re && s.settings.reentry) ? re.factor : 1;

    var blocks = (dayPlan.exercises || []).map(function (exId) {
      var ex = G.ex.byId(exId);
      if (!ex) return null;
      var sug = G.coach.suggestNext(exId);
      // Freies Training: immer 3 Sätze als Standard (Nutzerwunsch 20.10.2026),
      // geplante Einheiten folgen weiter dem Schwierigkeitsmodus
      var baseSets = opts.sets || sug.sets;
      var nSets = baseSets - (re && re.weeks >= 2 && s.settings.reentry ? 1 : 0);
      nSets = Math.max(1, nSets);
      var w = ex.time ? 0 : u.roundWeight(sug.weight * factor, ex.inc || 2.5);

      var sets = [];
      for (var i = 0; i < nSets; i++) {
        sets.push({
          weight: w,
          reps: sug.reps[1],
          targetReps: sug.reps.slice(),
          done: false,
          rpe: null
        });
      }
      return {
        exId: exId,
        rest: sug.rest,
        hint: sug.reason,
        kind: sug.kind,
        sets: sets
      };
    }).filter(Boolean);

    // Eine einzige Satzpause für die ganze Einheit (statt je Übung
    // unterschiedlich) — Startwert ist die vom Nutzer hinterlegte
    // Einstellung (vor dem Start wählbar, Standard 90 s), in der
    // laufenden Einheit weiterhin frei änderbar (15–500 s).
    var restSeconds = u.clamp(s.settings.restSeconds || 90, 15, 500);

    return {
      id: u.uid(),
      day: opts.day || u.today(),
      // Freies Training: Die Uhr startet erst mit dem Start-Knopf (startedAt
      // bleibt bis dahin null) und steht, sobald der letzte Satz abgehakt ist
      // (stoppedAt).
      startedAt: opts.manualStart ? null : new Date().toISOString(),
      stoppedAt: null,
      finishedAt: null,
      planKey: dayPlan.key,
      title: dayPlan.name,
      muscles: dayPlan.muscles,
      reentry: re && s.settings.reentry ? { days: re.days, factor: re.factor } : null,
      exercises: blocks,
      restEnabled: s.settings.restTimer !== false,
      restSeconds: restSeconds,
      notes: '',
      newRecords: 0,
      totalSets: 0,
      volume: 0
    };
  }

  /** Freie Einheit aus selbst gewählten Übungen */
  function buildCustomSession(exIds, title) {
    return buildSession({
      key: 'custom',
      name: title || 'Freies Training',
      muscles: exIds.map(function (id) { var e = G.ex.byId(id); return e && e.muscle; }).filter(Boolean),
      exercises: exIds
    }, { manualStart: true, sets: 3 });
  }

  /* ------------------------------------------------------------
     Schnellstart „Freies Training“: eine Muskelgruppe antippen,
     der Coach stellt passende Übungen zusammen.
     ------------------------------------------------------------ */
  var QUICK = [
    { key: 'chest', name: 'Brust', take: { chest: 4 } },
    { key: 'back', name: 'Rücken', take: { back: 4 } },
    { key: 'shoulders', name: 'Schulter', take: { shoulders: 4 } },
    { key: 'arms', name: 'Arme', take: { biceps: 2, triceps: 2 } },
    { key: 'abs', name: 'Bauch', take: { abs: 4 } },
    { key: 'legs', name: 'Beine', take: { legs: 4 } },
    { key: 'full', name: 'Ganzkörper', take: { chest: 1, back: 1, shoulders: 1, abs: 1, legs: 1 } }
  ];

  /** Tag der letzten Einheit mit dieser Übung ('' = noch nie) */
  function lastDayFor(exId) {
    var l = G.store.lastSessionFor(exId);
    return l && l.session ? (l.session.day || '') : '';
  }

  /** Übungen einer Schnellstart-Gruppe: zuerst eine Grundübung, danach
      bevorzugt das, was am längsten nicht (oder noch nie) trainiert wurde —
      so wechseln die Übungen von Mal zu Mal. Nur Übungen bis zur
      Erfahrungsstufe; reicht das nicht, wird aufgefüllt. */
  function quickPick(key) {
    var q = QUICK.filter(function (x) { return x.key === key; })[0];
    if (!q) return [];
    var lvl = maxLevel(st().profile.experience);
    var out = [];
    Object.keys(q.take).forEach(function (m) {
      var n = q.take[m];
      var all = G.ex.byMuscle(m);
      var pool = all.filter(function (e) { return e.level <= lvl; });
      if (pool.length < n) pool = pool.concat(all.filter(function (e) { return pool.indexOf(e) < 0; }));
      var byAge = pool.slice().sort(function (a, b) {
        var da = lastDayFor(a.id), db = lastDayFor(b.id);
        if (da !== db) return da < db ? -1 : 1;
        return a.level - b.level;
      });
      var first = byAge.filter(isCompound)[0];
      var take = first ? [first] : [];
      // erst unterschiedliche Bewegungsmuster (nicht zweimal Fliegende),
      // dann notfalls auffüllen
      byAge.forEach(function (e) {
        if (take.length >= n || take.indexOf(e) >= 0) return;
        if (e.pattern && take.some(function (x) { return x.pattern === e.pattern; })) return;
        take.push(e);
      });
      byAge.forEach(function (e) { if (take.length < n && take.indexOf(e) < 0) take.push(e); });
      out = out.concat(take);
    });
    var seen = {};
    return out.filter(function (e) { if (seen[e.id]) return false; seen[e.id] = 1; return true; })
      .map(function (e) { return e.id; });
  }

  function buildQuickSession(key) {
    var q = QUICK.filter(function (x) { return x.key === key; })[0];
    var ids = quickPick(key);
    if (!q || !ids.length) return null;
    return buildCustomSession(ids, 'Freies Training · ' + q.name);
  }

  /** Zuletzt abgeschlossene Einheit (für "Letztes Training wiederholen") */
  function lastFinished() {
    var h = st().history || [];
    var best = null;
    h.forEach(function (x) {
      if (!x || !(x.exercises || []).some(function (b) { return G.ex.byId(b.exId); })) return;
      var key = (x.finishedAt || x.day || '');
      if (!best || key >= (best.finishedAt || best.day || '')) best = x;
    });
    return best;
  }

  /** „Letztes Training wiederholen“: dieselben Übungen und Sätze mit genau den
      Gewichten und Wiederholungen von damals — ohne Coach-Vorschlag und ohne
      Wiedereinstiegs-Abschlag. Nur die Haken sind wieder offen. */
  function buildRepeatSession(prev) {
    var blocks = (prev.exercises || []).filter(function (b) { return G.ex.byId(b.exId); });
    var sess = buildCustomSession(blocks.map(function (b) { return b.exId; }), prev.title || 'Freies Training');
    sess.reentry = null;
    sess.exercises = blocks.map(function (b) {
      var ex = G.ex.byId(b.exId);
      return {
        exId: b.exId,
        round: b.round,
        rest: b.rest,
        hint: 'Werte wie beim letzten Training.',
        kind: 'hold',
        sets: (b.sets || []).map(function (x) {
          var reps = +x.reps || 0;
          return {
            weight: G.ex.ownWeight(ex) && !x.body ? 0 : (+x.weight || 0),
            body: +x.body || undefined,
            reps: reps,
            targetReps: x.targetReps ? x.targetReps.slice() : [reps, reps],
            done: false,
            rpe: null
          };
        })
      };
    });
    sess.repeatOf = prev.id;
    return sess;
  }

  /* ------------------------------------------------------------
     Einheit abschließen
     ------------------------------------------------------------ */
  function finishSession(session) {
    var s = st();
    var totalSets = 0, totalReps = 0, vol = 0, records = 0;

    (session.exercises || []).forEach(function (b) {
      var done = (b.sets || []).filter(function (x) { return x.done; });
      totalSets += done.length;
      totalReps += u.sum(done, function (x) { return +x.reps || 0; });
      vol += u.volume(b.sets);
      if (done.length && G.store.hasConsent('history')) {
        if (G.store.checkRecord(b.exId, b.sets, session.day)) records++;
      }
    });

    session.finishedAt = new Date().toISOString();
    // Trainingszeit von "Start" bis zum letzten abgehakten Satz bzw. bis
    // "Abschließen" (Sekunden); ohne Start keine Zeit.
    session.duration = session.startedAt
      ? u.sessionDuration({ startedAt: session.startedAt, finishedAt: session.stoppedAt || session.finishedAt })
      : 0;
    session.totalSets = totalSets;
    session.totalReps = totalReps;
    session.volume = Math.round(vol);
    session.newRecords = records;

    var xp = G.journey.xpForSession(session, s.profile.mode);
    var lvl = G.store.addXp(xp);

    s.journey.completed++;
    s.journey.lastWorkoutDay = session.day;

    if (G.store.hasConsent('history')) {
      s.history.push(session);
      s.history.sort(function (a, b) { return a.day < b.day ? -1 : (a.day > b.day ? 1 : 0); });
      G.store.recomputeStreak();
    }

    s.session = null;
    G.store.commit('session-finished');

    return { xp: xp, level: lvl, records: records, totalSets: totalSets, totalReps: totalReps, volume: Math.round(vol), duration: session.duration };
  }

  /** Welche Übung ist als Nächstes dran (-1: alles erledigt)? Ohne Runden die erste
      mit offenen Sätzen. Mit Runden wird innerhalb der Runde im Kreis trainiert:
      die Übung mit den wenigsten erledigten Sätzen, bei Gleichstand die obere. */
  function nextUp(list) {
    function open(b) { return b.sets.some(function (x) { return !x.done; }); }
    function done(b) { return b.sets.filter(function (x) { return x.done; }).length; }
    var best = -1;
    for (var i = 0; i < list.length; i++) {
      if (!open(list[i])) continue;
      if (best < 0) { best = i; if (!list[i].round) break; continue; }
      if (list[i].round === list[best].round && done(list[i]) < done(list[best])) best = i;
    }
    return best;
  }

  G.planner = {
    nextUp: nextUp,
    SPLITS: SPLITS,
    weekPlan: weekPlan,
    weekIndex: weekIndex,
    todayPlan: todayPlan,
    nextPlan: nextPlan,
    pickExercises: pickExercises,
    buildSession: buildSession,
    buildCustomSession: buildCustomSession,
    lastFinished: lastFinished,
    QUICK: QUICK,
    quickPick: quickPick,
    buildQuickSession: buildQuickSession,
    buildRepeatSession: buildRepeatSession,
    finishSession: finishSession
  };
})(G04Fit);
