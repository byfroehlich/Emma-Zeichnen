# Malen – Kinder-Mal-App (privat)

Neu hier? Zuerst `ÜBERGABE.md` lesen.

Eigene Mal-App für zu Hause: ohne Abo, ohne Käufe, ohne Werbung, läuft offline. Gebaut als Web-App (PWA) für das iPad mit Stift, im Querformat.

## Was drin ist

- **Ausmalen:** 20 eigene Strichzeichnungen. Farbeimer füllt eine Fläche (Flood-Fill auf der Linienmaske, Linien bleiben immer oben), dazu Filzstift, Pinsel, Wachsmalstift, Sticker, Radiergummi, Rückgängig (8 Schritte).
- **Freies Malen:** leeres Blatt, gleiche Werkzeuge.
- **Nachmalen:** 9 Formen, Zahlen 0–9, Buchstaben A–Z. Grüner Startpunkt mit Pfeil, ein Punkt fährt den Weg vor, Toleranz einstellbar. Danach: Regenbogen-Glanz, Zahlen werden gezählt („Eins, zwei, drei“), Buchstaben mit Wort („A wie Apfel“).
- **Tierarzt:** 11 Tiere mit animiertem Gesicht. Werkzeuge aus der Leiste rechts aufs Tier ziehen (Waschlappen, Pflaster, Schere, Kühlpack), füttern, ausmalen, Abzeichen fürs Album „Meine Patienten“. Plan und nächste Schritte: `ÜBERGABE.md`.
- **Belohnungen:** Jedes fertige Bild gibt einen Stern. Sterne schalten Farben, Muster (Streifen, Punkte, Glitzer, Herzen, Regenbogen) und Sticker frei. Fertige Bilder landen in „Meine Bilder“, alles Freigeschaltete in der „Schatzkiste“.
- **Ton:** Spieluhr-Musik und Effekte werden im Browser erzeugt (keine Audiodateien, keine Lizenzfragen). Sprachführung und Lob über die deutsche Systemstimme des iPads (offline).
- **Eltern (⚙️ oben rechts, Rechenaufgabe):** Name, Musik/Sprache/Lautstärke, Nachmal-Schwierigkeit, „Nur Stift malt“, Spielzeit-Limit pro Tag, alles freischalten, Sterne zurücksetzen.

## Stift

- Druck steuert die Strichbreite (Filzstift, Pinsel, Wachs, Radierer, Sticker-Größe).
- Neigung macht den Wachsmalstift breiter und lockerer.
- Handballen: Sobald der Stift einmal benutzt wurde, malen Finger auf dem Bild nicht mehr (Einstellung „Automatisch“). Landet der Handballen vor dem Stift, wird dieser Strich verworfen. Menüs und Füttern gehen weiter mit dem Finger.
- Geringe Latenz über `getCoalescedEvents` und `desynchronized`-Canvas, wo verfügbar.

## Entwickeln

```bash
npm install
npm run dev      # im WLAN auf dem iPad testen: http://<rechner-ip>:5173
npm run build    # Typprüfung + Build nach dist/
```

`dist/` ist eine rein statische Seite inkl. Service Worker (`sw.js`, wird beim Build mit allen Dateien erzeugt).

## Aufs iPad

1. `dist/` auf einen HTTPS-Host legen (z. B. Vercel: Repo importieren, Framework „Vite“ wird erkannt; oder Netlify, Cloudflare Pages). Ohne HTTPS gibt es keinen Offline-Modus.
2. Auf dem iPad in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
3. Einmal online starten, danach läuft die App ohne Internet.
4. Update: neu deployen, App einmal mit Internet öffnen und neu starten.

Speicherstand (Sterne, Freischaltungen, Galerie) liegt in IndexedDB der Home-Bildschirm-App. Wird die App vom Home-Bildschirm gelöscht, ist er weg.

## Urheberrecht

Spielideen sind nachgebaut, nichts übernommen: alle Zeichnungen eigene SVGs (`src/art/`), Musik und Effekte per Web Audio erzeugt, Sprache über die Systemstimme, Sticker und Futter sind System-Emoji. Kein Code, keine Grafik, kein Ton aus den Originalen.

## Aufbau

- `src/paint/` Mal-Engine: Ebenen, Werkzeuge, Flood-Fill, Muster, Stifteingabe
- `src/screens/` Bildschirme
- `src/art/` Strichzeichnungen (viewBox 800×600, nur Linien, alle Flächen geschlossen)
- `src/trace/items.ts` Nachmal-Pfade (Feld 0..100, ein Pfad pro Strich in Schreibreihenfolge)
- `src/rewards.ts` was bei wie vielen Sternen frei wird
- `src/store.ts` IndexedDB
