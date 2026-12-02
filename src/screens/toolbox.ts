// Werkzeugleiste (links) und Farben/Muster/Sticker (rechts) für eine Malfläche.
import { patternEmoji } from "../celebrate";
import { sfx } from "../audio";
import type { PaintSurface, Tool } from "../paint/engine";
import { patternSwatch } from "../paint/patterns";
import { COLORS, isUnlocked, PATTERNS, STICKERS, type Unlockable } from "../rewards";
import { progress } from "../store";
import { button, h } from "../ui";
import { say } from "../voice";

const TOOL_INFO: Record<Tool, { icon: string; name: string }> = {
  filzstift: { icon: "🖊️", name: "Filzstift" },
  pinsel: { icon: "🖌️", name: "Pinsel" },
  wachs: { icon: "🖍️", name: "Wachsmalstift" },
  fuellen: { icon: "🪣", name: "Farbeimer" },
  radierer: { icon: "🧽", name: "Radiergummi" },
  sticker: { icon: "⭐", name: "Sticker" },
  auto: { icon: "👆", name: "Antippen" },
};

const SIZES = [
  { value: 0.45, px: 10, name: "Dünn" },
  { value: 1, px: 20, name: "Mittel" },
  { value: 2, px: 34, name: "Dick" },
];

export const ALL_TOOLS: Tool[] = ["fuellen", "filzstift", "pinsel", "wachs", "sticker", "radierer"];

/** Freie Einträge plus die nächsten zwei gesperrten als Vorfreude. */
function visible<T>(list: Unlockable<T>[]): Unlockable<T>[] {
  let locked = 0;
  return list.filter((u) => isUnlocked(u) || locked++ < 2);
}

function lockedHint(u: Unlockable<unknown>): void {
  sfx("oops");
  const n = u.stars - progress.stars;
  say(n === 1 ? "Noch ein Stern, dann gehört das dir!" : `Sammle noch ${n} Sterne!`);
}

export function createToolbox(surface: PaintSurface, tools: Tool[] = ALL_TOOLS): { left: HTMLElement; right: HTMLElement; refresh: () => void } {
  const left = h("aside", { class: "tools" });
  const right = h("aside", { class: "palette" });

  const renderTools = () => {
    left.replaceChildren(
      ...tools.map((t) => {
        const b = button(h("span", { class: "tool-icon" }, t === "sticker" ? surface.sticker : TOOL_INFO[t].icon), () => {
          surface.tool = t;
          say(TOOL_INFO[t].name);
          renderTools();
          renderPalette();
        }, `tool${surface.tool === t ? " active" : ""}`, TOOL_INFO[t].name);
        return b;
      }),
    );
  };

  const renderPalette = () => {
    if (surface.tool === "sticker") {
      right.replaceChildren(
        h(
          "div",
          { class: "sticker-grid" },
          ...visible(STICKERS).map((u) => {
            const ok = isUnlocked(u);
            return button(ok ? u.value : "🔒", () => {
              if (!ok) return lockedHint(u);
              surface.sticker = u.value;
              renderTools();
              renderPalette();
            }, `sticker${surface.sticker === u.value ? " active" : ""}${ok ? "" : " locked"}`, ok ? "Sticker" : `gesperrt, ${u.stars} Sterne`);
          }),
        ),
      );
      return;
    }
    const colors = h(
      "div",
      { class: "color-grid" },
      ...visible(COLORS).map((u) => {
        const ok = isUnlocked(u);
        const b = button(ok ? null : h("span", { class: "lock" }, "🔒"), () => {
          if (!ok) return lockedHint(u);
          surface.color = u.value;
          if (surface.tool === "radierer") surface.tool = "filzstift";
          renderTools();
          renderPalette();
        }, `color${surface.color === u.value ? " active" : ""}${ok ? "" : " locked"}`, ok ? "Farbe" : `gesperrt, ${u.stars} Sterne`);
        b.style.setProperty("--c", u.value);
        return b;
      }),
    );
    const patterns = h(
      "div",
      { class: "pattern-row" },
      ...visible(PATTERNS).map((u) => {
        const ok = isUnlocked(u);
        const b = button(ok ? h("img", { src: patternSwatch(u.value, surface.color), alt: "" }) : h("span", { class: "lock" }, "🔒"), () => {
          if (!ok) return lockedHint(u);
          surface.pattern = u.value;
          renderPalette();
        }, `pattern${surface.pattern === u.value ? " active" : ""}${ok ? "" : " locked"}`, ok ? `Muster ${patternEmoji(u.value)}` : `gesperrt, ${u.stars} Sterne`);
        return b;
      }),
    );
    const drawing = surface.tool !== "fuellen";
    const sizes = drawing
      ? h(
          "div",
          { class: "size-row" },
          ...SIZES.map((sz) => {
            const dot = h("span", { class: "size-dot" });
            dot.style.width = dot.style.height = `${sz.px}px`;
            dot.style.background = surface.tool === "radierer" ? "#bbb" : surface.color;
            return button(dot, () => {
              surface.size = sz.value;
              say(sz.name);
              renderPalette();
            }, `size${surface.size === sz.value ? " active" : ""}`, sz.name);
          }),
        )
      : null;
    right.replaceChildren(...(sizes ? [sizes] : []), colors, patterns);
  };

  renderTools();
  renderPalette();
  return {
    left,
    right,
    refresh: () => {
      renderTools();
      renderPalette();
    },
  };
}
