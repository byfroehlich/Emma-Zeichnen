// Flood-Fill auf einer Sperr-Maske (1 = Linie/Grenze).
// Danach wird der Bereich ein paar Pixel unter die Linie ausgedehnt, damit keine hellen Kantenreste bleiben.

export interface Region {
  mask: Uint8Array; // volle Größe w*h, 1 = gehört zum Bereich
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  count: number;
}

export function floodRegion(barrier: Uint8Array, w: number, h: number, sx: number, sy: number, grow = 3): Region | null {
  sx = Math.round(sx);
  sy = Math.round(sy);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
  if (barrier[sy * w + sx]) {
    // Tipp genau auf die Linie: nächstgelegenen freien Punkt suchen
    const near = nearestFree(barrier, w, h, sx, sy, 14);
    if (!near) return null;
    [sx, sy] = near;
  }

  const mask = new Uint8Array(w * h);
  let x0 = sx, x1 = sx, y0 = sy, y1 = sy, count = 0;
  const stack: number[] = [sx, sy];
  while (stack.length) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    let l = x;
    const row = y * w;
    if (mask[row + l] || barrier[row + l]) continue;
    while (l > 0 && !barrier[row + l - 1] && !mask[row + l - 1]) l--;
    let r = x;
    while (r < w - 1 && !barrier[row + r + 1] && !mask[row + r + 1]) r++;
    for (let i = l; i <= r; i++) mask[row + i] = 1;
    count += r - l + 1;
    if (l < x0) x0 = l;
    if (r > x1) x1 = r;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    for (const ny of [y - 1, y + 1]) {
      if (ny < 0 || ny >= h) continue;
      const nrow = ny * w;
      let inRun = false;
      for (let i = l; i <= r; i++) {
        const free = !barrier[nrow + i] && !mask[nrow + i];
        if (free && !inRun) {
          stack.push(i, ny);
          inRun = true;
        } else if (!free) inRun = false;
      }
    }
  }

  // Unter die Linie ausdehnen (nur in Sperr-Pixel hinein)
  for (let g = 0; g < grow; g++) {
    const ax0 = Math.max(0, x0 - 1), ax1 = Math.min(w - 1, x1 + 1);
    const ay0 = Math.max(0, y0 - 1), ay1 = Math.min(h - 1, y1 + 1);
    const add: number[] = [];
    for (let y = ay0; y <= ay1; y++) {
      for (let x = ax0; x <= ax1; x++) {
        const i = y * w + x;
        if (mask[i] || !barrier[i]) continue;
        if ((x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) || (y > 0 && mask[i - w]) || (y < h - 1 && mask[i + w])) add.push(i);
      }
    }
    for (const i of add) mask[i] = 1;
    count += add.length;
    x0 = ax0; x1 = ax1; y0 = ay0; y1 = ay1;
  }
  return { mask, x0, y0, x1, y1, count };
}

function nearestFree(barrier: Uint8Array, w: number, h: number, sx: number, sy: number, maxR: number): [number, number] | null {
  for (let r = 1; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const x = sx + dx, y = sy + dy;
        if (x >= 0 && y >= 0 && x < w && y < h && !barrier[y * w + x]) return [x, y];
      }
    }
  }
  return null;
}

/** Sperr-Maske aus einer Linienebene: deckende Pixel sind Grenze. */
export function barrierFromAlpha(data: Uint8ClampedArray, threshold = 110): Uint8Array {
  const out = new Uint8Array(data.length / 4);
  for (let i = 0, j = 3; i < out.length; i++, j += 4) out[i] = data[j] > threshold ? 1 : 0;
  return out;
}

/** Sperr-Maske für freies Malen ohne Vorlage: alles, was farblich deutlich vom Startpixel abweicht. */
export function barrierFromColor(data: Uint8ClampedArray, w: number, sx: number, sy: number, tol = 60): Uint8Array {
  const s = (Math.round(sy) * w + Math.round(sx)) * 4;
  const r = data[s], g = data[s + 1], b = data[s + 2], a = data[s + 3];
  const out = new Uint8Array(data.length / 4);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    const d = Math.abs(data[j] - r) + Math.abs(data[j + 1] - g) + Math.abs(data[j + 2] - b) + Math.abs(data[j + 3] - a);
    out[i] = d > tol ? 1 : 0;
  }
  return out;
}
