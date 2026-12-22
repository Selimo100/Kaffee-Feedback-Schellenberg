/* =========================================================================
   Kaffee-Feedback · Schellenberg Textiles
   Zwei Fragen, fünf Gesichter, ein freiwilliger Satz – ab ins Google Sheet.
   Keine Abhängigkeiten, kein Build-Schritt.
   ========================================================================= */

(function () {
  'use strict';

  var CFG = window.KAFFEE_CONFIG || {};
  var QUEUE_KEY = 'kaffee-feedback.warteschlange';
  var COUNT_KEY = 'kaffee-feedback.gesendet';
  var params = new URLSearchParams(location.search);

  /* URL-Parameter dürfen die Konfiguration überschreiben – praktisch zum
     Testen und um mehrere Tablets zu unterscheiden. */
  var endpoint = (params.get('endpoint') || CFG.endpoint || '').trim();
  var geraet   = (params.get('geraet') || CFG.geraet || '').trim();
  var kiosk    = params.get('kiosk') !== '0';
  var dankeMs  = (Number(CFG.dankeSekunden) || 5) * 1000;
  var fragen   = CFG.fragen || [];
  var stufen   = CFG.stufen || [];
  var kommentarCfg = CFG.kommentar || {};
  var kommentarAn  = kommentarCfg.aktiv !== false;
  var maxLaenge    = Number(kommentarCfg.maxLaenge) || 500;
  var abbruchMs    = (Number(kommentarCfg.abbruchSekunden) || 0) * 1000;

  /* Wie viele Schritte hat der Ablauf insgesamt? */
  var schritte = fragen.length + (kommentarAn ? 1 : 0);

  var el = {
    app:        document.getElementById('app'),
    stage:      document.getElementById('stage'),
    scale:      document.getElementById('scale'),
    titel:      document.getElementById('frage-titel'),
    hint:       document.getElementById('frage-hint'),
    schritt:    document.getElementById('schritt-text'),
    zurueck:    document.getElementById('zurueck'),
    nochmal:    document.getElementById('nochmal'),
    countdown:  document.getElementById('countdown'),
    dankeText:  document.getElementById('danke-text'),
    statusHint: document.getElementById('status-hinweis'),
    bottombar:  document.getElementById('bottombar'),
    progress:   document.getElementById('progress'),
    kopfTitel:  document.getElementById('kopf-titel'),
    kopfZusatz: document.getElementById('kopf-zusatz'),
    kTitel:     document.getElementById('kommentar-titel'),
    kHinweis:   document.getElementById('kommentar-hinweis'),
    kSchritt:   document.getElementById('kommentar-schritt'),
    kFeld:      document.getElementById('kommentar-feld'),
    kRest:      document.getElementById('kommentar-rest'),
    logo:       document.getElementById('logo'),
    admin:      document.getElementById('admin')
  };

  var antworten = {};     // { geschmack: 5, funktionalitaet: 4 }
  var index = 0;          // aktuelle Frage
  var timers = [];        // laufende Timeouts, damit wir sie abbrechen können
  var letzterFehler = '';

  /* ----------------------------------------------------------- Gesichter */

  /* Fünf Mundlinien von «sehr gut» (5) bis «schlecht» (1). */
  var MUND = {
    5: 'M29 56 Q50 80 71 56',
    4: 'M31 59 Q50 72 69 59',
    3: 'M34 64 H66',
    2: 'M32 69 Q50 59 68 69',
    1: 'M30 72 Q50 50 70 72'
  };

  var FARBE = {
    5: '#3e9b4f',
    4: '#86b93c',
    3: '#f0c22e',
    2: '#ed8b2b',
    1: '#db4b3f'
  };

  function gesicht(wert) {
    var d = MUND[wert] || MUND[3];
    var farbe = FARBE[wert] || FARBE[3];
    return '' +
      '<svg class="rating__face" viewBox="0 0 100 100" aria-hidden="true">' +
        '<circle cx="50" cy="50" r="46" fill="' + farbe + '"/>' +
        '<circle cx="50" cy="50" r="46" fill="none" stroke="rgba(0,0,0,.1)" stroke-width="1.6"/>' +
        '<circle cx="36" cy="40" r="5.6" fill="rgba(20,22,8,.82)"/>' +
        '<circle cx="64" cy="40" r="5.6" fill="rgba(20,22,8,.82)"/>' +
        '<path d="' + d + '" fill="none" stroke="rgba(20,22,8,.82)" ' +
              'stroke-width="6.5" stroke-linecap="round"/>' +
      '</svg>';
  }

  function skalaAufbauen() {
    el.scale.innerHTML = '';
    stufen.forEach(function (stufe) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rating';
      btn.dataset.wert = String(stufe.wert);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('aria-label', stufe.label + ' – ' + stufe.wert + ' von 5');
      btn.innerHTML = gesicht(stufe.wert);
      var label = document.createElement('span');
      label.className = 'rating__label';
      label.textContent = stufe.label;
      btn.appendChild(label);
      btn.addEventListener('click', function () { waehlen(stufe.wert, btn); });
      el.scale.appendChild(btn);
    });
  }

  /* -------------------------------------------------------------- Ablauf */

  function nach(ms, fn) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function timersStoppen() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function screenZeigen(name) {
    Array.prototype.forEach.call(
      el.stage.querySelectorAll('.screen'),
      function (s) { s.classList.toggle('is-active', s.dataset.screen === name); }
    );
  }

  /* Die Fortschrittspunkte hängen von der Zahl der Schritte ab. */
  function punkteAufbauen() {
    el.progress.innerHTML = '';
    for (var i = 1; i <= schritte; i++) {
      var punkt = document.createElement('span');
      punkt.className = 'progress__dot';
      punkt.dataset.dot = String(i);
      el.progress.appendChild(punkt);
    }
  }

  function fortschritt(nr) {
    Array.prototype.forEach.call(el.progress.children, function (punkt) {
      punkt.classList.toggle('is-on', Number(punkt.dataset.dot) <= nr);
    });
  }

  function frageZeigen(i) {
    index = i;
    var frage = fragen[i];
    el.titel.textContent = frage.titel;
    el.hint.textContent = frage.hinweis;
    el.schritt.textContent = 'Frage ' + (i + 1) + ' von ' + schritte;
    el.zurueck.hidden = i === 0;
    el.bottombar.hidden = false;
    fortschritt(i + 1);

    el.scale.classList.remove('is-locked');
    Array.prototype.forEach.call(el.scale.children, function (btn) {
      btn.classList.remove('is-chosen');
      btn.setAttribute('aria-checked',
        String(antworten[frage.schluessel] === Number(btn.dataset.wert)));
    });

    screenZeigen('frage');
  }

  function waehlen(wert, btn) {
    if (el.scale.classList.contains('is-locked')) return;

    antworten[fragen[index].schluessel] = wert;
    el.scale.classList.add('is-locked');
    btn.classList.add('is-chosen');
    btn.setAttribute('aria-checked', 'true');
    vibrieren(12);

    nach(420, weiter);
  }

  function weiter() {
    if (index + 1 < fragen.length) {
      frageZeigen(index + 1);
    } else if (kommentarAn) {
      kommentarZeigen();
    } else {
      absenden('');
    }
  }

  /* ------------------------------------------------- Schritt 3: Freitext */

  var abbruchTimer = null;

  function kommentarZeigen() {
    index = fragen.length;
    el.zurueck.hidden = false;
    el.bottombar.hidden = false;
    fortschritt(schritte);
    el.kSchritt.textContent =
      'Frage ' + schritte + ' von ' + schritte + ' · freiwillig';
    restAktualisieren();
    screenZeigen('kommentar');

    /* Nicht automatisch fokussieren: sonst springt auf dem Tablet sofort die
       Tastatur hoch und verdeckt alles, auch wenn jemand nur überspringen
       will. Erst beim Antippen des Feldes. */
    abbruchPlanen();
  }

  /* Wer das Tablet stehen lässt, soll den Kiosk nicht blockieren. */
  function abbruchPlanen() {
    abbruchAbbrechen();
    if (!abbruchMs) return;
    abbruchTimer = setTimeout(function () {
      absenden(el.kFeld.value);
    }, abbruchMs);
  }

  function abbruchAbbrechen() {
    if (abbruchTimer) {
      clearTimeout(abbruchTimer);
      abbruchTimer = null;
    }
  }

  function restAktualisieren() {
    el.kRest.textContent = String(maxLaenge - el.kFeld.value.length);
  }

  function zurueck() {
    timersStoppen();
    abbruchAbbrechen();

    if (index === fragen.length) {        // vom Freitext zurück zur letzten Frage
      el.kFeld.value = '';
      restAktualisieren();
      frageZeigen(fragen.length - 1);
      return;
    }

    if (index === 0) return;
    delete antworten[fragen[index].schluessel];
    frageZeigen(index - 1);
  }

  /* ------------------------------------------------------------ Absenden */

  function absenden(kommentar) {
    abbruchAbbrechen();
    timersStoppen();

    var eintrag = {
      zeitstempel: new Date().toISOString(),
      kommentar: String(kommentar || '').trim().slice(0, maxLaenge),
      geraet: geraet,
      quelle: 'kiosk',
      id: zufallsId()
    };
    fragen.forEach(function (f) { eintrag[f.schluessel] = antworten[f.schluessel]; });

    einreihen(eintrag);
    zaehlerErhoehen();
    dankeZeigen(!!eintrag.kommentar);

    /* Erst nach dem Sendeversuch wissen wir, ob etwas liegen geblieben ist. */
    flush().then(function () {
      if (warteschlange().length && endpoint) {
        el.dankeText.textContent =
          'Gespeichert. Wird übermittelt, sobald wieder Netz da ist.';
      }
    });
  }

  function dankeZeigen(mitKommentar) {
    screenZeigen('danke');
    el.bottombar.hidden = true;
    el.dankeText.textContent = mitKommentar
      ? 'Bewertung und Kommentar sind gespeichert.'
      : 'Deine Bewertung ist gespeichert.';

    var rest = Math.round(dankeMs / 1000);
    el.countdown.textContent = String(rest);

    var tick = setInterval(function () {
      rest -= 1;
      el.countdown.textContent = String(Math.max(rest, 0));
      if (rest <= 0) clearInterval(tick);
    }, 1000);
    timers.push(tick);

    nach(dankeMs, neustart);
  }

  function neustart() {
    timersStoppen();
    abbruchAbbrechen();
    antworten = {};
    el.kFeld.value = '';
    restAktualisieren();
    frageZeigen(0);
  }

  /* -------------------------------------------- Warteschlange & Versand */

  function warteschlange() {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  function warteschlangeSetzen(liste) {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(liste));
    } catch (e) { /* privater Modus o. ä. – dann halt nur im Speicher */ }
    statusAktualisieren();
  }

  function einreihen(eintrag) {
    var liste = warteschlange();
    liste.push(eintrag);
    warteschlangeSetzen(liste);
  }

  var sendetGerade = false;

  function flush() {
    if (sendetGerade) return Promise.resolve();
    var liste = warteschlange();
    if (!liste.length) return Promise.resolve();

    if (!endpoint) {
      /* Demo-Modus: ohne Endpunkt bleibt alles lokal liegen. */
      statusAktualisieren();
      return Promise.resolve();
    }
    if (!navigator.onLine) {
      statusAktualisieren();
      return Promise.resolve();
    }

    sendetGerade = true;
    var eintrag = liste[0];

    return fetch(endpoint, {
      method: 'POST',
      /* text/plain vermeidet den CORS-Preflight, den Apps Script nicht kann. */
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(eintrag),
      redirect: 'follow',
      keepalive: true
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var daten = {};
        try { daten = JSON.parse(text); } catch (e) { /* egal */ }
        if (daten.ok === false) throw new Error(daten.fehler || 'Abgelehnt');

        /* Erfolgreich: diesen Eintrag entfernen und gleich weitermachen. */
        var rest = warteschlange().filter(function (e) { return e.id !== eintrag.id; });
        warteschlangeSetzen(rest);
        letzterFehler = '';
        sendetGerade = false;
        if (rest.length) return flush();
      })
      .catch(function (err) {
        letzterFehler = (err && err.message) || String(err);
        sendetGerade = false;
        statusAktualisieren();
      });
  }

  function statusAktualisieren() {
    var offen = warteschlange().length;

    if (!endpoint) {
      el.statusHint.hidden = false;
      el.statusHint.textContent =
        'Demo-Modus · noch kein Google-Sheet verbunden';
    } else if (offen > 0) {
      el.statusHint.hidden = false;
      el.statusHint.textContent = offen === 1
        ? '1 Antwort wartet auf die Übermittlung'
        : offen + ' Antworten warten auf die Übermittlung';
    } else {
      el.statusHint.hidden = true;
    }

    adminAktualisieren();
  }

  function zaehlerErhoehen() {
    try {
      localStorage.setItem(COUNT_KEY, String(gesendetZaehler() + 1));
    } catch (e) { /* ignorieren */ }
  }

  function gesendetZaehler() {
    return Number(localStorage.getItem(COUNT_KEY) || 0);
  }

  function zufallsId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function vibrieren(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  }

  /* ----------------------------------------------------- Technik-Bereich */

  var logoTaps = 0;
  var logoTimer = null;

  function logoTap() {
    logoTaps += 1;
    clearTimeout(logoTimer);
    logoTimer = setTimeout(function () { logoTaps = 0; }, 1600);
    if (logoTaps >= 5) {
      logoTaps = 0;
      el.admin.hidden = false;
      adminAktualisieren();
    }
  }

  function adminAktualisieren() {
    if (el.admin.hidden) return;
    document.getElementById('admin-endpoint').textContent =
      endpoint || 'nicht gesetzt (Demo-Modus)';
    document.getElementById('admin-geraet').textContent = geraet || '–';
    document.getElementById('admin-online').textContent =
      navigator.onLine ? 'online' : 'offline';
    document.getElementById('admin-queue').textContent = warteschlange().length;
    document.getElementById('admin-gesendet').textContent = gesendetZaehler();
    document.getElementById('admin-fehler').textContent = letzterFehler || '–';
  }

  /* ------------------------------------------------------- Kiosk-Komfort */

  var wakeLock = null;

  function bildschirmWachHalten() {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen')
      .then(function (lock) {
        wakeLock = lock;
        lock.addEventListener('release', function () { wakeLock = null; });
      })
      .catch(function () { /* z. B. wenn der Tab im Hintergrund ist */ });
  }

  function vollbild() {
    var root = document.documentElement;
    if (document.fullscreenElement) return;
    if (root.requestFullscreen) {
      root.requestFullscreen().catch(function () {});
    }
  }

  /* Kopfzeile: kein fest eingebauter Zeitraum, alles aus der Konfiguration. */
  function kopfSetzen() {
    var kopf = CFG.kopf || {};
    if (el.kopfTitel && kopf.titel) el.kopfTitel.textContent = kopf.titel;
    if (!el.kopfZusatz) return;

    var zusatz = (kopf.zusatz || '').trim();
    el.kopfZusatz.textContent = zusatz;
    el.kopfZusatz.hidden = !zusatz;
  }

  /* --------------------------------------------- Freitext vorbereiten */

  function kommentarVorbereiten() {
    if (!kommentarAn) {
      document.querySelector('[data-screen="kommentar"]').remove();
      return;
    }

    if (kommentarCfg.titel)       el.kTitel.textContent = kommentarCfg.titel;
    if (kommentarCfg.hinweis)     el.kHinweis.textContent = kommentarCfg.hinweis;
    if (kommentarCfg.platzhalter) el.kFeld.placeholder = kommentarCfg.platzhalter;
    el.kFeld.maxLength = maxLaenge;
    restAktualisieren();

    el.kFeld.addEventListener('input', function () {
      restAktualisieren();
      abbruchPlanen();          // Tippen verlängert die Bedenkzeit
    });
    el.kFeld.addEventListener('focus', abbruchPlanen);

    document.getElementById('kommentar-senden')
      .addEventListener('click', function () { absenden(el.kFeld.value); });

    document.getElementById('kommentar-skip')
      .addEventListener('click', function () { absenden(''); });
  }

  /* ------------------------------------------------------------- Starten */

  function start() {
    if (kiosk) document.body.classList.add('kiosk');

    kopfSetzen();
    skalaAufbauen();
    punkteAufbauen();
    kommentarVorbereiten();
    frageZeigen(0);
    statusAktualisieren();
    flush();

    el.zurueck.addEventListener('click', zurueck);
    el.nochmal.addEventListener('click', neustart);
    el.logo.addEventListener('click', logoTap);

    document.getElementById('admin-close').addEventListener('click', function () {
      el.admin.hidden = true;
    });

    document.getElementById('admin-flush').addEventListener('click', function () {
      flush().then(adminAktualisieren);
    });

    document.getElementById('admin-test').addEventListener('click', function () {
      einreihen({
        zeitstempel: new Date().toISOString(),
        geschmack: 5,
        funktionalitaet: 4,
        geraet: geraet,
        quelle: 'test',
        id: zufallsId()
      });
      flush().then(adminAktualisieren);
    });

    window.addEventListener('online', function () { flush(); statusAktualisieren(); });
    window.addEventListener('offline', statusAktualisieren);

    /* Alle paar Minuten nochmals probieren, falls etwas hängen geblieben ist. */
    setInterval(flush, 120000);

    if (kiosk) {
      bildschirmWachHalten();
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          bildschirmWachHalten();
          flush();
        }
      });
      /* Vollbild braucht eine echte Nutzergeste – die erste genügt. */
      document.addEventListener('click', function einmal() {
        vollbild();
        document.removeEventListener('click', einmal);
      });
    }

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
