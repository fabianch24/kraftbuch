# Wo was im Code liegt und was man dabei beachten muss

Nur den Abschnitt lesen, den die Aufgabe braucht (`grep -n '^## ' doku/code.md`). Versionsgeschichte: aenderungen.md. Stand 3.209.0.

## Grundlagen (gilt überall)
- `bauen.py` baut aus `src/` eine HTML-Datei nach `website/`. Teile in Nummernreihenfolge; `src/90-los.js` zeichnet zum ersten Mal und muss der letzte Teil bleiben (vorher leere Seite beim Neuladen, bis 3.148).
- Nie einen `//`-Kommentar vor Code in dieselbe Zeile (hat Dips und Liegestütze auskommentiert, 3.204).
- Neue Datei nach `40-start.js`: ein `const` von dort gibt es in früheren Dateien noch nicht; für Tests am Dateiende `Object.assign(window.__kb, …)`.
- Neue Knöpfe immer mit `data-k` (Tests, und der Fokus wird nach `render()` darüber zurückgesetzt). Meldungen über `ansage()`, Schriftgrößen in `stil.css` in rem (`src/05-bedienbar.js`).
- CSS-Klassennamen vor neuem Stil mit `grep` prüfen (`.kal-tag` war doppelt).
- Datum und Zahlen nie fest „de-DE“, sondern `gebiet()`, Eingabefelder `kgEingabe` (`src/10-kern.js`). Texte außerhalb der Seite (confirm, prompt, share, canvas) durch `enText` (`src/30-ansichten.js`), Sätze mit Zahlen mit `zwei(de, en)`. Datenschutz und Regeln in zwei Fassungen (`src/seiten/*.html` und `*.en.html`), immer beide ändern.

## Daten, Abgleich, Sicherung
- **Zweites Konto** (ab 3.247, `kontoPruefen` in `11-abgleich.js`): `kb-konto` merkt das Konto der Geräte-Daten, `kb-beiseite` die getrennt gehaltenen. Nur über `kontoGemeldet` anmelden, Konto nur über `kontoWechseln`/`standMerken` wechseln. Wer `kb-…` oder Fotos aufräumt, muss `kb-beiseite` und die Fotos darin stehen lassen (ab 3.251). Zweites Fenster: `kontoAnderswo` lädt neu.
- **Abgleich** (`src/11-abgleich.js`, Regeln oben in der Datei): eigene Dokumente (gym-stamm, gym-t-…, gym-essen, gym-foto-…) nur über `austauschen` oder eine Transaktion schreiben, nie direkt mit `setDoc`; löschen nur mit `weg: true`. Jede Änderung an Eintrag, Plan oder `einst` braucht `t = jetzt()`, daran erkennt `sichern()`, was hochmuss. Neue Sammlung in `STAMM_FELDER` eintragen. Ein fehlgeschlagenes Hochladen kann trotzdem angekommen sein: Alles ohne eigenes `t` je Eintrag (heute nur `einst`) braucht deshalb eine Kennung (`einstVormerken`, ab 3.216). Den Zufallstest nie als wacklig abtun, Fehler mit viel verlorenen Antworten nachstellen. Prüfen: `node tests/abgleich_test.js 45`. Nachgebaute Clouds in Tests brauchen `tests/wolke.js`.
- **Gesundheitswerte** (ab 3.256, `src/32-schutz.js`): online nur mit `einst.gesundOk`. `stammMischen` filtert `koerper` mit `gesundHoch` und die Einstellungen mit `einstFuerOben`; Einstellungen darum immer zuerst mischen. Neue Arten von Gesundheitsdaten in `istGesund` oder `GESUND_EINST` eintragen, nach dem Speichern `gesundFragen()` aufrufen. Tests, die Gewicht online erwarten, brauchen `einst.gesundOk`.
- **Daten von Freunden** (ab 3.252): nur über `wochenPruefen` (38-freunde.js) und `beitragPruefen` (39-feed.js) in den Stand, aus dem Speicher über `freundeAusSpeicher`/`feedAusSpeicher`. Neue Felder dort eintragen, sonst kommen sie ungeprüft an.
- **Kaputte Daten** (`src/28-pruefen.js`): `standPruefen` legt sie beiseite (`kb-defekt`). Neue Sammlung oder neues Pflichtfeld in `SICHER_PRUEFEN` eintragen (gilt auch bei Start, Abgleich und Sicherung; nicht zu streng machen). Programmfehler fängt `render()` ab (`src/02-fehler.js`, dort auch „Problem melden“). Test: `tests/robust_test.js`.
- **Sicherung** (`src/27-sicherung.js`), Test `tests/sicherung_test.js`. `ls.set` meldet Misserfolg (`S.speicherVoll`).
- Ältere Trainings zählen beim bewegten Gewicht wie neue, nur in der Auswertung, abschaltbar (`einst.altJe = false`).

- **Löschen** (ab 3.220): jedes Löschen bekommt „Rückgängig“. Einträge aus `S.db` über `wegMitRueck` (`43-extras.js`), sonst `rueckMerken(text, fn)`; Meldung steht dann unten in `.unten`, Strg/Cmd+Z geht auch. Zurückgeholtes braucht ein neueres `t`; ein beendeter Plan kommt nur mit neuer Kennung zurück (Regel 4 im Abgleich). Online-Foto einer Mahlzeit wartet, solange die Meldung da ist (`S.fotoHalt`). Rückfrage nur noch bei Großem oder nicht Umkehrbarem. Test: `tests/rueckgaengig_test.js`.

## Gewichte, Steigerung, Auswertung (`src/10-kern.js`)
- Anzeigen mit `gewText`, `gewZahl`, `gewEinheit`, nie fest „kg“ bei Werten einer Übung.
- Zur Stange immer mit Übung rechnen: `naechstesGewicht(kg, g, stufen, uid)`, `scheibenFuer(kg, g, uid)`, `gewichtsSchritt(g, uid)`. Stangengewicht: `stangeVon(g, uid)`, `einst.smStange`, `einst.smOrte[ort]`. Schritt je Übung: `einst.schrittJe[uid]` (kg), `schrittFeld` in `30-ansichten.js`.
- Zählregel: Gewicht einer Hantel, Wiederholungen je Seite (`zaehlRegel`, `satzVolumen`). Nur Trainings mit `tr.je` rechnen beide Seiten; Gesamtzahlen immer über `satzVolumen`/`volumen`, nie `kg * wdh`.
- Assistenzmaschinen (Gewicht ist Hilfe): vergleichen mit `istHilfe`, `leistung`, `istRekord`, nie `e1rm` oder `s.rekord` direkt.
- Rekorde gespeicherter Trainings aus `rekordMarken()`, nur über `istRekord(uid, s)` lesen; `s.rekord` gilt nur im laufenden Training. Übungen ohne Gewicht: `nurWdh(uid)`.
- Vorschlag: `letzteMit(uid, ohne, ort, x)` nur für „Zuletzt“, zum Rechnen `letzteZwei` (ohne leichte Woche). Wiederholungsbereiche: `bereichPasst`, `bereichWechsel`, `bereiche(uid, ort, ab)` (null bei nur einem Bereich). Felder der Empfehlung: `mehr` (+1 Wiederholung), `grenze` (Obergrenze statt `bis`), `wieVor` (vom vorletzten Mal), `vorsicht` (nach Pause), `pyramide`/`basis` (Gewicht und Wiederholungen je Satz heute/letztes Mal, `pyramideVon`, `pyramideEmpfehlung`). Stillstand: `stehtStill(tr, x, gruppen)`, daraus `leichtUebungen`/`leichtFaellig` (Vorschlag leichte Woche). Wer an `empfehlung`, `vorschlag` oder `trainingRueckmeldung` ändert: `node tests/steigerung_test.js` (2 s, `lang` zeigt jedes Training). Auswertung: `tests/auswertung_test.js`.

## Training, Pause, Vorlagen
- Pause je Satz: im Training `s.pause`, in der Vorlage `pausen`/`wpausen`. Wer Vorlagen-Übungen kopiert oder die Übungspause ändert, nimmt diese Felder mit bzw. löscht sie (`src/20-training.js`).
- Abhaken und Reserve (ab 3.209): `satzHalten` hält den angetippten Satz beim Neuzeichnen an derselben Stelle, `weiterSichtbar` holt danach den nächsten offenen Satz über die Leisten (beides `43-extras.js`). Wer dort neu zeichnet, nimmt beide mit. Test: `tests/eintragen_test.js`.
- Nach 4 Wochen Pause (ab 3.258): `nachPause(v)` in `src/43-extras.js` kappt beim ersten Mal je Trainingstag auf 2 Sätze (`A.sanft` + `A.wieder`), kein roter Pfeil im Rückblick. 3 Wochen Pause ändert bewusst nichts (Kraft hält so lange).
- Große Uhr (ab 3.260, `src/43-vollbilduhr.js`, Test `tests/vollbild_test.js`): nur die Stoppuhr (Übungen auf Zeit), die Satzpause bleibt die Leiste (Fabian, 3.264). `S.aktiv.stoppuhr.klein` macht sie klein. In Tests aus, außer `window.__kb_voll`. Oben 48 px plus Statusleiste frei lassen (iPhone verwischt dort). Feste Farben, in jedem Design gleich.
- Vergessenes Beenden: Haken merkt sich `s.am`, `vergessenSeit` beendet nach 30 Minuten beim letzten Satz. Pause übersteht Neuladen (`kb-timer`). Hinweis-Uhr startet nur bei neuem `S.hinweis`.
- „So geht's“ (ab 3.257, seit 3.265 nur per Tipp auf das Bild, `soGehtsBild`): Bild und Anleitung als Fenster im Training. Kein zusätzlicher Knopf (Fabian: doppelt). Ein `.clip` in `.dialog` braucht `flex-shrink: 0`.
- Aufwärmsätze wie beim letzten Mal: `aufwaermWieZuletzt`. Leisten bei offener Tastatur hängen an `--vv-top + --vv-h`, nicht an der Fensterhöhe.
- Tastatur (ab 3.262, `anpassen` in `src/10-kern.js`): `--tast` ist ihre Höhe, `.tastatur` heißt offen, `.tast-geht` läuft kurz beim Auf- und Zugehen (nur dann bewegen sich Fenster mit). `innerHeight` schrumpft auf dem iPhone manchmal mit, darum zählt `voll` (größte Höhe ohne Tastatur). In Fenstern bekommt ein Feld den Fokus schon bei `touchend`, während es kurz genau in der Mitte des Platzes über der Tastatur steht (ab 3.269): iOS scrollt das Feld immer dorthin, sonst reißt es die Seite mit (der verbreitete Trick mit -2000 px geht nur bei ungescrollter Seite). Am Handy reicht das Blatt bis hinter die Tastatur, der Inhalt endet per `padding-bottom: var(--tast)` darauf. Falle (3.268): iOS zeichnet `position: fixed` nur bis zur Tastaturkante, darunter sieht man die Seite. Darum liegt die Fensterfarbe zusätzlich als `body::after` (absolute, `--grund-ende`, `--grund-h`) in der Seite. Immer mit heller Seite dahinter prüfen. Unterer Abstand in Fenstern immer `var(--home)`, nie `env(safe-area-inset-bottom)`: iOS meldet den auch bei offener Tastatur (WebKit 217754). Die iOS-Leiste mit Pfeilen und Haken gehört zur Tastatur, ist durchsichtig und lässt sich in Web-Apps nicht abschalten (nur in der App-Hülle, Capacitor Keyboard `setAccessoryBarVisible`). Training (ab 3.271): bei offenem Feld scrollt auf dem iPhone `#app` im Rahmen (`html.rahmen`, `rahmenAn/rahmenAus`), nicht die Seite; Scrollen im Training darum immer über `seitenRoll()`/`rollen()`, Felder wechseln mit `fokusRuhig()`. Festes nie per visualViewport-Ereignis nachführen, das hinkt beim Scrollen. Nachmessen im iPhone-Simulator: GitHub-Lauf „iPhone-Tastatur“ (`tests/iphone/tastatur/`), startet bei Änderungen in diesem Ordner auf einem claude-Zweig.
- Übungskarte: `.ue-werkzeug` (Variante, Notiz, Tipp in einer Zeile), Notiz als `notiz-streifen`, `S.notizAuf[uid]` heißt nur „Zettel offen“. Notizen in `43-extras.js`: vom letzten Mal (`notizVomLetzten`), feste je Vorlage (`v.notiz`, `notizZurVorlage`, `vorlageNotizTeil`; beim Teilen Feld `no`).
- Vorlagen-Editor ist eingeklappt (`S.para.offen`, `viewVorlage`). Umsortieren: sichtbar nur Langdruck; „Nach oben/unten“ (`nur-tastatur`, `uebungSchieben`) nur für Tastatur und Vorlesen.
- Übung tauschen: `ersatzListe` in `43-extras.js` (gleiches Plan-Muster vor gleichem Zielmuskel).
- Teilen per Link (`src/46-teilen.js`, `#teilen=…`): fremde Eingabe nur über `teilPruefen`, Übernehmen legt immer Neues an; neue mitzuteilende Felder in `teilPaket` und `teilPruefen`. Am echten iPhone noch nicht geprüft.
- Abschluss nach dem Training (ab 3.211): Daten aus `trainingRueckmeldung`/`naechstesKurz` (`20-training.js`), Zeile in `rueckZeile` (`30-ansichten.js`). „Das letzte Mal“ heißt mindestens ein Arbeitssatz (`arbeitssatz` in `10-kern.js`), nur Aufwärmen zählt nicht.

- Sonderfälle (ab 3.217, Test `tests/sonderfaelle_test.js`): Wer Sätze oder Übungen im laufenden Training einfügt, löscht oder verschiebt, tut das in `mitZeigern` (Stoppuhr, „Als Nächstes“, Reserve-Frage merken sich Stellen). Nach Entfernen `ssAufraeumen`. Vorschlag und „Zuletzt“ vergleichen Aufwärm-, Drop- und normale Sätze getrennt. Vorlage aus Training nur über `uebungenAus`. Tauschen und Variante im Training über `tauschWahl` (fragt, wenn schon Sätze fertig sind).
- Fertige Arbeitssätze werden nie still unter einer anderen Übung eingetragen (ab 3.244, auch wenn alle fertig sind: `tauschWahl`). Gespeicherte Trainings ändert nur der Nutzer selbst („Andere Übung“, `trEditTauschen`). `rekorde()` liefert in `wo` das Training je Bestwert.
- Alle Sätze einer Übung löschen (ab 3.245, `alleSaetzeLoeschen`): geänderte Trainings bekommen `geleert`, damit `sicherungEinmischen` die alte Fassung zum Zurückholen anbietet. Test: `tests/loeschen_test.js`.
- Dropsätze in Vorlagen (ab 3.232): `drop` = Stellen unter den Arbeitssätzen, `saetze` zählt sie mit (ältere Versionen überlesen das Feld). Lesen über `dropVon`, setzen über `dropSetzen`; neue Kopierwege müssen es mitnehmen.

## Plan (`src/37-plan.js`)
- Welcher Plantag dran ist: nur über `planNaechster(P)`/`planTage(P)` lesen, über `planWeiter` setzen (`30-ansichten.js`); gelöschte Tage bleiben in `P.tage`. „Tag N“ mit `tagWort(i)`.
- Neuer Plan behält eigene Änderungen (`planEigenes`, `eigenesAnwenden`, `planZurueckholen`). `v.basis` merkt den Vorschlag der App; neue Felder an Vorlagen-Übungen in `EIGEN_FELDER`. Alter Plan in `S.db.plan.vorher` (eine Stufe).
- Vorschlag: Beintage beginnen mit der großen Übung (`PFLICHT`), Neue (`sanftMoeglich()`) bekommen leichte (`MUSTER_NEU`). `optionen.regel` 3 (Pull-Pflicht, Waden/Bauch zuletzt, Kreuzheben einmal): wer die Rechnung ändert, erhöht `regel` und hält die alte vergleichbar (`tauscheAusPlan`).
- Sanfter Anfang: 2 Wochen höchstens 2 Sätze (`plan.sanft`, `sanftAktiv`); wer Sätze aus Vorlagen zählt oder zeigt, ggf. `sanftVorlage`.
- „Nur Kurzhanteln“: `passtDaheim`, `DAHEIM_BODEN` (neue Bodenübungen dort eintragen). „Plan erstellen“: Werkzeuge erst bei „Anpassen“ (`S.planAnpassen`), Rückmeldung hinter `S.planMehr`.
- Test: `tests/plan_test.js`.

## Übungen und Suche
- Gym-Wörter für die Suche: `SYNONYME`, `WENDUNGEN` (`30-ansichten.js`). Datenfehler des Datensatzes: `KORREKTUR` in `werkzeug/katalog.py`. Eigene Geräte ohne Bild: `UEBUNGEN` in `10-kern.js`. Test: `tests/suche_test.js`.
- Namen ändern: `werkzeug/namen_de.json` (bzw. `VT`/`GRUPPEN_NAME` in `katalog.py`), alten Namen in `werkzeug/namen_alt.json`. Nie Namen als Schlüssel speichern. „einarm“ im Namen ändert das bewegte Gewicht (`zweiHanteln`), „halten“ die Einheit (`standardBereich`).
- Import Strong/Hevy (`src/25-import.js`, Namen in `24-import-namen.js`): still nur sichere Treffer, sonst Rückfrage (`S.impFrage`). Neue Namen in `IMPORT_NAMEN` (nur gleiche Bewegung und Gerät), Ungefähres in `IMPORT_AEHNLICH`.
- Zusammenlegen (`src/26-zusammenlegen.js`): eigene Übung bekommt `zu`, `umziehen()` rechnet bei Speichern, Start und Abgleich um (Herkunft in `x.von`). `t` der Trainings dabei nie ändern. Eigene Übungen auflisten: `!istUmgezogen(id)` mitprüfen. Test: `tests/zusammenlegen_test.js`.

## Ansichten
- **Oberer Rand** (ab 3.266, `src/fein.css`): iOS ab 26 zeichnet in der Home-Bildschirm-App bis etwa 34 Punkte unter der Statusleiste weich. Text oben immer erst ab `--kopf-ab` (Seiten, feste Köpfe, bildschirmhohe Fenster), nie nur `env(safe-area-inset-top)`. Ein fester Streifen schaltet das nicht ab (im Simulator probiert). Ansehen ohne iPhone: Chromium mit `Emulation.setSafeAreaInsetsOverride` (oben 62, unten 34).
- **Feinschliff und Schalter** (`src/fein.css`): Linien mit `var(--haar)` statt 1px. Ein/Aus immer als `label.schalter` mit `input type=checkbox role=switch switch=""` und `data-k`, die Bewegung nach dem Neuzeichnen macht `src/49-gleiten.js`.
- **Designs** (ab 3.261, `src/51-designs.js`, `src/designs.css`): `einst.design` (fehlt = klassisch) setzt `data-design`, dazu `data-dunkel`. Neues überall nur mit den Farbwerten (`--papier`, `--blatt`, `--tinte`, `--blau` …), `--font` und `--font-titel` bauen, dann passt es in jedes Design; feste Farben nur mit Grund. Regeln in designs.css immer mit `:root[data-design="…"]` beginnen. Farbe je Design in `einst["farbe_" + design]`, lesen über `farbSchluessel()`. Änderungen an Plan-Karte, Wochenkarte und Satzzeile auch in den drei Designs ansehen; Test `tests/design_test.js`. Schriften in `src/schriften/` (OFL, nur lateinische Zeichen).
- **Feed bei schlechtem Netz** (ab 3.227, `39-feed.js`): Firestore meldet ein Schreiben erst mit Netz zurück und hat keinen Speicher auf dem Gerät. Jede Aktion mit `await` auf ein Schreiben über `baldDa()` führen (nach 8 s, ohne Netz 1 s, weiter mit Hinweis `spaeterText`). Test am Ende von `tests/freunde_test.js`.
- **Ankommen über Links** (ab 3.225, `src/48-ankommen.js`): Links nach außen immer mit `teilAdresse()` (über `einladung.html`/`teilen.html`, die `bauen.py` in `ankommen()` schreibt), sonst fehlt die Vorschau. Geheimes nur hinter `#`. Vorschaubild `vorschau.jpg` (1200×630, unter 300 KB).
- **Englisch und eigene Texte** (ab 3.223): `eigeneTexte()` in `30-ansichten.js` schützt Selbstgetipptes vor dem Wörterbuch. Jedes neue Freitext-Feld dort eintragen. Test: `tests/eigennamen_test.js`.
- **Einheitlich** (ab 3.231): „Abbrechen“/„Schließen“ unten in Fenstern immer `zweit breit`; `text-knopf` nur für Nebenlinks und rote Löschaktionen. Allein stehende Hauptaktion `haupt breit`.
- Einstellungen mit Unterseiten (`zeige("mehr", { teil })`), Fortschritt in Reitern (`{ teil: "muskeln" | "kraft" | "koerper" }`): Neues in den passenden Bereich, nicht unten anhängen.
- Übungsseite: Bestwerte und Kurve oben, Seltenes mit `klappTeil` (`S.para.auf`).
- **Lange drücken** (ab 3.259, `50-halten.js`): `...halten(titel, eintraege)` in die Attribute von `h()` (setzt `data-lang` und `onlang`), Menü ist der Dialog `aktion`. Neue Aktionen müssen auch sichtbar erreichbar sein. In Eingabefeldern löst nichts aus. Übungskopf im Training gehört dem Verschieben (`sortierWarten`). Test: `tests/halten_test.js`.
- **Zurück-Übergang** (ab 3.243, `34-gesten.js`): wischt selbst nur, wenn die App vom Home-Bildschirm offen ist (Safari hat die eigene Bewegung). Darunter liegt ein Abbild (`cloneNode`) der vorigen Seite, gemerkt in `zeige()`; neue Seiten brauchen nur einen Knopf `data-k="zurueck"` mit `zurueck()`. Ebene `.wisch-unter` über `body` (z-index 0, nicht -1: body deckt sonst). Test: `tests/wischen_test.js` (auch `webkit`).
- Ruhig halten (ab 3.218): Hinweise und Einleitungen nur beim ersten Mal (Zählregel je Text einmal pro Training, Essen-Einleitung nur ohne Mahlzeit, `kb-video-tipp`); Studien unter „Alle“ je Thema zwei (`P.auf`, `P.zeig` für „Ansehen“ aus der KI).
- Startseite (ab 3.276): eine Aufgabe (`viewStart`), darunter die Liste „Mehr“ (`mehrListe`); Vorlagen sind eine eigene Ansicht `vorlagen`.
- **PC und Tablet quer** (ab 1000×600, `src/47-breit.js`): Spalten mit `spalten()`, breite Ansichten in die `weit`-Liste in `render()`, Stile nur im Media-Block am Ende von `stil.css`. „tr“/„uebung“ wird dort zu „verlauf“/„uebungen“ mit `para.id`. Am PC: `vorlageBreit`, `sammlungTeil`; „Übung hinzufügen“ gibt es dort nicht; laufendes Training bleibt einspaltig. Test: `tests/breit_test.js`.
- Startanimation (`src/01-startbild.js`): Einzelbilder prüfen mit `window.__kb_intro = "halt"`. Einfarbige Silhouette, keine Gesichter, Haut, Kleidung oder Umrisse.
- Update-Suche fragt nur `version.json` (schreibt `bauen.py`); Abfragen mit `cache: "no-store"` lässt der Service Worker durch.
- **Laufen** (`src/44-laufen.js`, Einträge `lauf-…` in `db.koerper`): Wochenkarte und Kalender holen Läufe über `laufTage()` (leer ohne den Zusatz). Formular: Alltagsfelder offen, Rest hinter „lauf-alles“. Apple Health bringt keine Läufe.

## Aufbau ab 3.272 (Umbau nach Fables Bauplan, neue Stile in `src/umbau.css`)
- **Training** ist ein Vollbild ohne Reiter und KI (`im-training`), Kopf mit Verkleinern und „Fertig“, Pause als Leiste unten, verkleinert als Mini-Leiste (`miniLeiste`).
- **Übungsblock**: nur die aktuelle Übung ist offen (`istOffen`), der Rest eine Zeile (`zuZeile`). „Mit wem“ und Notiz stehen im Abschluss-Blatt (`abschlussZeilen`). Reserve als Tasten in der Pausenleiste.
- **KI** nur noch über `fragenKnopf()` (oben rechts auf den vier Hauptseiten) und die „…“-Menüs, kein schwebender Knopf.
- **Listen** statt Kästen: `.gruppe` mit `.gr-zeile` (Wert rechts `.gr-wert`), eine Zeile je Eintrag. Mahlzeiten: Antippen bearbeitet, Wischen nach links löscht (`wischZeile`).
- **Fortschritt › Überblick**: `fsKraftKurz`, `fsDranbleiben`, `fsLetzteRekorde`; Kalender steht im Reiter „Verlauf“, Wochenvergleich im Dialog `vergleich`.
- **Tablet hochkant** (ab 768×600): `zweiSpalten()` auf Startseite und Überblick; `spalten()` bleibt ab 1000×600.
- **Abstände** nur `var(--a4|8|12|16|24|32|48)` (in `stil.css` unter `:root`), Test `tests/abstand_test.js`.
- **Volle Blätter** (ab 3.283): In `.dialog` schrumpft nichts außer `.wahl-liste`. Ohne diese Regel drückt die Flex-Spalte Kinder mit `overflow` (`.gruppe`, Chips) auf null.
- **Varianten** (ab 3.283): ab 8 Varianten nur „Von dir benutzt“ und „Gängig“ (`GAENGIG` je Gruppe, beim Katalog-Neubau prüfen), Rest im Blatt `varianten`.
- **Kurven** (ab 3.283): einzelne Tage unter 70 % von davor und danach (`leichteTage`) sind graue Punkte neben der Linie, auch in den kleinen Kurven.

## KI (`ki/kern.mjs`)
- Studienfragen antworten immer, ohne Studie aus Trainingswissen (`wissen`), nie erfundene Quellen (`ohneErfundenes`). Studienauswahl über `THEMA_WORT` (neues Studienthema dort eintragen). Neue Server-Meldungen in `src/i18n_fix.json`.
- Anbieter (seit 3.255): Text Groq, Cloudflare; Fotos nur Modelle mit `foto` (Cloudflare Gemma, Mistral, dann Groq Qwen als Vorschau-Modell). Gemini nur mit `KI_GEMINI=an`, dann Zustimmungstext und Datenschutzseite mit anpassen. Keine Llama-Sehmodelle (Lizenz schließt EU aus).
- Größe: Studienfragen bleiben unter `ZEICHEN` (Groq: 8.000 Tokens je Minute samt `max`), `passende` kürzt ab der 13. Studie auf die Kurzfassung. Längerer System-Text geht von den Studien ab. Trainingsplan absichtlich nicht gekürzt.
- Essensfoto: Schritt `essen`. Testfragen ohne App-Schlüssel: `ki_frage` der KI-Zentrale mit demselben System-Text, Fotos mit `bild_ansehen`.
- Studien: `werkzeug/studien.mjs` (entfernt zurückgezogene Arbeiten). PubMed ist aus der Cloud gesperrt, nicht umgehen.
- Je Thema steht ein von Hand geschriebener Satz (`STUDIEN_TIPPS`, src/30-ansichten.js): neues Thema dort eintragen, Sätze müssen zu den Vorschlägen der App passen und mit neuen Studien stimmen bleiben. Neue Felder an Studien auch in `felder` (bauen.py) aufnehmen, sonst fehlen sie in der App (so bei `en` passiert).

## Tempo und Akku (ab 3.226)
- Messen: `node werkzeug/tempo_messen.js` (Akku lässt sich nicht direkt messen: Prozessorzeit, Neuzeichnen, Zeitgeber, Schreiben je Satz). Am echten iPhone nicht gemessen.
- In der Pause oder Ruhe nichts dauerhaft animieren, vor allem nicht `width`/`height`; Uhren schreiben nur bei Änderung (`textSetzen`).
- Ändert eine Aktion nur `S.aktiv`, `aktivSichern()` statt `sichern()`. Alles, was `S.db` ändert, braucht weiter `sichern()`.
- Beim Zeichnen prüft `trainingsNeu()` nur einmal (`trFest`): in `zeichnen()` keine Trainings ändern.
- Stand 3.226 (ms, 1200 Trainings, 4-fach gedrosselt, de / en): Satz abhaken 150 / 170 (3.179: 290 / 700), Training öffnen 250 / 300 (460 / 800), Übungen 240 / 380 (280 / 670), Start bis zum ersten Bild 0,4 s wie 3.179. Pause: 26 ms Prozessorzeit je Sekunde (vorher 429), 2 statt 120 Neuzeichnen.

## Ohne Netz (ab 3.228)
- Service Worker (Ende von `bauen.py`): nie Langes in `activate`-`waitUntil`, solange wartet jeder Seitenaufruf. Den Seitenspeicher nie leeren, bevor die neue Seite sicher darin liegt (`neueSeiteHolen`, `40-start.js`).
- Fehlendes aus `VORAB` holt `vorrat()` beim Aktivieren und bei jedem Öffnen nach (3.233): alte Versionen leeren beim Update den gerade gefüllten Speicher.
- `cloud.json`: erst 3 s Netz, dann Speicher (`cloudLesen`). Test mit echtem Service Worker: `tests/empfang_test.js` (ohne Netz, totes WLAN, Update).

## Tests
- `node tests/gym_test.js` (~3 Minuten) lässt alle Themen-Tests mitlaufen (Liste `NEBENTESTS`; dort neue eintragen). `schutz`, `studien`, `ki` und `mail` laufen einzeln bzw. im GitHub-Ablauf. Nicht automatisch: `englisch_test.js` (~6 Min.), `freunde_test.js` (Firebase-Emulator, Java 21, firebase-tools@14), `regeln_test.mjs` (Firestore-Emulator).
- Fallen: Haken erst nach `blur()` antippen (`satz()`), sonst geht der Tipp durch den Spalt neben der Tastaturleiste. Start-Vorlagen erst mit `vorlagen-auf` öffnen, Felder im Vorlagen-Editor erst nach `v-auf-N`. Verschieben per Skript beim Antippen lässt Tests ins Leere klicken. Mit „Bewegung reduzieren“ kurz warten, bevor man neue Stile ausliest. Chromium hat `window.SpeechRecognition` selbst. Der Neu-Karte-Test prüft `einst.neuGesehen` (bei neuem Stand in `neuKarte` mitändern). Tests bei 1280 px sehen die PC-Fassung.
- Live: `node tests/live_check.js https://fabians-kraftbuch.netlify.app/`. iPhone-Rundgang: `bash tests/iphone/einrichten.sh`, dann `node tests/iphone/kraftbuch.js` (eigene Proben: `require` liefert `vor`, `zeige`, `k`); offen dort: Fehlalarme im hellen Modus aussortieren.
