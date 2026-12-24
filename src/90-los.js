/* ---------- Erstes Zeichnen (ab 3.149) ---------- */
// Läuft als letzter Teil. Vorher zeichnete 40-start.js schon, bevor die Werte aus 41 bis 44 da waren: Wer die App auf einer Übungsseite
// neu lud, bekam eine leere Seite (STAG_TAGE „before initialization“).
const pauseVorher = ls.get("kb-timer", null); if (S.aktiv && pauseVorher && pauseVorher.ende > jetzt()) S.timer = pauseVorher; /* ab 3.159 */
ansichtWiederherstellen(); render(); tick();
einladungAusAdresse(); window.addEventListener("hashchange", einladungAusAdresse); healthAusAdresse(); window.addEventListener("hashchange", healthAusAdresse); teilenAusAdresse(); window.addEventListener("hashchange", teilenAusAdresse); /* ab 3.157 */ /* ab 3.115 */ // Freunde-Einladung …/#freund-<uid> (ab 3.7)
