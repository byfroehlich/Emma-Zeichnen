// Malfläche: Farbebene unten, Linienebene (Vorlage) oben, damit Linien nie übermalt werden.
// Werkzeuge: Filzstift, Pinsel, Wachsmalstift, Füllen, Radierer, Sticker. Rückgängig über Schnappschüsse.
import { sfx } from "../audio";
import type { PatternId } from "../rewards";
import { attachStrokeInput, type InputPoint } from "./input";
import { barrierFromAlpha, barrierFromColor, floodRegion } from "./fill";
import { paintStyle, rainbowGradient, RAINBOW } from "./patterns";

/** auto: Antippen füllt eine Fläche, mit dem Stift ziehen malt (Filzstift). */
export type Tool = "filzstift" | "pinsel" | "wachs" | "fuellen" | "radierer" | "sticker" | "auto";

export const W = 1600;
export const H = 1200;
const UNDO_DEPTH = 8;

export function svgDocument(inner: string, w = W, h = H): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="${w}" height="${h}">${inner}</svg>`;
}

export function loadSvgImage(inner: string, w = W, h = H): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svgDocument(inner, w, h)], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function makeCanvas(w = W, h = H): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** iOS gibt Canvas-Speicher erst frei, wenn die Größe 0 ist. */
export function releaseCanvas(c: HTMLCanvasElement): void {
  c.width = 0;
  c.height = 0;
}

export interface SurfaceOptions {
  lineArt?: string;
  /** Wird nach jeder abgeschlossenen Aktion aufgerufen. */
  onAction?: () => void;
  /** Hintergrund (Fläche, die den Rand berührt) nicht füllen, z. B. beim Tier im Tierarzt-Spiel. */
  keepBackground?: boolean;
}

export class PaintSurface {
  readonly el: HTMLDivElement;
  readonly paint: HTMLCanvasElement;
  readonly lines: HTMLCanvasElement;
  readonly fx: HTMLCanvasElement;
  readonly pg: CanvasRenderingContext2D;
  readonly fxg: CanvasRenderingContext2D;
  tool: Tool = "filzstift";
  color = "#e53935";
  pattern: PatternId = "voll";
  sticker = "⭐";
  /** Strichbreite: 0.45 dünn, 1 mittel, 2 dick */
  size = 1;
  actions = 0;
  /** Darf gemalt werden? (z. B. im Tierarzt-Spiel phasenweise aus) */
  enabled = true;

  private barrier: Uint8Array | null = null;
  private undoStack: HTMLCanvasElement[] = [];
  private spare: HTMLCanvasElement[] = [];
  private last: InputPoint | null = null;
  private lastMid: { x: number; y: number } | null = null;
  private strokeLen = 0;
  private crayonStamps = new Map<string, HTMLCanvasElement>();
  private detach: () => void;
  private opts: SurfaceOptions;
  private fillQueue: Promise<unknown> = Promise.resolve();

  constructor(opts: SurfaceOptions = {}) {
    this.opts = opts;
    this.el = document.createElement("div");
    this.el.className = "surface";
    this.paint = makeCanvas();
    this.lines = makeCanvas();
    this.fx = makeCanvas();
    this.paint.className = "layer";
    this.lines.className = "layer";
    this.fx.className = "layer";
    this.el.append(this.paint, this.lines, this.fx);
    // desynchronized: geringere Latenz, wo der Browser es kann
    this.pg = (this.paint.getContext("2d", { desynchronized: true, willReadFrequently: false }) ??
      this.paint.getContext("2d"))!;
    this.fxg = this.fx.getContext("2d")!;
    this.pg.lineCap = "round";
    this.pg.lineJoin = "round";

    this.detach = attachStrokeInput(this.el, (cx, cy) => this.toCanvas(cx, cy), {
      start: (p) => this.start(p),
      move: (pts) => this.move(pts),
      end: () => this.end(),
      cancel: () => {
        this.undo(true);
        this.last = null;
      },
    });
  }

  async ready(): Promise<void> {
    if (!this.opts.lineArt) return;
    // Vorlage ist entweder SVG-Inhalt oder der Pfad zu einem Strichbild (PNG)
    const img = /\.(png|webp)$/.test(this.opts.lineArt) ? await loadImage(this.opts.lineArt) : await loadSvgImage(this.opts.lineArt);
    const lg = this.lines.getContext("2d", { willReadFrequently: true })!;
    lg.drawImage(img, 0, 0, W, H);
    this.barrier = barrierFromAlpha(lg.getImageData(0, 0, W, H).data);
  }

  /** Weiße Grundfläche für alles innerhalb der Vorlage (Hintergrund bleibt frei), als eigene Ebene. */
  makeBase(color = "#ffffff"): HTMLCanvasElement | null {
    if (!this.barrier) return null;
    const bg = floodRegion(this.barrier, W, H, 1, 1, 0);
    const c = makeCanvas();
    c.className = "layer";
    const g = c.getContext("2d")!;
    const img = g.createImageData(W, H);
    const n = parseInt(color.slice(1), 16);
    for (let i = 0; i < W * H; i++) {
      if (bg?.mask[i]) continue;
      const j = i * 4;
      img.data[j] = n >> 16;
      img.data[j + 1] = (n >> 8) & 255;
      img.data[j + 2] = n & 255;
      img.data[j + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.el.prepend(c);
    return c;
  }

  toCanvas(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.el.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }

  destroy(): void {
    this.detach();
    for (const c of [this.paint, this.lines, this.fx, ...this.undoStack, ...this.spare, ...this.crayonStamps.values()]) releaseCanvas(c);
    this.undoStack = [];
    this.spare = [];
    this.crayonStamps.clear();
  }

  // ---------- Rückgängig ----------

  snapshot(): void {
    const c = this.spare.pop() ?? (this.undoStack.length >= UNDO_DEPTH ? this.undoStack.shift()! : makeCanvas());
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, W, H);
    g.drawImage(this.paint, 0, 0);
    this.undoStack.push(c);
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  undo(silent = false): void {
    const c = this.undoStack.pop();
    if (!c) return;
    this.pg.globalCompositeOperation = "copy";
    this.pg.drawImage(c, 0, 0);
    this.pg.globalCompositeOperation = "source-over";
    this.spare.push(c);
    if (!silent) {
      this.actions = Math.max(0, this.actions - 1);
      sfx("tap");
      this.opts.onAction?.();
    }
  }

  clearAll(): void {
    this.snapshot();
    this.pg.clearRect(0, 0, W, H);
    this.opts.onAction?.();
  }

  // ---------- Striche ----------

  private autoStart: InputPoint | null = null;
  private autoMoved = 0;

  /** Werkzeug, mit dem gerade gezeichnet wird (bei "auto" der Filzstift). */
  private get drawTool(): Tool {
    return this.tool === "auto" ? "filzstift" : this.tool;
  }

  private start(p: InputPoint): void {
    if (!this.enabled) return;
    if (this.tool === "auto") {
      this.autoStart = p;
      this.autoMoved = 0;
      // Finger: nur antippen (füllen); Stift: malt, ein kurzer Tipp füllt
      if (!p.pen) return;
    }
    if (this.tool === "fuellen") {
      // Füllungen nacheinander abarbeiten, damit Schnappschüsse sauber bleiben
      this.fillQueue = this.fillQueue.then(() => this.fill(p.x, p.y));
      return;
    }
    if (this.tool === "sticker") {
      this.stamp(p);
      return;
    }
    this.snapshot();
    this.last = p;
    this.lastMid = { x: p.x, y: p.y };
    this.strokeLen = 0;
    // Punkt beim Antippen
    this.segment(p, p, p);
  }

  private move(points: InputPoint[]): void {
    if (this.autoStart) {
      for (const p of points) this.autoMoved = Math.max(this.autoMoved, Math.hypot(p.x - this.autoStart.x, p.y - this.autoStart.y));
    }
    if (!this.last || !this.enabled) return;
    for (const p of points) {
      const prev = this.last;
      const d = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (d < 1.2) continue;
      this.strokeLen += d;
      this.segment(prev, p, this.lastMid!);
      this.lastMid = { x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 };
      this.last = p;
    }
  }

  private end(): void {
    if (this.autoStart) {
      const p = this.autoStart;
      this.autoStart = null;
      if (this.autoMoved < 14) {
        // Tipp: einen evtl. gemalten Punkt zurücknehmen und die Fläche füllen
        if (this.last) {
          this.last = null;
          this.undo(true);
        }
        this.fillQueue = this.fillQueue.then(() => this.fill(p.x, p.y));
        return;
      }
    }
    if (!this.last) return;
    this.last = null;
    this.actions++;
    this.opts.onAction?.();
  }

  private width(p: InputPoint): number {
    const base = { filzstift: 18, pinsel: 40, wachs: 28, radierer: 60 }[this.drawTool as "filzstift"] ?? 16;
    // Stift: Druck macht den Strich deutlich schmaler oder breiter (leicht ≈ ein Drittel, fest ≈ doppelt)
    const pressure = p.pen ? 0.3 + p.pressure * 1.5 : 1;
    return base * this.size * pressure;
  }

  private strokeStyle(): string | CanvasPattern {
    if (this.pattern === "regenbogen") {
      return RAINBOW[Math.floor(this.strokeLen / 60) % RAINBOW.length];
    }
    return paintStyle(this.pg, this.pattern, this.color);
  }

  /** Glatte Kurve: von der letzten Mitte über den letzten Punkt zur neuen Mitte. */
  private segment(a: InputPoint, b: InputPoint, fromMid: { x: number; y: number }): void {
    const g = this.pg;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const w = (this.width(a) + this.width(b)) / 2;

    if (this.drawTool === "wachs") {
      this.crayon(fromMid, a, a === b ? b : mid, b, w);
      return;
    }
    g.save();
    if (this.drawTool === "radierer") g.globalCompositeOperation = "destination-out";
    g.strokeStyle = this.drawTool === "radierer" ? "#000" : this.strokeStyle();
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    if (a === b) {
      g.moveTo(a.x, a.y);
      g.lineTo(a.x + 0.01, a.y);
    } else {
      g.moveTo(fromMid.x, fromMid.y);
      g.quadraticCurveTo(a.x, a.y, mid.x, mid.y);
    }
    g.stroke();
    g.restore();
  }

  // Wachsmalstift: körnige Stempel. Neigung macht den Stempel breiter und lockerer (Stift auf der Seite).
  private crayonStamp(color: string): HTMLCanvasElement {
    const hit = this.crayonStamps.get(color);
    if (hit) return hit;
    const s = 64;
    const c = makeCanvas(s, s);
    const g = c.getContext("2d")!;
    g.fillStyle = color;
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (s / 2 - 2);
      g.globalAlpha = 0.25 + Math.random() * 0.6;
      const d = 1 + Math.random() * 2.2;
      g.fillRect(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r, d, d);
    }
    this.crayonStamps.set(color, c);
    return c;
  }

  private crayon(from: { x: number; y: number }, ctrl: InputPoint, to: { x: number; y: number }, p: InputPoint, w: number): void {
    const g = this.pg;
    const color = this.pattern === "regenbogen" ? RAINBOW[Math.floor(this.strokeLen / 60) % RAINBOW.length] : this.color;
    const stamp = this.crayonStamp(color);
    const tilt = Math.min(1, Math.hypot(p.tiltX, p.tiltY) / 60);
    const angle = Math.atan2(p.tiltY, p.tiltX);
    const len = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y) + Math.hypot(ctrl.x - from.x, ctrl.y - from.y) * 0.3);
    const step = Math.max(2, w * 0.18);
    const n = Math.ceil(len / step);
    g.save();
    g.globalAlpha = 0.55 - tilt * 0.2;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * ctrl.x + t * t * to.x;
      const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * ctrl.y + t * t * to.y;
      g.setTransform(1, 0, 0, 1, x, y);
      g.rotate(angle + Math.random() * 0.4);
      g.scale(1 + tilt * 1.4, 1 - tilt * 0.3);
      g.rotate(Math.random() * Math.PI * 2);
      g.drawImage(stamp, -w / 2, -w / 2, w, w);
    }
    g.restore();
  }

  private stamp(p: InputPoint): void {
    this.snapshot();
    const size = p.pen ? 90 + p.pressure * 80 : 130;
    const g = this.pg;
    g.save();
    g.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.translate(p.x, p.y);
    g.rotate((Math.random() - 0.5) * 0.4);
    g.fillText(this.sticker, 0, 0);
    g.restore();
    sfx("pop");
    this.actions++;
    this.opts.onAction?.();
  }

  // ---------- Füllen ----------

  async fill(x: number, y: number): Promise<boolean> {
    let barrier = this.barrier;
    if (!barrier) {
      const data = this.pg.getImageData(0, 0, W, H).data;
      barrier = barrierFromColor(data, W, x, y);
    }
    const region = floodRegion(barrier, W, H, x, y);
    if (!region || region.count < 30) return false;
    const { mask, x0, y0, x1, y1 } = region;
    if (this.opts.keepBackground && (x0 <= 0 || y0 <= 0 || x1 >= W - 1 || y1 >= H - 1)) return false;
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;

    // Füllung im Rechteck des Bereichs vorbereiten
    const fc = makeCanvas(bw, bh);
    const fg = fc.getContext("2d")!;
    fg.translate(-x0, -y0);
    fg.fillStyle = this.pattern === "regenbogen" ? rainbowGradient(fg, y0, y1) : paintStyle(fg, this.pattern, this.color);
    fg.fillRect(x0, y0, bw, bh);
    fg.setTransform(1, 0, 0, 1, 0, 0);

    // Maske anwenden
    const mc = makeCanvas(bw, bh);
    const mg = mc.getContext("2d")!;
    const md = mg.createImageData(bw, bh);
    for (let yy = 0; yy < bh; yy++) {
      const src = (yy + y0) * W + x0;
      const dst = yy * bw;
      for (let xx = 0; xx < bw; xx++) if (mask[src + xx]) md.data[(dst + xx) * 4 + 3] = 255;
    }
    mg.putImageData(md, 0, 0);
    fg.globalCompositeOperation = "destination-in";
    fg.drawImage(mc, 0, 0);
    releaseCanvas(mc);

    this.snapshot();
    sfx("fill");
    // Kreis wächst vom Tipp-Punkt aus – sieht nach "Farbe läuft hinein" aus
    const maxR = Math.max(Math.hypot(x - x0, y - y0), Math.hypot(x - x1, y - y0), Math.hypot(x - x0, y - y1), Math.hypot(x - x1, y - y1));
    const dur = Math.min(450, 160 + maxR * 0.5);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - t0) / dur));
        const r = maxR * (1 - Math.pow(1 - t, 2)) + 2;
        const g = this.pg;
        g.save();
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.clip();
        g.drawImage(fc, x0, y0);
        g.restore();
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    releaseCanvas(fc);
    this.actions++;
    this.opts.onAction?.();
    return true;
  }

  // ---------- Export ----------

  /** Fertiges Bild (weißer Hintergrund + Farbe + Linien) als PNG, verkleinert für die Galerie. */
  toBlob(scale = 0.5, extra?: (g: CanvasRenderingContext2D) => void): Promise<Blob> {
    const c = makeCanvas(W * scale, H * scale);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.scale(scale, scale);
    g.drawImage(this.paint, 0, 0);
    g.drawImage(this.lines, 0, 0);
    extra?.(g);
    return new Promise((resolve, reject) =>
      c.toBlob((b) => {
        releaseCanvas(c);
        b ? resolve(b) : reject(new Error("toBlob"));
      }, "image/png"),
    );
  }

  private interiorSample: number[] | null = null;

  /** Anteil der bemalten Innenfläche der Vorlage (ohne Hintergrund und Linien), Stichprobe. */
  interiorCoverage(): number {
    if (!this.barrier) return this.coverage();
    if (!this.interiorSample) {
      const bg = floodRegion(this.barrier, W, H, 1, 1, 0);
      this.interiorSample = [];
      for (let i = 0; i < W * H; i += 53) if (!this.barrier[i] && !bg?.mask[i]) this.interiorSample.push(i);
    }
    const d = this.pg.getImageData(0, 0, W, H).data;
    let hit = 0;
    for (const i of this.interiorSample) if (d[i * 4 + 3] > 0) hit++;
    return this.interiorSample.length ? hit / this.interiorSample.length : 0;
  }

  /** Anteil bemalter Fläche (grobe Stichprobe), um "Fertig" ohne Malen zu vermeiden. */
  coverage(): number {
    const d = this.pg.getImageData(0, 0, W, H).data;
    let n = 0, hit = 0;
    for (let i = 3; i < d.length; i += 4 * 97) {
      n++;
      if (d[i] > 0) hit++;
    }
    return hit / n;
  }
}
