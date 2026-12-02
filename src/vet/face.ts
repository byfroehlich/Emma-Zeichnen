// Animiertes Gesicht über dem ausmalbaren Tierkörper, im Stil der Zeichnungen:
// große schwarze, glänzende Augen, kleine Nase, Mund und Bäckchen. Die Augen blinzeln und schauen
// dem Gegenstand nach; Stimmungen: Tränen, zukneifen, lachen, kauen, zwinkern, strahlen, hungrig.
import type { Animal } from "../art/types";

/**
 * sad: Tränen · ok: lächeln · happy: lachen · joy: Augen ^ ^ · ouch: "Au" · eat: genießerisch kauen
 * sleepy · squint: Augen zukneifen (Behandlung) · wink: zwinkern · beam: strahlen · skeptic: hungrig/skeptisch
 */
export type Mood = "sad" | "ok" | "happy" | "joy" | "ouch" | "eat" | "sleepy" | "squint" | "wink" | "beam" | "skeptic";

const NS = "http://www.w3.org/2000/svg";
const INK = "#1f1a26";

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

interface EyeParts {
  g: SVGGElement;
  open: SVGGElement;
  ball: SVGGElement;
  rx: number;
  ry: number;
}

export class Face {
  readonly el: SVGSVGElement;
  private eyes: EyeParts[] = [];
  private mood: Mood = "ok";
  private blinkTimer = 0;
  private open = 0;
  private openEl: SVGEllipseElement;
  private tongueEl: SVGEllipseElement;
  private moodGroups: Record<string, SVGGElement> = {};
  private uid = Math.random().toString(36).slice(2, 7);

  constructor(private a: Animal) {
    const { mouth, cheeks, nose } = a;
    const w = mouth.w;
    // Neigung des Kopfes aus der Augenlinie
    const [e0, e1] = a.eyes;
    const tilt = (Math.atan2(e1.y - e0.y, e1.x - e0.x) * 180) / Math.PI;
    this.el = el("svg", { viewBox: "0 0 800 600", class: "face", "aria-hidden": "true" });
    const defs = el("defs");
    this.el.append(defs);

    // Bäckchen, weich
    const blush = `blush-${this.uid}`;
    defs.append(el("radialGradient", { id: blush }, el("stop", { offset: "0", "stop-color": "#ff6f91", "stop-opacity": 0.55 }), el("stop", { offset: "1", "stop-color": "#ff6f91", "stop-opacity": 0 })));
    for (const c of cheeks) this.el.append(el("ellipse", { cx: c.x, cy: c.y, rx: 30, ry: 19, fill: `url(#${blush})`, class: "cheek" }));

    a.eyes.forEach((e, i) => {
      const { rx, ry } = e;
      const inward = i === 0 ? 1 : -1; // Richtung zur Gesichtsmitte
      const clip = `eye-${this.uid}-${i}`;
      // Traurig: oberes Lid schräg (zur Mitte hin höher), Auge darunter
      defs.append(el("clipPath", { id: clip }, el("path", { d: `M${-rx * 1.6 * inward} ${-ry * 0.12} L${rx * 1.6 * inward} ${-ry * 0.68} L${rx * 1.6 * inward} ${ry * 2} L${-rx * 1.6 * inward} ${ry * 2} Z` })));
      const ball = el(
        "g",
        { class: "ball" },
        el("ellipse", { cx: 0, cy: 0, rx, ry, fill: INK }),
        el("circle", { cx: -rx * 0.3, cy: -ry * 0.36, r: Math.min(rx, ry) * 0.36, fill: "#fff" }),
        el("circle", { cx: rx * 0.34, cy: ry * 0.32, r: Math.min(rx, ry) * 0.15, fill: "#fff" }),
        // Extra-Glanz beim Strahlen
        el("path", { class: "beam-spark", d: `M${rx * 0.25} ${-ry * 0.62} l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z`, fill: "#fff" }),
      );
      const open = el("g", { class: "lid" }, ball);
      const sadLid = el(
        "g",
        { class: "sad-eye" },
        el(
          "g",
          { "clip-path": `url(#${clip})` },
          el("ellipse", { cx: 0, cy: 0, rx, ry, fill: INK }),
          el("circle", { cx: -rx * 0.2 * inward, cy: ry * 0.05, r: Math.min(rx, ry) * 0.3, fill: "#fff" }),
          el("circle", { cx: rx * 0.3 * inward, cy: ry * 0.45, r: Math.min(rx, ry) * 0.12, fill: "#fff" }),
        ),
        el("path", { d: `M${-rx * 1.15 * inward} ${-ry * 0.1} L${rx * 1.1 * inward} ${-ry * 0.7}`, stroke: INK, "stroke-width": 9, "stroke-linecap": "round" }),
        // Tränen sammeln sich unten am Auge
        el("path", { d: `M${-rx * 0.95} ${ry * 0.35} Q${-rx * 0.9} ${ry * 1.25} ${-rx * 0.1} ${ry * 1.05} Q${rx * 0.9} ${ry * 1.25} ${rx * 0.95} ${ry * 0.35} Q0 ${ry * 0.85} ${-rx * 0.95} ${ry * 0.35} Z`, fill: "#5ec8ff", stroke: "#2a8fd6", "stroke-width": 3 }),
        el("path", { class: "tear", d: `M${-rx * 0.6 * inward} ${ry * 1.1} q-9 15 0 22 q9 -7 0 -22z`, fill: "#5ec8ff", stroke: "#2a8fd6", "stroke-width": 2 }),
      );
      const joy = el("path", { class: "joy-eye", d: `M${-rx * 0.85} ${ry * 0.2} Q0 ${-ry * 0.95} ${rx * 0.85} ${ry * 0.2}`, fill: "none", stroke: INK, "stroke-width": 9, "stroke-linecap": "round" });
      const k = Math.min(rx, ry) * 0.75;
      const squint = el("path", { class: "squint-eye", d: i === 0 ? `M${-k} ${-k * 0.75} L${k} 0 L${-k} ${k * 0.75}` : `M${k} ${-k * 0.75} L${-k} 0 L${k} ${k * 0.75}`, fill: "none", stroke: INK, "stroke-width": 9, "stroke-linecap": "round", "stroke-linejoin": "round" });
      const g = el("g", { transform: `translate(${e.x} ${e.y})`, class: "eye" }, open, sadLid, joy, squint);
      this.el.append(g);
      this.eyes.push({ g, open, ball, rx, ry });
    });

    // Nase: runde, dunkle Dreiecksform mit Glanz
    const nw = Math.max(18, w * 0.7), nh = nw * 0.62;
    if (!a.noseDrawn) this.el.append(
      el(
        "g",
        { transform: `translate(${nose.x} ${nose.y}) rotate(${tilt})`, class: "nose" },
        el("path", { d: `M${-nw / 2} ${-nh / 2} Q0 ${-nh * 0.8} ${nw / 2} ${-nh / 2} Q${nw * 0.4} ${nh * 0.3} 0 ${nh / 2} Q${-nw * 0.4} ${nh * 0.3} ${-nw / 2} ${-nh / 2} Z`, fill: INK }),
        el("ellipse", { cx: -nw * 0.15, cy: -nh * 0.3, rx: nw * 0.16, ry: nh * 0.12, fill: "#fff", opacity: 0.8 }),
      ),
    );

    // Münder je Stimmung (an der Kopfneigung ausgerichtet)
    const M = (d: string, extra: Record<string, string | number> = {}) => el("path", { d, fill: "none", stroke: INK, "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round", ...extra });
    const mg = el("g", { transform: `translate(${mouth.x} ${mouth.y}) rotate(${tilt})`, class: "mouth" });
    // "w"-Mund wie bei Tierbabys
    this.moodGroups.ok = el("g", {}, M(`M${-w} -2 Q${-w * 0.5} ${w * 0.55} 0 -4 Q${w * 0.5} ${w * 0.55} ${w} -2`));
    this.moodGroups.sad = el("g", {}, M(`M${-w * 0.6} 14 Q0 ${-w * 0.35} ${w * 0.6} 14`));
    const tongueClip = `tongue-${this.uid}`;
    const openPath = `M${-w} -4 Q0 ${w * 1.6} ${w} -4 Q0 ${w * 0.15} ${-w} -4 Z`;
    defs.append(el("clipPath", { id: tongueClip }, el("path", { d: openPath })));
    this.moodGroups.happy = el(
      "g",
      {},
      el("path", { d: openPath, fill: "#7d2a3e" }),
      el("g", { "clip-path": `url(#${tongueClip})` }, el("ellipse", { cx: 0, cy: w * 0.85, rx: w * 0.55, ry: w * 0.38, fill: "#ff8fa3" })),
      M(openPath, { "stroke-width": 6 }),
    );
    this.moodGroups.ouch = el("g", {}, el("path", { d: `M${-w * 0.45} 2 Q0 -10 ${w * 0.45} 2 Q${w * 0.4} ${w * 0.75} 0 ${w * 0.75} Q${-w * 0.4} ${w * 0.75} ${-w * 0.45} 2 Z`, fill: "#7d2a3e", stroke: INK, "stroke-width": 6 }));
    this.moodGroups.eat = el(
      "g",
      { class: "chew" },
      el("g", { class: "chew-a" }, M(`M${-w * 0.7} 2 Q${-w * 0.35} ${w * 0.45} 0 0 Q${w * 0.35} ${w * 0.45} ${w * 0.7} 2`)),
      el("g", { class: "chew-b" }, el("ellipse", { cx: 0, cy: 8, rx: w * 0.42, ry: w * 0.3, fill: "#7d2a3e", stroke: INK, "stroke-width": 6 })),
    );
    this.moodGroups.sleepy = el("g", {}, M(`M${-w * 0.4} 6 Q0 ${w * 0.3} ${w * 0.4} 6`));
    this.moodGroups.flat = el("g", {}, M(`M${-w * 0.45} 8 Q0 ${w * 0.12} ${w * 0.45} 4`));
    this.openEl = el("ellipse", { cx: 0, cy: 10, rx: w * 0.7, ry: 4, fill: "#7d2a3e", stroke: INK, "stroke-width": 6 });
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
    this.el.querySelectorAll<SVGElement>(".beam-spark").forEach((e) => (e.style.display = m === "beam" ? "" : "none"));
    this.eyes.forEach((eye, i) => {
      const closed = m === "joy" || m === "eat" || (m === "wink" && i === 1);
      const show = (sel: string, on: boolean) => ((eye.g.querySelector(sel) as SVGElement).style.display = on ? "" : "none");
      const sad = m === "sad" || m === "ouch";
      show(".joy-eye", closed);
      show(".squint-eye", m === "squint");
      show(".sad-eye", sad);
      show(".lid", !closed && m !== "squint" && !sad);
      eye.ball.setAttribute("transform", m === "skeptic" ? `translate(0 ${eye.ry * 0.25}) scale(1 0.6)` : m === "beam" ? "scale(1.08)" : "");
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

  /** Augen schauen zu einem Punkt in viewBox-Koordinaten (null = geradeaus). */
  lookAt(p: { x: number; y: number } | null): void {
    this.a.eyes.forEach((e, i) => {
      let dx = 0, dy = 0;
      if (p) {
        const vx = p.x - e.x, vy = p.y - e.y;
        const d = Math.hypot(vx, vy) || 1;
        const k = Math.min(1, d / 160);
        dx = (vx / d) * k * e.rx * 0.14;
        dy = (vy / d) * k * e.ry * 0.12;
      }
      this.eyes[i].open.setAttribute("transform", `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
    });
  }

  blink(): void {
    this.el.classList.add("blink");
    setTimeout(() => this.el.classList.remove("blink"), 150);
  }

  private scheduleBlink(): void {
    this.blinkTimer = window.setTimeout(() => {
      if (["ok", "happy", "beam", "skeptic"].includes(this.mood)) this.blink();
      if (Math.random() < 0.2) setTimeout(() => this.blink(), 260);
      this.scheduleBlink();
    }, 1800 + Math.random() * 3200);
  }

  destroy(): void {
    clearTimeout(this.blinkTimer);
    this.el.remove();
  }
}
