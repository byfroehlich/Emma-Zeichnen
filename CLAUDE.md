# Malen – Kinder-Mal-App

Private PWA für ein Vorschulkind auf dem iPad mit Stift (Querformat). Vite + TypeScript ohne Framework, keine Laufzeit-Abhängigkeiten. Details in README.md.

- Prüfen vor Commit: `npm run build` (tsc + vite build).
- Keine fremden Grafiken, Töne oder Code aus den Vorbild-Apps (Bini Bambini). Nur eigene SVGs, erzeugte Töne, System-Emoji.
- Neue Ausmalbilder: viewBox 800×600, nur Striche (`stroke="#222"`, Breite 9), jede Fläche geschlossen, sonst läuft der Farbeimer aus.
- Bedienelemente mindestens 64 px, wenig Text, alles wird vorgelesen.
- Nichts darf ins Netz gehen: kein Tracking, keine externen Ressourcen. Der Service Worker cached den kompletten Build.

## Offener Auftrag (30.11.2026)
Tierarzt nach Vorbild-Video umbauen: zuerst `docs/VORBILD_TIERARZT.md` lesen (Auswertung, Ablauf, Animationen, Töne, Fundort der Videos). **Noch nicht bauen** – erst Entwurf als PDF an Mathias, bauen nach Freigabe.
Entwurf liegt in `docs/Entwurf_Tierarzt.pdf` (Quelle `docs/ENTWURF_TIERARZT.html`), verschickt am 30.11.2026, wartet auf Freigabe und Antworten auf die 6 Fragen am Ende.
