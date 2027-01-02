# Hinweise für Claude (Kraftbuch)

Immer auf Deutsch antworten, kurz und einfach. Zuerst [UEBERGABE.md](UEBERGABE.md) lesen (Stand, Fabians Entscheidungen, Arbeitsweise, Veröffentlichen, Regeln, Tokens sparen). Danach nur, was die Aufgabe braucht:
- [doku/code.md](doku/code.md): wo was im Code liegt, Regeln und Fallen je Bereich; nur den passenden Abschnitt.
- [LIESMICH.md](LIESMICH.md): was die App kann und Technik. Versionsverlauf in [doku/aenderungen.md](doku/aenderungen.md): nur `grep -n '^## '` oder `grep -n Stichwort`; neue Versionen oben eintragen.
- Große Quelldateien (src/43-extras.js, src/30-ansichten.js, src/stil.css, je über 100 KB; tests/gym_test.js 130 KB) nie ganz lesen: `grep -n`, dann Ausschnitte mit `sed -n`.
- Nie lesen: website/, .cache/, firebase/ (SDK), studien/studien.json (Daten), media/, Bilder.
- Tests: `node tests/gym_test.js 2>&1 | tail -30` (~3 Min., Themen-Tests laufen mit); bei Fehlern nur die Fehlerzeilen ansehen.
- Neue oder geänderte Texte: am Ende `node tests/englisch_test.js` (im Hintergrund, ~6 Min.). Funde in src/i18n_fix.json ergänzen.
- Auf dem Arbeitszweig sammeln und erst am Ende einmal gebündelt auf main bringen: jeder Push auf main veröffentlicht (Lauf von etwa 7 Minuten), parallele Threads überschreiben sich. Das Repo ist öffentlich: nichts Geheimes hineinschreiben.
- Gedächtnisnetz (Connector KI-Zentrale): vor größeren Aufgaben `gedaechtnis_suchen`, am Ende Entscheidungen, Regeln, Fallen und Offenes mit `gedaechtnis_merken` (p = kraftbuch), ohne dass Fabian es sagt. Offenes in UEBERGABE.md unter „## Offen“ aktuell halten, Erledigtes dort streichen.
- Jede Aufgabe hat ein Ziel und ein „fertig ist, wenn …“. Fertig heißt geprüft und belegt (Test, Bild oder Live-Seite), nicht nur geschrieben.
- Neue Daten, neue Anbieter oder neue KI-Funktionen: Datenschutzseite (src/seiten/datenschutz.html), Zustimmung (`kiDarf` in src/32-schutz.js) und `kontoDatenLoeschen` (src/31-konto-loeschen.js) mitziehen.
- Übungsbilder von RepDB nie als Vorlage für KI-Bilder oder KI-Videos benutzen (Lizenz).
- Abstände (Fabian, 2027): `margin`, `padding` und `gap` nur als `var(--a4|8|12|16|24|32|48)`. Klein innerhalb einer Gruppe, groß zwischen Abschnitten, Seitenrand 16, zwischen Karten mindestens 8, keine Fibonacci-Zahlen. Ausnahmen nur 0, 1-Pixel-Linien, sichere Bereiche des iPhones und Platz für Leisten (ab 56). `tests/abstand_test.js` prüft das. Auch die Ränder, Innenabstände und Zeilenhöhen auf den Bildern ansehen: passende Zahlen allein reichen nicht.
- Oberfläche geändert? Vor „fertig“ prüfen: `node ../ki-zentrale/werkzeug/app_pruefen.mjs website --klick "[data-k=tab-fortschritt]"` (braucht `npm i axe-core`), das Übersichtsbild ansehen.
- Skills aus fabianch24/ki-zentrale (`skill_holen`): produkt-chef, eigenes-design, 3d-im-web, besser-werden. Widersprechen sich Anleitung und Code, gilt der Code, danach die Anleitung korrigieren.
