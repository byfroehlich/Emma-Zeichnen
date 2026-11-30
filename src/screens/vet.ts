// Tierarzt: Schwamm über die Wunden ziehen → Pflaster draufziehen → bunt anmalen → Futter zum Mund ziehen.
// Das Tier lebt dabei: es atmet, blinzelt, schaut dem Gegenstand nach, weint, lacht, kaut, hüpft.
// Jedes geheilte Tier schaltet ein neues frei.
import { ANIMALS } from "../art/animals";
import type { Animal } from "../art/types";
import { celebrate } from "../celebrate";
import { sfx } from "../audio";
import { barrierFromAlpha, floodRegion } from "../paint/fill";
import { H, loadSvgImage, PaintSurface, releaseCanvas, W } from "../paint/engine";
import { progress } from "../store";
import { button, h, show, starBadge, topBar } from "../ui";
import { Face, faceSvg } from "../vet/face";
import { low, say, smallPraise } from "../voice";
import { goHome } from "./home";
import { createToolbox } from "./toolbox";

type Phase = "waschen" | "pflaster" | "malen" | "fuettern";
const PHASES: Array<{ id: Phase; icon: string }> = [
  { id: "waschen", icon: "🧽" },
  { id: "pflaster", icon: "🩹" },
  { id: "malen", icon: "🎨" },
  { id: "fuettern", icon: "😋" },
];

const PX = W / 800; // viewBox → Canvas
const START_UNLOCKED = 2;

// ---------- Freischalten ----------

export function healed(a: Animal): boolean {
  return (progress.done[`tier:${a.id}`] ?? 0) > 0;
}

/** Anzahl freier Tiere: zwei zum Start, jedes zum ersten Mal geheilte Tier schaltet das nächste frei. */
export function unlockedCount(): number {
  if (progress.unlockAll) return ANIMALS.length;
  return Math.min(ANIMALS.length, START_UNLOCKED + ANIMALS.filter(healed).length);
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
  const [lines, face] = await Promise.all([loadSvgImage(a.svg, w, hh), loadSvgImage(faceSvg(a, "happy"), w, hh)]);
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

function thumbImg(a: Animal, cls = ""): HTMLImageElement {
  const img = h("img", { alt: "", draggable: "false", class: cls });
  void animalThumb(a).then((u) => (img.src = u));
  return img;
}

// ---------- Auswahl ----------

export function vetPicker(): void {
  const free = unlockedCount();
  const grid = h(
    "div",
    { class: "card-grid vet-grid" },
    ...ANIMALS.map((a, i) => {
      const open = i < free;
      if (!open) {
        return button([thumbImg(a, "locked-animal"), h("span", { class: "lock-badge" }, "🔒")], () => {
          sfx("oops");
          say("Dieses Tier wartet noch. Hilf erst einem anderen Tier, dann kommt es zu dir!");
        }, "card locked-card", "Noch gesperrt");
      }
      return button(
        [thumbImg(a), h("span", { class: "card-emoji" }, healed(a) ? "💖" : "🤕"), progress.done[`tier:${a.id}`] ? h("span", { class: "done-badge" }, "⭐") : null],
        () => vetScreen(a),
        `card${healed(a) ? "" : " needs-help"}`,
        a.name,
      );
    }),
  );
  show({ el: h("div", { class: "screen" }, topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], starBadge(), []), h("div", { class: "scroll" }, grid)) });
  say("Wer braucht heute den Tierarzt?");
}

// ---------- Wunden ----------

function drawWound(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  // Schramme mit etwas Schmutz drumherum
  g.save();
  g.fillStyle = "#e0605a";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
    const d = r * (0.2 + Math.random() * 0.3);
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.42 + Math.random() * 0.18), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#f6a39c";
  g.beginPath();
  g.arc(x - r * 0.15, y - r * 0.15, r * 0.38, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#8d6e63";
  for (let i = 0; i < 10; i++) {
    g.beginPath();
    g.arc(x + (Math.random() - 0.5) * r * 2.3, y + (Math.random() - 0.5) * r * 2.3, 4 + Math.random() * 8, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// ---------- Ziehen ----------

interface DragHandlers {
  move?: (cx: number, cy: number) => void;
  /** true = Ziel getroffen (Gegenstand verschwindet), false = fliegt zurück */
  drop: (cx: number, cy: number) => boolean;
  end?: () => void;
}

/** Gegenstand aus der Ablage ziehen, mit Finger oder Stift. */
function draggable(el: HTMLElement, hd: DragHandlers): void {
  el.addEventListener("pointerdown", (e) => {
    if (el.classList.contains("used")) return;
    e.preventDefault();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.classList.add("drag-ghost");
    document.body.append(ghost);
    const place = (x: number, y: number) => {
      ghost.style.left = `${x}px`;
      ghost.style.top = `${y}px`;
    };
    place(e.clientX, e.clientY);
    el.classList.add("dragging");
    sfx("tap");
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const list = typeof ev.getCoalescedEvents === "function" ? ev.getCoalescedEvents() : [];
      for (const p of list.length ? list : [ev]) hd.move?.(p.clientX, p.clientY);
      place(ev.clientX, ev.clientY);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.classList.remove("dragging");
      const hit = ev.type !== "pointercancel" && hd.drop(ev.clientX, ev.clientY);
      hd.end?.();
      if (hit) {
        ghost.remove();
        return;
      }
      // zurückfliegen
      const r = el.getBoundingClientRect();
      ghost.classList.add("fly-back");
      place(r.left + r.width / 2, r.top + r.height / 2);
      setTimeout(() => ghost.remove(), 300);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}

// ---------- Spiel ----------

export function vetScreen(animal: Animal): void {
  let face: Face;
  const surface = new PaintSurface({
    lineArt: animal.svg,
    keepBackground: true,
    onAction: () => {
      if (phase !== "malen") return;
      // freut sich über jede Farbe
      face.setMood("happy");
      act("hop", 500);
      clearTimeout(moodTimer);
      moodTimer = window.setTimeout(() => face.setMood("ok"), 900);
    },
  });
  surface.enabled = false;
  surface.tool = "fuellen";
  surface.el.classList.add("animal", "breathe");

  face = new Face(animal);
  surface.el.append(face.el);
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
  let moodTimer = 0;
  let actTimer = 0;
  let finished = false;
  const left = h("aside", { class: "tools" });
  const right = h("aside", { class: "palette tray" });
  const phaseBar = h("div", { class: "phases" });
  const hearts = h("div", { class: "hearts", "aria-label": "Gesundheit" });
  function setHealth(n: number) {
    hearts.replaceChildren(...[0, 1, 2, 3, 4].map((i) => h("span", { class: `heart${i < n ? " full" : ""}` }, i < n ? "❤️" : "🤍")));
    const last = hearts.children[n - 1] as HTMLElement | undefined;
    last?.classList.add("pop-in");
  }
  const doneBtn = button("✅", () => phase === "malen" && setPhase("fuettern"), "btn icon done hidden", "Fertig");
  const box = createToolbox(surface, ["fuellen", "filzstift", "wachs", "pinsel", "radierer"]);

  const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  const toCanvas = (cx: number, cy: number) => surface.toCanvas(cx, cy);
  const toView = (cx: number, cy: number) => {
    const p = toCanvas(cx, cy);
    return { x: p.x / PX, y: p.y / PX };
  };

  /** Einmalige Körperbewegung (hüpfen, wackeln, tanzen), danach wieder atmen. */
  function act(name: "hop" | "wiggle" | "dance" | "shiver", ms: number) {
    surface.el.classList.remove("hop", "wiggle", "dance", "shiver", "breathe");
    void surface.el.offsetWidth;
    surface.el.classList.add(name);
    clearTimeout(actTimer);
    actTimer = window.setTimeout(() => {
      surface.el.classList.remove(name);
      surface.el.classList.add("breathe");
    }, ms);
  }

  function mood(m: Parameters<Face["setMood"]>[0], back?: Parameters<Face["setMood"]>[0], ms = 900) {
    face.setMood(m);
    clearTimeout(moodTimer);
    if (back) moodTimer = window.setTimeout(() => face.setMood(back), ms);
  }

  // Augen folgen Stift/Finger auf dem Tier
  const look = (e: PointerEvent) => face.lookAt(toView(e.clientX, e.clientY));
  surface.el.addEventListener("pointermove", look);
  surface.el.addEventListener("pointerleave", () => face.lookAt(null));

  function bubbles(x: number, y: number) {
    if (Math.random() > 0.35) return;
    const b = h("div", { class: "bubble", style: { ...pct(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60) } });
    b.style.setProperty("--s", `${10 + Math.random() * 22}px`);
    marks.append(b);
    setTimeout(() => b.remove(), 1200);
  }

  function sparkle(x: number, y: number, icon = "✨", n = 5) {
    for (let i = 0; i < n; i++) {
      const s = h("div", { class: "float-heart", style: { ...pct(x + (Math.random() - 0.5) * 220, y + (Math.random() - 0.5) * 80), animationDelay: `${i * 0.1}s` } }, icon);
      marks.append(s);
      setTimeout(() => s.remove(), 2200);
    }
  }

  // --- Phase 1: Schwamm über die Wunden ziehen ---
  let scrubbing = false;
  function scrub(cx: number, cy: number) {
    if (phase !== "waschen") return;
    const { x, y } = toCanvas(cx, cy);
    face.lookAt({ x: x / PX, y: y / PX });
    const r = 70;
    const s = spots.find((s) => !s.clean && Math.hypot(s.x - x, s.y - y) < s.r * 1.5 + r);
    if (!s) {
      if (scrubbing) {
        scrubbing = false;
        mood("sad");
      }
      return;
    }
    if (!scrubbing) {
      scrubbing = true;
      face.setMood("ouch");
      act("wiggle", 600);
    }
    sfx("scrub");
    bubbles(x, y);
    wg.save();
    wg.globalCompositeOperation = "destination-out";
    wg.globalAlpha = 0.3;
    wg.beginPath();
    wg.arc(x, y, r, 0, Math.PI * 2);
    wg.fill();
    wg.restore();
    if (woundLeft(s) < s.initial * 0.08) {
      const size = Math.ceil(s.r * 2.6);
      s.clean = true;
      scrubbing = false;
      wg.clearRect(s.x - size / 2 - 2, s.y - size / 2 - 2, size + 4, size + 4);
      sfx("sparkle");
      sparkle(s.x, s.y, "✨", 4);
      const ring = h("div", { class: "target-ring", style: pct(s.x, s.y) });
      ring.style.setProperty("--r", `${(s.r / W) * 100 * 2.4}%`);
      ring.dataset.spot = String(spots.indexOf(s));
      marks.append(ring);
      if (spots.every((s) => s.clean)) {
        mood("happy", "ok", 1200);
        act("hop", 600);
        say("Alles sauber! Jetzt kommen Pflaster drauf.");
        setTimeout(() => setPhase("pflaster"), 900);
      } else {
        mood("happy", "sad", 900);
        smallPraise();
      }
    }
  }

  function spongeTray() {
    const sponge = h("div", { class: "drag-item" }, "🧽");
    draggable(sponge, {
      move: scrub,
      drop: () => false,
      end: () => {
        scrubbing = false;
        face.lookAt(null);
        if (phase === "waschen") face.setMood("sad");
      },
    });
    return sponge;
  }

  // --- Phase 2: Pflaster ---
  function plasterTray() {
    const p = h("div", { class: "drag-item" }, "🩹");
    draggable(p, {
      move: (cx, cy) => {
        const v = toView(cx, cy);
        face.lookAt(v);
        const { x, y } = toCanvas(cx, cy);
        marks.querySelectorAll<HTMLElement>(".target-ring").forEach((ring) => {
          const s = spots[Number(ring.dataset.spot)];
          ring.classList.toggle("near", Math.hypot(s.x - x, s.y - y) < s.r * 2.4);
        });
      },
      drop: (cx, cy) => {
        const { x, y } = toCanvas(cx, cy);
        const s = spots.find((s) => !s.plastered && Math.hypot(s.x - x, s.y - y) < s.r * 2.4);
        if (!s) {
          sfx("oops");
          return false;
        }
        s.plastered = true;
        marks.querySelector(`[data-spot="${spots.indexOf(s)}"]`)?.remove();
        const pl = h("div", { class: "plaster", style: { ...pct(s.x, s.y), rotate: `${Math.round(Math.random() * 60 - 30)}deg` } }, "🩹");
        marks.append(pl);
        sfx("pop");
        act("hop", 600);
        if (spots.every((s) => s.plastered)) {
          mood("happy", "ok", 1400);
          sparkle(s.x, s.y - 100, "💖", 4);
          say(`Danke! ${animal.name} fühlt sich schon viel besser. Jetzt wird bunt angemalt!`);
          setTimeout(() => setPhase("malen"), 1200);
        } else {
          mood("happy", "ok", 900);
          smallPraise();
        }
        return true;
      },
      end: () => face.lookAt(null),
    });
    return p;
  }

  // --- Phase 4: Füttern ---
  function foodTray() {
    const mx = animal.mouth.x * PX, my = animal.mouth.y * PX;
    return animal.food.map((f) => {
      const item = h("div", { class: "drag-item" }, f);
      draggable(item, {
        move: (cx, cy) => {
          const { x, y } = toCanvas(cx, cy);
          face.lookAt({ x: x / PX, y: y / PX });
          // Mund geht auf, je näher das Futter kommt
          const d = Math.hypot(mx - x, my - y);
          face.setOpen(1 - (d - 120) / 380);
        },
        drop: (cx, cy) => {
          const { x, y } = toCanvas(cx, cy);
          face.setOpen(0);
          if (Math.hypot(mx - x, my - y) > 230) {
            sfx("oops");
            say("Zum Mund!");
            return false;
          }
          item.classList.add("used");
          sfx("munch");
          mood("eat", "happy", 1500);
          act("hop", 700);
          sparkle(mx, my - 40, "💖", 5);
          fed++;
          say(["Mmh, lecker!", "Mjam mjam!", "Danke, das war lecker!"][Math.min(fed - 1, 2)]);
          if (fed >= animal.food.length) setTimeout(() => void finish(), 1800);
          return true;
        },
        end: () => {
          face.setOpen(0);
          face.lookAt(null);
        },
      });
      return item;
    });
  }

  async function finish() {
    if (finished || !document.body.contains(surface.el)) return;
    finished = true;
    setHealth(5);
    face.setMood("joy");
    act("dance", 2400);
    sfx("success");
    sparkle(W / 2, H * 0.35, "⭐", 6);
    const wasNew = !healed(animal);
    const before = unlockedCount();
    const faceImg = await loadSvgImage(faceSvg(animal, "happy"));
    const blob = await surface.toBlob(0.5, (g) => {
      g.drawImage(faceImg, 0, 0, W, H);
      g.font = `130px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const s of spots) g.fillText("🩹", s.x, s.y);
    });
    await wait(1600);
    if (!document.body.contains(surface.el)) return;
    // celebrate vergibt den Stern und zählt das Tier als geheilt; frei wird das Tier an Index `before`
    const nextIdx = before;
    const unlocks = wasNew && !progress.unlockAll && nextIdx < ANIMALS.length ? ANIMALS[nextIdx] : null;
    await celebrate(
      `tier:${animal.id}`,
      animal.name,
      blob,
      [
        unlocks ? { icon: "🐾", label: "Zum neuen Tier", run: () => vetScreen(unlocks) } : { icon: "🐾", label: "Neues Tier", run: vetPicker },
        { icon: "🏠", label: "Start", run: goHome },
      ],
      unlocks
        ? {
            el: h("div", { class: "unlocked" }, h("div", { class: "unlocked-title" }, "Ein neuer Patient! 🐾"), thumbImg(unlocks, "unlock-animal")),
            speech: `Schau mal, ein neuer Patient wartet schon: ${low(unlocks.name)}!`,
          }
        : undefined,
    );
  }

  function setPhase(p: Phase) {
    phase = p;
    const idx = PHASES.findIndex((y) => y.id === p);
    phaseBar.replaceChildren(...PHASES.map((x, i) => h("span", { class: `phase${i === idx ? " active" : ""}${i < idx ? " done" : ""}` }, x.icon, i < idx ? h("span", { class: "check" }, "✓") : null)));
    setHealth(idx + 1);
    surface.enabled = p === "malen";
    doneBtn.classList.toggle("hidden", p !== "malen");
    right.replaceChildren();
    left.replaceChildren();
    switch (p) {
      case "waschen":
        face.setMood("sad");
        right.append(h("div", { class: "tray-hint" }, "👈"), spongeTray());
        say(`Oh je, ${low(animal.name)} hat sich wehgetan. Zieh den Schwamm über die Wunden!`);
        break;
      case "pflaster":
        right.append(h("div", { class: "tray-hint" }, "👈"), plasterTray());
        say("Zieh die Pflaster auf die Stellen.", { interrupt: false });
        break;
      case "malen":
        face.setMood("ok");
        left.replaceWith(box.left);
        right.replaceWith(box.right);
        break;
      case "fuettern":
        face.setMood("ok");
        box.left.replaceWith(left);
        box.right.replaceWith(right);
        right.append(...foodTray());
        say(`${animal.name} hat Hunger. Zieh das Futter zum Mund!`);
        break;
    }
  }

  const el = h(
    "div",
    { class: "screen paint-screen vet" },
    topBar([button("🏠", goHome, "btn icon", "Zurück zum Start"), button("🐾", vetPicker, "btn icon", "Anderes Tier"), hearts], phaseBar, [doneBtn]),
    h("div", { class: "paint-row" }, left, h("main", { class: "stage vet-stage" }, surface.el), right),
  );
  show({
    el,
    destroy: () => {
      clearTimeout(moodTimer);
      clearTimeout(actTimer);
      face.destroy();
      surface.destroy();
      releaseCanvas(wounds);
      if (base) releaseCanvas(base);
    },
  });
  let base: HTMLCanvasElement | null = null;
  void surface.ready().then(() => {
    base = surface.makeBase();
    setPhase("waschen");
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
