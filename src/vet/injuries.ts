// Verletzungen als eigene SVG-Teile über dem Tier, und wie das passende Werkzeug darauf wirkt.
// Koordinaten immer im viewBox 800×600 des Tieres.
import type { Animal, Point } from "../art/types";
import { sfx } from "../audio";
import type { Injury } from "./cases";

const NS = "http://www.w3.org/2000/svg";

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, ...kids: SVGElement[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...kids);
  return e;
}

/** Was eine Verletzung vom Spiel braucht. */
export interface InjuryHost {
  animal: Animal;
  /** SVG-Ebene über dem Tier (viewBox 800×600) */
  layer: SVGSVGElement;
  /** Tier reagiert: zukneifen/wackeln während der Behandlung */
  ouch(): void;
  /** Funken an einer Stelle */
  sparkle(p: Point, n?: number): void;
  /** Schaum, Dampf o. ä. an einer Stelle */
  puff(p: Point, kind: "bubble" | "steam"): void;
}

export interface InjuryRun {
  kind: Injury;
  /** Werkzeug wird über das Tier gezogen (p in viewBox, null = außerhalb) */
  move(p: Point, dtMs: number): void;
  /** Werkzeug losgelassen. true = Werkzeug ist verbraucht (z. B. Pflaster klebt). */
  drop(p: Point): boolean;
  /** Ziel, auf das die Augen schauen sollen / der Hinweis zeigt */
  target(): Point;
  readonly done: boolean;
  /** Bleibt am Ende sichtbar (Pflaster) – für das Galeriebild */
  keep?: SVGElement[];
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Abstand Punkt–Strecke */
function segDist(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

/** Schneiden sich die Strecken p1-p2 und q1-q2? Liefert den Schnittpunkt. */
function intersect(p1: Point, p2: Point, q1: Point, q2: Point): Point | null {
  const d = (p2.x - p1.x) * (q2.y - q1.y) - (p2.y - p1.y) * (q2.x - q1.x);
  if (Math.abs(d) < 1e-6) return null;
  const t = ((q1.x - p1.x) * (q2.y - q1.y) - (q1.y - p1.y) * (q2.x - q1.x)) / d;
  const u = ((q1.x - p1.x) * (p2.y - p1.y) - (q1.y - p1.y) * (p2.x - p1.x)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) } : null;
}

// ---------- Schmutz: mit dem Waschlappen wegreiben ----------

function schmutz(h: InjuryHost, spotIdx: number[]): InjuryRun {
  const blobs = spotIdx.map((i) => {
    const s = h.animal.spots[i];
    const g = el("g", { class: "mud" });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.random() * 0.6;
      const d = s.r * (0.15 + Math.random() * 0.45);
      g.append(el("circle", { cx: s.x + Math.cos(a) * d, cy: s.y + Math.sin(a) * d, r: s.r * (0.28 + Math.random() * 0.2), fill: k % 2 ? "#8d6e63" : "#a1887f" }));
    }
    for (let k = 0; k < 5; k++) g.append(el("circle", { cx: s.x + (Math.random() - 0.5) * s.r * 2.4, cy: s.y + (Math.random() - 0.5) * s.r * 2.4, r: 3 + Math.random() * 5, fill: "#795548" }));
    h.layer.append(g);
    return { s, g, dirt: 1 };
  });
  let last: Point | null = null;
  return {
    kind: "schmutz",
    get done() {
      return blobs.every((b) => b.dirt <= 0);
    },
    target: () => blobs.find((b) => b.dirt > 0)?.s ?? blobs[0].s,
    move(p) {
      const moved = last ? dist(last, p) : 0;
      last = p;
      for (const b of blobs) {
        if (b.dirt <= 0 || dist(p, b.s) > b.s.r + 45) continue;
        h.ouch();
        sfx("scrub");
        if (Math.random() < 0.3) h.puff(p, "bubble");
        b.dirt -= moved / 700;
        b.g.style.opacity = String(Math.max(0, b.dirt));
        if (b.dirt <= 0) {
          b.g.remove();
          h.sparkle(b.s, 4);
          sfx("sparkle");
        }
      }
    },
    drop: () => {
      last = null;
      return false;
    },
  };
}

// ---------- Wunde: Pflaster draufkleben ----------

function plasterSvg(p: Point, rot: number): SVGGElement {
  return el(
    "g",
    { transform: `translate(${p.x} ${p.y}) rotate(${rot})`, class: "plaster-svg" },
    el("rect", { x: -52, y: -20, width: 104, height: 40, rx: 20, fill: "#f3c89b", stroke: "#b7814f", "stroke-width": 4 }),
    el("rect", { x: -18, y: -15, width: 36, height: 30, rx: 6, fill: "#fbe6cf" }),
    ...[-38, -30, 30, 38].flatMap((x) => [el("circle", { cx: x, cy: -6, r: 2.2, fill: "#c99566" }), el("circle", { cx: x, cy: 6, r: 2.2, fill: "#c99566" })]),
  );
}

function wunde(h: InjuryHost, spotIdx: number[]): InjuryRun {
  const wounds = spotIdx.map((i) => {
    const s = h.animal.spots[i];
    const g = el(
      "g",
      { class: "wound" },
      el("ellipse", { cx: s.x, cy: s.y, rx: s.r * 0.75, ry: s.r * 0.55, fill: "#ffc2c2", opacity: 0.85 }),
      ...[-1, 0, 1].map((k) => el("path", { d: `M${s.x - s.r * 0.4} ${s.y + k * 10 - 6} l${s.r * 0.8} 10`, stroke: "#e0453a", "stroke-width": 6, "stroke-linecap": "round" })),
    );
    const ring = el("circle", { cx: s.x, cy: s.y, r: s.r + 12, fill: "none", stroke: "#2ecc71", "stroke-width": 5, "stroke-dasharray": "10 8", class: "inj-ring" });
    h.layer.append(g, ring);
    return { s, g, ring, done: false };
  });
  const keep: SVGElement[] = [];
  return {
    kind: "wunde",
    keep,
    get done() {
      return wounds.every((w) => w.done);
    },
    target: () => wounds.find((w) => !w.done)?.s ?? wounds[0].s,
    move(p) {
      for (const w of wounds) w.ring.classList.toggle("near", !w.done && dist(p, w.s) < w.s.r * 2);
    },
    drop(p) {
      const w = wounds.find((w) => !w.done && dist(p, w.s) < w.s.r * 2);
      if (!w) return false;
      w.done = true;
      w.ring.remove();
      const pl = plasterSvg(w.s, Math.round(Math.random() * 50 - 25));
      pl.classList.add("stick-in");
      h.layer.append(pl);
      keep.push(pl);
      sfx("pop");
      h.sparkle(w.s, 3);
      return true;
    },
  };
}

// ---------- Verband / Wolle / Lianen: mit der Schere losschneiden ----------

const WRAP_STYLE: Record<string, { fill: string; line: string; dash?: string }> = {
  katze: { fill: "#ff8fb8", line: "#d94f86", dash: "2 12" },
  faultier: { fill: "#8bc34a", line: "#5a8f2a" },
  loewe: { fill: "#c98a3c", line: "#8d5a1f", dash: "18 10" },
};

function verband(h: InjuryHost): InjuryRun {
  const st = WRAP_STYLE[h.animal.id] ?? { fill: "#f5efe3", line: "#b9a88c", dash: "4 10" };
  const bands = h.animal.wraps.map(({ a, b }) => {
    const g = el(
      "g",
      { class: "wrap" },
      el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#222", "stroke-width": 48, "stroke-linecap": "round" }),
      el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: st.fill, "stroke-width": 38, "stroke-linecap": "round" }),
      el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: st.line, "stroke-width": 4, "stroke-linecap": "round", "stroke-dasharray": st.dash ?? "none" }),
    );
    h.layer.append(g);
    return { a, b, g, cut: false };
  });
  let last: Point | null = null;
  return {
    kind: "verband",
    get done() {
      return bands.every((b) => b.cut);
    },
    target: () => {
      const b = bands.find((b) => !b.cut) ?? bands[0];
      return { x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2 };
    },
    move(p) {
      if (last) {
        for (const b of bands) {
          if (b.cut) continue;
          // Schnitt: Weg der Schere kreuzt das Band (Band ist ca. 48 px breit)
          const hit = intersect(last, p, b.a, b.b) ?? (segDist(p, b.a, b.b) < 22 && dist(last, p) > 6 ? p : null);
          if (!hit) continue;
          b.cut = true;
          h.ouch();
          sfx("snip");
          h.sparkle(hit, 3);
          // Band in zwei Stücke teilen, die herunterfallen
          b.g.remove();
          for (const [from, to] of [[b.a, hit], [hit, b.b]] as const) {
            const piece = el("g", { class: "wrap-piece" });
            piece.append(
              el("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: "#222", "stroke-width": 48, "stroke-linecap": "round" }),
              el("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: st.fill, "stroke-width": 38, "stroke-linecap": "round" }),
            );
            piece.style.transformOrigin = `${(from.x + to.x) / 2}px ${(from.y + to.y) / 2}px`;
            piece.style.setProperty("--rot", `${(Math.random() - 0.5) * 120}deg`);
            h.layer.append(piece);
            setTimeout(() => piece.remove(), 1200);
          }
        }
      }
      last = p;
    },
    drop: () => {
      last = null;
      return false;
    },
  };
}

// ---------- Beule: Kühlpack auflegen und halten ----------

function beule(h: InjuryHost): InjuryRun {
  const b = h.animal.bump;
  const inner = el(
    "g",
    {},
    el("circle", { cx: 0, cy: 0, r: b.r, fill: "#ffb3a7", stroke: "#222", "stroke-width": 7 }),
    el("ellipse", { cx: -b.r * 0.3, cy: -b.r * 0.35, rx: b.r * 0.28, ry: b.r * 0.18, fill: "#fff", opacity: 0.8 }),
  );
  const g = el("g", { class: "bump", transform: `translate(${b.x} ${b.y})` }, el("g", { class: "bump-throb" }, inner));
  h.layer.append(g);
  let held = 0;
  let size = 1;
  let gone = false;
  let lastSound = 0;
  const NEED = 1600;
  return {
    kind: "beule",
    get done() {
      return gone;
    },
    target: () => b,
    move(p, dt) {
      if (gone || dist(p, b) > b.r * 2) return;
      held += Math.min(dt, 100);
      h.ouch();
      size = Math.max(0.15, 1 - held / NEED);
      inner.setAttribute("transform", `scale(${size})`);
      if (Math.random() < 0.15) h.puff({ x: b.x + (Math.random() - 0.5) * 50, y: b.y - 20 }, "steam");
      if (performance.now() - lastSound > 500) {
        sfx("cool");
        lastSound = performance.now();
      }
      if (held >= NEED) {
        gone = true;
        g.remove();
        h.sparkle(b, 5);
        sfx("sparkle");
      }
    },
    drop: () => false,
  };
}

/** Verletzung anlegen. Wunde und Schmutz teilen sich die freien Stellen (spots). */
export function createInjury(kind: Injury, h: InjuryHost, used: Set<number>): InjuryRun {
  const take = (n: number) => {
    const idx: number[] = [];
    for (let i = 0; i < h.animal.spots.length && idx.length < n; i++) if (!used.has(i)) (used.add(i), idx.push(i));
    return idx.length ? idx : [0];
  };
  switch (kind) {
    case "schmutz":
      return schmutz(h, take(2));
    case "wunde":
      return wunde(h, take(1));
    case "verband":
      return verband(h);
    case "beule":
      return beule(h);
    default:
      throw new Error(`Verletzung ${kind} kommt mit Paket 2`);
  }
}
