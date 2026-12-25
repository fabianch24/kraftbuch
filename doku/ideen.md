# Ideenliste Kraftbuch (nach Nutzen geordnet)

Stand 25.12.2026, Version 3.221.0. Grundlage: Vergleich mit Hevy, Strong, Alpha Progression, Fitbod, Boostcamp und JEFIT (Quellen unten) und Durchläufe im Browser. Ein Punkt nach dem anderen, jeden ganz fertig. Erledigtes hier streichen und in aenderungen.md eintragen.

## Ankommen (3.225), noch offen
- Eigene kurze Adresse (z. B. kraftbuch.app): leichter zu finden und zu merken, kostet jedes Jahr Geld, darum nur mit Fabians Ja. Konten und Gespeichertes hängen an der Adresse, also vor echten Nutzern entscheiden.
- Kraftbuch bei Google anmelden (Search Console): braucht Fabians Google-Konto, erst damit sieht man, ob es gefunden wird.
- Link-Vorschau in echtem WhatsApp und iMessage einmal ansehen.

## Dranbleiben (recherchiert 25.12.2026, gebaut in 3.221)
Belegt: Ein fester Plan, wann trainiert wird, hilft ein wenig, eher mit Wiederholung (Meta-Analyse, 11 Studien: Effekt 0,15, mit Nachfassen 0,25; https://pmc.ncbi.nlm.nih.gov/articles/PMC6235272/). Starre Zeitfenster sind nicht besser als flexible (2.508 Google-Beschäftigte, https://www.library.hbs.edu/working-knowledge/unexpected-exercise-advice-for-the-super-busy-ditch-the-rigid-routine). Am stärksten wirkte in einer Großstudie mit 61.000 Studio-Mitgliedern ein kleiner Bonus für das Zurückkommen nach einem verpassten Training (+27 % Besuche, https://penntoday.upenn.edu/news/wharton-study-best-ways-boost-workout-habits). Vermutung, nicht belegt: Druck durch Serien und häufige Mitteilungen schreckt ab.

Schon da: Plantag wird nachgeholt, „Kürzer?“, leichtere Vorschläge nach Pause, sanfter Anfang, Abschluss „letztes Mal → heute“, Kalender-Erinnerung (seit 3.221 auf der Startseite angeboten).

Offene Ideen, nach Nutzen:
- Nach 2 bis 3 Wochen Pause ein Satz an der Karte „Als Nächstes“: „Schön, dass du wieder da bist. Kurz reicht.“ mit „Kürzer?“ vorgewählt. Erst wenn die App echte Nutzer hat.
- Echte Erinnerung nur an ausgelassenen Tagen (statt jede Woche): geht erst mit der Store-App (örtliche Mitteilungen, ohne Server).

## Wartet auf Fabians Ja

### Dein Training
- **Schneller hochgehen:** Heute steigt das Gewicht erst, wenn alle Sätze am oberen Ende sind (3 × 10). Der letzte Satz hinkt meist 1 bis 2 Wiederholungen hinterher, Fortgeschrittene hängen dadurch wochenlang am selben Gewicht. Vorschlag: Es reicht, wenn der erste Satz das obere Ende und die anderen mindestens die Mitte schaffen. Für den Muskelaufbau ist beides ähnlich gut (Plotkin u. a. 2022), es fühlt sich nur schneller an.
- **Leichte Woche seltener vorschlagen:** Heute nach 6 Wochen am Stück. In einer Studie brachte eine Woche ganz ohne Training in der Mitte von 9 Wochen keinen Vorteil beim Muskel und etwas weniger Kraft (Coleman u. a. 2024). Vorschlag: nur vorschlagen, wenn mehrere Übungen stillstehen.
- **Pyramide (40, 50, 60 kg):** Die App schlägt für alle Sätze das schwerste Gewicht vor. Vorschlag: je Satz das Gewicht vom letzten Mal, wenn es absichtlich anstieg.

### Abgleich, Konto, Regeln
- **Index-Ausnahme in Firestore (kostenlos, ein Klickweg, keine Datenänderung):** Firestore legt für jedes Feld jeder Mahlzeit Suchindizes an, höchstens 40.000 je Dokument. Bei drei Mahlzeiten am Tag mit Makros ist `gym-essen` nach rund 16 Monaten voll und lässt sich dann nicht mehr hochladen (gerechnet, nicht gemessen). Lösung: Firebase-Konsole › Firestore › Indexe › Einzelfeld › Ausnahme für die Sammlung `daten`, Felder `essen`, `koerper`, `trainings`, `vorlagen`, `uebungen`, `notizen`, `einst`, alles aus. Die App fragt diese Felder nie ab.
- **Anderes Konto auf demselben Gerät:** Meldet sich jemand mit einem zweiten Google-Konto an, wandern die Trainings auf dem Gerät mit in dieses Konto. Vorschlag: vorher fragen „Trainings dieses Geräts übernehmen?“ (betrifft die Anmeldung).
- **Konto löschen mit zweitem Gerät:** Ist ein zweites Gerät noch angemeldet, kann es bis zu eine Stunde lang seine Daten wieder hochladen. Vorschlag: beim Löschen eine Sperrmarke setzen (betrifft Anmeldung und Datenlöschung).
- **„Stark“ nach Konto-Löschen (klein, Firestore-Regeln):** Wer nach einer beendeten Freundschaft sein Konto löscht, hinterlässt bei alten Beiträgen sein „Stark“ (nur eine zufällige Kennung, kein Name).

### Oberfläche
- **„Vorschlag für heute“:** Mit Plan stünde er nur noch unter „Vorlagen“, die Startseite zeigt dann nur einen Vorschlag.
- **Variante ins „…“-Menü:** Jede Übung im Training wird eine Zeile kürzer, die Variante braucht dafür einen Tipp mehr (du hast die sichtbare Auswahl gewollt).

### Sonstiges
- **Studien ganz nachprüfen:** Gibst du `eutils.ncbi.nlm.nih.gov` in den Netzeinstellungen der Umgebung frei, werden alle 92 Zusammenfassungen an der Quelle belegt statt nur ein Teil.
- **App-Hülle, gelöschte Trainings:** Im Kraftbuch gelöschte Trainings würden auch in Health Connect (Android) gelöscht.

## Offen ohne Rückfrage
- **Supersatz, Dropsatz, Tausch (3.217 durchgespielt), Rest:** Vorlagen merken sich die Satzart „Drop“ nicht (nächstes Mal neu antippen; der Plan schlägt sonst „1 Satz mehr“ vor). Der Verlauf zeigt nicht, was ein Supersatz war, und die Tabelle (CSV) auch nicht. Variante nach fertigen Sätzen wechseln benennt diese mit um. Alles kleiner Nutzen, erst wenn es stört.
- **Vorgegebene Übungen umbenennen oder ausblenden**: Wunsch bei Strong. Kleiner Nutzen, die Suche kennt schon viele Namen.
- Adduktoren und Unterarme zählen nicht in „Sätze pro Muskel“; zwei weitere Zeilen dort würden es voller machen.
- **Gewicht ans Gerät anpassen, ohne dass man suchen muss:** Der Schritt steht im „…“-Menü. Falls ihn keiner findet: einmaliger Hinweis, wenn jemand ein vorgeschlagenes Gewicht an Kabelzug oder Maschine überschreibt (Vermutung, nicht belegt).
- **Grundgewicht eines Geräts** (z. B. Schlitten der Beinpresse): ein Forenwunsch, ändert die Zahlen in Verlauf und Kurven, Nutzen klein.

Runde 3 bewusst nicht: Effort je Übung statt je Satz („zu schwer / ok / zu leicht“, die App hat Reserve je Satz), erzwungene und halbe Wiederholungen (selten, ein Feld mehr je Satz), Grundform „eine Zeile je Übung“ (Sätze einzeln sind Grundlage der Steigerung), Gewichte je Seite getrennt (voller, Zählregel reicht). Schon vorhanden: Änderungen nach dem Training in die Vorlage übernehmen, Scheibenrechner, Übung tauschen, Trainingsdauer bei vergessenem Beenden.

Nicht übernommen: Video je Satz und Erholungs-Schätzung je Muskel (viel Aufwand, wenig belegt), Apple-Watch (erst mit der Store-App).

Geprüft am 24.12. ohne weiteren Fund: Geschwindigkeit mit 1200 Trainings (vierfach gedrosselter Prozessor, keine Ansicht über 0,4 s), Dunkelmodus, Kontrast (axe, WCAG AA, 16 Ansichten), Sicherung speichern und laden. Freunde und Feed am 24.12. im Emulator durchgespielt (3.178), Vorlesen nur mit axe, KI-Funktionen nur über die vorhandenen Tests.

## Plan erstellen (geprüft in 3.213, alle 80 Auswahlen)
- **Ziel als Auswahl (Muskel oder Kraft), nur Vorschlag:** Die Rechnung kennt „kraft“ schon (3 bis 5 Wiederholungen bei der ersten Übung, längere Pause), es gibt nur keinen Knopf. Nutzen nur für Leute, die auf Maximalkraft trainieren; für Muskelaufbau ändert es nichts Wesentliches (Schoenfeld u. a. 2017). Nicht einbauen, solange niemand danach fragt (ein Feld mehr).
- Bekannt und in der Rückmeldung genannt, keine Fehler: Bei 2 Tagen oder 45 Minuten bleiben Muskeln unter dem Richtwert (meist Waden, Bauch, Arme). Nur mit Kurzhanteln fehlen unterer Rücken und oft der hintere Oberschenkel, dafür bräuchte es Maschinen.

## Nur bei Bedarf
- Körpermaße mit Kurve, Hinweis bei Lauf-Rekord: Nutzen erst, wenn jemand Maße einträgt bzw. oft läuft.
- Trainingsdauer anhalten (Wunsch bei Strong).

## Erst mit der Store-App
- **Pause auf dem Sperrbildschirm** und Ton bei gesperrtem Handy: Wunsch bei Alpha Progression und Hevy, in einer Web-App nicht zuverlässig möglich. Der Ton bei gesperrtem Handy ist in der App-Hülle fertig (`huelle/`), die mitlaufende Uhr auf dem Sperrbildschirm gibt es dort für Android, fürs iPhone fehlt sie (braucht einen Mac).
- **Apple-Watch-App:** der häufigste Wunsch bei Alpha Progression. Bei Strong zugleich ein häufiger Ärger, wenn sie nicht zuverlässig ist. Also später und dann richtig.

## Nicht tun
- Uhrzeit je Satz im fertigen Training: niemand braucht sie beim Training oder zum Steigern, sie macht den Verlauf nur voller (geprüft 24.12.).
- Erfolge, Medaillen, Satz per Sprache (Fabian).
- Grundfunktionen hinter ein Abo stellen: Bezahlschranken gehören bei allen Vergleichs-Apps zum häufigsten Ärger (Strong: nur 3 Vorlagen gratis, Fitbod: nichts gratis). Gutes Verkaufsargument für den Store: Eintragen, Vorlagen, Kurven, Export ohne Grenze und ohne Werbung.

## Was die anderen gut machen, was ärgert
| App | Lob | Ärger und Wünsche | Im Kraftbuch |
|---|---|---|---|
| Hevy | schnelles Eintragen, letzte Werte, gratis viel drin, offline | kein Coach: Plan, Gewicht und Steigerung muss man selbst wissen; Rekord-Rechnung unklar; Einseitiges; gleiche Maschine in zwei Gyms | Plan, Steigerung, Erklärung der Formel und Gym je Übung vorhanden; seit 3.150 auch Startgewicht |
| Strong | schlank, stabil, Uhr | 3 Vorlagen gratis, Akku, Uhr-App unzuverlässig, Fehler nach iOS-Updates | Vorlagen unbegrenzt |
| Alpha Progression | Steigerungs-Empfehlung, Pläne | keine Uhr, Abo, drängt zum Konto, kaum Ausdauer, Empfehlung nicht nachvollziehbar | Empfehlung mit Begründung, ohne Konto nutzbar |
| Fitbod | fertige Trainings | kein Gratis-Tarif, wiederholt sich, Verlauf nach Kündigung weg | Export und Sicherung vorhanden |

Fachleute-Zahlen dazu, warum Leute aufhören, waren in den gefundenen Artikeln ohne Beleg und stehen deshalb nicht hier.

## Quellen (abgerufen 24.12.2026)
- Steigerung (25.12.): Plotkin 2022 https://pubmed.ncbi.nlm.nih.gov/36199287/, Schoenfeld 2021 https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/, McMaster 2013 https://pubmed.ncbi.nlm.nih.gov/23529287/, Halonen 2024 https://pubmed.ncbi.nlm.nih.gov/39364857/, Coleman 2024 https://pubmed.ncbi.nlm.nih.gov/38274324/, ACSM 2026 https://acsm.org/resistance-training-guidelines-update-2026/
- Hevy, deutsche Bewertungen: https://apps.apple.com/de/app/hevy-gym-trainingstagebuch/id1458862350?see-all=reviews
- Hevy-Test (Schwächen für Anfänger): https://repreturn.com/hevy-app-review/
- Strong, App Store: https://apps.apple.com/gb/app/id464254577
- Alpha Progression: https://apps.apple.com/DE/app/id1462277793 und https://appsrankings.com/de/app/1462277793/alpha-progression-gym-tracker
- Kritik an Trainings-Apps nach Themen: https://unstar.app/blog/strava-strong-fitbod-nike-run-club-peloton-apple-fitness-workout-apps-ranked-2026 (Anbieter einer Auswertungs-Software, Zahl der Bewertungen nicht genannt)
- Vergleich von 12 Apps: https://killbill.ch/de/magazin/apps/beste-gym-apps
- Hevy, Einstellung „Zuletzt aus derselben Vorlage“ (Anlass für 3.164): https://help.hevyapp.com/hc/en-us/articles/34105442929943-Previous-Workout-Values-Vs-Routine-Values-How-to-Adjust-in-Settings
- Hevy, Bewertungen (Uhr-Ansicht): https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350?see-all=reviews&platform=watch
- Strong, Bewertungen (Stangengewicht, Übungen umbenennen): https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577
- Boostcamp, App Store: https://apps.apple.com/us/app/boostcamp-gym-workout-fitness/id1529354455
- Auswertung von Reddit-Beiträgen (vom Anbieter einer eigenen App, ohne Zahlen): https://www.corahealth.app/blog/best-workout-tracker-reddit
- Hevy, was Nutzer wünschten und Hevy im Herbst 2026 lieferte (Notizen auf drei Ebenen): https://www.hevyapp.com/community-updates/october-26/
- Strong, Bewertungen (Notizen vom letzten Mal, Übungen zusammenführen und umbenennen): https://justuseapp.com/en/app/464254577/strong-workout-tracker-gym-log/reviews
- Hevy aus Sicht eines Mitbewerbers: https://mesostrength.com/blog/hevy-app-review
- Runde 3 (abgerufen 25.12.2026): Gewichtsstufen am Kabelzug und Grundgewicht https://forum.lifters-lounge.com/viewtopic.php?t=5400 · Hevy, App-Store-Bewertungen (neues Gewicht in weitere Sätze) https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350?see-all=reviews&platform=iphone · Videos (mit kostenlosem Modell ausgewertet, ungeprüft): Boostcamp/Hevy/Strong https://www.youtube.com/watch?v=AjRXz5ApQ2A, Alpha Progression https://www.youtube.com/watch?v=iOvSGPjX9SM, Papier-Logbuch https://www.youtube.com/watch?v=-PAHyxJd_tU und https://www.youtube.com/watch?v=Zc1O51pBMlc, Eintragen in einer Zeile oder je Satz https://www.youtube.com/watch?v=n4jSzebDK6A
- Doppelte Übungen zusammenlegen, Wunsch bei ABC Trainerize (Verlauf, Bestwerte und Pläne sollen mitziehen): https://ideas.abcfitness.com/forums/167887-coach-trainer-abc-trainerize/suggestions/50784086-merge-exercises-in-exercise-library
- Ältere Auswertung: doku/nachtschicht.md
