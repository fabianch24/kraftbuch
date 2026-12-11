# Hinweise für Claude (Kraftbuch)

Immer auf Deutsch antworten, kurz und einfach. Zuerst [UEBERGABE.md](UEBERGABE.md) lesen (Stand, Fabians Entscheidungen, Arbeitsweise, Veröffentlichen, Regeln, Tokens sparen). Danach nur, was die Aufgabe braucht:
- [LIESMICH.md](LIESMICH.md): was die App kann und Technik. Versionsverlauf in [doku/aenderungen.md](doku/aenderungen.md): nur `grep -n '^## '` oder `grep -n Stichwort`; neue Versionen oben eintragen.
- Große Quelldateien (src/43-extras.js, src/30-ansichten.js, src/stil.css, je über 100 KB; tests/gym_test.js 130 KB) nie ganz lesen: `grep -n`, dann Ausschnitte mit `sed -n`.
- Nie lesen: website/, .cache/, firebase/ (SDK), studien/studien.json (Daten), media/, Bilder.
- Tests: `node tests/gym_test.js 2>&1 | tail -30`; bei Fehlern nur die Fehlerzeilen ansehen.
- GitHub-Minuten sparen (Gratis-Kontingent war am 11.12.2026 leer): jeder Push auf main startet einen Lauf von etwa 5 Minuten. Deshalb auf dem Arbeitszweig sammeln und erst am Ende einmal gebündelt auf main bringen, nicht nach jedem kleinen Schritt pushen. Reine .md-Änderungen starten keinen Lauf.
