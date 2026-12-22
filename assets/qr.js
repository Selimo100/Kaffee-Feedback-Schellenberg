/* =========================================================================
   Aushang mit QR-Code erzeugen (qr.html)
   QR-Erzeugung: lokal eingebundene Bibliothek, kein Internet nötig.
   ========================================================================= */

(function () {
  'use strict';

  var MUND = {
    5: 'M29 56 Q50 80 71 56',
    4: 'M31 59 Q50 72 69 59',
    3: 'M34 64 H66',
    2: 'M32 69 Q50 59 68 69',
    1: 'M30 72 Q50 50 70 72'
  };
  var FARBE = { 5: '#3e9b4f', 4: '#86b93c', 3: '#f0c22e', 2: '#ed8b2b', 1: '#db4b3f' };

  var elUrl     = document.getElementById('url');
  var elGeraet  = document.getElementById('geraet');
  var elTitel   = document.getElementById('titel');
  var elUnter   = document.getElementById('untertitel');
  var elCode    = document.getElementById('code');
  var elSheetUrl= document.getElementById('sheet-url');
  var elTitelOut= document.getElementById('sheet-titel');
  var elUnterOut= document.getElementById('sheet-sub');
  var elHinweis = document.getElementById('hinweis');

  /* ------------------------------------------------------------ Gesichter */

  (function gesichterZeichnen() {
    var ziel = document.getElementById('faces');
    [5, 4, 3, 2, 1].forEach(function (wert) {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.innerHTML =
        '<circle cx="50" cy="50" r="46" fill="' + FARBE[wert] + '"/>' +
        '<circle cx="36" cy="40" r="5.6" fill="rgba(20,22,8,.82)"/>' +
        '<circle cx="64" cy="40" r="5.6" fill="rgba(20,22,8,.82)"/>' +
        '<path d="' + MUND[wert] + '" fill="none" stroke="rgba(20,22,8,.82)" ' +
              'stroke-width="6.5" stroke-linecap="round"/>';
      ziel.appendChild(svg);
    });
  })();

  /* ------------------------------------------------------------ QR-Code */

  function qrSvg(text) {
    var qr = window.QRCodeLib.create(text, {
      errorCorrectionLevel: 'M'   // verzeiht Knicke und Kaffeeflecken
    });
    var n = qr.modules.size;
    var daten = qr.modules.data;
    var rand = 2;                  // Ruhezone in Modulen
    var gesamt = n + rand * 2;
    var pfad = [];

    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (daten[y * n + x]) {
          pfad.push('M' + (x + rand) + ' ' + (y + rand) + 'h1v1h-1z');
        }
      }
    }

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      gesamt + ' ' + gesamt + '" shape-rendering="crispEdges" role="img" ' +
      'aria-label="QR-Code zur Feedback-Seite">' +
      '<rect width="' + gesamt + '" height="' + gesamt + '" fill="#ffffff"/>' +
      '<path d="' + pfad.join('') + '" fill="#35381c"/></svg>';
  }

  /* ------------------------------------------------------------- Ablauf */

  function zielUrl() {
    var basis = (elUrl.value || '').trim();
    if (!basis) return '';
    try {
      var u = new URL(basis);
      var geraet = (elGeraet.value || '').trim();
      if (geraet) u.searchParams.set('geraet', geraet);
      return u.href;
    } catch (e) {
      return null;   // noch keine gültige Adresse
    }
  }

  function aktualisieren() {
    var ziel = zielUrl();

    elTitelOut.textContent = elTitel.value || 'Wie war dein Kaffee?';
    elUnterOut.textContent = elUnter.value;

    if (!ziel) {
      elCode.innerHTML = '';
      elSheetUrl.textContent = '';
      elHinweis.textContent = ziel === null
        ? 'Das ist noch keine vollständige Adresse (mit https:// beginnen).'
        : '';
      return;
    }

    elHinweis.textContent = '';
    elCode.innerHTML = qrSvg(ziel);
    elSheetUrl.textContent = ziel.replace(/^https?:\/\//, '');
    merken(ziel);
  }

  function merken(ziel) {
    try {
      localStorage.setItem('kaffee-feedback.aushang', JSON.stringify({
        url: elUrl.value, geraet: elGeraet.value,
        titel: elTitel.value, untertitel: elUnter.value
      }));
    } catch (e) { /* egal */ }
  }

  function vorbelegen() {
    var gespeichert = {};
    try {
      gespeichert = JSON.parse(localStorage.getItem('kaffee-feedback.aushang') || '{}');
    } catch (e) { /* egal */ }

    elUrl.value = gespeichert.url || new URL('./', location.href).href;
    elGeraet.value = gespeichert.geraet || '';
    if (gespeichert.titel) elTitel.value = gespeichert.titel;
    if (gespeichert.untertitel) elUnter.value = gespeichert.untertitel;

    /* Auf dem lokalen Rechner ist die Adresse noch nicht die echte –
       darauf hinweisen, damit niemand einen localhost-QR aufhängt. */
    if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) ||
        location.protocol === 'file:') {
      elHinweis.textContent =
        'Achtung: Das ist die lokale Testadresse. Für den Aushang die ' +
        'echte Netlify-Adresse eintragen.';
    }
  }

  document.getElementById('drucken').addEventListener('click', function () {
    window.print();
  });

  document.getElementById('svg').addEventListener('click', function () {
    var svg = elCode.querySelector('svg');
    if (!svg) return;
    var blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kaffee-feedback-qr.svg';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  [elUrl, elGeraet, elTitel, elUnter].forEach(function (feld) {
    feld.addEventListener('input', aktualisieren);
  });

  vorbelegen();
  aktualisieren();
})();
