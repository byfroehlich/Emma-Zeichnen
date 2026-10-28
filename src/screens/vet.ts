// Tierarzt: Wunden wegwischen → Pflaster drauf → ausmalen → füttern.
import { ANIMALS } from "../art/animals";
import type { Animal } from "../art/types";
import { celebrate } from "../celebrate";
import { sfx } from "../audio";
import { H, PaintSurface, releaseCanvas, W } from "../paint/engine";
import { attachStrokeInput } from "../paint/input";
import { progress } from "../store";
import { button, h, show, starBadge, topBar } from "../ui";
import { say, smallPraise } from "../voice";
import { goHome } from "./home";
import { thumb } from "./motifPicker";
import { createToolbox } from "./toolbox";

type Phase = "waschen" | "pflaster" | "malen" | "fuettern";
const PHASES: Array<{ id: Phase; icon: string }> = [
  { id: "waschen", icon: "🧽" },
  { id: "pflaster", icon: "🩹" },
  { id: "malen", icon: "🎨" },
  { id: "fuettern", icon: "😋" },
];

const PX = 2; // viewBox → Canvas

export function vetPicker(): void {
  const grid = h(
    "div",
    { class: "card-grid" },
    ...ANIMALS.map((a) =>
      button([thumb(a.svg), h("span", { class: "card-emoji" }, "🤕"), progress.done[`tier:${a.id}`] ? h("span", { class: "done-badge" }, "⭐") : null], () => vetScreen(a), "card", a.name),
    ),
  );
  show({ el: h("div", { class: "screen" }, topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], starBadge(), []), h("div", { class: "scroll" }, grid)) });
  say("Wer braucht heute den Tierarzt?");
}

function drawWound(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  // unregelmäßiger Fleck aus mehreren Kreisen
  g.save();
  g.fillStyle = "#d9534f";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
    const d = r * (0.25 + Math.random() * 0.35);
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.45 + Math.random() * 0.2), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#f2928c";
  g.beginPath();
  g.arc(x - r * 0.15, y - r * 0.15, r * 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#6d4c41";
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc(x + (Math.random() - 0.5) * r * 2.2, y + (Math.random() - 0.5) * r * 2.2, 4 + Math.random() * 7, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Ziehen per Finger oder Stift. onDrop liefert true, wenn das Ziel getroffen wurde. */
function draggable(el: HTMLElement, onDrop: (x: number, y: number) => boolean): void {
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.classList.add("drag-ghost");
    document.body.append(ghost);
    const move = (ev: PointerEvent) => {
      ghost.style.left = `${ev.clientX}px`;
      ghost.style.top = `${ev.clientY}px`;
    };
    move(e);
    el.classList.add("dragging");
    sfx("tap");
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.classList.remove("dragging");
      ghost.remove();
      if (ev.type !== "pointercancel") onDrop(ev.clientX, ev.clientY);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}

export function vetScreen(animal: Animal): void {
  const surface = new PaintSurface({ lineArt: animal.svg });
  surface.enabled = false;
  surface.tool = "fuellen";

  const wounds = h("canvas", { class: "layer" });
  wounds.width = W;
  wounds.height = H;
  const wg = wounds.getContext("2d", { willReadFrequently: true })!;
  surface.el.append(wounds);
  const marks = h("div", { class: "marks" });
  surface.el.append(marks);

  const spots = animal.wounds.map((w) => ({ x: w.x * PX, y: w.y * PX, r: w.r * PX, clean: false, plastered: false, initial: 0 }));
  spots.forEach((s) => drawWound(wg, s.x, s.y, s.r));
  spots.forEach((s) => (s.initial = woundLeft(s)));

  function woundLeft(s: { x: number; y: number; r: number }): number {
    const size = Math.ceil(s.r * 2.6);
    const d = wg.getImageData(Math.round(s.x - size / 2), Math.round(s.y - size / 2), size, size).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 16) if (d[i] > 60) n++;
    return n;
  }

  let phase: Phase = "waschen";
  let fed = 0;
  const left = h("aside", { class: "tools tray" });
  const right = h("aside", { class: "palette" });
  const phaseBar = h("div", { class: "phases" });
  const doneBtn = button("✅", () => phase === "malen" && setPhase("fuettern"), "btn icon done hidden", "Fertig");
  const box = createToolbox(surface, ["fuellen", "filzstift", "wachs", "pinsel", "radierer"]);

  const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  const toCanvas = (cx: number, cy: number) => surface.toCanvas(cx, cy);

  // --- Phase 1: Wunden wegwischen ---
  const detachScrub = attachStrokeInput(surface.el, toCanvas, {
    start: (p) => scrub(p.x, p.y, p.pen ? 40 + p.pressure * 40 : 60),
    move: (pts) => pts.forEach((p) => scrub(p.x, p.y, p.pen ? 40 + p.pressure * 40 : 60)),
    end: () => {},
    cancel: () => {},
  });

  function scrub(x: number, y: number, r: number) {
    if (phase !== "waschen") return;
    const s = spots.find((s) => !s.clean && Math.hypot(s.x - x, s.y - y) < s.r * 1.6 + r);
    if (!s) return;
    sfx("scrub");
    wg.save();
    wg.globalCompositeOperation = "destination-out";
    wg.globalAlpha = 0.35;
    wg.beginPath();
    wg.arc(x, y, r, 0, Math.PI * 2);
    wg.fill();
    wg.restore();
    // Rest messen: bei weniger als 8 % gilt die Wunde als sauber
    if (woundLeft(s) < s.initial * 0.08) {
      const size = Math.ceil(s.r * 2.6);
      s.clean = true;
      wg.clearRect(s.x - size / 2 - 2, s.y - size / 2 - 2, size + 4, size + 4);
      sfx("sparkle");
      const ring = h("div", { class: "target-ring", style: pct(s.x, s.y) });
      ring.style.setProperty("--r", `${(s.r / W) * 100 * 2.2}%`);
      ring.dataset.spot = String(spots.indexOf(s));
      marks.append(ring);
      if (spots.every((s) => s.clean)) {
        say("Alles sauber! Jetzt kommen Pflaster drauf.");
        setTimeout(() => setPhase("pflaster"), 600);
      } else smallPraise();
    }
  }

  // --- Phase 2: Pflaster ---
  function plasterTray() {
    const p = h("div", { class: "drag-item" }, "🩹");
    draggable(p, (cx, cy) => {
      const { x, y } = toCanvas(cx, cy);
      const s = spots.find((s) => !s.plastered && Math.hypot(s.x - x, s.y - y) < s.r * 2.2);
      if (!s) {
        sfx("oops");
        return false;
      }
      s.plastered = true;
      marks.querySelector(`[data-spot="${spots.indexOf(s)}"]`)?.remove();
      const pl = h("div", { class: "plaster", style: { ...pct(s.x, s.y), transform: `translate(-50%,-50%) rotate(${Math.round(Math.random() * 60 - 30)}deg)` } }, "🩹");
      pl.dataset.rot = pl.style.transform;
      marks.append(pl);
      sfx("pop");
      if (spots.every((s) => s.plastered)) {
        say(`Super! ${animal.name} fühlt sich schon besser. Jetzt wird angemalt!`);
        setTimeout(() => setPhase("malen"), 900);
      } else smallPraise();
      return true;
    });
    return p;
  }

  // --- Phase 4: Füttern ---
  function happy(x: number, y: number) {
    surface.el.classList.remove("bounce");
    void surface.el.offsetWidth;
    surface.el.classList.add("bounce");
    for (let i = 0; i < 5; i++) {
      const heart = h("div", { class: "float-heart", style: { ...pct(x + (Math.random() - 0.5) * 200, y), animationDelay: `${i * 0.12}s` } }, "💖");
      marks.append(heart);
      setTimeout(() => heart.remove(), 2000);
    }
  }

  function foodTray() {
    return animal.food.map((f) => {
      const item = h("div", { class: "drag-item" }, f);
      draggable(item, (cx, cy) => {
        const { x, y } = toCanvas(cx, cy);
        const mx = animal.mouth.x * PX, my = animal.mouth.y * PX;
        if (Math.hypot(mx - x, my - y) > 190) {
          sfx("oops");
          say("Zum Mund!");
          return false;
        }
        sfx("munch");
        happy(mx, my);
        fed++;
        say(["Mmh, lecker!", "Mjam mjam!", "Danke!"][Math.min(fed - 1, 2)]);
        if (fed >= 3) setTimeout(() => void finish(), 1600);
        return true;
      });
      return item;
    });
  }

  async function finish() {
    if (!document.body.contains(surface.el)) return;
    const blob = await surface.toBlob(0.5, (g) => {
      g.font = `${130}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const s of spots) g.fillText("🩹", s.x, s.y);
    });
    await celebrate(`tier:${animal.id}`, animal.name, blob, [
      { icon: "🐾", label: "Neues Tier", run: vetPicker },
      { icon: "🏠", label: "Start", run: goHome },
    ]);
  }

  function setPhase(p: Phase) {
    phase = p;
    phaseBar.replaceChildren(...PHASES.map((x) => h("span", { class: `phase${x.id === p ? " active" : ""}${PHASES.findIndex((y) => y.id === p) > PHASES.findIndex((y) => y.id === x.id) ? " done" : ""}` }, x.icon)));
    surface.enabled = p === "malen";
    doneBtn.classList.toggle("hidden", p !== "malen");
    right.replaceChildren();
    left.replaceChildren();
    switch (p) {
      case "waschen":
        left.append(h("div", { class: "drag-item static" }, "🧽"));
        say(`Oh je, ${animal.name} hat sich wehgetan. Wisch die Wunden sauber!`);
        break;
      case "pflaster":
        left.append(plasterTray(), h("div", { class: "tray-hint" }, "👉"));
        say("Zieh die Pflaster auf die Stellen.", { interrupt: false });
        break;
      case "malen":
        left.replaceWith(box.left);
        right.replaceWith(box.right);
        break;
      case "fuettern":
        box.left.replaceWith(left);
        box.right.replaceWith(right);
        left.append(...foodTray());
        say(`${animal.name} hat Hunger. Zieh das Futter zum Mund!`);
        break;
    }
  }

  const el = h(
    "div",
    { class: "screen paint-screen vet" },
    topBar([button("🏠", goHome, "btn icon", "Zurück zum Start"), button("🐾", vetPicker, "btn icon", "Anderes Tier")], phaseBar, [doneBtn]),
    h("div", { class: "paint-row" }, left, h("main", { class: "stage" }, surface.el), right),
  );
  show({
    el,
    destroy: () => {
      detachScrub();
      surface.destroy();
      releaseCanvas(wounds);
    },
  });
  void surface.ready().then(() => setPhase("waschen"));
}
