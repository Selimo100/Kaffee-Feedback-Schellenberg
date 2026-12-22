# Kaffee-Feedback · Schellenberg Textiles

Ein Tablet-Formular für die Teststellung des Kaffeeautomaten.
Zwei Fragen, fünf Gesichter, zwei Tipper – fertig. Wer mag, schreibt noch
einen Satz dazu.
Die Antworten landen direkt in einem Google Sheet, in dem Claudia, Philipp und
Alexandria jederzeit nachschauen können.

```
Tablet beim Automaten  ──►  Google Apps Script  ──►  Google Sheet
   (diese Web-App)              (Endpunkt)         (Antworten + Dashboard)
```

* **Geschmack** und **Funktionalität**, je 1–5 (Smiley-Skala)
* **Freiwilliger Freitext** als dritter Schritt – überspringbar, und wenn
  jemand mit dem Kaffee davonläuft, schickt das Tablet nach 40 Sekunden
  von selbst ab
* **Komplett anonym** – keine Namen, keine Anmeldung, kein Login
* Funktioniert auch bei **wackligem WLAN**: Antworten werden zwischengespeichert
  und automatisch nachgeliefert
* Zusätzlich ein **druckbarer Aushang mit QR-Code**, damit auch vom eigenen
  Handy bewertet werden kann

---

## Was wo liegt

| Datei | Wozu |
|---|---|
| `index.html` | Die Kiosk-App fürs Tablet |
| `assets/config.js` | **Die einzige Datei, die angepasst werden muss** |
| `assets/app.js`, `assets/styles.css` | Logik und Gestaltung |
| `qr.html` | Aushang mit QR-Code erzeugen und drucken |
| `apps-script/Code.gs` | Das Skript, das ins Google Sheet gehört |
| `sw.js`, `manifest.webmanifest` | Offline-Fähigkeit und Homescreen-Symbol |
| `netlify.toml` | Netlify-Einstellungen |

---

## Einrichtung in vier Schritten

### Schritt 1 · Google Sheet anlegen

1. Auf [sheets.new](https://sheets.new) ein neues Spreadsheet erstellen,
   z. B. **«Kaffeeautomat Feedback 2027»**.
2. Menü **Erweiterungen → Apps Script**.
3. Im Editor allen vorhandenen Code löschen und den kompletten Inhalt von
   `apps-script/Code.gs` einfügen.
4. Oben auf **Speichern** (Diskettensymbol).
5. In der Funktionsliste **`einrichten`** auswählen und auf **Ausführen** klicken.
   Beim ersten Mal fragt Google nach Berechtigungen:
   *Zugriff überprüfen → Konto wählen → «Erweitert» → «Zu … wechseln (unsicher)»
   → Zulassen*. Das ist normal – das Skript gehört ja dir selbst.
6. Zurück im Sheet gibt es jetzt zwei Tabellenblätter: **Antworten** (Rohdaten)
   und **Dashboard** (Auswertung).

### Schritt 2 · Web-App bereitstellen

Immer noch im Apps-Script-Editor:

1. Oben rechts **Bereitstellen → Neue Bereitstellung**.
2. Beim Zahnrad **Typ auswählen → Web-App**.
3. Einstellungen:
   * **Beschreibung:** `Kaffee-Feedback`
   * **Ausführen als:** *Ich* (dein Konto)
   * **Zugriff:** **Jeder** ← wichtig, sonst kann das Tablet nichts senden
4. **Bereitstellen** → die angezeigte **Web-App-URL** kopieren.
   Sie endet auf `/exec`.

> **Datenschutz-Hinweis:** «Jeder» heisst, dass jemand mit dieser URL Zeilen ins
> Blatt *schreiben* könnte. Lesen oder das Sheet öffnen kann damit niemand. Für
> eine interne Kaffeeumfrage ist das in Ordnung; die URL einfach nicht öffentlich
> herumreichen.

### Schritt 3 · URL in die App eintragen

In `assets/config.js` die kopierte URL einsetzen:

```js
endpoint: 'https://script.google.com/macros/s/AKfyc.....ABC/exec',
```

Optional gleich noch den Standort setzen, falls mehrere Tablets laufen:

```js
geraet: 'Kaffeeecke EG',
```

### Schritt 4 · Auf Netlify veröffentlichen

**Variante A – per Drag & Drop (ohne Git):**
Auf [app.netlify.com/drop](https://app.netlify.com/drop) den Ordner
`kaffee-feedback` ins Browserfenster ziehen. Fertig, die URL erscheint sofort.

**Variante B – aus GitHub (empfohlen, weil jeder Push automatisch live geht):**
Auf Netlify *Add new site → Import an existing project → GitHub* und das
Repository `Kaffee-Feedback-Schellenberg` auswählen. Die Datei `netlify.toml`
ist schon fertig eingestellt (`publish = "."`, kein Build-Schritt) – einfach
alle Vorschläge bestätigen und **Deploy** klicken.

Danach unter *Site configuration → Change site name* einen sprechenden Namen
vergeben, z. B. `kaffee-feedback-schellenberg`.

---

## Funktioniert es? – Zwei Minuten Test

1. Die Netlify-Adresse im Browser öffnen.
2. Zweimal auf ein Gesicht tippen.
3. Im Google Sheet, Blatt **Antworten**, muss eine neue Zeile stehen.
4. Testzeilen danach über das Sheet-Menü
   **Kaffee-Feedback → Testantworten löschen** wieder entfernen.

Steht unten in der App **«Demo-Modus · noch kein Google-Sheet verbunden»**,
fehlt die URL in `assets/config.js`.

---

## Tablet als Kiosk einrichten

1. Tablet ins WLAN, Adresse im Browser öffnen.
2. **Zum Startbildschirm hinzufügen** – die App startet dann im Vollbild ohne
   Browserleiste.
3. **Bildschirmsperre auf «Nie»** stellen (die App hält den Bildschirm
   zusätzlich selbst wach).
4. Gerät fixieren, damit niemand herumsurft:
   * **iPad:** Einstellungen → Bedienungshilfen → **Geführter Zugriff** einschalten,
     dann in der App dreimal die Seitentaste drücken.
   * **Android:** Einstellungen → Sicherheit → **App anheften**.
5. Ladekabel dranlassen.

Mehrere Tablets lassen sich über die Adresse unterscheiden:

```
https://…netlify.app/?geraet=Kaffeeecke%20EG
https://…netlify.app/?geraet=Werkstatt
```

### Technik-Status am Gerät

Fünfmal auf das Logo oben links tippen öffnet ein kleines Fenster mit
Endpunkt, Verbindung, wartenden Antworten und dem letzten Fehler. Dort lässt
sich auch eine Testantwort senden. Für Mitarbeitende ist das unsichtbar.

---

## Aushang mit QR-Code

`https://…netlify.app/qr.html` im Browser öffnen, die echte Netlify-Adresse
eintragen, optional Standort, Überschrift und Untertitel anpassen, **Drucken**.
Ergibt ein A4-Blatt zum Aufhängen neben dem Automaten – wer kein Tablet
erwischt, bewertet vom Handy aus, dieselbe Umfrage, dasselbe Sheet.

---

## Auswertung

Im Sheet, Blatt **Dashboard** (aktualisiert sich von selbst):

* Drei grosse Kennzahlen: Anzahl, Ø Geschmack, Ø Bedienung
* Ein Satz in Klartext, der die Zahlen selbst erklärt
* Verteilung über die fünf Stufen, als Balkendiagramm
* Verlauf pro Tag, Durchschnitte grün/gelb/rot eingefärbt
* **Alle Freitexte**, neueste zuerst

Für die Lieferantendiskussion reichen meist die Durchschnitte plus die
Tagesverteilung. Die Rohdaten im Blatt **Antworten** lassen sich jederzeit nach
Excel exportieren (*Datei → Herunterladen*).

---

## Texte ändern

Alles Sichtbare steht in `assets/config.js`: Kopfzeile, Fragen, Hinweise,
Beschriftung der fünf Stufen, Texte des Freitext-Schritts, Dauer des
Danke-Bildschirms. Datei ändern, pushen, fertig.

Ein paar nützliche Stellschrauben:

| Einstellung | Wirkung |
|---|---|
| `kopf.zusatz` | Zweite Zeile oben links, z. B. ein Zeitraum. Leer = ausgeblendet |
| `kommentar.aktiv: false` | Freitext-Schritt komplett weglassen |
| `kommentar.abbruchSekunden` | Wartezeit, bis das Tablet ohne Text abschickt. `0` = nie |
| `kommentar.maxLaenge` | Maximale Zeichenzahl (Standard 500) |
| `dankeSekunden` | Wie lange der Danke-Bildschirm stehen bleibt |

Es ist **kein Zeitraum fest eingebaut** – weder in der App noch im Dashboard
noch auf dem Aushang. Das Dashboard zeigt einfach den Zeitraum an, in dem
tatsächlich Antworten eingegangen sind. Das Tool lässt sich damit auch für die
nächste Teststellung wiederverwenden.

---

## Wenn etwas klemmt

| Symptom | Ursache / Lösung |
|---|---|
| «Demo-Modus» unten in der App | `endpoint` in `assets/config.js` ist leer |
| «n Antworten warten auf die Übermittlung» | Kein Netz – die App liefert automatisch nach, sobald WLAN da ist |
| Nichts kommt im Sheet an | Web-App-Zugriff steht nicht auf **Jeder**, oder nach einer Code-Änderung wurde keine **neue Bereitstellung** erstellt |
| Änderung am Skript wirkt nicht | Apps Script: **Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Version: Neu** |
| Dashboard leer | Es gibt noch keine Antworten, oder `einrichten` wurde nie ausgeführt |
| App zeigt alte Version | Im Browser neu laden (Tablet: Seite schliessen und neu öffnen) |

---

## Technisches in Kürze

* Reines HTML/CSS/JS, kein Build, keine Abhängigkeiten zur Laufzeit – ausser
  der lokal eingebundenen QR-Bibliothek ([qrcode](https://github.com/soldair/node-qrcode), MIT)
  auf der Aushang-Seite.
* Schrift **Figtree** liegt lokal im Projekt (`assets/fonts/`) – kein Google-Fonts-Aufruf.
* Service Worker cached die App; Antworten werden in `localStorage`
  zwischengespeichert und bei Verbindung nachgesendet. Jede Antwort hat eine ID,
  damit ein Nachsende-Versuch keine Doppelzeile erzeugt.
* Der Versand nutzt `Content-Type: text/plain`, weil Apps Script keine
  CORS-Preflight-Anfragen beantwortet.
