# App Store und Google Play: alles für den Tag der Veröffentlichung

Stand 28.12.2026, App-Version 3.251.0. Reihenfolge: erst Apple, dann Google. Nichts ist eingereicht oder gekauft. Das ist eine Arbeitshilfe, keine Rechtsberatung.

## 1. Was noch von Fabian kommt
| Was | Wozu | Wohin |
|---|---|---|
| Klären, ob ein Impressum mit Anschrift nötig ist | Name und Mailadresse stehen seit 3.170 auf der Datenschutzseite | `src/anbieter.json` |
| Gemini bezahlen oder in der Store-App ohne Gemini | Kostenloses Gemini ist für Nutzer in der EU nicht erlaubt | Abschnitt 3 |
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
| Anmelden mit Apple (Apple 4.8, weil es Google-Anmeldung gibt) | gebaut, wird mit dem Apple-Konto eingeschaltet | Abschnitt 7 |
| Mehr als eine verpackte Webseite (Apple 4.2) | Mitteilung am Pausenende, Vibration, Teilen-Menü fertig; Gesundheitsdaten auf Android fertig (Health Connect), auf dem iPhone fehlen sie | `huelle/`, Abschnitt 7 |
| Kein nachgeladener Programmcode (Apple 2.5.2) | erfüllt, Selbst-Update ist in der Hülle aus | `updatePruefen` |

## 3. Zwei Funde
**KI-Videos.** Die RepDB-Lizenz erlaubt die Bilder auch in verkauften Apps, verbietet aber, sie als Vorlage für KI-Bilder oder KI-Videos zu nehmen und das Ergebnis in Apps zu zeigen. Die 10 Dateien in `media/` (bankdruecken, butterfly, kh-schraeg, klimmzuege, kniebeugen, kreuzheben, pause-squat, paused-bench-press, schulterdruecken, seitheben) sind laut Versionsverlauf aus Start- und Endbild mit Gemini entstanden. **Fabian hat am 24.12. entschieden: Sie bleiben vorerst und kommen vor dem Einreichen heraus.** Dann zeigt die App Start- und Endbild wie bei den anderen rund 700 Übungen (Dateien in `media/` löschen, bauen, testen). **Ausnahme: `latziehen.mp4`, `trizeps-kabel.mp4` (24.12.), `lh-rudern.mp4`, `facepull.mp4`, `kh-curls.mp4`, `rdl.mp4`, `beinpresse.mp4` (25.12.) und `beinbeuger.mp4` (26.12.) sind nur aus Text entstanden, ohne Bild-Vorlage, und dürfen bleiben.** Bei denen ab dem 25.12. stützt sich das auf den Ablauf in Gemini, im Repo ist es nicht nachweisbar. Liste und Ablauf für weitere: doku/uebungsvideos.md.

**Kostenloses Gemini.** Googles Bedingungen (https://ai.google.dev/gemini-api/terms, gültig ab 23.03.2026) verlangen für Apps mit Nutzern in EU, Schweiz und Großbritannien den bezahlten Zugang; außerdem darf sich die App damit nicht an Menschen unter 18 richten. Betroffen: Essensfoto immer, Studienfragen und Plan-Rückmeldung nur als Ersatz hinter Groq und Cloudflare. Wege: bezahlter Schlüssel, oder Essensfoto in der Store-App weglassen und Gemini aus der Reihenfolge in `ki/kern.mjs` nehmen.

## 4. Firestore-Regeln (veröffentlicht am 24.12.2026)
`firestore.rules` ist seit dem 24.12.2026, 12:19 Uhr, in fabians-kraftbuch veröffentlicht, Text gleich wie im Repo (Prüfsumme verglichen). „Konto löschen“ ist seit 3.166.0 an (`kontoLoeschen` in `src/anbieter.json`). Offen: einmal mit einem Testkonto löschen und in der Konsole nachsehen, dass nichts übrig ist.

Wer noch eine App-Version vor 3.147 offen hat, kann danach erst nach dem Update neue Freunde hinzufügen.

Was die Regeln ändern: Freund wird man nur noch mit dem Code aus dem Einladungslink, Blockierte kommen nicht zurück, und beim Löschen verschwindet auch der Umzugsvermerk. Vorher konnte sich jeder, der die Kennung kannte, einseitig als Freund eintragen (am Firebase-Nachbau bestätigt). Bestehende Freundschaften bleiben. Prüfen: `tests/regeln_test.mjs` (Firestore-Emulator, Anleitung oben in der Datei).

## 5. Angaben für die Stores (Entwurf)
- **Name (bis 30):** Kraftbuch: Trainingstagebuch (28 Zeichen). Vorher prüfen, ob der Name frei ist.
- **Untertitel, nur Apple (bis 30):** Krafttraining, Plan, Studien (28)
- **Kurzbeschreibung, nur Google (bis 80):** Sätze eintragen, Plan erstellen, Fortschritt sehen. Ohne Werbung. (65)
- **Werbetext, nur Apple (bis 170):** Trag deine Sätze ein, und das Kraftbuch schlägt dir das nächste Gewicht vor. Plan nach deinen Tagen, 700 Übungen mit Bildern und Studien, einfach erklärt. (154)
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
>
> PLANEN
> • Trainingsplan nach deinen Trainingstagen und deiner Zeit, auch nur mit Kurzhanteln
> • Über 700 Übungen mit Bildern, Anleitung und Tipps
> • Eigene Übungen und Vorlagen, als Link an andere verschicken
> • Wechsel von Strong oder Hevy: dein Verlauf kommt mit
>
> FORTSCHRITT
> • Nach jedem Training: letztes Mal und heute im Vergleich
> • Rekorde, Kurven und Sätze je Muskel und Woche
> • Körpergewicht, Körpermaße und Fortschrittsfotos, die Fotos bleiben auf deinem Gerät
>
> VERSTEHEN
> • Große Studien zu Kraft und Muskelaufbau, einfach erklärt und mit Quelle
>
> MIT FREUNDEN
> • Trainings teilen und kommentieren, nur mit Leuten, die du einlädst
>
> Ohne Werbung, ohne Tracking, auch ohne Konto und ohne Netz nutzbar. Mit Anmeldung sind deine Daten gesichert und auf allen Geräten gleich.
>
> Das Kraftbuch ersetzt keinen ärztlichen Rat. Bei Schmerzen oder Erkrankungen sprich vor dem Training mit einem Arzt.

Fällt das Essensfoto nicht weg, unter FORTSCHRITT ergänzen: „Mahlzeiten mit Kalorien und Eiweiß, auf Wunsch per Foto geschätzt“.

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
- **Erklärung zu Gesundheits-Apps (Pflicht für alle):** „Activity and Fitness“ und „Nutrition and Weight Management“. Kein Medizinprodukt. Fragt dabei auch nach Health Connect, Texte dafür direkt hier drunter.
- Werbung: nein. Zielgruppe: ab 18, solange Gemini benutzt wird, sonst ab 16.

### Health Connect: Erklärung in der Play Console
Unter „App-Inhalte“, „Gesundheits-Apps“. Google will je Recht einen Zweck, der der Person nützt, und nur die Rechte, die die App wirklich benutzt. Das Kraftbuch benutzt genau zwei. Kommt später ein Recht dazu, muss die Erklärung vorher neu eingereicht werden. Ohne Erklärung zeigt Health Connect den Leuten eine Fehlermeldung.

**`READ_WEIGHT` (Gewicht lesen)**
> Kraftbuch is a strength training log. Users who weigh themselves with a connected scale can choose to import their body weight, so they do not have to type it in. The app shows the weight trend and relates strength to body weight (e.g. bench press at 1.0 × body weight). The import is off by default, is explained in the app before the system permission is requested, and can be turned off at any time. Data is only read while the app is open.

**`WRITE_EXERCISE` (Trainings schreiben)**
> Users can choose to add their finished strength workouts to Health Connect, so that their training also appears in their other health apps. Kraftbuch writes the workout name, start and end time, after the user has finished the workout. It does not read exercise data. The option is off by default and can be turned off at any time.

**Umgang mit den Daten, falls gefragt**
> Weight from Health Connect is stored on the device and, only if the user signs in, in the user's own account (Google Firebase, encrypted in transit) for backup and sync. It is never used for advertising, never sold, never shared with friends in the app and never sent to the AI features. Users can delete single entries in the app or their whole account.

- **Datenschutzadresse:** dieselbe wie im Store-Eintrag. In Health Connect führt der Link „Datenschutz“ zur gleichen Seite in der App (`DatenschutzActivity`). Die Texte dazu (deutsch und englisch, Abschnitt „Health Connect“) sind auf dem Zweig fertig und müssen spätestens mit der App auf der Webseite stehen.
- **Store-Beschreibung:** Google verlangt den Satz, dass die App kein Medizinprodukt ist: „Kraftbuch ist kein Medizinprodukt und stellt keine Diagnosen. Frag bei Beschwerden eine Ärztin oder einen Arzt.“ / „Kraftbuch is not a medical device and does not diagnose, treat, cure or prevent any medical condition. For medical advice, please consult a healthcare professional.“
- **Datensicherheit:** Gewicht und Trainings sind oben schon als Gesundheits- und Fitnessdaten angegeben, daran ändert sich nichts.

Quellen: [Veröffentlichen mit Health Connect](https://developer.android.com/health-and-fitness/health-connect/publish), [Regeln für Health-Connect-Rechte](https://support.google.com/googleplay/android-developer/answer/16558241), [Gesundheits-Apps](https://support.google.com/googleplay/android-developer/answer/16679511).

### Altersfreigabe
Im Fragebogen angeben: Nutzer können Inhalte teilen (Feed, Kommentare), keine freie Unterhaltung mit Fremden, keine Werbung, KI-Antworten vorhanden, Gesundheits- und Fitnessthemen ja. Sonst überall nein. Die App selbst nennt 16 Jahre; mit Gemini muss es 18 sein (dann auch auf der Datenschutzseite ändern).

### Hinweise für die Prüfer (englisch, ins Feld „Review Notes“)
> Kraftbuch is a strength training log. Training, plans, exercises and statistics work without an account. Sign-in is only needed for backup, the friends feed and the AI features.
> Demo account: [E-Mail und Passwort eines eigens angelegten Testkontos, das mit einem zweiten Testkonto befreundet ist]
> User content: friends join only through a personal invite link. Report or block: three dots on a post, long press on a comment, or the person's profile. Reports reach us by e-mail and are handled within 24 hours. A word filter checks posts and comments.
> AI: the app asks for permission before anything is sent and names the providers. It can be turned off in Settings.
> Account deletion: Profile > Settings > Datenschutz und Regeln > Konto löschen.
> Health: training advice links to published meta-analyses. The app gives no medical advice.

Google-Testkonten scheitern bei Prüfern oft an der Zwei-Schritt-Abfrage. Sicherer ist ein Testkonto über E-Mail und Passwort in Firebase (Änderung an der Anmeldung, braucht Fabians Ja).

## 6. Bilder
`python3 bauen.py && node werkzeug/store_bilder.js` macht in rund 10 Sekunden je 7 Bilder in allen Größen nach `store-bilder/`. Vor dem Hochladen ansehen: Die Gewichte stammen aus dem Strong-Export in den Testdaten.
- Apple: iPhone 1206×2622 (Pflicht) und 1320×2868, iPad 2064×2752 (nur wenn die App auch fürs iPad angeboten wird), ohne Transparenz, bis 10 je Größe. Ab April 2027 kommt für neue Bauwerkzeuge (iOS 27.1) das iPhone Duo dazu.
- Google: 1080×2160, mindestens 2, besser 4 bis 8. Dazu Symbol 512×512 und das Titelbild 1024×500 (`store-bilder/google-titelbild.png`, macht dasselbe Skript).
- Symbol 1024×1024 ohne Transparenz: `symbol.png` ist fertig.

Quellen: [Apple Bildgrößen](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [Google Bilder](https://support.google.com/googleplay/android-developer/answer/9866151), [Apple aktuelle Vorgaben](https://developer.apple.com/news/upcoming-requirements/), [Google Ziel-Version](https://support.google.com/googleplay/android-developer/answer/11926878).

## 7. App-Hülle: Stand und restliche Schritte
**Stand 28.12.2026:** Die Hülle liegt im Ordner `huelle/` (Capacitor 9, Anleitung in [huelle/LIESMICH.md](../huelle/LIESMICH.md)), auf dem Zweig `claude/project-thread-pd430k`, noch nicht auf main. Android-Testversion und unsignierte Store-Datei (20 MB) sind in der Cloud gebaut (Testversion zuletzt 3.251.0, Store-Datei 3.204.0). Die Pausen-Mitteilung ist im Android-Emulator geprüft: Sie kommt bei ausgeschaltetem Bildschirm, 0,9 Sekunden nach dem Pausenende (`PauseMitteilungTest`). Die laufende Pausenuhr ist nur mit nachgebautem Android geprüft (`PausenuhrTest`), wie sie auf dem Sperrbildschirm aussieht, hat noch niemand gesehen; der Emulator stürzte in der Cloud vorher ab. Die Oberfläche ist nur im Browser mit nachgebautem Handy geprüft, noch nicht auf einem echten Gerät. Das iPhone-Projekt ist angelegt, aber noch nie gebaut, dafür braucht es einen Mac.

| Was eine Web-App nicht kann | In der Hülle |
|---|---|
| Pausenende bei gesperrtem Handy | Mitteilung mit Ton, vom Betriebssystem geplant, nennt den nächsten Satz, auch im Supersatz. Vor einem Dropsatz kommt keine. Schalter unter Einstellungen › Training |
| Pause auf dem Sperrbildschirm | Android: stille Mitteilung mit herunterzählender Uhr und nächstem Satz, ab Android 16 als Live-Update. Verschwindet beim Ende, bei „Weiter“ und mit dem Training. iPhone fehlt noch |
| Gesundheitsdaten | Android: Health Connect, zwei freiwillige Schalter unter Einstellungen (Gewicht lesen, fertige Trainings eintragen). iPhone: weiter über Kurzbefehle |
| Start ohne Netz | alles liegt in der App, auch Bilder, Videos und Firebase. Kein Service Worker, damit kommt er der App-Version nie in die Quere |
| Zurück | Android-Geste und -Taste: Dialog zu, Seite zurück, Startseite, Hintergrund. iPhone: Wischen vom Rand |
| Ränder, Statusleiste | bis an den Rand, Schrift der Statusleiste passend zu Hell und Dunkel |
| Teilen und Dateien | Teilen-Menü des Handys für Links, Bilder, Sicherung, Tabelle. Beim Laden sind auf Android alle Dateien wählbar, sonst wären manche aus Mail oder Messenger grau |
| Trainingszeiten im Kalender | Android: öffnet die Kalender-App mit einem ausgefüllten wöchentlichen Termin, ohne Erlaubnis. Erinnerung stellt man dort ein. iPhone: Kalenderdatei über das Teilen-Menü; ob iOS dort den Kalender anbietet, muss am Mac oder iPhone geprüft werden |
| Hinweise zu Safari, Chrome und Home-Bildschirm | erscheinen in der App nicht |
| Links aus Einladungen | öffnen die App, sobald die zwei Dateien unten auf der Webseite liegen |
| Trainings sicher auf dem Gerät | zweite Kopie als Datei, falls iOS den Browser-Speicher leert oder der Stand beschädigt ist. Eine gute Kopie wird nie mit einem beschädigten Stand überschrieben |
| Problem melden | öffnet das Mailprogramm des Handys, im Text steht „Store-App“. Ohne Mailprogramm geht „Text kopieren“ |
| Selbst-Update (Apple 2.5.2) | abgeschaltet, Neues kommt nur mit einer neuen App-Version. Sie lässt sich über die alte installieren; im Nachbau blieben von 3.204, 3.217 und 3.226 alle Trainings, Einstellungen und eine laufende Pause erhalten |
| KI-Videos | nur die acht storetauglichen (Beinpresse, Beinbeuger, Latziehen, Trizepsdrücken am Kabel, Langhantelrudern, Face Pulls, Kurzhantelcurls, Rumänisches Kreuzheben); die 10 älteren zeigt nur die Webseite |

### Kann Claude (ohne Kosten, der Reihe nach)
1. **Auf dem Handy ausprobieren lassen:** Testversion auf ein Android-Handy laden (Datei `app-debug.apk`).
2. **Pausenuhr auf dem iPhone-Sperrbildschirm** als Live-Aktivität (Swift). Nicht vorbereitet, weil sie sich ohne Mac nicht einmal bauen lässt. Android ist seit dem 25.12. fertig.
3. **Apple Health direkt** statt über Kurzbefehle (hilft gegen „nur eine verpackte Webseite“, Apple 4.2). Braucht den Mac zum Bauen. Health Connect für Android ist seit dem 25.12. fertig. Offen dort: Löscht jemand im Kraftbuch ein Training, bleibt es in Health Connect stehen. Google empfiehlt, es mitzulöschen; das braucht Fabians Ja, weil es Daten löscht.
4. ✅ **Willkommensmail** (28.12.): Die Store-App bekommt einen eigenen Text (deutsch und englisch) ohne „auf den Home-Bildschirm“ (`src/42-willkommen.js` schickt `app` und `sprache`, Text in `mail/texte.mjs`). Ältere Testversionen bekommen noch den Webtext.
5. **Datenschutzseite ergänzen,** bevor die iPhone-App erscheint: iOS sichert die Kopie der Trainings in iCloud, wenn die Person das eingeschaltet hat. Der Teil für Android (Sicherung, Health Connect) ist auf dem Zweig fertig.
6. **iPhone ohne Mac bauen:** Ein Testbau ohne Unterschrift ginge über GitHub (Mac-Rechner). Die Minuten zählen dort zehnfach, deshalb erst nach Rückfrage.

### Braucht Fabian
1. **Anmeldung fürs iPhone einrichten** (Schritte unten, braucht das Apple-Konto). Für Android ist das seit 28.12. erledigt.
2. **Kennung `de.kraftbuch.app` und Name „Kraftbuch“** gut finden. Nach der ersten Veröffentlichung lässt sich die Kennung nie mehr ändern.
3. **Entwicklerkonten:** Apple Developer Program (99 $ im Jahr) und Google Play Console (25 $ einmalig), beide mit Ausweis. In der EU muss man angeben, ob man Händler ist; als Händler werden Anschrift, Telefon und Mail öffentlich. Kostenlose Hobby-App ohne Einnahmen spricht für „kein Händler“, sobald Geld verdient wird für „Händler“.
4. **Impressum mit Anschrift** klären (Abschnitt 1) und die Entscheidung zu **Gemini** (Abschnitt 3).
5. **Mac mit Xcode 27** oder ein Mac-Dienst für den iPhone-Bau.
6. **Schlüssel für Google** einmal erzeugen und sicher aufheben (`keytool`, nie ins Repo). Google verwaltet den eigentlichen App-Schlüssel, der eigene dient zum Hochladen.
7. **12 Tester für Google,** die 14 Tage am Stück dabei sind (Pflicht bei neuen privaten Konten). Zwei bis drei Wochen vorher anfangen.

### Anmeldung (Android seit 28.12. an, iPhone noch aus)
Android bietet Google an, das iPhone Apple und Google (Pflicht nach Apple 4.8). Dasselbe Google-Konto hat in der App dieselben Daten wie im Browser. Die Webseite ist unverändert. Eingeschaltet wird die Anmeldung von selbst, sobald beim Bauen die Firebase-Datei der jeweiligen App da ist. Geprüft ist sie mit echtem Firebase-Programm und nachgebautem Google-Server (`tests/huelle_test.js`, Teil „anmeldung“), noch nie mit einem echten Konto auf einem Handy.

**Einrichten für Android (erledigt am 28.12. für die Testversion; Schritt 2 für den Play Store fehlt noch):**
Die Datei liegt nicht im öffentlichen Repo, sondern in den Projektdateien unter `app-stores/google-services.json`, der Testschlüssel daneben als `testschluessel.keystore` (nach `~/.android/debug.keystore` kopieren). Vor dem Bauen dorthin kopieren, wo Schritt 3 es sagt. Die Testversion immer mit demselben Testschlüssel unterschreiben (SHA-1 beginnt mit EF:37:5C), sonst gehen Anmeldung und Update nicht.
1. Firebase-Konsole, Projekt `fabians-kraftbuch`, Projekteinstellungen, App hinzufügen, Android, Paketname `de.kraftbuch.app`.
2. SHA-1 des Schlüssels eintragen, mit dem die App unterschrieben ist (`./gradlew signingReport`). Später zusätzlich den SHA-1 der **App-Signatur** aus der Play Console, sonst klappt die Anmeldung nur in selbst gebauten Versionen.
3. `google-services.json` laden und nach `huelle/android/app/` legen. Danach `node bauen.mjs --sync` und neu bauen.

**Einrichten für das iPhone (braucht das Apple-Konto für 99 $ im Jahr):**
1. Apple Developer: Kennung `de.kraftbuch.app` anlegen, „Sign in with Apple“ einschalten. Dazu eine Services-ID und einen Schlüssel für „Sign in with Apple“ erzeugen.
2. Firebase, Authentication, Anmeldemethode: Apple einschalten, Services-ID, Team-ID, Schlüssel-ID und Schlüssel eintragen. Ohne diese Angaben kann Firebase den Apple-Zugang beim Konto löschen nicht widerrufen.
3. Firebase: iPhone-App mit derselben Kennung hinzufügen, `GoogleService-Info.plist` nach `huelle/ios/App/App/` legen, `node bauen.mjs --sync`. Den Eintrag im Xcode-Projekt und Googles Rücksprung-Adresse setzt das Skript.
4. Damit die Willkommensmail bei verborgener Mailadresse ankommt, die Absenderadresse bei Apple unter „Sign in with Apple for Email Communication“ eintragen.

**Gut zu wissen:**
- Wer sich nur mit Apple anmeldet, kommt damit im Browser und auf Android nicht an seine Daten. „Mit Apple anmelden“ auf der Webseite wäre ein eigener Schritt und braucht Fabians Ja.
- Wer seine Mailadresse bei Apple verbirgt, bekommt ein neues Konto ohne die alten Google-Daten.
- Vor dem Start die Seiten Datenschutz und Konto löschen (deutsch und englisch) um Apple ergänzen: In der iPhone-App kommen Name und Mailadresse, auf Wunsch eine verborgene, von Apple.

### Links in der App öffnen
Beide Dateien kommen in `bauen.py` unter `website/.well-known/`, sobald die Konten da sind. Ohne sie öffnet ein Link einfach den Browser.
- `assetlinks.json`: `[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"de.kraftbuch.app","sha256_cert_fingerprints":["<Fingerabdruck aus der Play Console, App-Signatur>"]}}]`
- `apple-app-site-association` (ohne Endung, als JSON ausliefern): `{"applinks":{"details":[{"appIDs":["<Team-ID>.de.kraftbuch.app"],"components":[{"/":"/","#":"freund-*"},{"/":"/einladung.html","#":"freund-*"},{"/":"/","#":"teilen=*"},{"/":"/teilen.html","#":"teilen=*"},{"/":"/","#":"health=*"}]}]}}`

### Am Tag der Veröffentlichung
1. Gemini klären. **Die 10 älteren KI-Videos aus `media/` nehmen** (nicht latziehen, trizeps-kabel, lh-rudern, facepull, kh-curls, rdl, beinpresse und beinbeuger, Abschnitt 3). In der App sind sie schon jetzt nicht enthalten.
2. Beide Store-Dateien bauen (`huelle/LIESMICH.md`). Vorgaben: Apple Xcode 26 oder neuer, Capacitor 9 braucht Xcode 27. Google Ziel Android 16 (API 36), unsere App zielt auf 37.
3. Apple über TestFlight testen, Google über den geschlossenen Test.
4. In der Play Console erklären: Wecker-Erlaubnis `SCHEDULE_EXACT_ALARM` („Ton am Ende der Satzpause, vom Nutzer gestartet“) und Gesundheits-Apps (Abschnitt 5).
5. Einreichen mit den Angaben aus Abschnitt 5. Den Prüfern den Satz mitgeben: „Rest timer rings on the lock screen via local notifications, workouts work offline, files and links use the system share sheet.“

## 8. Meldungen bearbeiten
Jede Meldung kommt als Mail mit Grund, Inhalt und Fundort. Innerhalb von 24 Stunden ansehen, in der Firebase-Konsole den Fundort öffnen, bei einem Verstoß das Dokument löschen und in schweren Fällen unter Authentication das Konto deaktivieren.
