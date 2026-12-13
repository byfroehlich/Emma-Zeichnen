# Malen – Kinder-Mal-App

Private PWA für ein Vorschulkind auf dem iPad mit Stift (Querformat). Vite + TypeScript ohne Framework, keine Laufzeit-Abhängigkeiten. Details in README.md.

- Prüfen vor Commit: `npm run build` (tsc + vite build).
- Keine fremden Grafiken, Töne oder Code aus den Vorbild-Apps (Bini Bambini). Nur eigene SVGs, erzeugte Töne, System-Emoji.
- Neue Ausmalbilder: viewBox 800×600, nur Striche (`stroke="#222"`, Breite 9), jede Fläche geschlossen, sonst läuft der Farbeimer aus.
- Bedienelemente mindestens 64 px, wenig Text, alles wird vorgelesen.
- Nichts darf ins Netz gehen: kein Tracking, keine externen Ressourcen. Der Service Worker cached den kompletten Build.

## Stand und nächste Schritte (13.12.2026)
Projekt geht an Lisa (Emmas Mama) über – Überblick, Zugänge, offene Punkte und Stolperfallen in `ÜBERGABE.md`.
Tierarzt nach freigegebenem Entwurf `docs/Entwurf_Tierarzt.pdf` (Hintergrund: `docs/VORBILD_TIERARZT.md`):
Ausmalen = antippen füllt, Stift malt zusätzlich; Reihenfolge und Tiere wie im Entwurf, 3 Tiere frei;
Album als Knopf im Tierarzt; Bau in Paketen 1 → 2 → 3 mit Vorschau nach jedem.
Paket 1 ist online (13.12.). Als Nächstes Paket 2 (Krankenwagen, Wartezimmer, Tür, Pinzette/Thermometer/Taschentuch),
dann Paket 3 (KI-Stimme, offline als Audiodateien).
Tiere: eigene KI-Strichbilder, Aufbereitung in `tools/tiere-ki/` (README dort), Bilder in `public/tiere/`; alle 11 fertig.
Bis Paket 2 da ist, ersetzt `injuriesOf()` fehlende Werkzeuge (Splitter→Wunde, Schnupfen→Schmutz, Fieber→Beule).
