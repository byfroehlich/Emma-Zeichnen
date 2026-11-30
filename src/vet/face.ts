// Animiertes Gesicht über dem ausmalbaren Tierkörper: Augen blinzeln und schauen dem Finger
// bzw. dem gezogenen Gegenstand nach, der Mund zeigt die Stimmung, beim Füttern geht er auf und kaut.
import type { Animal } from "../art/types";

/**
 * sad: Tränen · ok: lächeln · happy: lachen · joy: Augen ^ ^ · ouch: "Au" · eat: genießerisch kauen
 * sleepy · squint: Augen zukneifen (Behandlung) · wink: zwinkern · beam: strahlen · skeptic: hungrig/skeptisch
 */
export type Mood = "sad" | "ok" | "happy" | "joy" | "ouch" | "eat" | "sleepy" | "squint" | "wink" | "beam" | "skeptic";

const NS = "http://www.w3.org/2000/svg";

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, ...kids: SVGElement[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
}

/** Gesicht als SVG-Text, für Vorschaubilder und das Galeriebild (statisch). */
export function faceSvg(a: Animal, mood: Mood = "happy"): string {
  const f = new Face(a);
  f.setMood(mood);
  const s = f.el.innerHTML;
  f.destroy();
  return s;
}

export class Face {
  readonly el: SVGSVGElement;
  private pupils: SVGGElement[] = [];
  private lids: SVGGElement[] = [];
  private mood: Mood = "ok";
  private blinkTimer = 0;
  private open = 0;
  private openEl: SVGEllipseElement;
  private tongueEl: SVGEllipseElement;
  private moodGroups: Record<string, SVGGElement> = {};

  constructor(private a: Animal) {
    const { mouth, cheeks } = a;
    const w = mouth.w;
    this.el = el("svg", { viewBox: "0 0 800 600", class: "face", "aria-hidden": "true" });
    const defs = el("defs");
    this.el.append(defs);

    // Bäckchen
    for (const c of cheeks) this.el.append(el("ellipse", { cx: c.x, cy: c.y, rx: 24, ry: 14, fill: "#ff7f9c", opacity: 0.45, class: "cheek" }));

    // Augen
    a.eyes.forEach((e, i) => {
      const clipId = `eyeclip-${a.id}-${i}-${Math.random().toString(36).slice(2, 6)}`;
      defs.append(el("clipPath", { id: clipId }, el("circle", { cx: 0, cy: 0, r: e.r - 2 })));
      const pupil = el(
        "g",
        { class: "pupil" },
        el("circle", { cx: 0, cy: 2, r: e.r * 0.68, fill: "#2a2133" }),
        el("circle", { cx: -e.r * 0.24, cy: -e.r * 0.22, r: e.r * 0.24, fill: "#fff" }),
        el("circle", { cx: e.r * 0.24, cy: e.r * 0.26, r: e.r * 0.1, fill: "#fff" }),
      );
      const side = i === 0 ? -1 : 1; // Außenseite des Auges
      const lash = (deg: number, len: number) => {
        const a = (deg * Math.PI) / 180;
        const x1 = Math.cos(a) * e.r * side, y1 = -Math.sin(a) * e.r;
        return el("line", { x1, y1, x2: x1 + Math.cos(a) * len * side, y2: y1 - Math.sin(a) * len, stroke: "#222", "stroke-width": 5, "stroke-linecap": "round" });
      };
      const lid = el(
        "g",
        { class: "lid" },
        el("g", { class: "lid-in" },
          el("circle", { cx: 0, cy: 0, r: e.r, fill: "#fff" }),
          el("g", { "clip-path": `url(#${clipId})` }, pupil),
          el("circle", { cx: 0, cy: 0, r: e.r, fill: "none", stroke: "#222", "stroke-width": 6 }),
          lash(35, 12),
          lash(60, 10),
          // Extra-Glanz beim Strahlen
          el("path", { class: "beam-spark", d: `M${e.r * 0.42} ${-e.r * 0.52} l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z`, fill: "#fff" }),
        ),
      );
      // zugekniffen > <
      const k = e.r * 0.6;
      const squint = el("path", { class: "squint-eye", d: i === 0 ? `M${-k} ${-k * 0.7} L${k} 0 L${-k} ${k * 0.7}` : `M${k} ${-k * 0.7} L${-k} 0 L${k} ${k * 0.7}`, fill: "none", stroke: "#222", "stroke-width": 8, "stroke-linecap": "round", "stroke-linejoin": "round" });
      // fröhlich zugekniffene Augen ^ ^
      const happyEye = el("path", { d: `M${-e.r * 0.8} ${e.r * 0.25} Q0 ${-e.r * 0.9} ${e.r * 0.8} ${e.r * 0.25}`, fill: "none", stroke: "#222", "stroke-width": 8, "stroke-linecap": "round", class: "joy-eye" });
      // Augenbraue nur bei Kummer: innen hoch
      const dir = i === 0 ? 1 : -1; // Richtung zur Gesichtsmitte
      const brow = { fill: "none", stroke: "#222", "stroke-width": 10, "stroke-linecap": "round" };
      const browSad = el("path", { d: `M${-e.r * 0.7 * dir} ${-e.r - 8} Q0 ${-e.r - 18} ${e.r * 0.75 * dir} ${-e.r - 30}`, class: "brow-sad", ...brow });
      const tear = el("path", { d: `M${e.r * 0.5 * -dir} ${e.r * 0.9} q-7 12 0 18 q7 -6 0 -18z`, fill: "#6ec6ff", stroke: "#3a8fd0", "stroke-width": 2, class: "tear" });
      const g = el("g", { transform: `translate(${e.x} ${e.y})`, class: "eye" }, browSad, lid, happyEye, squint, tear);
      this.el.append(g);
      this.pupils.push(pupil);
      this.lids.push(lid);
    });

    // Münder je Stimmung
    const M = (d: string, extra: Record<string, string | number> = {}) => el("path", { d, fill: "none", stroke: "#222", "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round", ...extra });
    const mg = el("g", { transform: `translate(${mouth.x} ${mouth.y})`, class: "mouth" });
    this.moodGroups.ok = el("g", {}, M(`M${-w} 0 Q0 ${w * 0.75} ${w} 0`));
    this.moodGroups.sad = el("g", {}, M(`M${-w * 0.75} 14 Q0 ${-w * 0.45} ${w * 0.75} 14`));
    const tongueClip = `tongue-${a.id}-${Math.random().toString(36).slice(2, 6)}`;
    const openPath = `M${-w} -2 Q0 ${w * 1.5} ${w} -2 Z`;
    defs.append(el("clipPath", { id: tongueClip }, el("path", { d: openPath })));
    this.moodGroups.happy = el(
      "g",
      {},
      el("path", { d: openPath, fill: "#8a2f45" }),
      el("g", { "clip-path": `url(#${tongueClip})` }, el("ellipse", { cx: 0, cy: w * 0.75, rx: w * 0.55, ry: w * 0.35, fill: "#ff8fa3" })),
      M(openPath, { "stroke-width": 6 }),
    );
    this.moodGroups.ouch = el("g", {}, el("ellipse", { cx: 0, cy: 8, rx: w * 0.32, ry: w * 0.4, fill: "#8a2f45", stroke: "#222", "stroke-width": 6 }));
    // Kauen: zwei Bilder im Wechsel (per CSS)
    this.moodGroups.eat = el(
      "g",
      { class: "chew" },
      el("g", { class: "chew-a" }, M(`M${-w * 0.7} 4 Q0 ${w * 0.5} ${w * 0.7} 4`)),
      el("g", { class: "chew-b" }, el("ellipse", { cx: 0, cy: 8, rx: w * 0.45, ry: w * 0.28, fill: "#8a2f45", stroke: "#222", "stroke-width": 6 })),
    );
    this.moodGroups.sleepy = el("g", {}, M(`M${-w * 0.4} 6 Q0 ${w * 0.3} ${w * 0.4} 6`));
    this.moodGroups.flat = el("g", {}, M(`M${-w * 0.45} 8 Q0 ${w * 0.12} ${w * 0.45} 4`));
    // Offener Mund, wenn Futter näher kommt
    this.openEl = el("ellipse", { cx: 0, cy: 10, rx: w * 0.7, ry: 4, fill: "#8a2f45", stroke: "#222", "stroke-width": 6 });
    this.tongueEl = el("ellipse", { cx: 0, cy: 14, rx: w * 0.4, ry: 2, fill: "#ff8fa3" });
    this.moodGroups.open = el("g", {}, this.openEl, this.tongueEl);
    for (const g of Object.values(this.moodGroups)) {
      g.style.display = "none";
      mg.append(g);
    }
    this.el.append(mg);
    this.setMood("ok");
    this.scheduleBlink();
  }

  setMood(m: Mood): void {
    this.mood = m;
    this.el.dataset.mood = m;
    this.render();
  }

  getMood(): Mood {
    return this.mood;
  }

  private render(): void {
    // Sichtbarkeit inline setzen, damit das Gesicht auch als statisches Bild stimmt
    const m = this.mood;
    const show = (sel: string, on: boolean) => this.el.querySelectorAll<SVGElement>(sel).forEach((e) => (e.style.display = on ? "" : "none"));
    const eyes = this.el.querySelectorAll<SVGGElement>(".eye");
    show(".brow-sad", m === "sad" || m === "ouch");
    show(".tear", m === "sad");
    show(".beam-spark", m === "beam");
    eyes.forEach((eye, i) => {
      const closed = m === "joy" || m === "eat" || (m === "wink" && i === 1);
      const kneif = m === "squint";
      (eye.querySelector(".joy-eye") as SVGElement).style.display = closed ? "" : "none";
      (eye.querySelector(".squint-eye") as SVGElement).style.display = kneif ? "" : "none";
      (eye.querySelector(".lid") as SVGElement).style.display = closed || kneif ? "none" : "";
      // halb geschlossen bei skeptisch, etwas größer beim Strahlen
      eye.querySelector(".lid-in")!.setAttribute("transform", m === "skeptic" ? "translate(0 6) scale(1 0.55)" : m === "beam" ? "scale(1.08)" : "");
    });
    const mouthKey =
      this.open > 0.05 ? "open"
      : m === "joy" || m === "squint" || m === "wink" || m === "beam" ? "happy"
      : m === "skeptic" ? "flat"
      : m;
    for (const [k, g] of Object.entries(this.moodGroups)) g.style.display = k === mouthKey ? "" : "none";
  }

  /** 0..1: Mund geht auf, je näher das Futter ist. */
  setOpen(t: number): void {
    t = Math.max(0, Math.min(1, t));
    this.open = t;
    const w = this.a.mouth.w;
    this.openEl.setAttribute("ry", String(4 + t * w * 0.75));
    this.openEl.setAttribute("cy", String(6 + t * w * 0.5));
    this.tongueEl.setAttribute("ry", String(2 + t * w * 0.22));
    this.tongueEl.setAttribute("cy", String(8 + t * w * 0.9));
    this.render();
  }

  /** Pupillen schauen zu einem Punkt in viewBox-Koordinaten (null = geradeaus). */
  lookAt(p: { x: number; y: number } | null): void {
    this.a.eyes.forEach((e, i) => {
      let dx = 0, dy = 0;
      if (p) {
        const vx = p.x - e.x, vy = p.y - e.y;
        const d = Math.hypot(vx, vy) || 1;
        const k = Math.min(1, d / 160) * e.r * 0.3;
        dx = (vx / d) * k;
        dy = (vy / d) * k;
      }
      this.pupils[i].setAttribute("transform", `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
    });
  }

  blink(): void {
    this.el.classList.add("blink");
    setTimeout(() => this.el.classList.remove("blink"), 150);
  }

  private scheduleBlink(): void {
    this.blinkTimer = window.setTimeout(() => {
      if (!["joy", "eat", "squint", "wink"].includes(this.mood)) this.blink();
      // manchmal doppelt blinzeln
      if (Math.random() < 0.2) setTimeout(() => this.blink(), 260);
      this.scheduleBlink();
    }, 1800 + Math.random() * 3200);
  }

  destroy(): void {
    clearTimeout(this.blinkTimer);
    this.el.remove();
  }
}
