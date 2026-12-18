# Apple Health mit dem Kraftbuch verbinden (ab 3.115)

Das Kraftbuch ist eine Web-App und kann Apple Health nicht selbst lesen. Zwei Kurzbefehle in der Kurzbefehle-App auf dem iPhone übernehmen das. Kostenlos, ohne Entwicklerkonto, ohne Server.

Die Adresse unten ersetzt du bei Bedarf durch deine (https://fabians-kraftbuch.netlify.app/). Die Aktionsnamen sind die deutschen der Kurzbefehle-App; sie können je nach iOS-Version leicht anders heißen.

## Kurzbefehl 1: „Kraftbuch Health“ (Health → Kraftbuch)
1. Kurzbefehle-App → Plus → neuer Kurzbefehl, Name „Kraftbuch Health“.
2. Aktion „Gesundheitsmuster finden“ (Find Health Samples), Typ **Körpergewicht**, Sortieren: Startdatum, neueste zuerst, Limit 1. Danach „Variable festlegen“ → `kg`.
3. Gleiche Aktion, Typ **Schritte**, Gruppieren nach Tag, Limit 1 (heute). Besser: „Gesundheitsmuster berechnen“ → Summe von Schritten heute. Variable `schritte`.
4. Optional: Ruhepuls (`puls`, Mittelwert heute), Schlaf (`schlaf`, Stunden gestern Nacht), Aktive Energie (`kcal`, Summe heute).
5. Aktion „Text“: `https://fabians-kraftbuch.netlify.app/#health=kg:[kg];schritte:[schritte];puls:[puls];schlaf:[schlaf];kcal:[kcal]` (die Variablen in eckigen Klammern über „Variable einfügen“). Nicht gebrauchte Teile weglassen. Zahlen mit Komma oder Punkt sind beide ok. Optional `;datum:JJJJ-MM-TT`.
6. Aktion „URLs öffnen“ mit diesem Text.
7. Automatisieren: Kurzbefehle → Automation → Tageszeit (zum Beispiel 21:00) → Kurzbefehl ausführen, „Vor Ausführen fragen“ ausschalten. Oder Symbol auf den Home-Bildschirm legen.

Das Kraftbuch öffnet sich, übernimmt die Werte (Hinweis „Aus Apple Health übernommen …“) und zeigt sie unter Fortschritt → Apple Health. Gewicht landet im Gewichtsverlauf.
Beim ersten Mal fragt iOS nach der Berechtigung für jede Health-Art.
Test ohne Kurzbefehl: Mehr → Apple Health → „Test mit 1.234 Schritten“.

## Kurzbefehl 2: „Kraftbuch Training“ (Kraftbuch → Health)
Der Name muss genau „Kraftbuch Training“ lauten. Nach dem Training erscheint „In Apple Health speichern“; das öffnet diesen Kurzbefehl mit Text als Eingabe (JSON: start, ende, minuten, saetze, kg, name).
1. Neuer Kurzbefehl „Kraftbuch Training“, bei den Details „Eingabe von Kurzbefehle“-Typ Text zulassen.
2. „Wörterbuch aus Eingabe abrufen“ (Get Dictionary from Input).
3. „Wert für Schlüssel abrufen“: `start`, `ende` (als Datum), `minuten`.
4. Aktion „Training protokollieren“ (Log Workout): Art **Funktionelles Krafttraining** oder **Traditionelles Krafttraining**, Dauer = `minuten` (Minuten), Startdatum = `start`. Kalorien frei lassen.
5. Fertig. Beim ersten Ausführen Schreib-Berechtigung für Trainings erlauben.

Hinweise: Der Aufruf öffnet kurz die Kurzbefehle-App und springt zurück, das ist bei iOS normal. Es geht nur auf dem iPhone, in Safari und auf dem Home-Bildschirm.
