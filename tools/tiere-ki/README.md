# Tiere für den Tierarzt (KI-Strichbilder)

Die Tiere sind eigene KI-Bilder (Higgsfield, Modell Nano Banana 2, 2k, 4:3), erzeugt als Ausmalbild-Strichzeichnung.
Der Hund ist die Stilvorlage; alle anderen Tiere wurden mit dem Hund als Referenzbild erzeugt ("Same drawing style … as the reference puppy").
Die Rohbilder liegen nicht im Repo (Ordner `raw/` beim Aufbereiten).

## Aufbereitung

Benötigt Python 3 mit numpy, scipy, Pillow, scikit-image. Im Arbeitsordner mit `raw/<id>.png`:

```bash
python3 prep.py <id> out      # Augen/Nase/Mund entfernen, offene Linien schließen, Ankerpunkte, Debug-Bild
python3 regdbg.py <id>        # Flächen mit Nummern anzeigen (für Farben in build.py)
python3 build.py <repo>       # public/tiere/<id>.png und src/art/animals.ts schreiben
```

Augen, Nase und Mund zeichnet die App animiert (`src/vet/face.ts`) an den erkannten Stellen.
In `build.py` stehen je Tier Fellfarbe und Farben einzelner Flächen (für das bunte Vorschaubild).
