# App Store und Google Play: alles für den Tag der Veröffentlichung

Stand 24.12.2026, App-Version 3.166.0. Reihenfolge: erst Apple, dann Google. Nichts ist eingereicht oder gekauft. Das ist eine Arbeitshilfe, keine Rechtsberatung.

## 1. Was noch von Fabian kommt
| Was | Wozu | Wohin |
|---|---|---|
| Klären, ob ein Impressum mit Anschrift nötig ist | Name und Mailadresse stehen seit 3.170 auf der Datenschutzseite | `src/anbieter.json` |
| KI ohne Gemini veröffentlichen (3.255, gebaut) | Kostenloses Gemini ist für Nutzer in der EU nicht erlaubt | Abschnitt 3 |
| Entwicklerkonten: Apple 99 $ im Jahr, Google 25 $ einmalig | ohne Konto keine Veröffentlichung | Abschnitt 7 |

## 2. Prüfliste
| Anforderung | Stand | Wo |
|---|---|---|
| Datenschutzseite in der App und im Web (Apple 5.1.1, Google) | fertig | `src/seiten/datenschutz.html` → `/datenschutz.html` |
| Regeln und Gesundheitshinweis (Apple 1.2, 1.4.1) | fertig | `src/seiten/regeln.html` → `/regeln.html` |
| Zustimmung zu den Regeln vor dem ersten Beitrag (Google) | fertig | `src/32-schutz.js`, `feedDarf` |
| Beleidigungen filtern (Apple 1.2) | fertig, einfache Wortliste | `unzulaessig` |
| Beiträge, Kommentare, Personen melden (Apple 1.2, Google) | fertig, kommt als Mail an | `netlify/functions/melden.mjs`, `mail/meldung.mjs` |
| Personen blockieren | fertig, seit 24.12.2026 auch am Server | `blockieren`, `firestore.rules` |
| Ausdrückliche Zustimmung vor KI, Anbieter genannt (Apple 5.1.2 i) | fertig, jederzeit widerrufbar | `kiDarf` |
| Konto löschen in der App und im Web (Apple 5.1.1 v, Google) | fertig, seit 3.166 an | `src/31-konto-loeschen.js`, `/konto-loeschen.html` |
| Ohne Anmeldung nutzbar (Apple 5.1.1 v) | erfüllt | Training, Verlauf, Übungen ohne Konto |
| Gesundheitsdaten nicht für Werbung (Apple 5.1.3) | erfüllt | keine Werbung, kein Tracking |
| Quelle für Gesundheitsaussagen (Apple 1.4.1) | erfüllt | Studien mit PubMed-Link |
| Vermerk der Übungsbilder | erfüllt | Einstellungen unten, Link zu repdb.co |
| Anmelden mit Apple (Apple 4.8, weil es Google-Anmeldung gibt) | offen, braucht das Apple-Konto | Abschnitt 7 |
| Mehr als eine verpackte Webseite (Apple 4.2) | offen, siehe Abschnitt 7 | |
| Kein nachgeladener Programmcode (Apple 2.5.2) | offen, Selbst-Update in der Store-App abschalten | Abschnitt 7 |

## 3. Zwei Funde
**KI-Videos.** Die RepDB-Lizenz erlaubt die Bilder auch in verkauften Apps, verbietet aber, sie als Vorlage für KI-Bilder oder KI-Videos zu nehmen und das Ergebnis in Apps zu zeigen. Die 10 Dateien in `media/` (bankdruecken, butterfly, kh-schraeg, klimmzuege, kniebeugen, kreuzheben, pause-squat, paused-bench-press, schulterdruecken, seitheben) sind laut Versionsverlauf aus Start- und Endbild mit Gemini entstanden. **Fabian hat am 24.12. entschieden: Sie bleiben vorerst und kommen vor dem Einreichen heraus.** Dann zeigt die App Start- und Endbild wie bei den anderen rund 700 Übungen (Dateien in `media/` löschen, bauen, testen). **Ausnahme: `latziehen.mp4` und `trizeps-kabel.mp4` (24.12.) sind nur aus Text entstanden, ohne Bild-Vorlage, und dürfen bleiben.** Liste und Ablauf für weitere: doku/uebungsvideos.md.

**Kostenloses Gemini.** Googles Bedingungen (https://ai.google.dev/gemini-api/terms, gültig ab 23.03.2026, am 28.12.2026 nachgesehen): Wer Nutzern in EU, Schweiz oder Großbritannien eine App anbietet, darf nur den bezahlten Zugang nehmen; außerdem ab 18. Das trifft auch die Webseite schon heute, nicht erst die Stores. Ersatz ab 3.255 gebaut (Zweig `claude/project-thread-y488j1`).

**Vergleich (28.12.2026)**

| Weg | Für EU erlaubt, Training, Speicherung | Gratis-Grenze | Fotos |
|---|---|---|---|
| **Cloudflare Workers AI** (empfohlen, Schlüssel da) | ja, kein Training, keine Speicherung über die Anfrage hinaus; Auftragsverarbeitung im Cloudflare-Vertrag (DPA) | 10.000 Neuronen am Tag für alle zusammen: geschätzt 250 bis 600 Fotos oder rund 30 Studienfragen; mehr nur mit Workers Paid (ab 5 Dollar im Monat) | ja (Gemma 4, Mistral Small 3.1) |
| Groq (Schlüssel da) | ja, kein Training ohne Erlaubnis, nur Speicherung zum Betrieb; DPA eingeschlossen; Konto ab 18 | je Modell 8.000 Tokens je Minute, Tagesgrenze im Groq-Konto | nur Qwen 3.8 27B |
| Mistral | Gratis-Zugang trainiert mit den Daten, solange man nicht abschaltet; neues Konto nötig | nicht geprüft | ja |
| Gemini bezahlt | ja, kein Training; App dann ab 18 | keine feste | ja |

Gemini bezahlt (3.5 Flash-Lite, 0,30 Dollar je Million Eingabe, 2,50 je Million Ausgabe): etwa 0,2 Cent je Foto, 0,4 Cent je Studienfrage. Bei 3 Fotos am Tag rund 15 bis 20 Cent je Nutzer und Monat.

Quellen: [Groq-Vertrag](https://console.groq.com/docs/legal/services-agreement), [Groq Bilder](https://console.groq.com/docs/vision), [Groq Grenzen](https://console.groq.com/docs/rate-limits), [Cloudflare Daten](https://developers.cloudflare.com/workers-ai/platform/data-usage/), [Cloudflare Preise](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Cloudflare DPA](https://www.cloudflare.com/cloudflare-customer-dpa/), [Mistral Training](https://help.mistral.ai/en/articles/347617-do-you-use-my-user-data-to-train-your-artificial-intelligence-models), [Gemini Preise](https://ai.google.dev/gemini-api/docs/pricing).

## 4. Firestore-Regeln (veröffentlicht am 24.12.2026)
`firestore.rules` ist seit dem 24.12.2026, 12:19 Uhr, in fabians-kraftbuch veröffentlicht, Text gleich wie im Repo (Prüfsumme verglichen). „Konto löschen“ ist seit 3.166.0 an (`kontoLoeschen` in `src/anbieter.json`). Offen: einmal mit einem Testkonto löschen und in der Konsole nachsehen, dass nichts übrig ist.

Wer noch eine App-Version vor 3.147 offen hat, kann danach erst nach dem Update neue Freunde hinzufügen.

Was die Regeln ändern: Freund wird man nur noch mit dem Code aus dem Einladungslink, Blockierte kommen nicht zurück, und beim Löschen verschwindet auch der Umzugsvermerk. Vorher konnte sich jeder, der die Kennung kannte, einseitig als Freund eintragen (am Firebase-Nachbau bestätigt). Bestehende Freundschaften bleiben. Prüfen: `tests/regeln_test.mjs` (Firestore-Emulator, Anleitung oben in der Datei).

## 5. Angaben für die Stores (Entwurf)
- **Name (bis 30):** Kraftbuch: Trainingstagebuch (28 Zeichen). Vorher prüfen, ob der Name frei ist.
- **Untertitel, nur Apple (bis 30):** Krafttraining, Plan, Studien (28)
- **Kurzbeschreibung, nur Google (bis 80):** Sätze eintragen, Plan erstellen, Fortschritt sehen. Ohne Werbung. (65)
- **Werbetext, nur Apple (bis 170):** Trag deine Sätze ein, und das Kraftbuch schlägt dir das nächste Gewicht vor. Plan nach deinen Tagen, 700 Übungen erklärt und Studien in einfachen Worten. (153)
- **Schlüsselwörter, nur Apple (bis 100, Komma ohne Leerzeichen):** `gym,fitness,muskelaufbau,workout,hantel,sätze,wiederholungen,trainingsplan,tracker,bankdrücken` (94)
- **Kategorie:** Gesundheit und Fitness. **Preis:** kostenlos. **Sprachen:** Deutsch, Englisch.
- **Datenschutz:** https://fabians-kraftbuch.netlify.app/datenschutz.html
- **Konto löschen (Google):** https://fabians-kraftbuch.netlify.app/konto-loeschen.html
- **Hilfe (Apple, Pflicht):** https://fabians-kraftbuch.netlify.app/regeln.html (nennt den Kontakt)
- **Copyright:** 2026 und der volle Name.

**Beschreibung (beide, bis 4000):**

> Das Kraftbuch ist dein Trainingstagebuch fürs Krafttraining. Du trägst Gewicht und Wiederholungen ein, den Rest rechnet die App.
>
> TRAINIEREN
> • Sätze mit einem Tipp abhaken, das letzte Mal steht daneben
> • Vorschlag für das nächste Gewicht, passend dazu, wie viele Wiederholungen noch gegangen wären
> • Pausenuhr, Aufwärmsätze und Scheibenrechner
> • Supersätze, Dropsätze, Pyramiden und leichte Wochen
> • Auf Wunsch auch Läufe eintragen: Strecke, Zeit, Puls
>
> PLANEN
> • Trainingsplan nach deinen Trainingstagen und deiner Zeit, auch nur mit Kurzhanteln
> • Über 700 Übungen mit Anleitung und Tipps, fast alle mit Bildern
> • Eigene Übungen und Vorlagen, als Link an andere verschicken
> • Wechsel von Strong oder Hevy: dein Verlauf kommt mit
>
> FORTSCHRITT
> • Nach jedem Training: letztes Mal und heute im Vergleich
> • Rekorde, Kurven und Sätze je Muskel und Woche auf der Muskelkarte
> • Dein Jahresrückblick
> • Körpergewicht, Körpermaße und Fortschrittsfotos. Die Fotos bleiben auf deinem Gerät, außer du postest selbst eines
>
> VERSTEHEN
> • Große Studien zu Kraft und Muskelaufbau, einfach erklärt und mit Quelle
>
> MIT FREUNDEN
> • Trainings und Fotos teilen und kommentieren, nur mit Leuten, die du einlädst
>
> Ohne Werbung, ohne Tracking, auch ohne Konto und ohne Netz nutzbar. Mit Anmeldung sind deine Daten gesichert und auf allen Geräten gleich.
>
> Das Kraftbuch ersetzt keinen ärztlichen Rat. Bei Schmerzen oder Erkrankungen sprich vor dem Training mit einem Arzt.

Fällt das Essensfoto nicht weg, unter FORTSCHRITT ergänzen: „Mahlzeiten mit Kalorien und Eiweiß, auf Wunsch per Foto geschätzt“.

### Englisch
- **Name:** Kraftbuch: Workout Log
- **Subtitle (Apple):** Strength, plans, research
- **Short description (Google):** Log your sets, build a plan, see your progress. No ads.
- **Promotional text (Apple):** Log your sets and Kraftbuch suggests your next weight. A plan that fits your week, 700+ exercises explained and research in plain words.
- **Keywords (Apple):** `gym,fitness,muscle,workout,weightlifting,barbell,sets,reps,planner,tracker,bench press`

**Description:**

> Kraftbuch is your strength training log. You enter weight and reps, the app does the rest.
>
> TRAIN
> • Tick off sets with one tap, last time is right next to it
> • A suggestion for your next weight, based on how many reps you had left
> • Rest timer, warm-up sets and plate calculator
> • Supersets, drop sets, pyramids and deload weeks
> • Runs too, if you like: distance, time, heart rate
>
> PLAN
> • A training plan that fits your days and your time, dumbbells only if you want
> • 700+ exercises with instructions and tips, nearly all with pictures
> • Your own exercises and templates, shared as a link
> • Coming from Strong or Hevy: your history comes with you
>
> PROGRESS
> • After every workout: last time and today side by side
> • Records, charts and weekly sets per muscle on the muscle map
> • Your year in review
> • Body weight, measurements and progress photos. Photos stay on your device unless you post one yourself
>
> UNDERSTAND
> • Major studies on strength and muscle growth, explained simply, with source
>
> WITH FRIENDS
> • Share and comment on workouts and photos, only with people you invite
>
> No ads, no tracking, works without an account and offline. Sign in to back up your data and keep your devices in sync.
>
> Kraftbuch does not replace medical advice. If you have pain or a medical condition, talk to a doctor before training.

If the food photo stays, add under PROGRESS: “Meals with calories and protein, estimated from a photo if you like”.

### Datenangaben Apple („App-Datenschutz“)
Kein Tracking. Alles Folgende ist mit der Person verknüpft und dient nur der App-Funktion:
- Kontaktdaten: Name, E-Mail-Adresse
- Gesundheit und Fitness: Gesundheit (Gewicht, Maße, Schlaf, Puls, nur wenn eingetragen), Fitness (Trainings)
- Nutzerinhalte: Fotos (Beiträge, Mahlzeiten), andere Inhalte (Beiträge, Kommentare, Notizen, KI-Fragen)
- Kennungen: Nutzerkennung

### Datenangaben Google („Datensicherheit“)
- Erhoben: Name, E-Mail-Adresse, Nutzerkennung, Gesundheitsdaten, Fitnessdaten, Fotos, andere Nutzerinhalte. Zweck: App-Funktionen und Kontoverwaltung. Freiwillig, weil die App ohne Konto läuft.
- Weitergabe: nein. Firebase, Netlify und die KI-Anbieter arbeiten im Auftrag; vor dem Ausfüllen die Bedingungen von Groq und Cloudflare noch einmal darauf ansehen.
- Übertragung verschlüsselt: ja. Löschen möglich: ja, mit der Adresse oben.
- **Erklärung zu Gesundheits-Apps (Pflicht für alle):** „Activity and Fitness“ und „Nutrition and Weight Management“. Kein Medizinprodukt.
- Werbung: nein. Zielgruppe: ab 16 (ab 18, falls Gemini wieder an ist).

### Altersfreigabe
Im Fragebogen angeben: Nutzer können Inhalte teilen (Feed, Kommentare), keine freie Unterhaltung mit Fremden, keine Werbung, KI-Antworten vorhanden, Gesundheits- und Fitnessthemen ja. Sonst überall nein. Die App selbst nennt 16 Jahre; mit Gemini muss es 18 sein (dann auch auf der Datenschutzseite ändern).

### Hinweise für die Prüfer (englisch, ins Feld „Review Notes“)
> Kraftbuch is a strength training log. Training, plans, exercises and statistics work without an account. Sign-in is only needed for backup, the friends feed and the AI features.
> Demo account: [E-Mail und Passwort eines eigens angelegten Testkontos, das mit einem zweiten Testkonto befreundet ist]
> User content: friends join only through a personal invite link. Report or block: three dots on a post, long press on a comment, or the person's profile. Reports reach us by e-mail and are handled within 24 hours. A word filter checks posts and comments.
> AI: the app asks for permission before anything is sent and names the providers. It can be turned off in Settings.
> Account deletion: Profile > Settings > Privacy and rules > Delete account.
> Health: training advice links to published meta-analyses. The app gives no medical advice.

Google-Testkonten scheitern bei Prüfern oft an der Zwei-Schritt-Abfrage. Sicherer ist ein Testkonto über E-Mail und Passwort in Firebase (Änderung an der Anmeldung, braucht Fabians Ja).

## 6. Bilder
`python3 bauen.py && node werkzeug/store_bilder.js` macht in gut einer Minute je 8 Bilder mit Überschrift in allen Größen nach `store-bilder/de` und `store-bilder/en`, dazu Titelbild und Symbol für Google. Name, Trainings und Gewichte darin sind erfunden. Videos sind ausgeblendet, es bleiben die Übungsbilder. Vor dem Hochladen ansehen (Stand 3.253).
- Apple: iPhone 1206×2622 (Pflicht) und 1320×2868, iPad 2064×2752 (nur wenn die App auch fürs iPad angeboten wird), ohne Transparenz, bis 10 je Größe. Ab April 2027 kommt für neue Bauwerkzeuge (iOS 27.1) das iPhone Duo dazu.
- Google: 1080×2160, mindestens 2, besser 4 bis 8. Dazu Symbol 512×512 und ein Titelbild 1024×500 (macht das Skript).
- Symbol 1024×1024 ohne Transparenz: `symbol.png` ist fertig.

Quellen: [Apple Bildgrößen](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [Google Bilder](https://support.google.com/googleplay/android-developer/answer/9866151), [Apple aktuelle Vorgaben](https://developer.apple.com/news/upcoming-requirements/), [Google Ziel-Version](https://support.google.com/googleplay/android-developer/answer/11926878).

## 7. Am Tag der Veröffentlichung
0. **Zuerst die 10 älteren KI-Videos aus `media/` nehmen** (nicht latziehen.mp4 und trizeps-kabel.mp4) (Abschnitt 3) und Gemini klären.
1. **Konten:** Apple Developer Program und Google Play Console anlegen (Ausweis nötig). In der EU muss man angeben, ob man Händler ist; als Händler werden Anschrift, Telefon und Mail öffentlich. Kostenlose Hobby-App ohne Einnahmen spricht für „kein Händler“, sobald Geld verdient wird für „Händler“.
2. **App-Hülle mit Capacitor** (die Web-Dateien liegen in der App). Anpassen:
   - `location.origin` ist dort nicht die Webseite: feste Adresse für `KI_URL` (`src/37-plan.js`), `MAIL_URL` (`src/42-willkommen.js`), Melden (`src/32-schutz.js`) und Einladungslink (`src/38-freunde.js`); die Netlify-Funktionen müssen die App als Absender zulassen.
   - Offline-Hilfe und `updatePruefen` (`src/40-start.js`) in der Hülle abschalten, Neues kommt über den Store.
   - Google-Anmeldung über das native Zusatzmodul `@capacitor-firebase/authentication`, das Fenster im Web-Teil sperrt Google. Dazu „Mit Apple anmelden“; beim Konto löschen muss auch der Apple-Zugang widerrufen werden.
   - Links aus der Einladung in der App öffnen (Universal Links und App Links).
3. **Damit Apple sie nicht als Webseite ablehnt (4.2):** mindestens Mitteilung zum Pausenende bei gesperrtem Bildschirm, Vibration, Teilen-Menü und Apple Health direkt statt über Kurzbefehle.
4. **Bauen:** Apple mit Xcode 26 oder neuer (iOS-26-SDK, braucht einen Mac oder einen Mac-Dienst), dazu die Datei `PrivacyInfo.xcprivacy`. Google mit Ziel Android 16 (API 36).
5. **Testen:** Apple über TestFlight. Google verlangt bei neuen privaten Konten 12 Tester, die 14 Tage am Stück dabei sind. Deshalb zwei bis drei Wochen vorher anfangen.
6. **Einreichen** mit den Angaben aus Abschnitt 5.

## 8. Meldungen bearbeiten
Jede Meldung kommt als Mail mit Grund, Inhalt und Fundort. Innerhalb von 24 Stunden ansehen, in der Firebase-Konsole den Fundort öffnen, bei einem Verstoß das Dokument löschen und in schweren Fällen unter Authentication das Konto deaktivieren.
