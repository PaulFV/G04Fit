/* ============================================================
   G04Fit — Profil
   Konzept Abschnitt 2: Trainingslevel, Alter, Größe, Gewicht,
   Ziele und eigene Startgewichte. Erfahrene Personen sollen
   nicht automatisch mit sehr leichten Gewichten beginnen.
   ============================================================ */
(function (G) {
  'use strict';
  var u = G.u;
  G.views = G.views || {};

  var EXPERIENCE = [
    { k: 'beginner', n: 'Einsteiger', d: 'Weniger als ein Jahr regelmäßiges Training.' },
    { k: 'intermediate', n: 'Fortgeschritten', d: 'Ein bis drei Jahre, Grundübungen sitzen.' },
    { k: 'advanced', n: 'Erfahren', d: 'Mehrjährige Erfahrung, hohe Lasten gewohnt.' }
  ];

  var GOALS = [
    { k: 'muscle', n: 'Muskelaufbau' },
    { k: 'strength', n: 'Maximalkraft' },
    { k: 'definition', n: 'Definition' },
    { k: 'health', n: 'Gesundheit & Haltung' }
  ];

  function field(label, inner, hint) {
    return '<div class="field"><label>' + u.esc(label) + '</label>' + inner +
      (hint ? '<span class="field__hint">' + u.esc(hint) + '</span>' : '') + '</div>';
  }

  function numInput(id, value, unit, opts) {
    opts = opts || {};
    return '<div class="input-suffix"><input class="input" id="' + id + '" type="number" inputmode="' +
      (opts.decimal ? 'decimal' : 'numeric') + '" step="' + (opts.step || 1) + '"' +
      (opts.min != null ? ' min="' + opts.min + '"' : '') +
      (opts.max != null ? ' max="' + opts.max + '"' : '') +
      ' value="' + (value == null ? '' : value) + '"' +
      (opts.placeholder ? ' placeholder="' + u.esc(opts.placeholder) + '"' : '') +
      '><span>' + u.esc(unit) + '</span></div>';
  }

  /* ------------------------------------------------------------
     Einklappbare Karten (20.10.2026): Kopf zeigt nur das Wichtigste,
     Antippen klappt die Details auf. Zustand bleibt beim Neuzeichnen
     der Ansicht erhalten (nur für die laufende Sitzung).
     ------------------------------------------------------------ */
  var FOLD = { personal: false, weight: false, app: false, avatar: false, days: false, start: false };
  function foldHead(key, icon, title, summary, extra) {
    return '<button type="button" class="card__head fold__head" data-fold="' + key + '" aria-expanded="' + !!FOLD[key] + '">' +
      u.icon(icon, 18) +
      '<span class="fold__title"><h3>' + u.esc(title) + '</h3>' +
      (summary ? '<span class="fold__sum">' + summary + '</span>' : '') + '</span>' +
      '<span class="spacer"></span>' + (extra || '') +
      '<span class="fold__chev">' + u.icon('chevron', 18) + '</span></button>';
  }
  function foldOpen(key) { return FOLD[key] ? ' is-open' : ''; }

  function personalSum(p) {
    var e = EXPERIENCE.filter(function (x) { return x.k === p.experience; })[0];
    var goals = GOALS.filter(function (g) { return (p.goals || []).indexOf(g.k) >= 0; }).map(function (g) { return g.n; });
    var bits = [];
    if (e) bits.push('<b>' + u.esc(e.n) + '</b>');
    if (goals.length) bits.push(u.esc(goals.join(', ')));
    if (!bits.length) bits.push('Name, Alter, Größe, Erfahrung, Ziele');
    return bits.join(' · ');
  }

  /* ------------------------------------------------------------
     Gewichtsverlauf
     Eigener Verlauf über der Zeit statt eines einzelnen Werts —
     gehört zur selben Einwilligung wie das übrige Profil.
     ------------------------------------------------------------ */
  function weightLogCard() {
    var s = G.store.state;
    var log = (s.profile.weightLog || []).slice()
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var pts = log.map(function (e) { return { x: u.fmtDateShort(e.date), y: e.weight }; });

    var deltaText = '', delta4 = null;
    if (log.length >= 2) {
      var cutoff = u.addDays(u.today(), -28);
      var inRange = log.filter(function (e) { return e.date >= cutoff; });
      if (inRange.length >= 2) {
        var delta = inRange[inRange.length - 1].weight - inRange[0].weight;
        delta4 = delta;
        deltaText = '<p class="tiny dim center" style="margin-top:10px">Veränderung letzte 4 Wochen: ' +
          '<span style="color:' + (delta <= 0 ? 'var(--neon)' : 'var(--tx-2)') + '">' +
          (delta > 0 ? '+' : '') + u.fmt(delta, 1) + ' kg</span></p>';
      }
    }

    var recent = log.slice(-6).reverse();

    var last = log.length ? log[log.length - 1] : null;
    var wSum = last
      ? '<b>' + u.fmt(last.weight) + ' kg</b> · ' + u.esc(u.relDay(last.date)) +
        (delta4 != null ? ' · <span style="color:' + (delta4 <= 0 ? 'var(--neon)' : 'var(--tx-2)') + '">' +
          (delta4 > 0 ? '+' : '') + u.fmt(delta4, 1) + ' kg / 4 Wo.</span>' : '')
      : 'Noch kein Eintrag';

    return '<div class="card fold' + foldOpen('weight') + '">' +
      foldHead('weight', 'progress', 'Gewichtsverlauf', wSum) +
      '<div class="fold__body">' +

      (log.length >= 2
        ? G.charts.line(pts.slice(-24), { height: 170 }) + deltaText
        : '<p class="small muted">Trage dein Gewicht an mindestens zwei Tagen ein, dann zeigt G04Fit hier ' +
          'einen Verlauf statt nur des aktuellen Werts.</p>') +

      '<div class="row row--wrap" style="gap:10px;margin-top:16px;align-items:flex-end">' +
      '<div style="flex:1;min-width:130px">' +
      field('Datum', '<input class="input" id="wgDate" type="date" max="' + u.today() + '" value="' + u.today() + '">') +
      '</div>' +
      '<div style="flex:1;min-width:130px">' +
      field('Gewicht', numInput('wgVal', s.profile.weight, 'kg', { decimal: true, step: 0.5, min: 30, max: 300, placeholder: '–' })) +
      '</div>' +
      '<button class="btn btn--primary" data-act="wg-add" style="margin-bottom:2px">' +
      u.icon('plus', 16) + ' Eintragen</button>' +
      '</div>' +

      (recent.length ? '<div class="list" style="margin-top:16px">' +
        recent.map(function (e) {
          return '<div class="list__row">' +
            '<div class="list__main"><b>' + u.fmt(e.weight) + ' kg</b>' +
            '<span>' + u.esc(u.dayName(e.date) + ', ' + u.fmtDate(e.date)) + '</span></div>' +
            '<button class="btn btn--sm btn--ghost" data-wg-del="' + e.date + '" aria-label="Eintrag löschen">' +
            u.icon('trash', 15) + '</button></div>';
        }).join('') + '</div>' : '') +

      '<p class="tiny dim" style="margin-top:14px">Gespeichert wird der Verlauf mit derselben Einwilligung ' +
      'wie das übrige Profil. Das aktuelle Gewicht oben übernimmt automatisch den jeweils neuesten Eintrag.</p>' +
      '</div></div>';
  }

  /* ------------------------------------------------------------
     Startgewichte
     ------------------------------------------------------------ */
  function startWeightsCard() {
    var s = G.store.state;
    var set = Object.keys(s.profile.startWeights);

    // Die wichtigsten Grundübungen zuerst anbieten
    var key = ['bench-bb', 'bench-db', 'latpull', 'row-bb', 'ohp-db', 'curl-bb', 'pushdown', 'bench-close'];
    var list = key.map(G.ex.byId).filter(Boolean);
    set.forEach(function (id) {
      if (key.indexOf(id) < 0 && G.ex.byId(id)) list.push(G.ex.byId(id));
    });

    return '<div class="card fold' + foldOpen('start') + '">' +
      foldHead('start', 'dumbbell', 'Startgewichte', set.length
        ? '<b>' + set.length + '</b> eigene Werte · sonst Richtwerte'
        : 'Richtwerte aus Körpergewicht und Erfahrung') +
      '<div class="fold__body">' +
      '<div class="note note--neon" style="margin-bottom:16px">' + u.icon('info', 17) +
      '<div>Trage ein, womit du tatsächlich arbeitest. G04Fit übernimmt diese Werte statt eines ' +
      'pauschalen Einsteigergewichts – der Coach baut die Progression darauf auf.</div></div>' +
      '<div class="list">' +
      list.map(function (ex) {
        var own = s.profile.startWeights[ex.id];
        var sug = G.ex.suggestStart(ex, s.profile.weight, s.profile.experience);
        return '<div class="list__row">' +
          '<div class="list__ic"><i class="mdot m-' + ex.muscle + '"></i></div>' +
          '<div class="list__main"><b>' + u.esc(ex.name) + '</b>' +
          '<span>' + (own != null ? 'eigener Wert' : 'Richtwert ' + u.fmt(sug) + ' kg') + '</span></div>' +
          '<div class="list__end" style="width:110px">' +
          '<div class="input-suffix"><input class="input" style="padding:7px 9px;text-align:center" ' +
          'type="number" inputmode="decimal" step="' + (ex.inc || 2.5) + '" min="0" ' +
          'data-sw="' + ex.id + '" value="' + (own != null ? own : '') + '" placeholder="' + sug + '"><span>kg</span></div>' +
          '</div></div>';
      }).join('') +
      '</div>' +
      '<div class="btn-row" style="margin-top:14px">' +
      '<button class="btn btn--sm" data-act="sw-more">' + u.icon('plus', 15) + ' Weitere Übung</button>' +
      (set.length ? '<button class="btn btn--sm btn--ghost" data-act="sw-clear">Alle zurücksetzen</button>' : '') +
      '</div></div></div>';
  }

  /* ------------------------------------------------------------
     Trainings-Avatar
     ------------------------------------------------------------ */
  function avatarCard() {
    var li = G.store.levelInfo();
    var has = G.avatar.has();
    var kb = G.avatar.sizeKb();

    return '<div class="card fold' + foldOpen('avatar') + '">' +
      foldHead('avatar', 'profile', 'Trainings-Avatar', has ? '<b>Eigenes Bild</b> · nur auf diesem Gerät' : 'Kein eigenes Bild · Platzhalter-Figur') +
      '<div class="fold__body">' +

      '<div class="row" style="gap:20px;align-items:flex-start;flex-wrap:wrap">' +

      '<div class="row" style="gap:16px;align-items:center">' +
      G.avatar.render(88, { ring: li.pct, level: li.level, hero: true, action: true, fallback: 'assets/dashboard-profile.png?v=2.8.0' }) +
      (has && G.avatar.fullSrc() ? G.avatar.renderPortrait(130) : '') +
      '</div>' +

      '<div style="flex:1;min-width:230px">' +
      '<p class="small muted">' + (has
        ? 'Dein Bild begleitet dich durch Dashboard, Profil und die Abschluss-Übersicht ' +
        'nach jeder Einheit. Ein Antippen des Avatars ändert es jederzeit.'
        : 'Lade ein eigenes Bild hoch — es erscheint dann im Dashboard, im Profil ' +
        'und nach jeder abgeschlossenen Einheit. Ohne eigenes Bild zeigt G04Fit eine Platzhalter-Figur.') + '</p>' +

      '<div class="btn-row" style="margin-top:16px">' +
      '<button class="btn btn--primary btn--sm" data-act="av-pick">' +
      u.icon(has ? 'refresh' : 'plus', 15) + (has ? ' Anderes Bild' : ' Bild hochladen') + '</button>' +
      (has ? '<button class="btn btn--sm btn--ghost" data-act="av-remove">' +
        u.icon('trash', 15) + ' Entfernen</button>' : '') +
      '</div>' +

      '<p class="tiny dim" style="margin-top:10px">Beliebiges Bildformat. G04Fit verkleinert es ' +
      'automatisch auf 512 Pixel und schneidet für den runden Avatar mittig zu.</p>' +

      '<div class="note" style="margin-top:14px">' + u.icon('privacy', 17) +
      '<div>Das Bild bleibt vollständig auf diesem Gerät. Es wird nicht hochgeladen, nicht ' +
      'analysiert und nicht an Dritte weitergegeben. Gespeichert wird es nur mit der Einwilligung ' +
      '<b>Profil speichern</b>' +
      (has && kb ? ' — aktuell rund <b>' + kb + ' KB</b> im lokalen Speicher' : '') + '.</div></div>' +

      '</div></div></div></div>';
  }

  /* ------------------------------------------------------------
     Trainingstage
     ------------------------------------------------------------ */
  function daysCard() {
    var s = G.store.state;
    var m = G.journey.mode(s.profile.mode);
    var sel = s.profile.trainingDays || [];
    var order = [1, 2, 3, 4, 5, 6, 0];

    var dayNames = order.filter(function (d) { return sel.indexOf(d) >= 0; }).map(function (d) { return u.DAYS[d]; });
    return '<div class="card fold' + foldOpen('days') + '">' +
      foldHead('days', 'clock', 'Trainingstage',
        (dayNames.length ? '<b>' + u.esc(dayNames.join(' · ')) + '</b>' : 'Keine Tage gewählt') +
        ' · ' + sel.length + ' von ' + m.weekly + ' empfohlen') +
      '<div class="fold__body">' +
      '<div class="chips chips--days" style="margin-bottom:16px">' +
      order.map(function (d) {
        return '<button class="chip' + (sel.indexOf(d) >= 0 ? ' is-on' : '') + '" data-day="' + d + '">' +
          u.DAYS[d] + '</button>';
      }).join('') + '</div>' +
      '<p class="small muted">Der Split richtet sich nach der Anzahl der Tage: ' +
      '2 Tage Ganzkörper, 3 Tage Push/Pull/Schulter-Bauch-Beine, ab 4 Tagen einzelne Muskelgruppen.</p>' +
      '<div class="stack" style="--sp:10px;margin-top:16px">' +
      G.planner.weekPlan().map(function (p) {
        return '<div class="row" style="gap:10px">' +
          '<span class="pill pill--neon nowrap" style="min-width:52px;justify-content:center">' +
          u.dayName(p.day) + '</span>' +
          '<span class="small" style="flex:1">' + u.esc(p.name) + '</span>' +
          '<span class="tiny dim nowrap">' + p.exercises.length + ' Übungen</span>' +
          '</div>';
      }).join('') + '</div>' +
      '</div></div>';
  }

  /* ------------------------------------------------------------
     Feedback & Ideen
     Wie in G04Event: Die App hat keinen eigenen Server, deshalb geht der Text
     per AJAX direkt vom Browser an formsubmit.co, die ihn als E-Mail an
     fodorpaul@web.de weiterleiten. Gesendet wird nur beim Klick auf „Senden“,
     nie im Hintergrund, und es werden keine Trainings- oder Profildaten
     mitgeschickt. Beim allerersten Absenden jemals schickt formsubmit.co eine
     Bestätigungs-Mail an diese Adresse; erst danach kommen Nachrichten an.
     Das versteckte Feld "_honey" ist eine einfache Spam-Falle.
     ------------------------------------------------------------ */
  var FEEDBACK_ZIEL = 'https://formsubmit.co/ajax/fodorpaul@web.de';
  var ISSUES_URL = 'https://github.com/PaulFV/G04Fit/issues';

  function feedbackCard() {
    return '<div class="card" id="feedbackCard">' +
      '<div class="card__head">' + u.icon('share', 18) + '<h3>Feedback &amp; Ideen</h3></div>' +
      '<form id="feedbackForm" novalidate style="margin:6px 13px 14px">' +
      '<p class="small muted" style="margin:0 0 12px">Fehler gefunden, eine Idee oder etwas, das dir fehlt? ' +
      'Schick es direkt an mich — ganz ohne Konto.</p>' +
      '<div class="field" style="margin-bottom:12px"><label for="fbMessage">Deine Nachricht*</label>' +
      '<textarea class="textarea textarea--prose" id="fbMessage" name="message" rows="4" maxlength="2000" ' +
      'placeholder="Was möchtest du mir mitteilen?"></textarea></div>' +
      '<div class="field" style="margin-bottom:12px"><label for="fbEmail">Deine E-Mail (optional, für eine Antwort)</label>' +
      '<input class="input" id="fbEmail" name="_replyto" type="email" maxlength="120" inputmode="email" ' +
      'autocomplete="email" placeholder="name@beispiel.de"></div>' +
      '<input type="text" name="_honey" class="fb-honey" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="row row--wrap" style="gap:12px;align-items:center">' +
      '<button type="submit" class="btn btn--primary" id="feedbackSend">' + u.icon('check', 17) + ' Senden</button>' +
      '<span class="small" id="feedbackStatus" aria-live="polite"></span></div>' +
      '<span class="field__hint" style="display:block;margin-top:10px">Beim Senden geht dein Text über formsubmit.co ' +
      'als E-Mail an mich. Mitgeschickt werden nur die optionale E-Mail-Adresse, die App-Version und die Sprache — ' +
      'keine Trainings- oder Profildaten.</span>' +
      '<span class="field__hint" style="display:block;margin-top:6px">Oder als öffentliches Issue auf ' +
      '<a href="' + ISSUES_URL + '" target="_blank" rel="noopener noreferrer">GitHub</a>.</span>' +
      '</form></div>';
  }

  function sendFeedback(form) {
    var status = form.querySelector('#feedbackStatus');
    var btn = form.querySelector('#feedbackSend');
    function say(text, kind) {
      status.textContent = text;
      status.className = 'small' + (kind === 'ok' ? ' fb-ok' : (kind === 'err' ? ' fb-err' : ''));
    }
    if (form.elements._honey.value) return Promise.resolve();      // Bot-Falle: stillschweigend nichts tun
    var text = form.elements.message.value.trim();
    var email = form.elements._replyto.value.trim();
    if (!text) { say('Bitte schreibe zuerst eine Nachricht.', 'err'); return Promise.resolve(); }
    if (email && !form.elements._replyto.checkValidity()) { say('Bitte gib eine gültige E-Mail-Adresse an.', 'err'); return Promise.resolve(); }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      say('Keine Internetverbindung. Bitte versuche es später noch einmal.', 'err');
      return Promise.resolve();
    }
    btn.disabled = true;
    say('Wird gesendet …');
    return fetch(FEEDBACK_ZIEL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        message: text,
        _replyto: email,
        _subject: 'G04Fit — Feedback',
        _template: 'table',
        App: 'G04Fit ' + G.VERSION,
        Sprache: G.i18n.locale()
      })
    }).then(function (res) {
      // formsubmit.co antwortet auch bei einer noch nicht aktivierten Adresse mit HTTP 200 und
      // success:"false" — das darf nicht als „gesendet“ gelten.
      return res.json().catch(function () { return null; }).then(function (data) {
        var refused = !data || data.success === false || data.success === 'false';
        if (!res.ok || refused) throw new Error('status ' + res.status);
      });
    }).then(function () {
      say('Danke! Deine Nachricht ist unterwegs.', 'ok');
      form.reset();
    }).catch(function () {
      say('Senden hat nicht geklappt. Bitte versuche es noch einmal oder schreibe an fodorpaul@web.de.', 'err');
    }).then(function () {
      btn.disabled = false;
    });
  }

  /* ------------------------------------------------------------
     View
     ------------------------------------------------------------ */
  /* ------------------------------------------------------------
     Persönliche Angaben / App-Einstellungen als eigene Karten
     ------------------------------------------------------------ */
  function personalCard() {
    var s = G.store.state, p = s.profile;
    return (
        /* Persönliche Daten */
        '<div class="card fold' + foldOpen('personal') + '">' +
        foldHead('personal', 'profile', 'Persönliche Angaben', personalSum(p),
          '<span class="consent-state fold__state ' + (G.store.hasConsent('profile') ? 'on' : 'off') + '" title="' +
          (G.store.hasConsent('profile') ? 'wird gespeichert' : 'nur temporär') + '">' +
          u.icon(G.store.hasConsent('profile') ? 'check' : 'lock', 13) + '</span>') +
        '<div class="fold__body">' +

        '<div class="grid grid--2" style="--sp:14px">' +
        field('Name oder Spitzname',
          '<input class="input" id="pName" type="text" value="' + u.esc(p.name) + '" placeholder="optional" autocomplete="off">',
          'Nur für die Begrüßung. Ein Fantasiename genügt.') +
        field('Alter', numInput('pAge', p.age, 'Jahre', { min: 12, max: 110, placeholder: '–' }),
          'Fließt in die Vorsicht bei der Progression ein.') +
        field('Größe', numInput('pHeight', p.height, 'cm', { min: 100, max: 250, placeholder: '–' })) +
        field('Körpergewicht', numInput('pWeight', p.weight, 'kg', { decimal: true, step: 0.5, min: 30, max: 300, placeholder: '–' }),
          'Basis für Richtwerte bei Startgewichten. Wird beim Speichern zusätzlich in den Verlauf unten übernommen.') +
        '</div>' +

        '<div class="field" style="margin-top:18px"><label>Trainingserfahrung</label>' +
        '<div class="grid grid--3" style="--sp:10px;margin-top:6px">' +
        EXPERIENCE.map(function (e) {
          var on = p.experience === e.k;
          return '<button class="card card--pad-sm card--click' + (on ? ' card--hl' : '') + '" data-exp="' + e.k + '" ' +
            'style="text-align:left">' +
            '<b style="font-size:14px;display:block;margin-bottom:4px' + (on ? ';color:var(--neon)' : '') + '">' +
            u.esc(e.n) + '</b>' +
            '<span class="tiny muted">' + u.esc(e.d) + '</span></button>';
        }).join('') + '</div>' +
        '<span class="field__hint" style="margin-top:8px">Die Stufe beeinflusst die Richtwerte für Startgewichte ' +
        'und welche Übungen vorgeschlagen werden.</span></div>' +

        '<div class="field" style="margin-top:18px"><label>Ziele</label>' +
        '<div class="chips" style="margin-top:6px">' +
        GOALS.map(function (g) {
          return '<button class="chip' + ((p.goals || []).indexOf(g.k) >= 0 ? ' is-on' : '') +
            '" data-goal="' + g.k + '">' + u.esc(g.n) + '</button>';
        }).join('') + '</div></div>' +

        '<div class="field" style="margin-top:18px"><label>Schwerpunkt-Muskelgruppen</label>' +
        '<div class="chips" style="margin-top:6px">' +
        G.MUSCLE_ORDER.map(function (m) {
          return '<button class="chip' + ((p.focus || []).indexOf(m) >= 0 ? ' is-on' : '') +
            '" data-focus="' + m + '">' + u.icon(G.MUSCLES[m].icon, 15) + ' ' + u.esc(G.MUSCLES[m].name) + '</button>';
        }).join('') + '</div>' +
        '<span class="field__hint" style="margin-top:8px">Ausgewählte Gruppen bekommen im Plan eine Übung mehr.</span></div>' +

        '<div class="btn-row" style="margin-top:20px">' +
        '<button class="btn btn--primary" data-act="save">' + u.icon('check', 17) + ' Angaben speichern</button>' +
        '</div></div></div>'
    );
  }

  /* Als App installieren (übernommen aus G04TV, 21.10.2026) */
  function installCard() {
    var done = G.app.isInstalled && G.app.isInstalled();
    var can = G.app.canInstall && G.app.canInstall();
    var en = G.i18n.locale() === 'en';
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return '<div class="card fold' + foldOpen('install') + '">' +
      foldHead('install', 'download', 'Als App installieren',
        done ? '<b>Installiert</b> · läuft als App' : (can ? '<b>Bereit</b> · mit einem Tipp installieren' : 'iPhone, iPad, Android, PC')) +
      '<div class="fold__body"><div class="app-install">' +
      (done ? '<div class="note note--ok">' + u.icon('check', 17) + '<div>G04Fit läuft bereits als installierte App.</div></div>' : '') +
      '<div class="app-install__list">' +
      '<div class="app-install__os' + (ios ? ' is-me' : '') + '"><span class="app-install__n">1</span><b>iPhone / iPad</b><span>' + (en ? 'Open in <b>Safari</b> · tap <b>Share</b> · <b>Add to Home Screen</b>' : 'In <b>Safari</b> öffnen · <b>Teilen</b> antippen · <b>Zum Home-Bildschirm</b>') + '</span></div>' +
      '<div class="app-install__os' + (!ios && /Android/.test(navigator.userAgent) ? ' is-me' : '') + '"><span class="app-install__n">2</span><b>Android</b><span>' + (en ? 'Open in <b>Chrome</b> · menu ⋮ · <b>Install app</b>' : 'In <b>Chrome</b> öffnen · Menü ⋮ · <b>App installieren</b>') + '</span></div>' +
      '<div class="app-install__os' + (!ios && !/Android/.test(navigator.userAgent) ? ' is-me' : '') + '"><span class="app-install__n">3</span><b>PC / Mac</b><span>' + (en ? '<b>Chrome</b> or <b>Edge</b> · install icon in the address bar' : 'In <b>Chrome</b> oder <b>Edge</b> · Installieren-Symbol in der Adresszeile') + '</span></div>' +
      '</div>' +
      '<p class="tiny dim" style="margin:0">Danach startet G04Fit im Vollbild wie eine normale App, auch ohne Internet. Deine Daten bleiben dieselben.</p>' +
      (can && !done ? '<button class="btn btn--primary app-install__go" id="setInstall">' + u.icon('download', 16) + ' Jetzt installieren</button>' : '') +
      '</div></div></div>';
  }

  function appCard() {
    var s = G.store.state;
    return (
        /* Einstellungen */
        '<div class="card fold' + foldOpen('app') + '">' +
        foldHead('app', 'refresh', 'App-Einstellungen',
          (G.i18n.locale() === 'en' ? 'English' : 'Deutsch') + ' · ' + (s.settings.theme === 'light' ? 'Hell' : 'Dunkel') + ' · ' +
          (s.settings.restTimer !== false ? 'Pause ' + (s.settings.restSeconds || 90) + ' s' : 'Pause aus')) +
        '<div class="fold__body">' +
        '<div class="field" style="margin:10px 13px 14px"><label>Sprache / Language</label>' +
        '<select class="select" id="languageSelect">' +
        '<option value="en"' + (G.i18n.locale() === 'en' ? ' selected' : '') + '>English</option>' +
        '<option value="de"' + (G.i18n.locale() === 'de' ? ' selected' : '') + '>Deutsch</option>' +
        '</select></div>' +
        sw('setLight', 'Heller Modus', 'Wechselt zwischen dem dunklen und hellen G04Fit-Design.', s.settings.theme === 'light') +
        sw('setRest', 'Pausentimer', 'Nach jedem abgehakten Satz startet automatisch eine Pause.', s.settings.restTimer) +
        '<div class="field" style="margin:10px 13px 14px">' +
        '<label>Pausendauer</label>' +
        '<div class="input-suffix" style="max-width:120px">' +
        '<input class="input" type="number" id="restSecondsSetting" min="15" max="500" step="5" value="' + (s.settings.restSeconds || 90) + '">' +
        '<span>s</span></div>' +
        '<span class="field__hint">Vorschlag beim Start einer neuen Einheit (Freies Training oder Plan) — dort weiterhin änderbar.</span></div>' +
        sw('setReentry', 'Wiedereinstiegsmodus', 'Nach längeren Pausen reduziert G04Fit Gewicht und Volumen automatisch.', s.settings.reentry) +
        sw('setIntro', 'Start-Animation', 'Beim Öffnen der App präsentiert die Figur ihre Muskeln – mit Begrüßung und Level.', s.settings.intro !== false) +
        sw('setMotion', 'Animationen reduzieren', 'Schaltet Bewegungseffekte weitgehend ab.', s.settings.reduceMotion) +
        sw('setMotivation', 'Trainingsmotivation aufs iPhone', 'Sendet an deinen Trainingstagen wechselnde motivierende Push-Nachrichten.', G.store.hasConsent('push')) +
        sw('setRestSound', 'Ton am Ende der Pause', 'Signalton, wenn die Satzpause abgelaufen ist.', s.settings.restSound !== false) +
        sw('setRestTile', 'Pausen-Kachel im Training', 'Zeigt Pausendauer und Ton oben in der laufenden Einheit.', s.settings.restTile !== false) +
        sw('setMusicBar', 'Musik-Leiste am unteren Rand', 'Abspielen, Pause und Auswahl, immer erreichbar.', s.settings.musicBar !== false) +
        '<div class="field" style="margin:10px 13px"><label for="filmStyle">Motivation auf dem Dashboard</label>' +
        '<select class="select" id="filmStyle">' +
        [['off', 'Aus'], ['head', 'A – Kopfbild'], ['cine', 'B – Kino-Fenster'], ['card', 'C – Film im Trainings-Kasten'], ['figure', 'D – Leuchtende Figur']]
          .map(function (o) {
            var cur = s.settings.motivation === false ? 'off' : ['cine', 'card', 'figure'].indexOf(s.settings.motivation) >= 0 ? s.settings.motivation : 'head';
            return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
        '</select></div>' +
        '<div class="field" style="margin:10px 13px"><label for="filmSource">Film</label>' +
        '<select class="select" id="filmSource">' +
        '<option value="studio"' + (s.settings.film !== 'uebungen' ? ' selected' : '') + '>Studio</option>' +
        '<option value="uebungen"' + (s.settings.film === 'uebungen' ? ' selected' : '') + '>Übungen</option>' +
        '</select><span class="field__hint">Gilt für Dashboard und Bildschirmschoner.</span></div>' +
        '<div class="field" style="margin:10px 13px"><label for="musicKind">Musik zum Bildschirmschoner</label>' +
        '<select class="select" id="musicKind">' +
        [['off', 'Aus'], ['beat', 'Fitness-Beat'], ['own', 'Eigene Playlist']].map(function (o) {
          return '<option value="' + o[0] + '"' + ((s.settings.music || 'off') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>' +
        '<div id="musicOwn" style="margin:0 13px"' + (s.settings.music === 'own' ? '' : ' hidden') + '>' +
        sw('setShuffle', 'Zufällige Reihenfolge', 'Spielt die Playlist gemischt ab.', s.settings.musicShuffle) +
        '<div id="musicList"></div></div>' +
        '<div class="field" style="margin:10px 13px"><label for="saverMinutes">Bildschirmschoner nach Minuten</label>' +
        '<input class="input" id="saverMinutes" type="number" inputmode="numeric" min="0" max="60" step="1" style="max-width:120px" value="' +
        (+s.settings.saverMinutes || 0) + '">' +
        '<span class="field__hint">0 = aus. Läuft nur bei geöffneter App und nicht während des Trainings.</span></div>' +
        sw('setSilent', 'Benachrichtigungen stumm', 'Erinnerungen ohne Ton zustellen.', s.settings.soundless) +
        '<div class="field" style="margin:14px 13px 4px"><label>Alarmton für Satzpausen</label>' +
        '<div class="row row--wrap"><select class="select" id="alarmSound" style="flex:1;min-width:180px">' +
        '<option value="signal"' + ((s.settings.alarmSound || 'signal') === 'signal' ? ' selected' : '') + '>Signal</option>' +
        '<option value="pulse"' + (s.settings.alarmSound === 'pulse' ? ' selected' : '') + '>Puls</option>' +
        '<option value="chime"' + (s.settings.alarmSound === 'chime' ? ' selected' : '') + '>Glockenspiel</option>' +
        '</select><button class="btn btn--sm" data-act="test-alarm">Anhören</button></div>' +
        '<span class="field__hint">Der Ton wird abgespielt, wenn eine Satzpause endet.</span></div>' +
        '</div></div>'
    );
  }

  /* ------------------------------------------------------------
     Einstellungen als Kacheln (20.10.2026): jede Kachel zeigt Titel
     und Kurzinfo, Antippen öffnet den Bereich in einem eigenen
     Fenster (Sheet). Die Handler werden auf das Fenster gebunden;
     nach jedem Neuzeichnen öffnet mount() das Fenster erneut.
     ------------------------------------------------------------ */
  var SECTIONS = [
    { k: 'personal', card: function () { return personalCard(); } },
    { k: 'weight', card: function () { return weightLogCard(); } },
    { k: 'avatar', card: function () { return avatarCard(); } },
    { k: 'days', card: function () { return daysCard(); } },
    { k: 'start', card: function () { return startWeightsCard(); } },
    { k: 'app', card: function () { return appCard(); } },
    { k: 'install', card: function () { return installCard(); } }
  ];
  var OPEN = null;

  function sectionParts(sec) {
    var el = document.createElement('div');
    el.innerHTML = sec.card();
    var head = el.querySelector('.fold__head');
    var ic = head ? head.querySelector('svg') : null;
    var h3 = head ? head.querySelector('h3') : null;
    var sum = head ? head.querySelector('.fold__sum') : null;
    var state = head ? head.querySelector('.fold__state') : null;
    var body = el.querySelector('.fold__body');
    return {
      icon: ic ? ic.outerHTML : '', title: h3 ? h3.textContent : '', sum: sum ? sum.innerHTML : '',
      state: state ? state.outerHTML : '', body: body ? body.innerHTML : ''
    };
  }

  function secTile(key) {
    var sec = SECTIONS.filter(function (x) { return x.k === key; })[0];
    if (!sec) return '';
    var x = sectionParts(sec);
    return '<button type="button" class="set-tile card" data-sec="' + sec.k + '">' +
      '<span class="set-tile__top"><span class="set-tile__ic">' + x.icon + '</span>' + x.state + '</span>' +
      '<b class="set-tile__title">' + u.esc(x.title) + '</b>' +
      '<span class="set-tile__sum">' + x.sum + '</span></button>';
  }
  /* Einstellungen auf einer Seite (22.10.2026): drei Gruppen */
  function sectionTiles() {
    var st = G.views.settings && G.views.settings.linkTile;
    function group(title, icon, tiles) {
      return '<section class="set-group"><h3 class="set-group__h">' + u.icon(icon, 15) + '<span>' + u.esc(title) + '</span></h3>' +
        '<div class="set-tiles">' + tiles.join('') + '</div></section>';
    }
    return group('Ich & Training', 'profile', ['personal', 'weight', 'avatar', 'days', 'start'].map(secTile)) +
      group('App', 'settings', [secTile('app'),
        st ? st('coach', 'violet', 'coach', 'Coach') : '',
        st ? st('reminders', 'orange', 'clock', 'Erinnerungen') : '',
        secTile('install')]) +
      group('Daten & Hilfe', 'privacy', [
        st ? st('privacy', 'green', 'privacy', 'Datenschutz & Sicherung') : '',
        st ? st('sync', 'cyan', 'refresh', 'Cloud-Sync') : '',
        st ? st('feedback', 'gold', 'share', 'Feedback & Ideen') : '']);
  }

  function openSection(key) {
    var sec = SECTIONS.filter(function (x) { return x.k === key; })[0];
    if (!sec) return;
    OPEN = key;
    var x = sectionParts(sec);
    u.openSheet(x.title, '<div class="set-sheet" data-sec-body="' + key + '">' + x.body + '</div>', function (sb) {
      var root = sb.querySelector('.set-sheet');
      if (root) mountProfile(root);
    }, function () { OPEN = null; });
  }

  G.views.profile = {
    /* Feedback & Ideen ist ein eigener Reiter in „Einstellungen“ */
    feedback: {
      render: function () { return '<div class="view stack">' + feedbackCard() + '</div>'; },
      mount: function (host) {
        u.on(host, 'submit', '#feedbackForm', function (e, form) {
          e.preventDefault();
          sendFeedback(form);
        });
      }
    },
    title: 'Profil',
    sub: function () {
      var s = G.store.state;
      var e = EXPERIENCE.filter(function (x) { return x.k === s.profile.experience; })[0];
      return (s.profile.name || 'Ohne Namen') + ' · ' + (e ? e.n : '') + ' · ' + G.journey.mode(s.profile.mode).name;
    },
    render: function () {
      var s = G.store.state;
      var p = s.profile;
      var li = G.store.levelInfo();

      return '<div class="view stack">' +

        /* Kopf */
        '<div class="card card--hero">' +
        '<div class="row" style="gap:18px;flex-wrap:wrap">' +
        G.avatar.render(92, { ring: li.pct, level: li.level, hero: true, action: true, fallback: 'assets/dashboard-profile.png?v=2.8.0' }) +
        '<div style="flex:1;min-width:190px">' +
        '<h2 style="font-size:21px">' + u.esc(p.name || 'Dein Profil') + '</h2>' +
        '<p class="muted small" style="margin-top:4px">' + u.esc(li.title) + ' · ' +
        li.region.icon + ' ' + u.esc(li.region.name) + '</p>' +
        '<div class="row row--wrap" style="gap:7px;margin-top:12px">' +
        (p.age ? '<span class="pill">' + p.age + ' Jahre</span>' : '') +
        (p.height ? '<span class="pill">' + p.height + ' cm</span>' : '') +
        (p.weight ? '<span class="pill">' + u.fmt(p.weight) + ' kg</span>' : '') +
        (p.height && p.weight ? '<span class="pill pill--muted">BMI ' +
          u.fmt(p.weight / Math.pow(p.height / 100, 2), 1) + '</span>' : '') +
        '</div></div></div></div>' +

        /* Bereiche als Kacheln — Antippen öffnet ein eigenes Fenster (20.10.2026) */
        sectionTiles() +

        '<div class="note note--warn">' + u.icon('warn', 18) +
        '<div>G04Fit ersetzt keine ärztliche oder physiotherapeutische Beratung. ' +
        'Bei Vorerkrankungen, Schmerzen oder nach Verletzungen kläre dein Training vorher fachlich ab.</div></div>' +

        '</div>';
    },
    mount: function (host) {
      mountProfile(host);
      u.on(host, 'click', '[data-sec]', function (e, t) { openSection(t.getAttribute('data-sec')); });
      // Nach dem Neuzeichnen (z. B. Speichern) das offene Fenster aktualisieren
      if (OPEN) openSection(OPEN);
    }
  };

  function mountProfile(host) {
      var s = G.store.state;

      /* Als App installieren */
      u.on(host, 'click', '#setInstall', function () { G.app.install(); });

      /* Karten auf- und zuklappen, ohne neu zu zeichnen */
      u.on(host, 'click', '[data-fold]', function (e, t) {
        var key = t.getAttribute('data-fold');
        FOLD[key] = !FOLD[key];
        var card = t.closest('.fold');
        if (card) card.classList.toggle('is-open', FOLD[key]);
        t.setAttribute('aria-expanded', String(FOLD[key]));
      });

      function readFields() {
        var g = function (id) { var e = host.querySelector('#' + id); return e ? e.value : ''; };
        s.profile.name = g('pName').trim();
        s.profile.age = g('pAge') === '' ? null : u.num(g('pAge'), null);
        s.profile.height = g('pHeight') === '' ? null : u.num(g('pHeight'), null);
        var w = g('pWeight') === '' ? null : u.num(g('pWeight'), null);
        // Ein gültiger Wert wandert zugleich in den Gewichtsverlauf (heutiger
        // Tag) statt nur das einzelne Profilfeld zu überschreiben.
        if (w != null && w > 0) G.store.logWeight(w);
        else s.profile.weight = null;
      }

      u.on(host, 'click', '[data-act="save"]', function () {
        readFields();
        G.store.commit('profile');
        u.toast('Gespeichert', G.store.hasConsent('profile')
          ? 'Deine Angaben bleiben auf diesem Gerät erhalten.'
          : 'Ohne die Einwilligung „Profil speichern“ gelten die Angaben nur bis zum Schließen.',
          G.store.hasConsent('profile') ? 'ok' : 'warn');
        G.app.rerender();
      });

      u.on(host, 'click', '[data-exp]', function (e, t) {
        readFields();
        s.profile.experience = t.getAttribute('data-exp');
        G.store.commit('profile');
        G.app.rerender();
      });

      u.on(host, 'click', '[data-goal]', function (e, t) {
        readFields();
        var k = t.getAttribute('data-goal');
        var i = (s.profile.goals || []).indexOf(k);
        if (i >= 0) s.profile.goals.splice(i, 1); else s.profile.goals.push(k);
        G.store.commit('profile');
        G.app.rerender();
      });

      u.on(host, 'click', '[data-focus]', function (e, t) {
        readFields();
        var k = t.getAttribute('data-focus');
        s.profile.focus = s.profile.focus || [];
        var i = s.profile.focus.indexOf(k);
        if (i >= 0) s.profile.focus.splice(i, 1); else s.profile.focus.push(k);
        G.store.commit('profile');
        G.app.rerender();
      });

      u.on(host, 'click', '[data-day]', function (e, t) {
        var d = +t.getAttribute('data-day');
        var arr = s.profile.trainingDays || [];
        var i = arr.indexOf(d);
        if (i >= 0) arr.splice(i, 1); else arr.push(d);
        if (!arr.length) { arr.push(d); u.toast('Mindestens ein Tag', 'Ein Trainingstag muss bestehen bleiben.', 'warn'); }
        s.profile.trainingDays = arr;
        G.store.commit('days');
        G.reminders.scheduleBackground();
        G.app.rerender();
      });

      u.on(host, 'change', '[data-sw]', function (e, t) {
        var id = t.getAttribute('data-sw');
        var ex = G.ex.byId(id);
        if (t.value === '') delete s.profile.startWeights[id];
        else s.profile.startWeights[id] = u.roundWeight(u.num(t.value, 0), ex ? ex.inc : 2.5);
        G.store.commit('start-weights');
      });

      /* Gewichtsverlauf */
      u.on(host, 'click', '[data-act="wg-add"]', function () {
        var dateEl = host.querySelector('#wgDate');
        var valEl = host.querySelector('#wgVal');
        var day = (dateEl && dateEl.value) || u.today();
        var val = valEl ? u.num(valEl.value, null) : null;
        if (!val || val <= 0) {
          u.toast('Kein Gewicht angegeben', 'Trage einen Wert in Kilogramm ein.', 'warn');
          return;
        }
        if (day > u.today()) {
          u.toast('Datum in der Zukunft', 'Wähle den heutigen oder einen vergangenen Tag.', 'warn');
          return;
        }
        G.store.logWeight(val, day);
        u.toast('Eingetragen', u.fmt(val) + ' kg für ' + u.fmtDate(day) + '.', 'ok');
        G.app.rerender();
      });

      u.on(host, 'click', '[data-wg-del]', async function (e, t) {
        var day = t.getAttribute('data-wg-del');
        var ok = await u.confirmSheet({
          title: 'Eintrag löschen',
          body: 'Der Gewichtseintrag vom ' + u.esc(u.fmtDate(day)) + ' wird entfernt.',
          ok: 'Löschen'
        });
        if (!ok) { if (OPEN) openSection(OPEN); return; }
        G.store.deleteWeightEntry(day);
        u.toast('Gelöscht', 'Der Eintrag wurde entfernt.', 'ok');
        G.app.rerender();
      });

      /* Trainings-Avatar */
      u.on(host, 'click', '[data-act="av-pick"]', function () {
        G.avatar.choose();
      });

      u.on(host, 'click', '[data-act="av-remove"]', async function () {
        var ok = await u.confirmSheet({
          title: 'Bild entfernen',
          body: 'Dein Avatar-Bild wird gelöscht. G04Fit zeigt danach wieder deine Initialen. ' +
            'Die Bilddatei auf deinem Gerät bleibt unberührt.',
          ok: 'Entfernen'
        });
        if (!ok) { if (OPEN) openSection(OPEN); return; }
        G.avatar.remove();
        u.toast('Entfernt', 'Du kannst jederzeit ein neues Bild hochladen.', 'ok');
        G.app.rerender();
      });

      u.on(host, 'click', '[data-act="sw-more"]', function () {
        G.views.workout.openPicker(function (ids) {
          ids.forEach(function (id) {
            if (s.profile.startWeights[id] == null) {
              var ex = G.ex.byId(id);
              s.profile.startWeights[id] = G.ex.suggestStart(ex, s.profile.weight, s.profile.experience);
            }
          });
          G.store.commit('start-weights');
          G.app.rerender();
        }, Object.keys(s.profile.startWeights));
      });

      u.on(host, 'click', '[data-act="sw-clear"]', async function () {
        var ok = await u.confirmSheet({
          title: 'Startgewichte zurücksetzen',
          body: 'Alle eigenen Startgewichte werden entfernt. G04Fit verwendet dann wieder Richtwerte.',
          ok: 'Zurücksetzen'
        });
        if (!ok) { if (OPEN) openSection(OPEN); return; }
        s.profile.startWeights = {};
        G.store.commit('start-weights');
        G.app.rerender();
      });

      /* Einstellungen */
      var languageSelect = host.querySelector('#languageSelect');
      if (languageSelect) languageSelect.addEventListener('change', function () {
        G.i18n.setLocale(languageSelect.value);
      });

      bindSwitch(host, 'setLight', function (v) { G.app.setTheme(v ? 'light' : 'dark'); }, false);
      bindSwitch(host, 'setRest', function (v) { s.settings.restTimer = v; });
      bindSwitch(host, 'setReentry', function (v) { s.settings.reentry = v; });
      bindSwitch(host, 'setRestSound', function (v) { s.settings.restSound = v; });
      var filmSource = host.querySelector('#filmSource');
      if (filmSource) filmSource.addEventListener('change', function () {
        s.settings.film = filmSource.value;
        G.store.commit('settings');
      });

      var musicKind = host.querySelector('#musicKind');
      if (musicKind) musicKind.addEventListener('change', function () {
        s.settings.music = musicKind.value;
        host.querySelector('#musicOwn').hidden = musicKind.value !== 'own';
        G.store.commit('settings');
      });
      bindSwitch(host, 'setShuffle', function (v) { s.settings.musicShuffle = v; });
      bindSwitch(host, 'setRestTile', function (v) { s.settings.restTile = v; });
      bindSwitch(host, 'setMusicBar', function (v) {
        s.settings.musicBar = v;
        // Ohne Leiste gäbe es keinen Knopf zum Anhalten
        if (!v && G.music) G.music.stop();
      });
      if (G.music) G.music.mountList(host.querySelector('#musicList'));

      var saver = host.querySelector('#saverMinutes');
      if (saver) saver.addEventListener('change', function () {
        var v = Math.round(u.clamp(u.num(saver.value, 0), 0, 60));
        saver.value = v;
        s.settings.saverMinutes = v;
        G.store.commit('settings');
      });

      var filmStyle = host.querySelector('#filmStyle');
      if (filmStyle) filmStyle.addEventListener('change', function () {
        s.settings.motivation = filmStyle.value === 'off' ? false : filmStyle.value;
        G.store.commit('settings');
      });
      bindSwitch(host, 'setSilent', function (v) { s.settings.soundless = v; });
      bindSwitch(host, 'setIntro', function (v) {
        s.settings.intro = v;
        // Beim Einschalten einmal zeigen, wie es aussieht
        if (v && G.intro) setTimeout(function () { G.intro.play(true); }, 150);
      });
      bindSwitch(host, 'setMotion', function (v) {
        s.settings.reduceMotion = v;
        document.body.classList.toggle('no-motion', v);
      });

      var motivation = host.querySelector('#setMotivation');
      if (motivation) motivation.addEventListener('change', async function () {
        motivation.disabled = true;
        if (motivation.checked) {
          G.store.setConsent('push', true);
          try {
            await G.reminders.enableBackgroundPush();
            G.reminders.start();
            u.toast('Trainingsmotivation aktiv', 'G04Fit motiviert dich auch bei geschlossener App.', 'ok');
          } catch (e) {
            G.reminders.start();
            u.toast('Lokale Motivation aktiv', e.message || 'iPhone-Push ist noch nicht verfügbar.', 'warn', 7000);
          }
        } else {
          try { await G.reminders.disableBackgroundPush(); } catch (e) { /* lokal trotzdem abschalten */ }
          G.store.setConsent('push', false);
          G.reminders.stop();
          u.toast('Trainingsmotivation aus', 'G04Fit sendet keine Trainingshinweise mehr.', 'warn');
        }
        G.app.rerender();
      });

      var restSecondsSetting = host.querySelector('#restSecondsSetting');
      if (restSecondsSetting) restSecondsSetting.addEventListener('change', function () {
        var v = u.clamp(u.num(restSecondsSetting.value, s.settings.restSeconds || 90), 15, 500);
        restSecondsSetting.value = v;
        s.settings.restSeconds = v;
        G.store.commit('settings');
      });

      var alarmSound = host.querySelector('#alarmSound');
      if (alarmSound) alarmSound.addEventListener('change', function () {
        s.settings.alarmSound = alarmSound.value;
        G.store.commit('settings');
        G.reminders.playAlarm(true);
      });
      u.on(host, 'click', '[data-act="test-alarm"]', function () {
        G.reminders.playAlarm(true);
      });

      u.on(host, 'submit', '#feedbackForm', function (e, form) {
        e.preventDefault();
        sendFeedback(form);
      });
    }

  function sw(id, title, desc, on) {
    return '<label class="switch"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '>' +
      '<span class="switch__track"></span>' +
      '<span class="switch__label"><b>' + u.esc(title) + '</b><span>' + u.esc(desc) + '</span></span></label>';
  }

  function bindSwitch(host, id, fn, commit) {
    var e = host.querySelector('#' + id);
    if (!e) return;
    e.addEventListener('change', function () {
      fn(e.checked);
      if (commit !== false) G.store.commit('settings');
    });
  }
})(G04Fit);
