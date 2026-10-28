// Kleine DOM-Helfer und Bildschirmwechsel.
import { sfx } from "./audio";
import { progress } from "./store";

type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = String(v);
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "html") el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/** Großer, kindgerechter Knopf. Reagiert sofort auf pointerup (kein 300-ms-Klickverzug). */
export function button(content: Child | Child[], onTap: () => void, cls = "btn", label?: string): HTMLButtonElement {
  const b = h("button", { class: cls, type: "button", "aria-label": label });
  for (const c of Array.isArray(content) ? content : [content]) if (c) b.append(c);
  b.addEventListener("click", (e) => {
    e.preventDefault();
    sfx("tap");
    onTap();
  });
  return b;
}

let cleanup: (() => void) | null = null;
const root = () => document.getElementById("app")!;

export interface Screen {
  el: HTMLElement;
  destroy?: () => void;
}

export function show(screen: Screen): void {
  cleanup?.();
  cleanup = screen.destroy ?? null;
  const r = root();
  r.replaceChildren(screen.el);
  screen.el.classList.add("enter");
}

export function starBadge(): HTMLElement {
  return h("div", { class: "star-badge", "aria-label": `${progress.stars} Sterne` }, h("span", { class: "star-icon" }, "⭐"), String(progress.stars));
}

export function topBar(left: Child[], title: Child, right: Child[]): HTMLElement {
  return h("header", { class: "topbar" }, h("div", { class: "tb-side" }, ...left), h("div", { class: "tb-title" }, title), h("div", { class: "tb-side right" }, ...right));
}

/** Konfetti über dem ganzen Bildschirm. */
export function confetti(count = 90): void {
  const c = h("canvas", { class: "confetti" });
  document.body.append(c);
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  const colors = ["#e53935", "#fdd835", "#43a047", "#29b6f6", "#8e44ad", "#ff4fa3", "#fb8c00"];
  const parts = Array.from({ length: count }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 200,
    y: innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 16,
    vy: -8 - Math.random() * 12,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    s: 8 + Math.random() * 10,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const frame = (now: number) => {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.c;
      g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      g.restore();
    }
    if (now - t0 < 3200) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

export function overlay(...children: Child[]): { el: HTMLElement; close: () => void } {
  const el = h("div", { class: "overlay" }, h("div", { class: "overlay-card" }, ...children));
  document.body.append(el);
  return { el, close: () => el.remove() };
}
