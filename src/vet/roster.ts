// Welche Tiere es gibt, welche frei sind, und ihre bunten Vorschaubilder.
import { ANIMALS } from "../art/animals";
import type { Animal } from "../art/types";
import { barrierFromAlpha, floodRegion } from "../paint/fill";
import { loadImage, loadSvgImage, releaseCanvas } from "../paint/engine";
import { progress } from "../store";
import { h } from "../ui";
import { CASES, READY, type Injury } from "./cases";
import { faceSvg } from "./face";

const START_UNLOCKED = 3;

/** Alle gezeichneten Tiere in Freischalt-Reihenfolge. */
export function roster(): Animal[] {
  return ANIMALS.filter((a) => CASES[a.id]);
}

/** Verletzungen eines Tieres; solange ein Werkzeug noch fehlt (Paket 2), springt ein fertiges ein. */
export function injuriesOf(a: Animal): Injury[] {
  const stand: Record<string, Injury> = { splitter: "wunde", schnupfen: "schmutz", fieber: "beule" };
  const list = CASES[a.id].injuries.map((i) => (READY.includes(i) ? i : stand[i] ?? "schmutz"));
  return [...new Set(list)];
}

export function healed(a: Animal): boolean {
  return (progress.done[`tier:${a.id}`] ?? 0) > 0;
}

/** Anzahl freier Tiere: drei zum Start, jedes zum ersten Mal geheilte Tier schaltet das nächste frei. */
export function unlockedCount(): number {
  const list = roster();
  if (progress.unlockAll) return list.length;
  return Math.min(list.length, START_UNLOCKED + list.filter(healed).length);
}

// ---------- Bunte Vorschaubilder ----------

const thumbCache = new Map<string, Promise<string>>();

/** Tier in seinen natürlichen Farben mit fröhlichem Gesicht, als Bild-URL. */
export function animalThumb(a: Animal): Promise<string> {
  let p = thumbCache.get(a.id);
  if (!p) {
    p = renderThumb(a);
    thumbCache.set(a.id, p);
  }
  return p;
}

async function renderThumb(a: Animal): Promise<string> {
  const w = 800, hh = 600;
  const [lines, face] = await Promise.all([loadImage(a.art), loadSvgImage(faceSvg(a, "happy"), w, hh)]);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = hh;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(lines, 0, 0, w, hh);
  const barrier = barrierFromAlpha(g.getImageData(0, 0, w, hh).data);
  g.clearRect(0, 0, w, hh);
  const img = g.createImageData(w, hh);
  for (const pt of a.colors) {
    const r = floodRegion(barrier, w, hh, pt.x, pt.y, 2);
    if (!r) continue;
    const n = parseInt(pt.c.slice(1), 16);
    for (let i = 0; i < r.mask.length; i++) {
      if (!r.mask[i]) continue;
      const j = i * 4;
      img.data[j] = n >> 16;
      img.data[j + 1] = (n >> 8) & 255;
      img.data[j + 2] = n & 255;
      img.data[j + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.drawImage(lines, 0, 0, w, hh);
  g.drawImage(face, 0, 0, w, hh);
  const url = c.toDataURL("image/png");
  releaseCanvas(c);
  return url;
}

export function thumbImg(a: Animal, cls = ""): HTMLImageElement {
  const img = h("img", { alt: "", draggable: "false", class: cls });
  void animalThumb(a).then((u) => (img.src = u));
  return img;
}

