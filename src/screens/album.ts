// Schatzkiste: Sticker, Farben und Muster – was schon frei ist und was noch kommt.
import { patternSwatch } from "../paint/patterns";
import { COLORS, isUnlocked, nextReward, PATTERNS, STICKERS } from "../rewards";
import { progress } from "../store";
import { button, h, show, starBadge, topBar } from "../ui";
import { say } from "../voice";
import { goHome } from "./home";

export function albumScreen(): void {
  const lockLabel = (n: number) => h("span", { class: "lock-label" }, `${n}⭐`);
  const stickers = STICKERS.map((u) =>
    isUnlocked(u) ? h("div", { class: "album-item sticker-big" }, u.value) : h("div", { class: "album-item locked" }, h("span", {}, "❔"), lockLabel(u.stars)),
  );
  const colors = COLORS.map((u) =>
    h("div", { class: `album-item color-dot${isUnlocked(u) ? "" : " locked"}` }, isUnlocked(u) ? null : lockLabel(u.stars)),
  );
  const patterns = PATTERNS.map((u) =>
    isUnlocked(u)
      ? h("div", { class: "album-item" }, h("img", { src: patternSwatch(u.value, "#ff4fa3", 80), alt: "" }))
      : h("div", { class: "album-item locked" }, h("span", {}, "❔"), lockLabel(u.stars)),
  );
  const next = nextReward();
  const el = h(
    "div",
    { class: "screen" },
    topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], starBadge(), []),
    h(
      "div",
      { class: "scroll album" },
      next ? h("div", { class: "next-hint" }, `Noch ${next.stars - progress.stars} ⭐ bis zur nächsten Überraschung 🎁`) : null,
      h("h2", {}, "Sticker"),
      h("div", { class: "album-grid" }, ...stickers),
      h("h2", {}, "Farben"),
      h("div", { class: "album-grid" }, ...colors),
      h("h2", {}, "Muster"),
      h("div", { class: "album-grid" }, ...patterns),
    ),
  );
  // CSS-Variable per style-Objekt geht nicht über Object.assign
  el.querySelectorAll<HTMLElement>(".color-dot").forEach((d, i) => d.style.setProperty("--c", COLORS[i].value));
  show({ el });
  say(`Du hast schon ${progress.stars} ${progress.stars === 1 ? "Stern" : "Sterne"}!`);
}
