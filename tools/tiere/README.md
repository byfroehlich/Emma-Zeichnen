# Generator für die Tierarzt-Tiere

Erzeugt `src/art/animals.ts` (11 Tiere mit Ankerpunkten). Braucht Python 3 mit `shapely` und Node mit Playwright (Chromium).

Im Ordner `tools/tiere/` ausführen, zwei Durchläufe (der zweite ergänzt Farbpunkte für kleine Flächen, die der erste Prüflauf findet):

```bash
python3 animals.py && node render.js && python3 animals.py && node render.js
```

Danach `animals.ts` nach `src/art/animals.ts` kopieren und `npm run build` prüfen. `render.js` schreibt Kontaktbögen (bunt und mit Ankerpunkten) und prüft Flächen und Anker.
