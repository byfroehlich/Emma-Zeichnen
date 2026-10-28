// Nachmalen: gestrichelter Weg mit grünem Startpunkt, das Kind fährt nach.
// Eine Toleranz (Elterneinstellung) entscheidet, ob es zählt. Danach wird die Figur lebendig.
import { celebrate } from "../celebrate";
import { sfx } from "../audio";
import { H, releaseCanvas, W } from "../paint/engine";
import { attachStrokeInput, type InputPoint } from "../paint/input";
import { RAINBOW } from "../paint/patterns";
import { settings } from "../store";
import { NUMBER_SPOKEN, TRACE_ITEMS, type TraceItem } from "../trace/items";
import { button, h, show, starBadge, topBar } from "../ui";
import { say, smallPraise } from "../voice";
import { goHome } from "./home";
import { tracePicker } from "./tracePicker";

const SCALE = 9; // Feld 0..100 → 900 px
const OX = (W - 100 * SCALE) / 2;
const OY = (H - 100 * SCALE) / 2;

const TOL = { leicht: 80, mittel: 58, schwer: 40 };

interface Sample {
  x: number;
  y: number;
}

let measureSvg: SVGSVGElement | null = null;

function samplePath(d: string): Sample[] {
  if (!measureSvg) {
    measureSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    measureSvg.setAttribute("style", "position:absolute;width:0;height:0;visibility:hidden");
    document.body.append(measureSvg);
  }
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d);
  measureSvg.append(p);
  const len = p.getTotalLength();
  const n = Math.max(2, Math.ceil(len / 0.8));
  const out: Sample[] = [];
  for (let i = 0; i <= n; i++) {
    const pt = p.getPointAtLength((len * i) / n);
    out.push({ x: OX + pt.x * SCALE, y: OY + pt.y * SCALE });
  }
  p.remove();
  return out;
}

function canvas(): HTMLCanvasElement {
  const c = h("canvas", { class: "layer" });
  c.width = W;
  c.height = H;
  return c;
}

export function tracingScreen(item: TraceItem): void {
  const tol = TOL[settings.traceLevel];
  const strokes = item.strokes.map(samplePath);
  const paths = item.strokes.map((d) => new Path2D(d));
  let current = 0;
  let progressIdx = 0;
  let off = 0;
  let drawing = false;
  let finished = false;
  let lastInk: InputPoint | null = null;
  let demoRaf = 0;
  let hintTimer = 0;

  const guide = canvas();
  const ink = canvas();
  const fx = canvas();
  const gg = guide.getContext("2d")!;
  const ig = ink.getContext("2d", { desynchronized: true }) ?? ink.getContext("2d")!;
  const fg = fx.getContext("2d")!;
  const stage = h("div", { class: "surface trace-surface" }, guide, ink, fx);
  const rewards = h("div", { class: "trace-rewards" });

  const inkColor = () => RAINBOW[current % RAINBOW.length];

  function strokePath(g: CanvasRenderingContext2D, i: number, width: number, style: string, dash?: number[]) {
    g.save();
    g.setTransform(SCALE, 0, 0, SCALE, OX, OY);
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = width / SCALE;
    g.strokeStyle = style;
    if (dash) g.setLineDash(dash.map((v) => v / SCALE));
    g.stroke(paths[i]);
    g.restore();
  }

  let guideQueued = false;
  function scheduleGuide() {
    if (guideQueued) return;
    guideQueued = true;
    requestAnimationFrame(() => {
      guideQueued = false;
      drawGuide();
    });
  }

  function drawGuide() {
    gg.clearRect(0, 0, W, H);
    strokes.forEach((_, i) => {
      if (i < current || finished) {
        strokePath(gg, i, 46, RAINBOW[i % RAINBOW.length]);
      } else if (i === current) {
        strokePath(gg, i, tol * 1.35, "rgba(255, 200, 80, 0.28)");
        strokePath(gg, i, 14, "#9aa3ad", [2, 30]);
      } else {
        strokePath(gg, i, 12, "#d5d9de", [2, 30]);
      }
    });
    if (finished) return;
    const s = strokes[current];
    // schon geschaffter Teil des aktuellen Strichs
    if (progressIdx > 0) {
      gg.save();
      gg.lineCap = gg.lineJoin = "round";
      gg.lineWidth = 46;
      gg.strokeStyle = inkColor();
      gg.beginPath();
      gg.moveTo(s[0].x, s[0].y);
      for (let i = 1; i <= progressIdx; i++) gg.lineTo(s[i].x, s[i].y);
      gg.stroke();
      gg.restore();
    }
    // Startpunkt (oder Weitermachen-Punkt) und Richtungspfeil
    const p = s[progressIdx];
    const q = s[Math.min(s.length - 1, progressIdx + 40)];
    gg.fillStyle = "#2ecc71";
    gg.strokeStyle = "#fff";
    gg.lineWidth = 8;
    gg.beginPath();
    gg.arc(p.x, p.y, 34, 0, Math.PI * 2);
    gg.fill();
    gg.stroke();
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    gg.save();
    gg.translate(p.x, p.y);
    gg.rotate(a);
    gg.fillStyle = "#fff";
    gg.beginPath();
    // Pfeilspitze mit Kerbe, damit die Richtung eindeutig ist
    gg.moveTo(22, 0);
    gg.lineTo(-14, -16);
    gg.lineTo(-5, 0);
    gg.lineTo(-14, 16);
    gg.closePath();
    gg.fill();
    gg.restore();
  }

  /** Ein Punkt fährt den Weg einmal vor. */
  function demo() {
    cancelAnimationFrame(demoRaf);
    const s = strokes[current];
    const t0 = performance.now();
    const dur = Math.min(2200, 700 + s.length * 1.5);
    const frame = (now: number) => {
      fg.clearRect(0, 0, W, H);
      if (drawing || finished) return;
      const t = Math.max(0, (now - t0) / dur);
      if (t > 1) return;
      const p = s[Math.floor(t * (s.length - 1))];
      fg.fillStyle = "rgba(255, 170, 0, 0.9)";
      fg.beginPath();
      fg.arc(p.x, p.y, 22, 0, Math.PI * 2);
      fg.fill();
      demoRaf = requestAnimationFrame(frame);
    };
    demoRaf = requestAnimationFrame(frame);
  }

  function nearest(x: number, y: number, from: number, to: number): { i: number; d: number } {
    const s = strokes[current];
    let best = { i: -1, d: Infinity };
    for (let i = Math.max(0, from); i <= Math.min(s.length - 1, to); i++) {
      const d = Math.hypot(s[i].x - x, s[i].y - y);
      if (d < best.d) best = { i, d };
    }
    return best;
  }

  function resetInk() {
    ig.clearRect(0, 0, W, H);
  }

  function strokeDone() {
    resetInk();
    current++;
    progressIdx = 0;
    sfx("sparkle");
    if (current >= strokes.length) {
      void finish();
    } else {
      if (Math.random() < 0.6) smallPraise();
      drawGuide();
      setTimeout(demo, 500);
    }
  }

  async function finish() {
    finished = true;
    drawGuide();
    stage.classList.add("bounce");
    sfx("success");
    // Regenbogen-Glanz über die ganze Figur
    const t0 = performance.now();
    const shine = (now: number) => {
      const t = Math.max(0, (now - t0) / 1200);
      fg.clearRect(0, 0, W, H);
      if (t > 1) return;
      strokes.forEach((_, i) => strokePath(fg, i, 60, `hsla(${(t * 360 + i * 50) % 360}, 90%, 65%, ${0.7 * (1 - t)})`));
      requestAnimationFrame(shine);
    };
    requestAnimationFrame(shine);

    say(item.phrase);
    const n = item.count ?? 1;
    rewards.replaceChildren();
    if (item.count === 0) {
      rewards.append(h("span", { class: "pop-emoji" }, item.emoji));
    } else {
      for (let i = 0; i < n; i++) {
        await wait(i === 0 ? 1300 : 750);
        if (!document.body.contains(stage)) return;
        rewards.append(h("span", { class: "pop-emoji" }, item.emoji));
        sfx("pop");
        if (item.count) say(NUMBER_SPOKEN[i + 1], { interrupt: false });
      }
    }
    await wait(1600);
    if (!document.body.contains(stage)) return;
    const list = TRACE_ITEMS.filter((t) => t.group === item.group);
    const next = list[(list.indexOf(item) + 1) % list.length];
    await celebrate(item.id, item.label, null, [
      { icon: "🔁", label: "Nochmal", run: () => tracingScreen(item) },
      { icon: "➡️", label: "Weiter", run: () => tracingScreen(next) },
      { icon: "🏠", label: "Start", run: goHome },
    ]);
  }

  const detach = attachStrokeInput(stage, (cx, cy) => {
    const r = stage.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  }, {
    start(p) {
      if (finished) return;
      const s = strokes[current];
      // Anfangen muss man am grünen Punkt (oder wenig danach)
      const startWin = Math.max(10, Math.floor(s.length * 0.08));
      const n = nearest(p.x, p.y, progressIdx, progressIdx + startWin);
      if (n.d > tol * 1.5) {
        sfx("oops");
        clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => say("Fang beim grünen Punkt an!"), 150);
        demo();
        return;
      }
      cancelAnimationFrame(demoRaf);
      fg.clearRect(0, 0, W, H);
      drawing = true;
      off = 0;
      lastInk = p;
      progressIdx = Math.max(progressIdx, n.i);
    },
    move(points) {
      if (!drawing) return;
      const s = strokes[current];
      const look = Math.max(40, Math.floor(s.length * 0.12));
      for (const p of points) {
        // Eigene Spur zeichnen
        if (lastInk) {
          ig.strokeStyle = inkColor();
          ig.lineCap = "round";
          ig.lineWidth = p.pen ? 18 + p.pressure * 20 : 26;
          ig.beginPath();
          ig.moveTo(lastInk.x, lastInk.y);
          ig.lineTo(p.x, p.y);
          ig.stroke();
        }
        lastInk = p;
        const n = nearest(p.x, p.y, progressIdx - 10, progressIdx + look);
        if (n.d <= tol) {
          if (n.i > progressIdx) progressIdx = n.i;
          off = Math.max(0, off - 2);
        } else if (n.d > tol * 1.6) {
          off++;
        }
        if (off > 20) {
          // vom Weg abgekommen: sanft zurück an den letzten guten Punkt
          drawing = false;
          sfx("oops");
          say("Hoppla! Bleib auf dem Weg.");
          resetInk();
          drawGuide();
          setTimeout(demo, 900);
          return;
        }
      }
      if (progressIdx >= s.length - 3) {
        drawing = false;
        strokeDone();
        return;
      }
      scheduleGuide();
    },
    end() {
      if (!drawing) return;
      drawing = false;
      const s = strokes[current];
      resetInk();
      if (progressIdx >= s.length * 0.92) strokeDone();
      else drawGuide(); // Abgesetzt: am erreichten Punkt geht es weiter
    },
    cancel() {
      drawing = false;
      resetInk();
      drawGuide();
    },
  });

  const el = h(
    "div",
    { class: "screen paint-screen" },
    topBar(
      [button("🏠", goHome, "btn icon", "Zurück zum Start"), button("🔤", () => tracePicker(item.group), "btn icon", "Andere Vorlagen")],
      starBadge(),
      [button("🔁", () => tracingScreen(item), "btn icon", "Nochmal von vorn")],
    ),
    h("div", { class: "paint-row" }, h("main", { class: "stage" }, stage, rewards)),
  );

  show({
    el,
    destroy: () => {
      detach();
      cancelAnimationFrame(demoRaf);
      clearTimeout(hintTimer);
      [guide, ink, fx].forEach(releaseCanvas);
    },
  });
  drawGuide();
  const intro = item.group === "formen" ? `Fahr ${article(item)} nach.` : item.group === "zahlen" ? `Die ${item.label}. Fahr sie nach.` : `Das ${item.label}. Fahr es nach.`;
  say(`${intro} Fang beim grünen Punkt an.`);
  setTimeout(demo, 900);
}

function article(item: TraceItem): string {
  const fem = ["Welle", "Spirale"];
  const neut = ["Quadrat", "Dreieck", "Herz", "Zickzack"];
  return `${fem.includes(item.label) ? "die" : neut.includes(item.label) ? "das" : "den"} ${item.label}`;
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
