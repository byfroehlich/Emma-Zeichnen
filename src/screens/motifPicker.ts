// Auswahl der Ausmalbilder.
import { MOTIFS } from "../art/motifs";
import { svgDocument } from "../paint/engine";
import { progress } from "../store";
import { button, h, show, starBadge, topBar } from "../ui";
import { say } from "../voice";
import { coloringScreen } from "./coloring";
import { goHome } from "./home";

export function thumb(svgInner: string): HTMLImageElement {
  const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgDocument(svgInner, 400, 300));
  return h("img", { src, alt: "", draggable: "false" });
}

export function motifPicker(): void {
  const grid = h(
    "div",
    { class: "card-grid" },
    ...MOTIFS.map((m) => {
      const done = progress.done[`motiv:${m.id}`] ?? 0;
      return button([thumb(m.svg), done ? h("span", { class: "done-badge" }, "⭐") : null], () => coloringScreen(m), "card", m.name);
    }),
  );
  const el = h("div", { class: "screen" }, topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], starBadge(), []), h("div", { class: "scroll" }, grid));
  show({ el });
  say("Welches Bild möchtest du ausmalen?");
}
