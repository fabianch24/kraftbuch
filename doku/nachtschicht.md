# Nachtschicht 21./22.12.2026

Ausgang: 3.129.0 (Zweig p87ykj). Ende: Dienstag 22.12., 10:00 Uhr.

## Aufgaben (nach Nutzen sortiert)
- [x] Gesamttest lief rot (Senden-Taste der Studien-Frage am Handy machte nur eine neue Zeile) – 3.130.
- [x] A. Zahlentastatur ohne „Weiter“: Leiste über der Tastatur (kg → Wdh → Satz fertig). Nutzen hoch, Aufwand mittel.
- [x] B. Startseite: „Neu im Kraftbuch“ schiebt „Starten“ unter den Rand. Nutzen hoch, Aufwand klein.
- [x] C. Trainingskopf klebt mit ~210 px oben. Beim Scrollen kompakt machen. Nutzen mittel, Aufwand klein.
- [x] F. „Als Nächstes“ in der Pausenleiste zeigte den falschen Satz.
- [x] E. Verlauf: Zeile „2 × … · 5 Wdh.“ bricht unschön um. Nutzen klein, Aufwand klein.
- [x] G. Zeit-Übungen: Signal bei erreichter Zielzeit (Wunsch bei Strong).
- [x] H. Kleine Tippflächen und ein schwacher Kontrast im hellen Modus.
- [x] I. Fertige Übungen im Training einklappen (Wunsch bei Hevy: weniger scrollen).
- [x] J. Übungsseite: bestes Gewicht je Wiederholungszahl (Wunsch bei Strong).
- [x] K. Übungssuche auch nach Hauptmuskel (Wunsch bei Strong).

## Geprüft, nicht mehr aktuell
- „Änderungen in die Vorlage übernehmen“ (Hevy-Kritik): gibt es schon („In die Vorlage übernehmen?“ nach dem Training).
- „Pausenleiste verdeckt RIR-Knöpfe“: nach dem Abhaken wird die Frage über die Leiste gescrollt (iPhone 15, WebKit geprüft). Behoben seit 3.104.
- „Übungsvideos fehlen“: 10 Videos liegen in media/ und werden mitgebaut. Mehr gibt es nur mit bezahltem Veo, das willst du nicht; sonst zeigen Übungen Start- und Endbild.

## Vergleich mit anderen Apps (Quellen)
- Hevy, Nutzerkritik: kein „Weiter“ beim Eintragen, Änderungen am Training landen nicht in der Vorlage, Verlauf in der Gratisversion begrenzt, Pausenton nur im Vordergrund. https://justuseapp.com/en/app/1458862350/hevy-gym-trainingstagebuch/reviews
- Strong, Nutzerkritik: Notizen gehen nicht mit, Sync-/Uhr-Probleme, nur drei Vorlagen gratis. Wunsch: Verlauf je Wiederholungsbereich, Zeit-Übungen mit Countdown. https://justuseapp.com/en/app/464254577/strong-workout-tracker-gym-log/reviews
- Alpha Progression, Test: stark bei Progression mit RIR, Periodisierung, Gym-Profilen, Platten- und Aufwärmrechner (Pro). Schwach: keine Uhr-App, kaum Cardio, kein Import. https://fitnessdrum.com/alpha-progression-app-review/
- Fitbod, Test: stark bei Erholungs-Karte und automatischen Vorschlägen, schwach bei Technik-Anleitung; Ärger über Abo. https://www.indiehackers.com/post/fitbod-app-review-2026-honest-take-after-real-testing-45d5f07a1b
- Jefit: nur Werbeseite gefunden, keine brauchbare Kritik. https://justuseapp.com/en/app/449810000/jefit-workout-planner-gym-log/reviews

Schon im Kraftbuch: RIR, Werte vom letzten Mal, leichte Woche, Plattenrechner, Aufwärmsätze, Supersätze, Gym je Übung, Notiz je Übung, Erholung, Sicherung.

## Beste offene Ideen (nicht gebaut)
1. Plattenrechner direkt am Gewichtsfeld statt nur im Übungsmenü (wie Alpha Progression).
2. Pausenton, wenn das Handy gesperrt ist: braucht Push und einen Zeitplan-Dienst (früher gestrichen).
3. Pull Request 5 (Apple Health) ansehen und entscheiden.
4. Trainingsdauer anhalten können (Wunsch bei Strong).
5. Verlauf der Körpermaße und Kalorienverbrauch schätzen (Wunsch bei Strong und Hevy; Schätzung wäre ungenau).
