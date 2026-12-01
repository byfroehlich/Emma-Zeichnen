// Tierarzt (Entwurf vom 30.11.2026, Paket 1): Tier kommt verletzt an → Werkzeuge aus der Leiste
// rechts (Karte klappt auf) aufs Tier ziehen → füttern → ausmalen (antippen füllt, Stift malt) →
// Haken → Abzeichen fürs Album. Jeder Schritt füllt ein Herz.
import type { Animal, Point } from "../art/types";
import { sfx } from "../audio";
import { H, loadSvgImage, PaintSurface, releaseCanvas, W } from "../paint/engine";
import { patternSwatch } from "../paint/patterns";
import { available, awardStar, COLORS, PATTERNS } from "../rewards";
import { addGalleryItem, progress, saveBadge } from "../store";
import { button, confetti, h, overlay, show, starBadge, topBar } from "../ui";
import { CASES, TOOLS, type Injury } from "../vet/cases";
import { Face, faceSvg, type Mood } from "../vet/face";
import { createInjury, type InjuryRun } from "../vet/injuries";
import { healed, injuriesOf, roster, thumbImg, unlockedCount } from "../vet/roster";
import { low, say, smallPraise } from "../voice";
import { albumScreen } from "./vetAlbum";
import { goHome } from "./home";

const PX = W / 800; // viewBox → Canvas
const NS = "http://www.w3.org/2000/svg";

// ---------- Auswahl (wird mit Paket 2 zum Wartezimmer) ----------

export function vetPicker(): void {
  const list = roster();
  const free = unlockedCount();
  const grid = h(
    "div",
    { class: "card-grid vet-grid" },
    ...list.map((a, i) => {
      if (i >= free) {
        return button([thumbImg(a, "locked-animal"), h("span", { class: "lock-badge" }, "🔒")], () => {
          sfx("oops");
          say("Dieses Tier wartet noch. Hilf erst einem anderen Tier, dann kommt es zu dir!");
        }, "card locked-card", "Noch gesperrt");
      }
      return button(
        [thumbImg(a), h("span", { class: "card-emoji" }, healed(a) ? "💖" : "🤕")],
        () => vetScreen(a),
        `card${healed(a) ? "" : " needs-help"}`,
        a.name,
      );
    }),
  );
  show({
    el: h(
      "div",
      { class: "screen" },
      topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], starBadge(), [button("📒", albumScreen, "btn icon", "Meine Patienten")]),
      h("div", { class: "scroll" }, grid),
    ),
  });
  say("Wer braucht heute den Tierarzt?");
}

// ---------- Ziehen ----------

interface DragHandlers {
  /** Während des Ziehens, auch wenn der Finger stillhält (für "halten"); dt in ms */
  move?: (cx: number, cy: number, dt: number) => void;
  /** true = Ziel getroffen (Gegenstand verschwindet), false = fliegt zurück */
  drop: (cx: number, cy: number) => boolean;
  end?: () => void;
}

function draggable(el: HTMLElement, hd: DragHandlers): void {
  el.addEventListener("pointerdown", (e) => {
    if (el.classList.contains("used")) return;
    e.preventDefault();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.classList.add("drag-ghost");
    document.body.append(ghost);
    let cx = e.clientX, cy = e.clientY, lastT = performance.now(), raf = 0;
    const place = (x: number, y: number) => {
      ghost.style.left = `${x}px`;
      ghost.style.top = `${y}px`;
    };
    place(cx, cy);
    el.classList.add("dragging");
    sfx("tap");
    const tick = () => {
      const now = performance.now();
      hd.move?.(cx, cy, now - lastT);
      lastT = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const list = typeof ev.getCoalescedEvents === "function" ? ev.getCoalescedEvents() : [];
      for (const p of list.length ? list : [ev]) {
        const now = performance.now();
        hd.move?.(p.clientX, p.clientY, now - lastT);
        lastT = now;
      }
      cx = ev.clientX;
      cy = ev.clientY;
      place(cx, cy);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(raf);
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

// ---------- Behandlung ----------

type Step = Injury | "essen" | "malen";

export function vetScreen(animal: Animal): void {
  const kase = CASES[animal.id];
  const injuries = injuriesOf(animal);
  // Solange ein Werkzeug aus Paket 2 fehlt, passt der Text des Falls nicht – dann allgemein
  const problem = injuries.join() === kase.injuries.join() ? kase.problem : "hat sich wehgetan";
  const steps: Step[] = [...injuries, "essen", "malen"];
  const doneSteps = new Set<Step>();
  let face: Face;
  let coloring = false;
  let finished = false;
  let moodTimer = 0;
  let actTimer = 0;
  let checkReady = false;

  const surface = new PaintSurface({
    lineArt: animal.art,
    keepBackground: true,
    onAction: () => {
      if (!coloring) return;
      mood("happy", "ok", 900);
      act("hop", 500);
      updateCheck();
    },
  });
  surface.enabled = false;
  surface.tool = "auto";
  surface.el.classList.add("animal", "breathe");

  face = new Face(animal);
  surface.el.append(face.el);
  const injLayer = document.createElementNS(NS, "svg");
  injLayer.setAttribute("viewBox", "0 0 800 600");
  injLayer.classList.add("inj-layer");
  surface.el.append(injLayer);
  const marks = h("div", { class: "marks" });
  surface.el.append(marks);

  const pct = (p: Point) => ({ left: `${(p.x / 800) * 100}%`, top: `${(p.y / 600) * 100}%` });
  const toView = (cx: number, cy: number): Point => {
    const p = surface.toCanvas(cx, cy);
    return { x: p.x / PX, y: p.y / PX };
  };

  function act(name: "hop" | "wiggle" | "dance", ms: number) {
    surface.el.classList.remove("hop", "wiggle", "dance", "breathe");
    void surface.el.offsetWidth;
    surface.el.classList.add(name);
    clearTimeout(actTimer);
    actTimer = window.setTimeout(() => {
      surface.el.classList.remove(name);
      surface.el.classList.add("breathe");
    }, ms);
  }

  function mood(m: Mood, back?: Mood, ms = 900) {
    face.setMood(m);
    clearTimeout(moodTimer);
    if (back) moodTimer = window.setTimeout(() => face.setMood(back), ms);
  }

  /** Stimmung, wenn gerade nichts passiert: zeigt, was als Nächstes fehlt */
  function restMood(): Mood {
    if (finished) return "joy";
    if (coloring) return "ok";
    if (injuries.some((i) => !doneSteps.has(i))) return "sad";
    return "skeptic"; // hungrig
  }

  function sparkle(p: Point, n = 5, icon = "✨") {
    for (let i = 0; i < n; i++) {
      const s = h("div", { class: "float-heart", style: { ...pct({ x: p.x + (Math.random() - 0.5) * 120, y: p.y + (Math.random() - 0.5) * 60 }), animationDelay: `${i * 0.08}s` } }, icon);
      marks.append(s);
      setTimeout(() => s.remove(), 2200);
    }
  }

  function puff(p: Point, kind: "bubble" | "steam") {
    const b = h("div", { class: kind === "bubble" ? "bubble" : "steam", style: pct({ x: p.x + (Math.random() - 0.5) * 40, y: p.y + (Math.random() - 0.5) * 30 }) });
    b.style.setProperty("--s", `${10 + Math.random() * 20}px`);
    marks.append(b);
    setTimeout(() => b.remove(), 1300);
  }

  let ouchTimer = 0;
  function ouch() {
    if (face.getMood() !== "squint") {
      face.setMood("squint");
      act("wiggle", 600);
    }
    clearTimeout(ouchTimer);
    clearTimeout(moodTimer);
    ouchTimer = window.setTimeout(() => face.setMood(restMood()), 450);
  }

  // Augen folgen dem Stift/Finger
  surface.el.addEventListener("pointermove", (e) => face.lookAt(toView(e.clientX, e.clientY)));
  surface.el.addEventListener("pointerleave", () => face.lookAt(null));

  // Verletzungen anlegen
  const used = new Set<number>();
  const runs = new Map<Injury, InjuryRun>();
  for (const kind of injuries) runs.set(kind, createInjury(kind, { animal, layer: injLayer, ouch, sparkle: (p, n) => sparkle(p, n), puff }, used));

  // ---------- Herzen ----------
  const hearts = h("div", { class: "hearts", "aria-label": "Gesundheit" });
  function renderHearts(popLast = false) {
    const n = doneSteps.size;
    hearts.replaceChildren(...steps.map((_, i) => h("span", { class: `heart${i < n ? " full" : ""}${popLast && i === n - 1 ? " pop-in" : ""}` }, i < n ? "❤️" : "🤍")));
  }

  // ---------- Werkzeugleiste mit Karte ----------
  const bar = h("aside", { class: "vet-bar" });
  const card = h("div", { class: "tool-card hidden" });
  let openStep: Step | null = null;

  function nextStep(): Step | undefined {
    return steps.find((s) => !doneSteps.has(s));
  }

  function renderBar() {
    if (coloring) return renderPalette();
    const nxt = nextStep();
    bar.replaceChildren(
      ...steps
        .filter((s) => s !== "malen")
        .map((s) => {
          const icon = s === "essen" ? kase.food : TOOLS[s as Injury].icon;
          const done = doneSteps.has(s);
          const b = button([h("span", { class: "vt-icon" }, icon), done ? h("span", { class: "check" }, "✓") : null], () => openCard(s), `vet-tool${done ? " done" : ""}${openStep === s ? " open" : ""}${s === nxt && openStep !== s ? " nudge" : ""}`, s === "essen" ? "Essen" : TOOLS[s as Injury].name);
          b.dataset.step = s;
          return b;
        }),
      card,
    );
  }

  function openCard(s: Step) {
    if (doneSteps.has(s) || coloring) return;
    openStep = s;
    sfx("whoosh");
    renderBar();
    const btn = bar.querySelector<HTMLElement>(`[data-step="${s}"]`);
    card.style.top = `${(btn?.offsetTop ?? 0) - 8}px`;
    card.classList.remove("hidden");
    card.classList.remove("pop");
    void card.offsetWidth;
    card.classList.add("pop");
    const item = h("div", { class: "drag-item big" }, s === "essen" ? kase.food : TOOLS[s as Injury].icon);
    card.replaceChildren(item);
    if (s === "essen") feedDrag(item);
    else injuryDrag(item, runs.get(s as Injury)!);
    if (s !== "essen") say(TOOLS[s as Injury].hint, { interrupt: false });
  }

  function closeCard() {
    openStep = null;
    card.classList.add("hidden");
    renderBar();
  }

  function injuryDrag(item: HTMLElement, run: InjuryRun) {
    draggable(item, {
      move: (cx, cy, dt) => {
        const p = toView(cx, cy);
        face.lookAt(p);
        run.move(p, dt);
        if (run.done) stepDone(run.kind);
      },
      drop: (cx, cy) => {
        const hit = run.drop(toView(cx, cy));
        if (run.done) stepDone(run.kind);
        return hit && !run.done ? false : hit;
      },
      end: () => face.lookAt(null),
    });
  }

  function feedDrag(item: HTMLElement) {
    const m = animal.mouth;
    draggable(item, {
      move: (cx, cy) => {
        const p = toView(cx, cy);
        face.lookAt(p);
        face.setOpen(1 - (Math.hypot(m.x - p.x, m.y - p.y) - 60) / 200);
      },
      drop: (cx, cy) => {
        const p = toView(cx, cy);
        face.setOpen(0);
        if (Math.hypot(m.x - p.x, m.y - p.y) > 120) {
          sfx("oops");
          say("Zum Mund!");
          return false;
        }
        sfx("munch");
        mood("eat");
        act("hop", 700);
        sparkle({ x: m.x, y: m.y - 20 }, 4, "💖");
        say("Mmh, lecker!");
        setTimeout(() => stepDone("essen"), 1400);
        return true;
      },
      end: () => {
        face.setOpen(0);
        face.lookAt(null);
      },
    });
  }

  function stepDone(s: Step) {
    if (doneSteps.has(s)) return;
    doneSteps.add(s);
    closeCard();
    renderHearts(true);
    sfx("heart");
    mood("beam");
    act("hop", 600);
    sparkle({ x: 400, y: 200 }, 4);
    const nxt = nextStep();
    setTimeout(() => {
      if (finished || coloring) return;
      face.setMood(restMood());
      if (nxt === "malen") startColoring();
      else if (nxt === "essen") say(`Danke! Jetzt hat ${low(animal.name)} Hunger. Gib ${pronoun()} etwas zu essen!`);
      else if (nxt) {
        smallPraise();
      }
    }, 1300);
  }

  function pronoun(): string {
    return animal.name.startsWith("Die ") ? "ihr" : "ihm";
  }

  // ---------- Ausmalen ----------
  const check = button("✓", () => {
    if (!checkReady) {
      sfx("oops");
      say("Mal noch ein bisschen weiter!");
      return;
    }
    void finish();
  }, "vet-check", "Fertig");

  function updateCheck() {
    const ready = surface.interiorCoverage() >= 0.5;
    if (ready && !checkReady) {
      sfx("pop");
      say("Toll! Wenn du fertig bist, tipp auf den Haken.", { interrupt: false });
    }
    checkReady = ready;
    check.classList.toggle("ready", ready);
  }

  function renderPalette() {
    const colors = available(COLORS);
    const pats = available(PATTERNS).filter((p) => p !== "voll");
    bar.replaceChildren(
      check,
      h(
        "div",
        { class: "vet-palette" },
        ...colors.map((c) => {
          const b = button(null, () => {
            surface.color = c;
            surface.pattern = "voll";
            renderPalette();
          }, `color${surface.color === c && surface.pattern === "voll" ? " active" : ""}`, "Farbe");
          b.style.setProperty("--c", c);
          return b;
        }),
        ...pats.map((p) =>
          button(h("img", { src: patternSwatch(p, surface.color, 56), alt: "" }), () => {
            surface.pattern = p;
            renderPalette();
          }, `color pattern-dot${surface.pattern === p ? " active" : ""}`, "Muster"),
        ),
      ),
    );
    check.classList.toggle("ready", checkReady);
  }

  function startColoring() {
    coloring = true;
    surface.enabled = true;
    surface.tool = "auto";
    surface.size = 0.7;
    face.setMood("ok");
    renderBar();
    say(`Jetzt malen wir ${low(animal.name)} schön bunt an! Tipp auf eine Fläche.`);
  }

  // ---------- Fertig: Funkeln, Abzeichen, Album ----------
  async function finish() {
    if (finished) return;
    finished = true;
    doneSteps.add("malen");
    renderHearts(true);
    surface.enabled = false;
    bar.replaceChildren();
    face.setMood("wink");
    act("dance", 2400);
    sfx("sparkle");
    for (let i = 0; i < 4; i++) setTimeout(() => sparkle({ x: 300 + Math.random() * 200, y: 150 + Math.random() * 300 }, 4), i * 250);
    setTimeout(() => face.setMood("joy"), 900);

    // Bild für Galerie und Abzeichen: Farbe + Linien + fröhliches Gesicht + Pflaster
    const [faceImg, injImg] = await Promise.all([loadSvgImage(faceSvg(animal, "happy")), loadSvgImage(injLayer.innerHTML)]);
    const full = await surface.toBlob(0.5, (g) => {
      g.drawImage(faceImg, 0, 0, W, H);
      g.drawImage(injImg, 0, 0, W, H);
    });
    const badge = await makeBadge(full, animal);
    const wasNew = !healed(animal);
    const before = unlockedCount();
    await Promise.all([addGalleryItem(animal.name, full), saveBadge(animal.id, badge)]);
    const fresh = await awardStar(`tier:${animal.id}`);
    const list = roster();
    const unlocks = wasNew && !progress.unlockAll && before < list.length ? list[before] : null;
    await wait(1800);
    if (!document.body.contains(surface.el)) return;
    showBadge(badge, () => endPanel(unlocks, fresh.colors.length + fresh.patterns.length + fresh.stickers.length > 0));
  }

  function showBadge(img: Blob, then: () => void) {
    const url = URL.createObjectURL(img);
    const medal = h("div", { class: "medal" }, h("img", { src: url, alt: "" }), h("span", { class: "ribbon r1" }), h("span", { class: "ribbon r2" }));
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      // ins Album fliegen
      const target = document.querySelector<HTMLElement>(".album-btn")?.getBoundingClientRect();
      const r = medal.getBoundingClientRect();
      if (target) {
        medal.style.setProperty("--dx", `${target.left + target.width / 2 - (r.left + r.width / 2)}px`);
        medal.style.setProperty("--dy", `${target.top + target.height / 2 - (r.top + r.height / 2)}px`);
      }
      medal.classList.add("fly");
      ov.classList.add("fade");
      sfx("whoosh");
      setTimeout(() => {
        ov.remove();
        URL.revokeObjectURL(url);
        then();
      }, 800);
    };
    const ov = h("div", { class: "badge-overlay" }, h("div", { class: "rays" }), medal, button("Überspringen", close, "btn small skip"));
    document.body.append(ov);
    sfx("fanfare");
    confetti(120);
    say(`Super! ${animal.name} ist wieder gesund. Hier ist dein Abzeichen!`);
    setTimeout(close, 4200);
  }

  function endPanel(unlocks: Animal | null, newStuff: boolean) {
    const next = unlocks ?? roster().slice(0, unlockedCount()).find((a) => !healed(a) && a.id !== animal.id) ?? null;
    const o = overlay(
      h("div", { class: "celebrate-count" }, `${progress.stars}`, h("span", {}, " ⭐")),
      unlocks ? h("div", { class: "unlocked" }, h("div", { class: "unlocked-title" }, "Ein neuer Patient! 🚑"), thumbImg(unlocks, "unlock-animal")) : null,
      newStuff ? h("div", { class: "next-hint" }, "Neue Farben oder Sticker in der Schatzkiste! 🎁") : null,
      h(
        "div",
        { class: "celebrate-actions" },
        button([h("span", { class: "btn-icon" }, "🐾"), h("span", { class: "btn-label" }, next ? "Nächster Patient" : "Alle Tiere")], () => (o.close(), next ? vetScreen(next) : vetPicker()), "btn big"),
        button([h("span", { class: "btn-icon" }, "📒"), h("span", { class: "btn-label" }, "Album")], () => (o.close(), albumScreen()), "btn big"),
        button([h("span", { class: "btn-icon" }, "🏠"), h("span", { class: "btn-label" }, "Start")], () => (o.close(), goHome()), "btn big"),
      ),
    );
    if (unlocks) setTimeout(() => say(`Schau mal, ein neuer Patient wartet schon: ${low(unlocks.name)}!`, { interrupt: false }), 300);
  }

  // ---------- Aufbau ----------
  const el = h(
    "div",
    { class: "screen paint-screen vet" },
    topBar([button("🏠", goHome, "btn icon", "Zurück zum Start"), button("🐾", vetPicker, "btn icon", "Anderes Tier"), hearts], null, [button("📒", albumScreen, "btn icon album-btn", "Meine Patienten")]),
    h("div", { class: "paint-row" }, h("main", { class: "stage vet-stage" }, surface.el), bar),
  );
  let base: HTMLCanvasElement | null = null;
  show({
    el,
    destroy: () => {
      clearTimeout(moodTimer);
      clearTimeout(actTimer);
      clearTimeout(ouchTimer);
      face.destroy();
      surface.destroy();
      if (base) releaseCanvas(base);
      document.querySelector(".badge-overlay")?.remove();
    },
  });
  renderHearts();
  renderBar();
  face.setMood("sad");
  void surface.ready().then(() => {
    base = surface.makeBase();
    const first = injuries[0];
    say(`Oh je, ${low(animal.name)} ${problem}. ${first ? `Tipp rechts auf ${toolArticle(first)}.` : ""}`);
  });
}

function toolArticle(i: Injury): string {
  const n = TOOLS[i].name;
  return ["Schere", "Pinzette"].includes(n) ? `die ${n}` : n === "Taschentuch" || n === "Thermometer" || n === "Pflaster" ? `das ${n}` : `den ${n}`;
}

/** Rundes Abzeichen: Ausschnitt um den Kopf des fertig gemalten Tieres in einem goldenen Ring. */
async function makeBadge(full: Blob, a: Animal): Promise<Blob> {
  const img = await createImageBitmap(full);
  const scale = img.width / 800;
  const [e1, e2] = a.eyes;
  const cx = ((e1.x + e2.x) / 2) * scale;
  const cy = ((e1.y + e2.y) / 2 + 30) * scale;
  const side = Math.max(260, Math.abs(e2.x - e1.x) * 3.2) * scale;
  const S = 360;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffd54f";
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffb300";
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 10, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 26, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "#e9f6ff";
  g.fillRect(0, 0, S, S);
  g.drawImage(img, cx - side / 2, cy - side / 2, side, side, 26, 26, S - 52, S - 52);
  g.restore();
  img.close();
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
  releaseCanvas(c);
  return blob;
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
