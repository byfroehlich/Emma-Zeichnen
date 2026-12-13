# Übergabe an Lisa – Emmas Mal-App

Stand: 13.12.2026. Bis hierhin gebaut von Claude für Mathias; ab jetzt arbeitet Lisa daran weiter.

## Worum es geht

Eine eigene Mal-App für Emma auf dem iPad, ohne Abo, ohne Werbung, ohne Käufe, und sie läuft auch ohne Internet.
Vorbild waren die Apps „Todli“ und „Malen für Kinder“ (Bini Bambini). Nachgebaut sind nur Ideen und Abläufe.
Bilder, Töne und Code sind alle selbst gemacht. Diese Regel gilt weiter (siehe unten).

- **App:** https://emma-zeichnen.vercel.app
- **Aufs iPad:** Link in **Safari** öffnen → Teilen → „Zum Home-Bildschirm“ → einmal mit Internet starten.
- **Code:** https://github.com/byfroehlich/Emma-Zeichnen (Zweig `main` = das, was online ist)

## Was die App kann

- **Ausmalen:** 20 Bilder. Antippen füllt eine Fläche. Dazu gibt es Filzstift, Pinsel, Wachsmalstift, Sticker, Radiergummi und Rückgängig.
- **Strichbreite:** dünn, mittel oder dick. Mit dem Apple Pencil wird der Strich je nach Druck breiter oder schmaler.
- **Freies Malen** auf einem leeren Blatt.
- **Nachmalen:** Formen, Zahlen 0–9, Buchstaben A–Z, mit grünem Startpunkt und Lob.
- **Tierarzt** (seit 13.12. online):
  - 11 Tiere: Hund, Katze, Hase, Panda, Bär, Löwe, Tiger, Chinchilla, Giraffe, Faultier, Koboldmaki.
  - Ablauf: Das Tier weint. Rechts liegen die Werkzeuge; Antippen klappt eine Karte auf, aus der man das Werkzeug aufs Tier zieht.
  - Danach füttern, dann ausmalen, dann den Haken tippen. Zum Schluss gibt es ein Abzeichen fürs Album „Meine Patienten“.
  - Augen und Mund sind animiert: weinen, zukneifen, kauen, lachen, zwinkern, blinzeln, dem Werkzeug nachschauen.
  - Zu Beginn sind 3 Tiere frei. Jedes geheilte Tier schaltet das nächste frei.
- **Belohnungen:**
  - Sterne schalten Farben, Muster und Sticker frei.
  - Fertige Bilder landen in „Meine Bilder“.
- **Elternbereich:**
  - Das ⚙️ oben rechts öffnet sich nach einer Rechenaufgabe.
  - Einstellbar sind Name, Musik, Sprache, Spielzeit-Limit und „alles freischalten“.

## Wie man weiterarbeitet

Am einfachsten mit **Claude Code** (https://claude.ai/code): das Repo auswählen und auf Deutsch sagen, was geändert werden soll.
Claude liest beim Start automatisch die Datei `CLAUDE.md` mit den Regeln und dem Stand.

Der Ablauf für jede Änderung:

1. **Pull Request:** Claude baut die Änderung auf einem eigenen Zweig und öffnet einen Pull Request.
2. **Vorschau:** Vercel baut dazu automatisch eine Vorschau; der Link steht im Pull Request.
3. **Testen:** Die Vorschau auf dem iPad ausprobieren, am besten mit Emma.
4. **Online stellen:** Passt alles, den Pull Request mergen. Nach ein bis zwei Minuten ist die Änderung auf emma-zeichnen.vercel.app.
5. **Auf dem iPad:** Die App einmal mit Internet öffnen, schließen und neu starten. Erst dann lädt sie die neue Version.

Ohne Claude geht es auch:

```bash
npm install
npm run dev     # Entwicklungsserver; im gleichen WLAN auf dem iPad http://<Rechner-IP>:5173
npm run build   # Prüfung + Build (muss vor jedem Commit fehlerfrei durchlaufen)
```

## Zugänge

| Was | Wofür | Status |
|---|---|---|
| **GitHub** | Code ändern, Pull Requests mergen | Mathias lädt Lisa ein: Repo → Settings → Collaborators |
| **Vercel** | Veröffentlicht automatisch bei jedem Merge auf `main` | Kein eigener Zugang nötig. Das Projekt liegt in Mathias' Vercel-Konto. |
| **Higgsfield** | Nur, um neue Tierbilder oder die KI-Stimme zu erzeugen | Läuft über Mathias' Konto. Vorher mit ihm absprechen, es kostet Credits. |

## Was als Nächstes ansteht

Der Plan steht in `docs/Entwurf_Tierarzt.pdf`, Mathias hat ihn am 30.11. freigegeben. Gebaut wird in Paketen, nach jedem Paket kommt eine Vorschau zum Ausprobieren.

**Paket 1 ist fertig und online (13.12.).**

**Paket 2: Geschichte und restliche Werkzeuge** (geschätzt 3–4 Stunden Claude-Arbeit)

- **Krankenwagen:** fährt mit Blaulicht und Tatü-tata ins Bild.
- **Wartezimmer:** drei Tiere mit sichtbarer Verletzung. Antippen holt eines ins Behandlungszimmer, der Übergang ist eine Schiebetür. Das Wartezimmer ersetzt die jetzige Tierauswahl, der Album-Knopf kommt dorthin.
- **Drei neue Werkzeuge:**
  - Pinzette: Splitter aus der Pfote ziehen.
  - Thermometer, danach Medizin-Löffel: Fieber.
  - Taschentuch: Schnupfennase, das Tier niest.
- **Übergang aufheben:** Bis Paket 2 da ist, bekommen Bär, Panda, Tiger, Chinchilla, Giraffe, Faultier und Koboldmaki ersatzweise Wunde, Schmutz oder Beule (Funktion `injuriesOf()` in `src/vet/roster.ts`). Mit Paket 2 kommt das weg, dann gelten die Fälle aus `src/vet/cases.ts`.

**Paket 3: Stimme** (geschätzt 1–2 Stunden)

- Die iPad-Systemstimme klingt schlecht. Geplant ist eine natürliche KI-Stimme. Alle etwa 300 Sätze werden einmal erzeugt und als Audiodateien in die App gelegt, damit es offline funktioniert. Kosten: etwa 90–100 Higgsfield-Credits.
- Es gibt drei Hörproben (Petra, Helena, Luna). Mathias hat die Auswahl an Claude übergeben, entschieden ist noch nichts. Wer die Proben anhören kann, sollte selbst auswählen.
- Dafür müssen die Sätze zentral gesammelt werden; heute sind sie über den Code verteilt (`say(...)`).

**Kleinere offene Punkte**

- Faultier und Koboldmaki: Im bunten Vorschaubild ist der Ast rosa statt braun (Farbzuordnung in `tools/tiere-ki/build.py`).
- Beim Hund sind Kopf, Ohren und Körper eine einzige Fläche. Ein Tipp färbt ihn ganz.
- Die Zehenballen sind zum Antippen klein, mit dem Stift ausmalen geht aber.
- Ausmalbilder (nicht Tierarzt) und Startseite sind noch im ersten, schlichteren Stil. Idee: den bunteren Stil des Vorbilds übernehmen, mit kräftigeren Farben, Wachsmalstiften als Farbauswahl und einer zeigenden Hand als Hilfe.

## Wichtige Regeln

- **Nichts aus den Vorbild-Apps übernehmen:** keine Bilder, keine Töne, kein Code. Nachbauen ist nur bei Ideen und Abläufen erlaubt.
- **Offline und privat:** kein Tracking, keine Werbung, keine Verbindungen ins Netz zur Laufzeit.
- **Für Vorschulkinder:** Knöpfe mindestens 64 px groß, wenig Text, alles wird vorgelesen.
- **Vor jedem Commit:** `npm run build` muss fehlerfrei durchlaufen.

## Kosten bisher

- **Higgsfield, Tierbilder:** 24 Credits (12 Bilder zu je 2 Credits: 2 Hund-Entwürfe und 10 weitere Tiere).
- **Higgsfield, Stimmproben:** knapp 1 Credit.
- **Vercel und GitHub:** kostenlos.

## Wo was liegt

| Pfad | Inhalt |
|---|---|
| `CLAUDE.md` | Regeln und aktueller Stand, liest Claude automatisch |
| `README.md` | Technischer Überblick |
| `docs/Entwurf_Tierarzt.pdf` | Freigegebener Plan für den Tierarzt (Pakete, Tiere, Verletzungen, Skizzen) |
| `docs/VORBILD_TIERARZT.md` | Auswertung des Vorbild-Videos |
| `src/screens/` | Die Bildschirme (Start, Ausmalen, Nachmalen, Tierarzt, Album …) |
| `src/vet/` | Tierarzt: Fälle (`cases.ts`), Verletzungen (`injuries.ts`), Gesicht (`face.ts`), Freischalten (`roster.ts`) |
| `src/paint/` | Mal-Technik: Stift, Füllen, Muster |
| `src/art/` | Ausmalbilder und Tierdaten (`animals.ts` wird erzeugt, nicht von Hand ändern) |
| `public/tiere/` | Strichbilder der 11 Tiere |
| `tools/tiere-ki/` | Skripte, die aus einem KI-Bild ein Tier für die App machen (README dort) |

## Stolperfallen

- **Updates auf dem iPad:** Die App merkt sich alles für den Offline-Betrieb. Eine neue Version kommt erst an, wenn die App einmal mit Internet geöffnet und dann neu gestartet wird.
- **Emmas Spielstand** (Sterne, Bilder, Album) liegt nur auf dem iPad. Wird die App vom Home-Bildschirm gelöscht, ist er weg.
- **Das Repo ist öffentlich.** Jeder kann Code und Bilder sehen, auch Emmas Namen. Unter Settings → Change visibility lässt es sich privat stellen; Vercel funktioniert danach weiter.
- **Neue Tiere** müssen im Stil zu den bisherigen passen: Higgsfield, Modell Nano Banana 2, Hund-Bild als Referenz. Das genaue Vorgehen steht in `tools/tiere-ki/README.md`. Wenn Nase und Mund an einer Linie hängen (wie beim Tiger), braucht es eine Hand-Angabe in `prep.py`.
- **Higgsfield-Tageslimit:** Am 01.12. war das Tageslimit erreicht, Mathias' Abo lief in einer Kulanzzeit. Kommt die Meldung wieder, hilft nur warten bis zum nächsten Tag oder den Plan aktualisieren.
- **Vorbild-Videos** liegen nicht im Repo, sondern in Mathias' iCloud: `10_PRIVAT/16_Familie/Emma/Mal_App/Vorbild_Todli_2026-11-30`.
