/* ============================================================
   G04Fit — Synchronisation: Brücke zwischen App-Zustand und Sync-Kern

   Übersetzt den Zustand der App in einzelne Sync-Einträge und zurück:

     session:<id>    eine abgeschlossene Einheit              (Einwilligung "Historie")
     weight:<datum>  ein Körpergewicht pro Tag               (Einwilligung "Profil")
     doc:profile     Profil ohne Gewichtsverlauf, Foto, Sprache
     doc:settings    App-Einstellungen
     doc:journey     XP, Einheiten gesamt, beste Serie
     file:avatar     Trainings-Avatar (eigene verschlüsselte Datei)

   Änderungen werden nicht in jeder Funktion der App gemeldet, sondern beim
   Abgleich erkannt: Jeder Eintrag hat einen Fingerabdruck. Hat er sich seit
   dem letzten Abgleich geändert, bekommt er die aktuelle Zeit als
   Änderungszeit. Fehlt ein bekannter Eintrag, wird daraus ein Lösch-Kennzeichen.
   Nicht synchronisiert werden: laufende Einheit, Erinnerungen/Push, Sprache.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.G04Fit = root.G04Fit || {}; root.G04Fit.sync = Object.assign(root.G04Fit.sync || {}, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PROFILE_SKIP = ['weightLog', 'avatar', 'avatarFull', 'locale'];
  var enc = new TextEncoder(), dec = new TextDecoder();

  /**
   * env:
   *   core            sync-core (hash, stable)
   *   state()         App-Zustand
   *   loadMeta() / saveMeta(obj)   Fingerabdrücke je Eintrag
   *   now()           Millisekunden
   *   checkRecord(exId, sets, day) neue Bestleistung eintragen
   *   recomputeStreak()
   *   commit(reason)  speichern + Ansicht informieren
   */
  function createAdapter(env) {
    var core = env.core;

    function active(key) {
      var c = env.state().consent || {};
      if (key.indexOf('session:') === 0) return !!c.history;
      return !!c.profile;
    }

    function pick(obj, skip) {
      var out = {};
      Object.keys(obj || {}).forEach(function (k) { if (skip.indexOf(k) < 0) out[k] = obj[k]; });
      return out;
    }

    /** Alle Einträge, die dieses Gerät gerade hat (Schlüssel → Wert). */
    function currentValues() {
      var s = env.state(), out = {};
      if (s.consent.history) {
        (s.history || []).forEach(function (h) { if (h && h.id) out['session:' + h.id] = { v: h }; });
      }
      if (s.consent.profile) {
        ((s.profile && s.profile.weightLog) || []).forEach(function (w) {
          if (w && w.date) out['weight:' + w.date] = { v: { date: w.date, weight: w.weight } };
        });
        out['doc:profile'] = { v: pick(s.profile, PROFILE_SKIP) };
        out['doc:settings'] = { v: Object.assign({}, s.settings) };
        out['doc:journey'] = { v: pick(s.journey, ['streak']) };
        if (s.profile.avatar || s.profile.avatarFull) {
          var json = JSON.stringify({ avatar: s.profile.avatar || null, avatarFull: s.profile.avatarFull || null });
          out['file:avatar'] = { v: json, bytes: enc.encode(json) };
        }
      }
      return out;
    }

    /** Einträge mit Änderungszeit für den Sync-Kern; speichert die Fingerabdrücke. */
    function getLocal() {
      var meta = env.loadMeta(), now = env.now(), cur = currentValues(), items = {}, next = {};

      Object.keys(meta).forEach(function (k) {
        // Bereiche ohne Einwilligung vergessen: nach erneuter Einwilligung kommt alles vom Server zurück,
        // statt dass die (bewusst gelöschten) lokalen Daten dort als gelöscht gelten.
        if (!active(k)) delete meta[k];
      });

      Object.keys(cur).forEach(function (k) {
        var h = core.hash(cur[k].v), m = meta[k], u;
        if (!m || m.d) {
          u = now;
          if (!m && k.indexOf('session:') === 0) {
            var t = Date.parse(cur[k].v.finishedAt);
            if (isFinite(t)) u = t;
          }
          if (m && m.d) u = Math.max(now, m.u + 1);
        } else if (m.h !== h) {
          u = Math.max(now, m.u + 1);
        } else {
          u = m.u;
        }
        next[k] = { h: h, u: u };
        items[k] = cur[k].bytes ? { u: u, bytes: cur[k].bytes } : { u: u, v: cur[k].v };
        if (!m) items[k].fresh = true; // noch nie abgeglichen: Server-Stand hat Vorrang
      });

      Object.keys(meta).forEach(function (k) {
        if (cur[k]) return;
        var m = meta[k];
        if (m.d) { next[k] = m; items[k] = { u: m.u, d: true }; return; }
        var u = Math.max(now, m.u + 1);
        next[k] = { d: true, u: u };
        items[k] = { u: u, d: true };
      });

      env.saveMeta(next);
      return { items: items };
    }

    /** Übernimmt einen Eintrag vom Server in den App-Zustand. */
    function apply(key, e) {
      if (!active(key)) return;
      var s = env.state(), meta = env.loadMeta(), area = key.split(':')[0], id = key.slice(area.length + 1);

      if (area === 'session') {
        if (e.d) {
          s.history = (s.history || []).filter(function (h) { return h.id !== id; });
        } else if (e.v && e.v.id) {
          var had = (s.history || []).some(function (h) { return h.id === id; });
          s.history = (s.history || []).filter(function (h) { return h.id !== id; });
          s.history.push(e.v);
          s.history.sort(function (a, b) { return a.day < b.day ? -1 : (a.day > b.day ? 1 : 0); });
          if (!had) (e.v.exercises || []).forEach(function (b) { env.checkRecord(b.exId, b.sets, e.v.day); });
        }
      } else if (area === 'weight') {
        var log = (s.profile.weightLog = s.profile.weightLog || []);
        s.profile.weightLog = log.filter(function (w) { return w.date !== id; });
        if (!e.d && e.v) s.profile.weightLog.push({ date: e.v.date, weight: e.v.weight });
        s.profile.weightLog.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        var last = s.profile.weightLog[s.profile.weightLog.length - 1];
        if (last) s.profile.weight = last.weight;
      } else if (key === 'doc:profile' && e.v) {
        Object.assign(s.profile, pick(e.v, PROFILE_SKIP));
      } else if (key === 'doc:settings' && e.v) {
        Object.assign(s.settings, e.v);
      } else if (key === 'doc:journey' && e.v) {
        // XP, Einheiten und beste Serie laufen nur aufwärts: der höhere Wert gilt.
        var j = s.journey, r = e.v;
        ['xp', 'completed', 'bestStreak'].forEach(function (f) { j[f] = Math.max(+j[f] || 0, +r[f] || 0); });
        if (r.lastWorkoutDay && (!j.lastWorkoutDay || r.lastWorkoutDay > j.lastWorkoutDay)) j.lastWorkoutDay = r.lastWorkoutDay;
      } else if (key === 'file:avatar') {
        if (e.d) { s.profile.avatar = null; s.profile.avatarFull = null; }
        else if (e.bytes) {
          try {
            var a = JSON.parse(dec.decode(e.bytes));
            s.profile.avatar = a.avatar || null; s.profile.avatarFull = a.avatarFull || null;
          } catch (err) { /* beschädigt: unverändert lassen */ }
        }
      } else { return; }

      // Fingerabdruck des jetzt lokal vorhandenen Werts merken, damit der Eintrag
      // nicht gleich wieder als „geändert“ zurück zum Server geht.
      var now = currentValues()[key];
      meta[key] = e.d || !now ? { d: true, u: e.u } : { h: core.hash(now.v), u: e.u };
      env.saveMeta(meta);
      apply.touched = true;
    }

    /** Nach einem Abgleich: abgeleitete Werte nachziehen und speichern. */
    function finish(result) {
      if (!apply.touched) return false;
      apply.touched = false;
      env.recomputeStreak();
      env.commit('sync');
      return true;
    }

    return { getLocal: getLocal, apply: apply, finish: finish, currentValues: currentValues };
  }

  return { createAdapter: createAdapter };
});
