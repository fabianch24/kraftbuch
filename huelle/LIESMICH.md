# App-Hülle für App Store und Google Play

Macht aus der fertigen Web-App (`website/`) eine Android- und eine iPhone-App. Technik: [Capacitor 9](https://capacitorjs.com/docs). Die Web-App liegt komplett in der App und startet ohne Netz. Was noch bis zum Einreichen fehlt, steht in [doku/app-stores.md](../doku/app-stores.md), Abschnitt 7.

## Warum Capacitor
- Die Web-App bleibt, wie sie ist. Eine Umschreibung (React Native, Flutter) hieße, rund 630 KB Programm doppelt zu pflegen.
- Eine reine Verpackung der Webseite (Trusted Web Activity) gibt es nur für Android, und sie könnte weder Mitteilungen planen noch die Kopie der Trainings ablegen. Apple lehnt sie ab (4.2).
- Zusatzmodule für Mitteilungen, Teilen, Dateien, Anmeldung und Gesundheitsdaten gibt es fertig und gepflegt.

## Was wo steht
| Datei | Zweck |
|---|---|
| `bruecke.js` | Verbindung zum Handy: stellt `window.KB_HUELLE` bereit und ersetzt Browser-Funktionen (Teilen, Zwischenablage, Vibration, Bildschirm anlassen, Speichern, Netlify-Funktionen) |
| `../src/47-huelle.js` | der Teil in der Web-App: Frage nach der Mitteilung, Einstellung, Zurück. Läuft nur, wenn es `KB_HUELLE` gibt |
| `android/…/Kalender.java` | öffnet die Kalender-App mit dem ausgefüllten Trainingstermin |
| `bauen.mjs` | macht `www/` aus `website/` (nur storetaugliche Übungsvideos aus der Liste `VIDEOS`, ohne Offline-Hilfe), erzeugt den Pausenton, setzt die iPhone-Version |
| `android/app/src/main/java/…/Pausenuhr.java` | laufende Pause als stille Mitteilung mit Uhr (nur Android). Ohne Vordergrunddienst: Uhr und Ende übernimmt das Betriebssystem |
| `ios/App/App/Pausenuhr.swift`, `ios/App/Pausenuhr/` | dieselbe Pausenuhr auf dem iPhone als Live-Aktivität (Sperrbildschirm und Dynamic Island, ab iOS 16.2): Steuerung in der App, Anzeige als eigene Erweiterung `de.kraftbuch.app.pausenuhr` |
| `android/app/src/main/kotlin/…/HealthConnect.kt` | Körpergewicht lesen, fertige Trainings schreiben (nur Android). Wann, entscheidet `../src/48-health-connect.js`. `DatenschutzActivity.kt` zeigt die Datenschutzseite, wenn Health Connect darauf verlinkt |
| `pruefung/` | Durchlauf im iPhone-Simulator (`simulator.sh`, `pruefung.js`, `finger/` sperrt und tippt), siehe „iPhone ohne Mac“ |
| `symbole.py` | Symbole und Startbilder aus `symbol.png`, nur bei neuem Logo |
| `android/`, `ios/` | die beiden Projekte. Von Hand angepasst: Manifest, `build.gradle`, `Info.plist`, `App.entitlements`, `PrivacyInfo.xcprivacy` |

## Bauen
Braucht Node 24 und für Android Java 21 und das Android-SDK (Plattform 37). Für das iPhone einen Mac mit Xcode 27.
```
python3 bauen.py                      # Hauptordner: Web-App
cd huelle && npm ci
node bauen.mjs --sync                 # www/ bauen und in beide Projekte übertragen
cd android && ./gradlew assembleDebug # Testversion: app/build/outputs/apk/debug/app-debug.apk
npx cap open ios                      # auf dem Mac: Xcode
```
Prüfen ohne Handy:
- `node tests/huelle_test.js`: Browser mit nachgebautem Handy, prüft alles aus `bruecke.js`, dazu Start ganz ohne Netz. Mit `ALT=<Ordner>:<Ordner>` (jeweils `assets/public` aus einer älteren APK) auch das Update von dieser Version.
- `StartTest` (ohne Handy und Emulator, 10 Sekunden): startet die App mit allen Zusatzmodulen. `cd android && ./gradlew :app:testDebugUnitTest`. Mit `google-services.json` muss die Anmeldung da sein, ohne fehlt nur sie.
- `PausenuhrTest` (läuft mit): Angaben der laufenden Uhr, verlängern, überspringen, wegwischen, Vorgaben für Live-Updates.
- `HealthConnectTest` (läuft mit): lesen und schreiben gegen Googles nachgebautes Health Connect, nichts doppelt, nur die zwei Rechte, Datenschutzseite verlinkt.
- `PausenuhrHandyTest` (Handy oder Emulator nötig, wie der nächste): verschwindet die Uhr bei 0 von selbst, auch bei ausgeschaltetem Bildschirm? Legt ein Bild vom Sperrbildschirm unter `/data/local/tmp/pausenuhr.png` ab.
- `ErinnerungTest` (Emulator): Mitteilung nach ausgelassenem Tag; Ablauf mit Uhr vorstellen und `adb reboot` steht oben in der Datei.
- `PauseMitteilungTest` (Android, Handy oder Emulator nötig): schaltet den Bildschirm aus und wartet auf die Mitteilung mit Ton. `./gradlew assembleDebug assembleDebugAndroidTest`, beide APKs mit `adb install -r -g` laden, dann `adb shell am instrument -w de.kraftbuch.app.test/androidx.test.runner.AndroidJUnitRunner`.

In der Claude-Cloud: Der Host `dl.google.com` muss erlaubt sein. Maven Central drosselt dort, deshalb in `~/.gradle/init.d/` Googles Spiegel `https://maven-central.storage-download.googleapis.com/maven2` eintragen (nur dort, nicht im Repo), für den `StartTest` denselben Spiegel als `robolectric.dependency.repo.url`. Der Emulator läuft nur ohne KVM (`ANDROID_I_WANT_MY_TCG=yes`, `-accel off`), braucht 10 Minuten zum Starten, stürzt oft ab und zeigt keine WebView an, auch keine leere Testseite. Für Bilder der App also ein echtes Handy nehmen.

Die Versionsnummer kommt immer aus `src/40-start.js`: 3.169.0 wird bei Android versionCode 3169000.

Für den Store unterschreiben: `KB_KEYSTORE` (Pfad), `KB_KEYSTORE_PASSWORT`, `KB_KEY_ALIAS`, `KB_KEY_PASSWORT` als Umgebungsvariablen setzen, dann `./gradlew bundleRelease`. **Schlüssel und Passwörter nie ins Repo.**

## iPhone ohne Mac
`.github/workflows/iphone.yml` baut die App auf einem Mac von GitHub für den Simulator (ohne Signatur, ohne Apple-Konto, veröffentlicht nichts) und spielt sie durch: Start, Training mit zwei Sätzen, App beenden und neu starten, Speicher leeren und aus der Kopie zurückholen, dann die Pausenuhr (Verlängern, Überspringen, Insel, Sperrbildschirm, Pausenende bei gesperrtem Handy und in einer anderen App, Trainingsende). Er läuft bei Änderungen an `huelle/` auf dem Zweig oder von Hand. Bilder und Protokolle hängen 7 Tage am Lauf („iphone-simulator“). Das Repo ist öffentlich, darum kostet der Standard-Rechner `xcode-27` nichts; privat würde der Lauf gar nicht starten.
- Zum ersten Mal durchgelaufen am 29.12.2026 (3.255.0, iPhone 17, iOS 27.2).
- Dauert etwa 25 Minuten, davon 10 bis 15, bis der frische Simulator ruhig ist ([runner-images 15608](https://github.com/actions/runner-images/issues/15608)).
- „The job was not acquired by Runner“: GitHub hatte keinen freien Rechner. Den Lauf neu starten.
- „Hinweis iOS hat die App im Hintergrund beendet“ (0x2182BAD2) ist kein Fehler im Ergebnis: Auf dem überlasteten Rechner bekommt die App im Hintergrund kaum Rechenzeit und gibt ihre Hintergrundzeit zu spät zurück (gemessen: 27 statt 15 Sekunden, sie hing dabei nicht). Die Uhr wird trotzdem weggeräumt. Auf einem echten iPhone nachsehen, ob das Kraftbuch nach einer Minute in einer anderen App noch offen ist.
- Tippen, Sperren und Entsperren übernimmt `pruefung/finger/` (ein XCUITest). Nur auf einem echten iPhone prüfbar: Ton und Vibration, ob iOS der App das Sperren meldet (der Simulator hat keinen Code, dort sagt es der Test selbst), Teilen-Menü, Wischen.

## Auf dem eigenen iPhone ausprobieren
`.github/workflows/iphone-geraet.yml` baut eine unsignierte `kraftbuch.ipa` (Artefakt „kraftbuch-ipa“, 7 Tage). Neu bauen: die Workflow-Datei auf dem Hüllen-Zweig ändern und pushen. Aufgespielt wird sie am Windows-PC mit Sideloadly und kostenloser Apple-ID: läuft 7 Tage, danach neu aufspielen (Daten bleiben, wenn man nicht löscht). App-Erweiterungen nicht entfernen, sonst fehlt die Pausenuhr. Ohne Konto-Anmeldung.

## Pausenuhr auf dem iPhone
Live-Aktivität ohne Push-Server. iOS hält die App im Hintergrund bald an, dann kann sie nichts mehr wegräumen. Darum zwei Wege:
- **Handy gesperrt:** Die App beendet die Aktivität sofort mit „am Pausenende entfernen“. Der Sperrbildschirm zählt weiter, iOS räumt sie bei 0 weg. Beim Entsperren mitten in der Pause legt die App sie neu an.
- **Andere App vorne:** Die Aktivität bleibt, sonst verschwände sie sofort aus der Dynamic Island. Bei 0 steht dort erst 0:00, nach ein bis zwei Minuten ein Haken („Pause vorbei“). Weg ist sie, sobald man das Kraftbuch öffnet. Pünktlicher geht es nur mit einem Push-Server.
- Beim ersten Mal fragt iOS auf dem Sperrbildschirm, ob Live-Aktivitäten erlaubt sind. Ohne Erlaubnis für Mitteilungen gibt es keine Uhr, wie auf Android.
- Zum Signieren braucht die Anzeige eine eigene Kennung im Apple-Konto: `de.kraftbuch.app.pausenuhr`.

## Erinnerung nach ausgelassenem Trainingstag
Schalter „Erinnern, wenn ein Tag ausfällt“ bei den Trainingszeiten (`ausfallListe` in `../src/47-huelle.js`), von selbst aus, je Gerät. Kein Server: Vorgemerkt sind höchstens drei Mitteilungen für die nächsten geplanten Tage, je um 10 Uhr am Morgen danach; beim Öffnen und Verlassen der App wird neu gerechnet, ein Training streicht die passende. Die Erlaubnis für Mitteilungen wird erst beim Einschalten gefragt. Wann geplant und gestrichen wird, prüft `node tests/huelle_test.js ausfall` im nachgebauten Handy. Die Android-Seite prüft `ErinnerungTest` (am 30.12.2026 im Emulator mit Android 35 bestanden: kommt an, gestrichene bleibt aus, nach Neustart wieder vorgemerkt und angekommen). Die ganze App lässt sich dort nicht durchtippen (WebView stürzt ab, mit der älteren Testversion 3.251.0 genauso: liegt an der Umgebung ohne KVM, nicht an der App), das Zusammenspiel auf einem echten Handy ist noch ungeprüft. Der iPhone-Lauf besteht mit diesem Stand, spielt die Erinnerung aber nicht durch.

## Anmeldung einrichten
Ohne Firebase-Datei läuft die App ohne Konto. Mit `android/app/google-services.json` schaltet `bauen.mjs` Google auf Android ein, mit `ios/App/App/GoogleService-Info.plist` Apple und Google auf dem iPhone. Woher die Dateien kommen: [doku/app-stores.md](../doku/app-stores.md), „Anmeldung“. In den zwei Dateien stehen nur öffentliche Kennungen wie in `cloud.json`. Den Apple-Schlüssel (.p8) nur in Firebase eintragen, nie ins Repo.

Das Handy liefert nur den Nachweis, angemeldet wird im Web-Teil (`skipNativeAuth`). Deshalb bleiben Abgleich, Freunde und Konto löschen derselbe Code wie im Browser (`src/47-huelle.js`).

## Regeln
- Nie ändern, sobald die App im Store ist: Kennung `de.kraftbuch.app` und die Adressen in der App (`https://localhost`, `capacitor://localhost`). Der Speicher hängt daran, sonst sind die Trainings weg.
- Die Web-App nie direkt `location.origin` für Server oder geteilte Links benutzen lassen, sondern `SERVER` und `WEB_LINK` (`src/10-kern.js`).
- Mitteilungen nur mit `isExactNotification: false` planen, wenn die Wecker-Erlaubnis fehlt. Sonst öffnet das Zusatzmodul bei jeder Pause die Android-Einstellungen.
- Android: `USE_EXACT_ALARM` nicht benutzen. Google erlaubt das nur Weckern, Uhren und Kalendern; wir fragen nach `SCHEDULE_EXACT_ALARM`.
- `npx cap sync` überschreibt `CapApp-SPM/Package.swift` und die Gradle-Dateien mit „capacitor“ im Namen, die nicht von Hand ändern.
