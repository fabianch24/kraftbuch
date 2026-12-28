# Übungen selbst filmen

## So filmst du (einmal lesen)
- **Querformat.** Die App zeigt 4:3, links und rechts wird etwas abgeschnitten: du und das Gerät in die Mitte.
- **iPhone:** Einstellungen › Kamera › Video aufnehmen: „1080p, 30 fps“, „HDR-Video“ aus.
- **Handy fest hinstellen** (Stativ, Bank, Rucksack), etwa Hüfthöhe, 3 bis 4 Meter weg. Nicht zoomen, nicht mitschwenken.
- **Alles im Bild:** Füße, Kopf, Gerät, auch am höchsten Punkt.
- **2 bis 3 saubere Wiederholungen**, leichtes Gewicht, ruhiges Tempo. Vorher und nachher eine Sekunde still in der Startposition. Zusammen etwa 10 Sekunden.
- **Blickwinkel:** von der Seite, wenn unten nichts anderes steht. „Schräg“ = schräg von vorn (45 Grad).
- **Immer ähnlich:** gleiche Kleidung und helles Licht, dann sehen die Videos zusammengehörig aus.
- **Keine anderen Leute im Bild**, und im Studio kurz fragen, ob du filmen darfst.
- Die fertigen Videos (ohne Ton, ohne Ortsangaben) sind in der App und im öffentlichen Repo für alle zu sehen, auch dein Gesicht, wenn es im Bild ist.

## So kommen sie in die App
1. In der Drive-App am iPhone hochladen nach **Claude › Kraftbuch › Uebungsvideos › Roh** (+ › Hochladen › Fotos und Videos).
2. Claude schreiben: „Videos sind drin“. Umbenennen musst du nichts; bei Verwechslungsgefahr die Reihenfolge dazuschreiben.
3. Beim ersten Mal nur **ein** Video als Probe (ob große Dateien durchkommen, ist noch nicht ausprobiert).

## Filmliste
Zuerst das, was in den Start-Vorlagen steht oder vor den Stores ersetzt werden muss. Was es in deinem Studio nicht gibt, lässt du weg.

### Runde 1
| Ecke | Übung | Kennung | Blickwinkel |
|---|---|---|---|
| Rack und Stange | Kniebeugen | kniebeugen | Seite |
| | Bankdrücken | bankdruecken | Seite |
| | Kreuzheben | kreuzheben | Seite |
| | Schulterdrücken | schulterdruecken | schräg |
| | Klimmzüge | klimmzuege | schräg von hinten |
| Kurzhanteln | Schrägbankdrücken mit Kurzhanteln | kh-schraeg | schräg |
| | Seitheben | seitheben | von vorn |
| Maschinen | Butterfly | butterfly | schräg |
| | Wadenheben | waden | Seite |
| Noch ganz ohne Bild | Schrägbank-Brustpresse | schraeg-brustpresse | Seite |
| | Pullover-Maschine | pullover-maschine | Seite |
| | Belt Squat | belt-squat | Seite |
| | Pendulum Squat | pendulum-squat | Seite |

### Runde 2 (kommt in „Mein Plan“ vor)
- **Rack und Stange** (bei Kniebeugen und Bankdrücken gleich mitfilmen): Kniebeuge mit Pause (pause-squat), Bankdrücken mit Pause (paused-bench-press), Frontkniebeugen (frontkniebeugen), Schrägbankdrücken (schraegbank), Hip Thrust (hipthrust), T-Bar-Rudern (tbar), Stirndrücken (stirndruecken)
- **Kurzhanteln:** Bankdrücken (kh-bank), Schulterdrücken (kh-schulter), Einarmiges Rudern (kh-rudern), Goblet Squat (goblet), Bulgarische Split-Kniebeugen (bulgarisch), Ausfallschritte (ausfall), Hammercurls (hammercurls), Arnold Press (arnold), Trizepsstrecken über Kopf (trizeps-ueberkopf), Vorgebeugtes Seitheben (vorgebeugt-seitheben), Rumänisches Kreuzheben (kh-rdl), Wadenheben (kh-waden)
- **Kabelzug:** Rudern (kabelrudern), Seitheben (seitheben-kabel), Bizepscurls (kabelcurls), Kabel-Crunch (kabelcrunch)
- **Maschinen und Boden:** Brustpresse (brustpresse), Reverse Butterfly (reverse-fly), Beinstrecker (beinstrecker), Hängendes Beinheben (beinheben), Crunches (crunches), Liegestütze (liegestuetze)

Nicht nötig, dafür gibt es schon eigene Videos, die bleiben dürfen: Latziehen, Trizepsdrücken am Kabel, Langhantelrudern, Face Pulls, Kurzhantelcurls, Rumänisches Kreuzheben, Beinpresse, Beinbeuger.

## Einbau (für Claude)
1. Roh-Videos aus Drive holen (`search_files`, dann `download_file_content`: die Datei landet auf der Platte, nicht im Gespräch). **Rohvideos nie ins Repo** (öffentlich, Ortsangaben).
2. `python3 werkzeug/video_filmen.py ansehen /tmp/blaetter <Ordner>`: Übersichtsbilder ansehen, Übung erkennen, eine saubere Wiederholung wählen. Unsicher bei Übung oder Ausführung: Fabian fragen.
3. `python3 werkzeug/video_filmen.py einbauen roh.mov <Kennung> --von … --bis … --ende …` (`--ende` = Umkehrpunkt, wird das zweite Standbild). Ergebnis ansehen (`--x`, `--y`, `--ganz`, `--pendel` bei Bedarf).
4. `BILD_STAND` in src/10-kern.js hochzählen, VERSION erhöhen, doku/aenderungen.md, in doku/uebungsvideos.md unter „Selbst gefilmt“ eintragen, `python3 bauen.py`, Tests, auf main.

Die Standbilder in `werkzeug/fotos/` ersetzen die fremden Bilder derselben Übung. Liegt für eine Übung dort und in `werkzeug/vorschau/` etwas, gewinnt `fotos/`.
