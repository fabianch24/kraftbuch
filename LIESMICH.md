# Kraftbuch – Gym-Tagebuch (eigene Website)

Version steht in `src/40-start.js`, die Geschichte in [doku/aenderungen.md](doku/aenderungen.md), Code-Wegweiser in [doku/code.md](doku/code.md).

## Was die App kann
Stand 3.212. Wo was im Code liegt: [doku/code.md](doku/code.md).

- **Anfangen:** Plan erstellen (nur Tage pro Woche und Minuten, unter „Anpassen“ auch „Nur Kurzhanteln“), leeres Training, fertige Vorlagen und Programme, Import aus Strong oder Hevy, Plan oder Vorlage per Link.
- **Training:** Satz mit einem Tipp abhaken, das letzte Mal steht daneben. Satzart über die Nummer (Aufwärmen, Drop, Versagen), Reserve nach dem Satz, Pause je Übung oder Satz, Aufwärmsätze, Scheibenrechner, Varianten und Übung tauschen, Supersatz, Notizen, Gewichtsschritt je Übung. Am Ende je Übung „letztes Mal → heute“ und was ansteht.
- **Steigern:** erst mehr Wiederholungen, mehr Gewicht, sobald ein Satz oben im Bereich ist und die anderen mindestens in der Mitte (etwa 10, 9, 8); Rückschritte und Pausen werden berücksichtigt, Pyramiden bekommen je Satz ihr eigenes Gewicht, leichte Woche bei Stillstand oder von Hand. Rekorde und geschätztes Maximum (Epley).
- **Fortschritt:** Trainings je Woche, Kalender, Sätze je Muskel, Kraftkurven, Ziele, Körpergewicht, Maße, Fortschrittsfotos (bleiben auf dem Gerät), Verlauf mit Nachtragen.
- **Übungen:** 708 mit Bildern, Anleitung und Tipps von RepDB (fester Stand, `werkzeug/katalog.py`; sichtbarer Vermerk „Exercise data by RepDB (repdb.co)“, nicht als Datensatz weitergeben, Bilder nur verkleinern, keine KI-Bearbeitung) und eigene Übungen.
- **Studien:** Metaanalysen zu Kraft und Muskelaufbau mit Quelle, je Thema „Was du tun sollst“, Fragen an die KI.
- **Mit Konto (Google):** Sicherung und Abgleich, Freunde und Feed, KI (nur mit Zustimmung). Ohne Konto läuft alles andere, auch ohne Netz.
- **Außerdem:** Essen mit Foto (Häufiges mit einem Tipp, Portion, gestern nachtragen), Laufen, Apple Health über Kurzbefehle, Teilen als Bild oder Link, Export als Datei oder Tabelle, Deutsch und Englisch, Handy, Tablet und PC.
- **Datenschutz, Regeln, Schutz im Feed:** Melden, Blockieren, Wortfilter (`src/32-schutz.js`), Konto löschen (`src/31-konto-loeschen.js`), Webseiten aus `src/seiten/`, Betreiberangaben in `src/anbieter.json`. Store-Vorbereitung: `doku/app-stores.md`.

## Technik
- Eine HTML-Datei aus `src/` (`10-kern.js` Daten, Rechnen, Anmeldung · `11-abgleich.js` Speichern, Abgleich · `20-training.js` · `30-ansichten.js` · `40-start.js` · `stil.css` · `rumpf.html`), gebaut von `python3 bauen.py` nach `website/` (mit App-Symbolen aus Pillow, Offline-Hilfe `sw.js`, `_headers`, Firebase-Bausteine 12.19.0 und `cloud.json` aus dem Klausurtrainer).
- Daten im Browser (`kb-db`, laufendes Training `kb-aktiv`). Jedes Element hat `id` und `t`; Gelöschtes bleibt als `weg: true`, damit es auf andere Geräte kommt (`mische`: neuere Angabe gewinnt).
- **Abgleich** (Regeln oben in `src/11-abgleich.js`, Prüfung `tests/abgleich_test.js`): eigenes Firebase-Projekt, Dokumente `nutzer/<uid>/daten/gym-stamm` (eigene Übungen, Vorlagen, Einstellungen, Liste der Monate) und `gym-t-JJJJ-MM` (Trainings eines Monats). Die bestehenden Firestore-Regeln erlauben das schon (eigene Dokumente unter `daten`). Die Adresse ist in Firebase als autorisierte Domain für die Google-Anmeldung eingetragen.
- Design „Kreide und Eisen“: hell wie Kreide, dunkel wie Eisen, Farben der Hantelscheiben für Muskelgruppen, Zahlen in gleicher Breite.
- Tests: `node tests/gym_test.js` (eigener kleiner Server auf Port 8790; Ablauf auf 390 px, Layout auf 360/1280 px hell und dunkel, Studien mit festen Testdaten), `node tests/studien_test.mjs` (Automatik ohne Netz), nach dem Veröffentlichen `node tests/live_check.js <Adresse>` (echte Seite ohne Fehler, Offline-Hilfe, Studien, interne Dateien nicht erreichbar).
- **Studien-Automatik:** `studien/quellen.json` (Themen, Kernliste mit PubMed-Nummern, Suchanfrage), `werkzeug/studien.mjs`, Ergebnis `studien/studien.json` (schreibt nur der Ablauf, nicht von Hand überschreiben). Bei jedem Lauf fehlende Kernarbeiten, montags zusätzlich neue Metaanalysen der letzten Wochen (höchstens 6 pro Lauf). Gemini fasst den Abstract zusammen (Ersatz wie im Klausurtrainer), Cloudflare GPT-OSS prüft jede Zahl und Aussage gegen den Abstract, bei Fehlern einmal nachbessern, sonst später erneut (höchstens 3 Versuche). Unpassendes (Patienten, Kinder, Tiere, ohne Abstract) landet in `abgelehnt`.
- Eigenes Repo seit 11.12.2026 (vorher Ordner gym/ im Repo klausurtrainer, Verlauf übernommen).

## Ideen für später
Übungsbewegung als echte Animation geht nicht: RepDB hat je Übung nur Start- und Endbild (keine Videos), errechnete Zwischenbilder (optischer Fluss, 28.11. getestet) zeigen die Stange doppelt. Es bleibt beim Wechsel zwischen Start und Ende. Apple Health über Kurzbefehle war am 28.11.2026 gestrichen und ist ab 3.144 (22.12.) wieder da (`doku/apple-health.md`). Gestrichen (28.11.2026): Ton zum Pausenende bei gesperrtem Bildschirm über Push (bräuchte ein Konto bei einem Zeitplan-Dienst), Garmin.

## Versionsverlauf
Steht in [doku/aenderungen.md](doku/aenderungen.md) (ab 3.6, neueste Abschnitte oben). Neue Versionen dort oben eintragen.
