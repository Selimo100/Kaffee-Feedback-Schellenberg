/**
 * Kaffee-Feedback · Schellenberg Textiles
 * ---------------------------------------------------------------------------
 * Dieses Skript gehört in das Google Sheet, in dem die Antworten landen:
 *   Sheet öffnen → Erweiterungen → Apps Script → Inhalt hier einfügen.
 *
 * Danach einmal die Funktion «einrichten» ausführen (legt die Tabellenblätter
 * an) und anschliessend als Web-App bereitstellen. Die genaue Klickfolge steht
 * in der README.md des Projekts.
 * ---------------------------------------------------------------------------
 */

var BLATT_ANTWORTEN = 'Antworten';
var BLATT_DASHBOARD = 'Dashboard';
var ZEITZONE = 'Europe/Zurich';

var KOPFZEILE = [
  'Zeitstempel',
  'Datum',
  'Wochentag',
  'Geschmack',
  'Funktionalität',
  'Kommentar',
  'Gerät',
  'Quelle',
  'ID'
];

/* ========================================================================
   Web-App: nimmt die Antworten der Kiosk-App entgegen
   ======================================================================== */

function doPost(e) {
  var sperre = LockService.getScriptLock();
  try {
    sperre.waitLock(20000);

    if (!e || !e.postData || !e.postData.contents) {
      return antwort({ ok: false, fehler: 'Keine Daten erhalten' });
    }

    var daten = JSON.parse(e.postData.contents);
    var geschmack = pruefeNote(daten.geschmack);
    var funktion = pruefeNote(daten.funktionalitaet);

    if (geschmack === null || funktion === null) {
      return antwort({ ok: false, fehler: 'Bewertungen müssen 1 bis 5 sein' });
    }

    var blatt = blattAntworten();

    /* Doppelte Übermittlung derselben Antwort (z. B. nach einem Retry
       bei wackligem WLAN) soll keine zweite Zeile erzeugen. */
    var id = String(daten.id || '');
    if (id && bereitsVorhanden(blatt, id)) {
      return antwort({ ok: true, hinweis: 'bereits erfasst' });
    }

    var zeit = zeitstempel(daten.zeitstempel);

    blatt.appendRow([
      zeit,
      Utilities.formatDate(zeit, ZEITZONE, 'dd.MM.yyyy'),
      wochentag(zeit),
      geschmack,
      funktion,
      kommentarKuerzen(daten.kommentar),
      String(daten.geraet || ''),
      String(daten.quelle || 'kiosk'),
      id
    ]);

    return antwort({ ok: true });

  } catch (err) {
    return antwort({ ok: false, fehler: String(err && err.message || err) });
  } finally {
    try { sperre.releaseLock(); } catch (ignore) {}
  }
}

/** Aufruf im Browser: einfache Lebendkontrolle der Web-App. */
function doGet() {
  var blatt = blattAntworten();
  return antwort({
    ok: true,
    dienst: 'kaffee-feedback',
    antworten: Math.max(blatt.getLastRow() - 1, 0)
  });
}

function antwort(objekt) {
  return ContentService
    .createTextOutput(JSON.stringify(objekt))
    .setMimeType(ContentService.MimeType.JSON);
}

function pruefeNote(wert) {
  var zahl = Number(wert);
  if (!isFinite(zahl)) return null;
  zahl = Math.round(zahl);
  return (zahl >= 1 && zahl <= 5) ? zahl : null;
}

/** Freitext ist freiwillig – leer, zu lang oder gar kein Text ist alles ok. */
function kommentarKuerzen(roh) {
  if (roh === null || roh === undefined) return '';
  return String(roh).trim().slice(0, 500);
}

function zeitstempel(roh) {
  if (roh) {
    var d = new Date(roh);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

function wochentag(datum) {
  var namen = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch',
               'Donnerstag', 'Freitag', 'Samstag'];
  var i = Number(Utilities.formatDate(datum, ZEITZONE, 'u')) % 7; // 1=Mo … 7=So
  return namen[i];
}

function bereitsVorhanden(blatt, id) {
  var letzte = blatt.getLastRow();
  if (letzte < 2) return false;
  /* Nur die letzten 200 Zeilen prüfen – mehr braucht es für Retries nie. */
  var start = Math.max(2, letzte - 199);
  var anzahl = letzte - start + 1;
  var spalte = blatt.getRange(start, 9, anzahl, 1).getValues();
  for (var i = 0; i < spalte.length; i++) {
    if (String(spalte[i][0]) === id) return true;
  }
  return false;
}

/* ========================================================================
   Einrichtung: Tabellenblätter und Auswertung anlegen
   ======================================================================== */

function einrichten() {
  var datei = SpreadsheetApp.getActiveSpreadsheet();
  datei.setSpreadsheetTimeZone(ZEITZONE);
  blattAntworten();
  dashboardAufbauen();
  leeresStandardblattEntfernen();
  datei.setActiveSheet(datei.getSheetByName(BLATT_DASHBOARD));
  SpreadsheetApp.getActive().toast(
    'Fertig. Links unten die Reiter «Dashboard» und «Antworten».',
    'Kaffee-Feedback', 8);
}

/**
 * Entfernt das leere Standardblatt («Tabellenblatt1» / «Sheet1»), das Google
 * bei jedem neuen Spreadsheet anlegt. Sonst landet man beim Öffnen auf einer
 * leeren Seite und denkt, es sei nichts da.
 * Gelöscht wird nur, wenn das Blatt wirklich leer ist.
 */
function leeresStandardblattEntfernen() {
  var datei = SpreadsheetApp.getActiveSpreadsheet();
  var standardNamen = ['Tabellenblatt1', 'Sheet1', 'Blatt1', 'Foglio1', 'Feuille 1'];

  datei.getSheets().forEach(function (blatt) {
    var name = blatt.getName();
    if (standardNamen.indexOf(name) === -1) return;
    if (blatt.getLastRow() !== 0 || blatt.getLastColumn() !== 0) return;
    if (datei.getSheets().length <= 1) return;
    datei.deleteSheet(blatt);
  });
}

function blattAntworten() {
  var datei = SpreadsheetApp.getActiveSpreadsheet();
  var blatt = datei.getSheetByName(BLATT_ANTWORTEN);

  if (!blatt) {
    blatt = datei.insertSheet(BLATT_ANTWORTEN, 0);
  }

  kopfzeileSicherstellen(blatt);
  return blatt;
}

/**
 * Legt die Kopfzeile an – und rüstet ein Blatt aus einer früheren Fassung
 * nach, dem die Spalte «Kommentar» noch fehlt. Bestehende Zeilen rutschen
 * dabei korrekt mit, es geht nichts verloren.
 */
function kopfzeileSicherstellen(blatt) {
  var breite = Math.max(blatt.getLastColumn(), 1);
  var ist = blatt.getRange(1, 1, 1, breite).getValues()[0];

  /* Nachrüsten: «Kommentar» gehört zwischen «Funktionalität» und «Gerät». */
  if (ist[0] === 'Zeitstempel' && ist.indexOf('Kommentar') === -1) {
    blatt.insertColumnAfter(5);
  }

  if (blatt.getMaxColumns() < KOPFZEILE.length) {
    blatt.insertColumnsAfter(blatt.getMaxColumns(),
                             KOPFZEILE.length - blatt.getMaxColumns());
  }

  blatt.getRange(1, 1, 1, KOPFZEILE.length)
    .setValues([KOPFZEILE])
    .setFontWeight('bold')
    .setBackground('#35381c')
    .setFontColor('#f4f1e7');

  blatt.setFrozenRows(1);
  blatt.getRange('A:A').setNumberFormat('dd.MM.yyyy HH:mm');
  blatt.setColumnWidth(1, 150);   // Zeitstempel
  blatt.setColumnWidth(2, 95);    // Datum
  blatt.setColumnWidth(3, 105);   // Wochentag
  blatt.setColumnWidth(6, 420);   // Kommentar
  blatt.setColumnWidth(7, 140);   // Gerät
  blatt.setColumnWidth(9, 250);   // ID
  blatt.getRange('F2:F').setWrap(true).setVerticalAlignment('top');
}

function dashboardAufbauen() {
  var datei = SpreadsheetApp.getActiveSpreadsheet();
  var d = datei.getSheetByName(BLATT_DASHBOARD) || datei.insertSheet(BLATT_DASHBOARD);
  var A = BLATT_ANTWORTEN;

  /* Platz sicherstellen – ein zuvor zurechtgestutztes Blatt hat sonst zu
     wenige Spalten oder Zeilen für das neue Layout. */
  if (d.getMaxColumns() < 10) {
    d.insertColumnsAfter(d.getMaxColumns(), 10 - d.getMaxColumns());
  }
  if (d.getMaxRows() < 100) {
    d.insertRowsAfter(d.getMaxRows(), 100 - d.getMaxRows());
  }

  /* Sauber aufräumen: Inhalte, Formate, Verbindungen und alte Diagramme. */
  d.clear();
  d.clearConditionalFormatRules();
  d.getRange(1, 1, d.getMaxRows(), d.getMaxColumns()).breakApart();
  d.getCharts().forEach(function (c) { d.removeChart(c); });

  /* Eine Seite soll wie ein Blatt Papier wirken: keine Gitternetzlinien,
     weisser Grund, schmale Randspalte links. */
  d.setHiddenGridlines(true);
  d.getRange('A1:J100').setBackground('#ffffff').setFontFamily('Arial')
    .setFontColor('#35381c').setVerticalAlignment('middle');

  d.setColumnWidth(1, 28);                                  // Rand
  for (var sp = 2; sp <= 9; sp++) d.setColumnWidth(sp, 118); // B – I
  d.setColumnWidth(10, 28);                                 // Rand

  /* ===================================================== Kopfzeile ==== */

  d.setRowHeight(1, 16);

  d.getRange('B2:I2').merge()
    .setValue('Kaffeeautomat – Feedback der Mitarbeitenden')
    .setFontSize(22).setFontWeight('bold');
  d.setRowHeight(2, 38);

  /* Kein fester Zeitraum: Der Kopf zeigt, was tatsächlich erfasst wurde. */
  d.getRange('B3:I3').merge()
    .setFormula('=IF(COUNT(' + A + '!D2:D)=0,' +
      '"Teststellung   ·   noch keine Antworten",' +
      'IFERROR("Erfasst vom "&TEXT(MIN(' + A + '!A2:A),"dd.MM.yyyy")&' +
      '" bis "&TEXT(MAX(' + A + '!A2:A),"dd.MM.yyyy")&' +
      '"   ·   letzte Antwort: "&TEXT(MAX(' + A + '!A2:A),"dd.MM.yyyy, HH:mm")&" Uhr",' +
      '"Teststellung"))')
    .setFontSize(11).setFontColor('#8a8d74');
  d.setRowHeight(3, 24);

  d.getRange('B4:I4').merge().setBackground('#35381c');
  d.setRowHeight(4, 4);

  d.setRowHeight(5, 14);

  /* ================================================== Kennzahlen ====== */

  var karten = [
    { von: 'B', bis: 'C',
      formel: '=COUNT(' + A + '!D2:D)',
      format: '0',
      label: 'Bewertungen insgesamt',
      farbe: '#f0efe8' },
    { von: 'E', bis: 'F',
      formel: '=IFERROR(AVERAGE(' + A + '!D2:D),"–")',
      format: '0.0',
      label: 'Geschmack  (Ø von 5)',
      farbe: '#eef3e4' },
    { von: 'H', bis: 'I',
      formel: '=IFERROR(AVERAGE(' + A + '!E2:E),"–")',
      format: '0.0',
      label: 'Bedienung  (Ø von 5)',
      farbe: '#eef3e4' }
  ];

  karten.forEach(function (k) {
    var zahl = d.getRange(k.von + '6:' + k.bis + '7').merge();
    zahl.setFormula(k.formel)
      .setNumberFormat(k.format)
      .setFontSize(34).setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setBackground(k.farbe);

    var text = d.getRange(k.von + '8:' + k.bis + '8').merge();
    text.setValue(k.label)
      .setFontSize(10).setFontColor('#5c6042')
      .setHorizontalAlignment('center')
      .setBackground(k.farbe);
  });

  d.setRowHeight(6, 34);
  d.setRowHeight(7, 26);
  d.setRowHeight(8, 24);
  d.setRowHeight(9, 16);

  /* ============================================ Satz im Klartext ====== */

  d.getRange('B10:I11').merge()
    .setFormula(
      '=IFERROR(IF(COUNT(' + A + '!D2:D)=0,' +
      '"Noch keine Bewertungen. Sobald die ersten Mitarbeitenden am Tablet ' +
      'tippen, füllt sich diese Seite von selbst.",' +
      '"Bisher haben "&COUNT(' + A + '!D2:D)&" Personen bewertet. ' +
      'Der Geschmack kommt im Schnitt auf "&TEXT(AVERAGE(' + A + '!D2:D),"0.0")&' +
      '" von 5, die Bedienung auf "&TEXT(AVERAGE(' + A + '!E2:E),"0.0")&" von 5. ' +
      'Je näher bei 5, desto besser."),"Noch keine Bewertungen.")')
    .setFontSize(12).setWrap(true)
    .setBackground('#faf9f4')
    .setHorizontalAlignment('left');
  d.setRowHeight(10, 24);
  d.setRowHeight(11, 24);
  d.setRowHeight(12, 22);

  /* ================================================= Verteilung ======= */

  d.getRange('B13:I13').merge()
    .setValue('Wie wurde bewertet?')
    .setFontSize(14).setFontWeight('bold');
  d.setRowHeight(13, 30);

  d.getRange('B14:D14')
    .setValues([['Stufe', 'Geschmack', 'Bedienung']])
    .setFontWeight('bold').setFontSize(10).setFontColor('#5c6042')
    .setBorder(null, null, true, null, null, null,
               '#d6d2c2', SpreadsheetApp.BorderStyle.SOLID);

  var stufen = [
    ['Sehr gut  (5)', 5],
    ['Gut  (4)', 4],
    ['Geht so  (3)', 3],
    ['Nicht gut  (2)', 2],
    ['Schlecht  (1)', 1]
  ];

  stufen.forEach(function (stufe, i) {
    var r = 15 + i;
    d.getRange(r, 2).setValue(stufe[0]);
    d.getRange(r, 3).setFormula('=COUNTIF(' + A + '!$D$2:$D,' + stufe[1] + ')');
    d.getRange(r, 4).setFormula('=COUNTIF(' + A + '!$E$2:$E,' + stufe[1] + ')');
    d.setRowHeight(r, 24);
  });

  d.getRange('C15:D19').setHorizontalAlignment('center').setNumberFormat('0');

  /* Balkendiagramm rechts neben der Tabelle. */
  d.insertChart(
    d.newChart()
      .setChartType(Charts.ChartType.BAR)
      .addRange(d.getRange('B14:D19'))
      .setPosition(14, 6, 6, 0)
      .setNumHeaders(1)
      .setOption('width', 500)
      .setOption('height', 230)
      .setOption('colors', ['#35381c', '#86b93c'])
      .setOption('backgroundColor', '#ffffff')
      .setOption('legend', { position: 'top', alignment: 'start' })
      .setOption('chartArea', { left: 110, top: 40, width: '62%', height: '72%' })
      .setOption('hAxis', { gridlines: { color: '#eeece4' }, format: '0' })
      .build()
  );

  d.setRowHeight(20, 22);

  /* ============================================== Verlauf pro Tag ===== */

  d.getRange('B25:I25').merge()
    .setValue('Verlauf pro Tag')
    .setFontSize(14).setFontWeight('bold');
  d.setRowHeight(25, 30);

  d.getRange('B26:E26')
    .setValues([['Datum', 'Bewertungen', 'Ø Geschmack', 'Ø Bedienung']])
    .setFontWeight('bold').setFontSize(10).setFontColor('#5c6042')
    .setBorder(null, null, true, null, null, null,
               '#d6d2c2', SpreadsheetApp.BorderStyle.SOLID);

  d.getRange('B27').setFormula(
    '=IFERROR(QUERY({' +
      'ARRAYFORMULA(INT(FILTER(' + A + '!A2:A,' + A + '!A2:A<>""))),' +
      'FILTER(' + A + '!D2:E,' + A + '!A2:A<>"")' +
    '},"select Col1, count(Col2), avg(Col2), avg(Col3) ' +
       'group by Col1 order by Col1 ' +
       'label Col1 \'\', count(Col2) \'\', avg(Col2) \'\', avg(Col3) \'\'",0),' +
    '"Noch keine Bewertungen")');

  d.getRange('B27:B46').setNumberFormat('ddd, dd.MM.yyyy');
  d.getRange('C27:C46').setHorizontalAlignment('center').setNumberFormat('0');
  d.getRange('D27:E46').setHorizontalAlignment('center').setNumberFormat('0.0');

  /* Farbskala auf den Durchschnitten: rot = schlecht, grün = gut. */
  var regel = SpreadsheetApp.newConditionalFormatRule()
    .setGradientMinpointWithValue('#f3a39b', SpreadsheetApp.InterpolationType.NUMBER, '1')
    .setGradientMidpointWithValue('#f7e2a1', SpreadsheetApp.InterpolationType.NUMBER, '3')
    .setGradientMaxpointWithValue('#b4dca8', SpreadsheetApp.InterpolationType.NUMBER, '5')
    .setRanges([d.getRange('D27:E46')])
    .build();
  d.setConditionalFormatRules([regel]);

  /* ================================================== Kommentare ====== */

  d.getRange('B49:I49').merge()
    .setValue('Was wurde geschrieben?')
    .setFontSize(14).setFontWeight('bold');
  d.setRowHeight(49, 30);

  d.getRange('B50:C50')
    .setValues([['Wann', 'Kommentar (freiwillig abgegeben)']])
    .setFontWeight('bold').setFontSize(10).setFontColor('#5c6042')
    .setBorder(null, null, true, null, null, null,
               '#d6d2c2', SpreadsheetApp.BorderStyle.SOLID);

  /* Neueste zuerst – so sieht man beim Öffnen sofort das Aktuellste. */
  d.getRange('B51').setFormula(
    '=IFERROR(SORT(FILTER({' + A + '!A2:A,' + A + '!F2:F},' +
    ' ' + A + '!F2:F<>""),1,FALSE),"Noch keine Kommentare")');

  d.getRange('B51:B95').setNumberFormat('dd.MM.yyyy, HH:mm');
  d.getRange('C51:C95').setVerticalAlignment('middle');

  /* ==================================================== Fusszeile ===== */

  d.getRange('B97:I97').merge()
    .setValue('Diese Seite rechnet sich selbst aus – einfach offen lassen oder ' +
              'neu laden. Alle einzelnen Antworten stehen im Blatt «' +
              BLATT_ANTWORTEN + '».')
    .setFontSize(10).setFontColor('#8a8d74');

  /* ======================================================== Optik ===== */

  var antwortenBlatt = datei.getSheetByName(A);
  if (antwortenBlatt) antwortenBlatt.setTabColor('#8a8d74');
  d.setTabColor('#35381c');

  datei.setActiveSheet(d);
  datei.moveActiveSheet(1);

  if (d.getMaxColumns() > 10) d.deleteColumns(11, d.getMaxColumns() - 10);
  if (d.getMaxRows() > 100) d.deleteRows(101, d.getMaxRows() - 100);
}

/* ========================================================================
   Menü im Sheet – damit auch ohne Skript-Editor alles erreichbar ist
   ======================================================================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Kaffee-Feedback')
    .addItem('Einrichten / Dashboard neu aufbauen', 'einrichten')
    .addItem('Testantwort einfügen', 'testantwortEinfuegen')
    .addItem('Testantworten löschen', 'testantwortenLoeschen')
    .addToUi();
}

function testantwortEinfuegen() {
  var jetzt = new Date();
  blattAntworten().appendRow([
    jetzt,
    Utilities.formatDate(jetzt, ZEITZONE, 'dd.MM.yyyy'),
    wochentag(jetzt),
    Math.ceil(Math.random() * 5),
    Math.ceil(Math.random() * 5),
    'Testkommentar – kann gelöscht werden',
    'Testgerät',
    'test',
    'test-' + jetzt.getTime()
  ]);
  SpreadsheetApp.getActive().toast('Testantwort eingefügt.', 'Kaffee-Feedback', 5);
}

function testantwortenLoeschen() {
  var blatt = blattAntworten();
  var letzte = blatt.getLastRow();
  if (letzte < 2) return;

  var werte = blatt.getRange(2, 8, letzte - 1, 1).getValues();
  var geloescht = 0;

  for (var i = werte.length - 1; i >= 0; i--) {
    if (String(werte[i][0]) === 'test') {
      blatt.deleteRow(i + 2);
      geloescht++;
    }
  }

  SpreadsheetApp.getActive().toast(
    geloescht + ' Testantwort(en) gelöscht.', 'Kaffee-Feedback', 5);
}
