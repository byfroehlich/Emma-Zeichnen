# Malen – Kinder-Mal-App

Private PWA für ein Vorschulkind auf dem iPad mit Stift (Querformat). Vite + TypeScript ohne Framework, keine Laufzeit-Abhängigkeiten. Details in README.md.

- Prüfen vor Commit: `npm run build` (tsc + vite build).
- Keine fremden Grafiken, Töne oder Code aus den Vorbild-Apps (Bini Bambini). Nur eigene SVGs, erzeugte Töne, System-Emoji.
- Neue Ausmalbilder: viewBox 800×600, nur Striche (`stroke="#222"`, Breite 9), jede Fläche geschlossen, sonst läuft der Farbeimer aus.
- Bedienelemente mindestens 64 px, wenig Text, alles wird vorgelesen.
- Nichts darf ins Netz gehen: kein Tracking, keine externen Ressourcen. Der Service Worker cached den kompletten Build.

## Offener Auftrag (30.11.2026)
Tierarzt nach Vorbild-Video umbauen: zuerst `docs/VORBILD_TIERARZT.md` lesen (Auswertung, Ablauf, Animationen, Töne, Fundort der Videos). **Noch nicht bauen** – erst Entwurf als PDF an Mathias, bauen nach Freigabe.
Entwurf liegt in `docs/Entwurf_Tierarzt.pdf` (Quelle `docs/ENTWURF_TIERARZT.html`), am 30.11.2026 freigegeben:
Ausmalen = antippen füllt, Stift malt zusätzlich; Reihenfolge und Tiere wie im Entwurf, 3 Tiere frei;
Album als Knopf im Tierarzt; Stimme sucht Claude aus; Bau in Paketen 1 → 2 → 3 mit Vorschau nach jedem.
Stand: Paket 1 gebaut (Leiste+Karte, Schmutz/Wunde/Verband/Beule, Essen, Ausmalen+Haken, Abzeichen+Album).
Paket 2 (Krankenwagen, Wartezimmer, Tür, Pinzette/Thermometer/Taschentuch, übrige Tiere) wartet auf Mathias' Vorschau-OK.
Tiere (01.12.2026): eigene KI-Strichbilder statt Code-Zeichnungen, Aufbereitung in `tools/tiere-ki/` (README dort), Bilder in `public/tiere/`.
Fertig: Hund, Bär, Löwe, Chinchilla. Offen: Katze, Hase, Panda, Tiger, Giraffe, Faultier, Koboldmaki (Higgsfield-Tageslimit am 01.12. erreicht).
Bis Paket 2 da ist, ersetzt `injuriesOf()` fehlende Werkzeuge (Splitter→Wunde, Schnupfen→Schmutz, Fieber→Beule).
