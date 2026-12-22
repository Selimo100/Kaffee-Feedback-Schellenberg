/* ---------------------------------------------------------------------------
   Einstellungen für das Kaffee-Feedback
   ---------------------------------------------------------------------------
   Diese Datei ist die EINZIGE, die angepasst werden muss.
   Siehe README.md, Schritt 3.
--------------------------------------------------------------------------- */

window.KAFFEE_CONFIG = {

  /* Die Web-App-URL aus Google Apps Script.
     Sieht so aus: https://script.google.com/macros/s/AKfyc.....­/exec
     Solange hier nichts steht, läuft die App im Demo-Modus:
     Sie funktioniert ganz normal, speichert aber nur lokal im Browser. */
  endpoint: 'https://script.google.com/macros/s/AKfycbwnISlI08E37SubBNAUgocmjducb1cMXEmko0KYHAl30-gj3O9DIbEwOZy-gt5b6df8/exec',

  /* Freier Text zur Unterscheidung mehrerer Tablets/Standorte,
     z. B. 'Kaffeeecke EG' oder 'Werkstatt'. Landet im Sheet in der Spalte «Gerät».
     Kann auch per URL gesetzt werden:  ...?geraet=Kaffeeecke%20EG  */
  geraet: '',

  /* Text oben links neben dem Logo.
     «zusatz» bleibt leer = zweite Zeile wird ausgeblendet. Wer einen
     Zeitraum anzeigen will, trägt ihn hier ein, z. B. '18. – 25. Januar'. */
  kopf: {
    titel: 'Teststellung Kaffeeautomat',
    zusatz: ''
  },

  /* Sekunden, die der Danke-Screen stehen bleibt, bevor es von vorne losgeht. */
  dankeSekunden: 5,

  /* Texte der beiden Fragen. */
  fragen: [
    {
      schluessel: 'geschmack',
      titel: 'Wie schmeckt dir der Kaffee?',
      hinweis: 'Tippe auf das Gesicht, das am besten passt.'
    },
    {
      schluessel: 'funktionalitaet',
      titel: 'Wie einfach ist die Bedienung?',
      hinweis: 'Auswahl, Display, Nachfüllen, Reinigung.'
    }
  ],

  /* Freiwilliger Freitext als dritter Schritt.
     Auf false setzen, wenn nur die beiden Noten gefragt sein sollen. */
  kommentar: {
    aktiv: true,
    titel: 'Möchtest du uns noch etwas sagen?',
    hinweis: 'Ein Satz genügt – oder überspringen.',
    platzhalter: 'z. B. «Espresso zu bitter» oder «Display reagiert träge»',
    maxLaenge: 500,

    /* Damit das Tablet nicht hängen bleibt, wenn jemand mit dem Kaffee
       davongeht: nach so vielen Sekunden ohne Eingabe wird ohne Text
       abgeschickt. 0 schaltet die Automatik aus. */
    abbruchSekunden: 40
  },

  /* Beschriftung der fünf Stufen, von 5 (sehr gut) bis 1 (schlecht). */
  stufen: [
    { wert: 5, label: 'Sehr gut' },
    { wert: 4, label: 'Gut' },
    { wert: 3, label: 'Geht so' },
    { wert: 2, label: 'Nicht gut' },
    { wert: 1, label: 'Schlecht' }
  ]
};
