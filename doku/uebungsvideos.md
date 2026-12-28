# Neues Übungsvideo einbauen (wenige Minuten)

**Selbst gefilmte Handyvideos:** eigener Ablauf in [filmen.md](filmen.md), nicht `video_angleichen.py`. Unten geht es um Gemini-Zeichnungen.

Store-tauglich ist nur ein Video, das **allein aus Text** entsteht: nie ein RepDB-Bild (Start/Ende) als Vorlage hochladen (Lizenz).

1. **Erzeugen (Fabian, in Gemini, kostenlos):** nur Text, z. B. „Flat illustration, light blue background, man with short brown hair in blue tank top and navy shorts, seen from behind at an angle, doing <exercise, correct form in one sentence>. One slow repetition, starts and ends in the same pose, camera does not move, no text, no sound.“
2. **Ablegen:** Die Videos kommen nach und nach über einen Zweig im Repo kraftbuch als `media/<Kennung>.mp4` (vom Projekt „Koordinator“, zuerst claude/project-thread-4mzojv), ersatzweise Google Drive `Claude/Kraftbuch/Uebungsvideos/`. Kennung der Übung aus src/10-kern.js (z. B. `latziehen`, `trizeps-kabel`). Nur die Videodatei holen: `git show origin/<Zweig>:media/<Kennung>.mp4 > /tmp/roh/<Kennung>.mp4` (nicht den Zweig mergen, die Datei ist noch nicht angeglichen).
3. **Prüfen:** ansehen. Bewegung und Gerät richtig? Richtige Übung (z. B. Latzug vor dem Kopf, nicht in den Nacken)? Bei Fehlern nicht veröffentlichen, sondern neu erzeugen.
4. **Angleichen:** `python3 werkzeug/video_angleichen.py roh.mp4 media/<Kennung>.mp4` (Blau wie die anderen, Schleife ohne Zucken). Ergebnis ansehen. Bleibt oben am Bodenschatten ein dunkler Rand, als drittes Argument 0.64 mitgeben.
5. **Vorschaubild:** Start- und Endbild aus dem Video (0 s und Umkehrpunkt) als `werkzeug/vorschau/<Kennung>-0.webp` und `-1.webp` ablegen (`ffmpeg -ss 2 -i media/<Kennung>.mp4 -frames:v 1 …`), dann in src/10-kern.js `BILD_STAND` hochzählen. Auf dem App-Zweig die Kennung auch in `VIDEOS` in huelle/bauen.mjs eintragen. Sonst zeigen Liste und Training weiter das alte Bild.
6. **Veröffentlichen:** VERSION erhöhen, Eintrag in doku/aenderungen.md, unten eintragen, `python3 bauen.py` (nimmt die Datei automatisch), Tests, auf main.

## Nur aus Text entstanden, dürfen in den Stores bleiben
- latziehen (24.12.2026)
- trizeps-kabel (24.12.2026)
- lh-rudern (25.12.2026, aus Fabians Gemini-Text-Ablauf über „Koordinator“; im Repo nicht nachweisbar)
- facepull (25.12.2026, ebenso)
- kh-curls (25.12.2026, ebenso)
- rdl (25.12.2026, ebenso)
- beinpresse (25.12.2026, ebenso)
- beinbeuger (26.12.2026, ebenso; Hebel nachgezeichnet, letztes Stück der Beugung aus dem Video weitergedreht)

## Selbst gefilmt, dürfen in den Stores bleiben
(noch keine)

Alle anderen Dateien in `media/` sind aus RepDB-Bildern entstanden und müssen vor dem Einreichen heraus.

## Übungen ohne Bild (Stand 26.12.2026)
Nur vier: `schraeg-brustpresse`, `pullover-maschine`, `belt-squat`, `pendulum-squat`. RepDB (auch der neueste Stand, 708 Übungen) hat diese Geräte nicht, ähnliche Bilder wären falsch.

Ein Bildpaar aus Gemini (nur aus Text, ohne Vorlage) genügt, ohne Code: `werkzeug/vorschau/<Kennung>-0.webp` (Start) und `-1.webp` (Ende), 4:3, heller blauer Hintergrund; bauen.py nimmt beide von selbst. Danach `BILD_STAND` in src/10-kern.js hochzählen und ansehen (Liste und Übungsseite, hell und dunkel). Quelle und Datum unter „Nur aus Text entstanden“ eintragen.
