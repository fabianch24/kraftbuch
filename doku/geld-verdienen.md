# Geld verdienen mit dem Kraftbuch: Entscheidungshilfe

Stand 25.12.2026, App 3.222.0. Keine Rechts- oder Steuerberatung. Nichts davon ist gebaut, gekauft oder angemeldet. Preise in € (deutscher App Store) oder $ (Anbieter).

## Empfehlung
1. **Jetzt und zum Store-Start: komplett kostenlos, ohne Einnahmen.** Sobald Geld fließt, wird aus dem Hobby ein Geschäft: Google zeigt dann deine **volle Anschrift** öffentlich, Apple als „Händler“ Anschrift, Telefon und Mail. Das lohnt erst, wenn genug Leute die App nutzen.
2. **Später (Richtwert: ab etwa 1.000 aktiven Nutzern): „Kraftbuch Plus“ einmalig kaufen, etwa 19,99 €, kein Abo.** Nur für das, was dich laufend Geld kostet: mehr KI (vor allem Essensfotos). Gratis bleibt eine kleine KI-Menge, z. B. 5 Fotos im Monat. Auch Plus bekommt eine Tagesgrenze, z. B. 3 Fotos.
3. **Nie hinter die Schranke:** Eintragen, Vorlagen, Pläne, Kurven, Verlauf, Export, Sicherung. Keine Werbung.

Warum: Einmal zahlen hebt das Kraftbuch von Abo-Apps ab, und die KI-Kosten je Nutzer sind klein genug dafür (etwa 0,30 $ im Jahr). Ein Trinkgeld-Knopf bringt dieselben Pflichten wie ein Verkauf, aber meist weniger Geld (Vermutung).

## Was die anderen verlangen
| App | Gratis | Bezahlt |
|---|---|---|
| Hevy | unbegrenzt trainieren, aber 4 Vorlagen, 7 eigene Übungen, 3 Monate Verlauf [1] | 3,49–4,49 €/Monat, 26,49 €/Jahr, 89,99 € einmalig [2] |
| Strong | unbegrenzt trainieren, 3 eigene Vorlagen [3] | 3,99–5,99 €/Monat, 24,49–33,99 €/Jahr, 89,99–99,99 € einmalig [3] |
| Alpha Progression | Eintragen, eigene Pläne, Videos, Export. Ohne Kurven, Steigerung, Plan-Erstellung [4] | 12,99 €/Monat, 79,99 €/Jahr [4] |
| Fitbod | nur 7 Tage Test [5] | 13,49–17,99 €/Monat, 81,99–99,99 €/Jahr [6] |

Mehrere Preise je App stehen so im App Store; welcher gilt, hängt vom Angebot ab.

**Was Nutzer ärgert** (Belege in [ideen.md](ideen.md)): enge Gratis-Grenzen (Strong), Abo und Drängen zum Konto (Alpha Progression), gar kein Gratis-Tarif und Verlauf nach Kündigung weg (Fitbod), kein Coach (Hevy).

## Die Wege im Vergleich
| Weg | Vorteil | Nachteil |
|---|---|---|
| Kostenlos lassen | keine Anschrift, kein Gewerbe, keine Steuer | du zahlst Store-Konto und Server selbst |
| Freiwillig unterstützen | niemand wird ausgesperrt | gleiche Pflichten wie Verkauf. In der Store-App nur über den Store-Kauf [7][8] |
| Einmal zahlen (**empfohlen für später**) | einfach, wenig Ärger | Einnahmen nur von neuen Käufern, laufende Kosten bleiben |
| Abo | regelmäßige Einnahmen | häufigster Ärger, Kündigungen, mehr Bauaufwand, Nutzer erwarten ständig Neues |

## Laufende Kosten
**Gemessen an der App:** Erster Besuch lädt etwa 1,6 MB (App, Daten, Firebase, 710 kleine Bilder). Jede Änderung am Training speichert nach 1,5 Sekunden in Firestore.

**Annahmen je aktivem Nutzer und Monat:** 13 Trainings, alle angemeldet, etwa 1.500 Lese- und 800 Schreibzugriffe, 10 MB Downloads, 8 Essensfotos und 3 KI-Fragen (vermutlich zu hoch).

**Rechenweg KI:** Foto 1.600 Zeichen-Einheiten (Token) rein, 600 raus bei Gemini 3.5 Flash-Lite (0,30 / 2,50 $ je Million) ≈ 0,002 $ [9]. Textfrage 5.000 rein (gemessen seit 3.222, vorher 7.500), 1.500 raus bei Groq (0,33 / 0,71 $) ≈ 0,0027 $ [10]. Zusammen ≈ 0,025 $ je Nutzer und Monat.

| Aktive Nutzer | 100 | 1.000 | 10.000 |
|---|---|---|---|
| Firestore Zugriffe/Tag (lesen / schreiben) | 5.000 / 2.700 | 50.000 / 27.000 | 500.000 / 267.000 |
| Firebase im Monat [11][12] | 0 $ | unter 2 $ (Bezahltarif nötig) | etwa 20 $ |
| Netlify Downloads/Monat | 1 GB | 10 GB | 100 GB |
| Netlify Alt-Tarif / Punkte-Tarif [13][14] | 0 $ / 0 $ | 0 $ / 9 $ | 0 $ (Grenze) / 20 $ |
| KI im Monat | 2,50 $ | 25 $ | 250 $ |
| Apple-Konto im Jahr | 99 $ | 99 $ | 99 $ |
| **Summe im Jahr** | **etwa 130 $** | **etwa 400–530 $** | **etwa 3.300–3.600 $** |

Dazu einmalig Google 25 $. Google-Anmeldung ist bis 50.000 Nutzer im Monat frei [11].

- **Das meiste ist KI.** Nutzt sie nur jeder Vierte, sind es bei 10.000 Nutzern etwa 1.300 $ im Jahr.
- Firestore gratis: 50.000 Lese- und 20.000 Schreibzugriffe am Tag. Das reicht rechnerisch bis etwa 700 Nutzer. Ohne Bezahltarif steht dann das Speichern in der Wolke bis zum nächsten Tag.
- Gratis am Tag, gerechnet: Groq etwa 35 Textfragen (200.000 Tokens) [15], Cloudflare etwa 50 (10.000 Neurons) [16]. Ab einigen hundert Nutzern reicht das nicht. Vor 3.222 waren Fragen für Groq zu groß.
- Netlify: Der Alt-Tarif (Konten von vor dem 4.9.2025) hat 100 GB und 125.000 Funktionsaufrufe im Monat. Im Punkte-Tarif kostet **jede Veröffentlichung 15 von 300 Gratis-Punkten**. Im Alt-Tarif bleiben, nicht umstellen (geht nicht zurück).
- Die Preise außerhalb der Gratis-Mengen sind US-Listenpreise; für Europa nicht einzeln geprüft.

## Was von einem Verkauf übrig bleibt
Apple nimmt kleinen Anbietern 15 % (Anmeldung zum „Small Business Program“ nötig) [17], Google 10 % plus 5 % Abrechnung [18].

19,99 € − 19 % Umsatzsteuer − 15 % ≈ **14,28 €**. Vermutung: Ob und wie der Store die Umsatzsteuer abführt, vor dem Start prüfen.

Reines Rechenbeispiel, keine Prognose: 1.000 Nutzer, davon 3 % kaufen = 30 × 14,28 € ≈ 430 €. Das deckt die Kosten nur knapp und nur mit enger Gratis-KI.

## Was bei Einnahmen dazukommt (vor dem ersten Euro klären)
- **Händler-Angabe in der EU:** Anschrift, Telefon, Mail öffentlich (Apple) [19]; bei Google mit Einnahmen volle Anschrift [20].
- **Impressum** mit ladungsfähiger Anschrift [21].
- **Gewerbeanmeldung** vor Beginn, falls gewerblich [22]. Mit Gründungsberatung oder IHK klären.
- **Steuer:** Gewinn ist steuerpflichtig. Kleinunternehmer (keine Umsatzsteuer) bis 25.000 € im Vorjahr und 100.000 € im laufenden Jahr [23].
- **Gemini:** Für Nutzer in der EU ist nur der bezahlte Zugang erlaubt, und nicht für Angebote an unter 18-Jährige [24]. **Gilt schon heute, auch ohne Einnahmen.**
- **RepDB-Bilder:** auch in verkauften Apps erlaubt, mit sichtbarem Vermerk (ist drin). Nie als Vorlage für KI-Bilder oder -Videos [25]. Die 10 älteren Videos vor dem Einreichen entfernen (steht in [app-stores.md](app-stores.md)).
- **App:** Datenschutzseite, Regeln, Konto löschen um den Kauf ergänzen. Der Kauf muss auf neuen Geräten wiederherstellbar sein.
- **Freundes-Kreis:** Für die Web-Version wäre ein eigener Bezahlweg nötig. Erst einmal nur in den Store-Apps verkaufen.

## Quellen (abgerufen 25.12.2026)
1. https://www.gainslog.com/en/articles/hevy-app-review (Mitbewerber)
2. https://apps.apple.com/de/app/hevy-gym-trainingstagebuch/id1458862350
3. https://apps.apple.com/de/app/strong-workout-tracker-gym-log/id464254577
4. https://apps.apple.com/DE/app/id1462277793
5. https://www.peakbff.com/learn/fitbod-pricing (Mitbewerber)
6. https://apps.apple.com/de/app/fitbod-workout-gym-planner/id1041517543
7. https://developer.apple.com/app-store/review/guidelines/ (3.1.1)
8. https://support.google.com/googleplay/android-developer/answer/9858738
9. https://ai.google.dev/gemini-api/docs/pricing
10. https://console.groq.com/docs/model/openai/gpt-oss-120b
11. https://firebase.google.com/pricing
12. https://cloud.google.com/firestore/pricing
13. https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-legacy-plans/legacy-pricing-plans/
14. https://www.netlify.com/pricing.md und https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/
15. https://console.groq.com/docs/rate-limits
16. https://developers.cloudflare.com/workers-ai/platform/pricing/
17. https://developer.apple.com/support/apps-in-the-eu/
18. https://support.google.com/googleplay/android-developer/answer/16954621
19. https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/
20. https://support.google.com/googleplay/android-developer/answer/13628312
21. https://www.ihk.de/karlsruhe/fachthemen/recht/internetrecht/impressumspflichten-6266634
22. https://www.existenzgruendungsportal.de/Redaktion/DE/BMWK-Infopool/Antworten/Gruendungsplanung/Gewerbe-Genehmigungen/Dienstleistung/App-ueber-Apple-Store-verkaufen-Gewerbe-anmelden.html
23. https://www.ihk.de/stuttgart/fuer-unternehmen/recht-und-steuern/steuerrecht/umsatzsteuer-national/kleinunternehmerregelung-in-der-umsatzsteuer-1843632
24. https://ai.google.dev/gemini-api/terms
25. https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md

Apple 99 $/Jahr und Google 25 $ einmalig: aus [app-stores.md](app-stores.md) (Stand 24.12.).
