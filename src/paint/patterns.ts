// Muster für Füllen und Malen: Streifen, Punkte, Glitzer, Herzen, Regenbogen.
import type { PatternId } from "../rewards";

const cache = new Map<string, CanvasPattern | string>();

export function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c * (1 - amount));
  return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 200;
}

function heart(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.9, y - s * 0.3, x - s * 0.35, y - s * 0.95, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.35, y - s * 0.95, x + s * 0.9, y - s * 0.3, x, y + s * 0.35);
  g.fill();
}

/** Liefert eine Füllung (Farbe oder Kachel-Muster). Regenbogen wird gesondert behandelt. */
export function paintStyle(g: CanvasRenderingContext2D, pattern: PatternId, color: string): CanvasPattern | string {
  if (pattern === "voll" || pattern === "regenbogen") return color;
  const key = `${pattern}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = pattern === "glitzer" ? 160 : 56;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const t = c.getContext("2d")!;
  const second = isLight(color) ? shade(color, 0.25) : tint(color, 0.55);

  switch (pattern) {
    case "streifen": {
      t.fillStyle = second;
      t.fillRect(0, 0, size, size);
      t.strokeStyle = color;
      t.lineWidth = size / 5;
      // Diagonalen im Abstand einer halben Kachel, damit das Muster nahtlos ist
      t.beginPath();
      for (let k = -2; k <= 2; k++) {
        t.moveTo(k * (size / 2), size);
        t.lineTo(k * (size / 2) + size, 0);
      }
      t.stroke();
      break;
    }
    case "punkte": {
      t.fillStyle = second;
      t.fillRect(0, 0, size, size);
      t.fillStyle = color;
      const r = size * 0.16;
      for (const [x, y] of [
        [size / 4, size / 4],
        [(3 * size) / 4, (3 * size) / 4],
      ])
        t.beginPath(), t.arc(x, y, r, 0, Math.PI * 2), t.fill();
      break;
    }
    case "glitzer": {
      t.fillStyle = color;
      t.fillRect(0, 0, size, size);
      // ein Hauch Verlauf, damit es schimmert
      const gr = t.createLinearGradient(0, 0, size, size);
      gr.addColorStop(0, "rgba(255,255,255,0.18)");
      gr.addColorStop(0.5, "rgba(255,255,255,0)");
      gr.addColorStop(1, "rgba(255,255,255,0.18)");
      t.fillStyle = gr;
      t.fillRect(0, 0, size, size);
      for (let i = 0; i < 70; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = Math.random() < 0.15 ? 2.6 : 1.2;
        t.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.95)" : Math.random() < 0.5 ? "#fff3b0" : tint(color, 0.7);
        t.beginPath();
        t.arc(x, y, r, 0, Math.PI * 2);
        t.fill();
        if (r > 2) {
          t.fillRect(x - 6, y - 0.6, 12, 1.2);
          t.fillRect(x - 0.6, y - 6, 1.2, 12);
        }
      }
      break;
    }
    case "herzen": {
      t.fillStyle = second;
      t.fillRect(0, 0, size, size);
      t.fillStyle = color;
      heart(t, size / 4, size / 4 + 2, size * 0.2);
      heart(t, (3 * size) / 4, (3 * size) / 4 + 2, size * 0.2);
      break;
    }
  }
  const p = g.createPattern(c, "repeat")!;
  cache.set(key, p);
  return p;
}

export const RAINBOW = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#29b6f6", "#1e63d6", "#8e44ad"];

/** Regenbogen-Verlauf über einen Bereich (von oben nach unten). */
export function rainbowGradient(g: CanvasRenderingContext2D, y0: number, y1: number): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, Math.max(y1, y0 + 1));
  RAINBOW.forEach((c, i) => {
    gr.addColorStop(i / RAINBOW.length, c);
    gr.addColorStop((i + 1) / RAINBOW.length - 0.0001, c);
  });
  return gr;
}

/** Kleines Vorschaubild für die Musterauswahl. */
export function patternSwatch(pattern: PatternId, color: string, size = 64): string {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = pattern === "regenbogen" ? rainbowGradient(g, 0, size) : paintStyle(g, pattern, color);
  g.fillRect(0, 0, size, size);
  return c.toDataURL();
}
