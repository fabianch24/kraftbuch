# Messung: Nährwerte aus dem Essensfoto (02.01.2027, Version 3.284)

18 gewogene Mahlzeiten aus Nutrition5k (Google, CC BY 4.0, US-Kantine, Foto von oben), verkleinert wie in der App. Werkzeug: `werkzeug/essen_messen.mjs` (braucht die KI-Schlüssel; gelaufen als vorübergehender GitHub-Ablauf mit den Geheimnissen des Repos). „Alle Mengen“: jede Zutat mit Gramm in der Notiz, der beste Fall.

Wie weit die Schätzung im Mittel neben den echten Kalorien liegt (Mitte = Median), Eiweiß in Gramm:

| Modell | Notiz | Vorher (3.281) | Nachher (3.284) |
|---|---|---|---|
| Gemma 4 (`cf-foto`, Standard) | ohne | 32 % (Mitte 25 %), 6,2 g | 35 % (Mitte 24 %), 6,5 g |
| Gemma 4 | alle Mengen | 15 % (Mitte 11 %), 2,8 g | 6 % (Mitte 3 %), 2,2 g |
| Mistral Small (`cf-foto2`, Ersatz) | ohne | 57 % (Mitte 60 %), 9,3 g | 41 % (Mitte 26 %), 11,4 g |
| Mistral Small | alle Mengen | nicht gemessen | 14 % (Mitte 13 %), 3,1 g |
| Qwen (`groq-foto`, zweiter Ersatz, 15 Gerichte, Format aus Runde 1) | ohne | 45 % | 32 % |

Gelernt:
- Ohne Mengen ist die Zutatenliste nicht genauer als vorher. Der Gewinn kommt, sobald die Mengen stimmen (Notiz oder Gramm ändern).
- Werte **je 100 g** verlangen ging schief: Das kleine Modell schrieb oft die Werte der Portion hinein (mit Mengen 29 % statt 15 %). Darum Werte je genannter Menge.
- Eine Lebensmitteltabelle (Bundeslebensmittelschlüssel 4.0, CC BY 4.0, 231 Lebensmittel) machte es ungenauer (mit Mengen 12 % statt 6 %, ohne gleich). Nicht übernommen; Versuch im Verlauf des Zweigs (Commit „3.282: Essen schätzen mit Zutatenliste und Lebensmitteltabelle“).
- Nur aus Text (ohne Foto) ist nicht gemessen.
- Je Messung ein Lauf, 18 Gerichte: Unterschiede von wenigen Prozentpunkten sind Zufall.
