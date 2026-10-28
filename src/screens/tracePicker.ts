// Auswahl der Nachmal-Vorlagen, getrennt nach Formen, Zahlen, Buchstaben.
import { progress } from "../store";
import { TRACE_ITEMS, type TraceGroup } from "../trace/items";
import { button, h, show, starBadge, topBar } from "../ui";
import { say } from "../voice";
import { goHome } from "./home";
import { tracingScreen } from "./tracing";

const GROUPS: Array<{ id: TraceGroup; icon: string; name: string }> = [
  { id: "formen", icon: "⭐", name: "Formen" },
  { id: "zahlen", icon: "123", name: "Zahlen" },
  { id: "buchstaben", icon: "ABC", name: "Buchstaben" },
];

function tile(strokes: string[]): HTMLImageElement {
  const paths = strokes.map((d) => `<path d="${d}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 120 120"><g fill="none" stroke="#7b8794" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 11">${paths}</g></svg>`;
  return h("img", { src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), alt: "", draggable: "false" });
}

export function tracePicker(group: TraceGroup = "formen"): void {
  const tabs = h(
    "div",
    { class: "tabs" },
    ...GROUPS.map((g) => button([h("span", { class: "tab-icon" }, g.icon)], () => {
      say(g.name);
      tracePicker(g.id);
    }, `tab${g.id === group ? " active" : ""}`, g.name)),
  );
  const grid = h(
    "div",
    { class: `card-grid trace-grid ${group}` },
    ...TRACE_ITEMS.filter((t) => t.group === group).map((t) =>
      button([tile(t.strokes), progress.done[t.id] ? h("span", { class: "done-badge" }, "⭐") : null], () => tracingScreen(t), "card", t.label),
    ),
  );
  show({ el: h("div", { class: "screen" }, topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], tabs, [starBadge()]), h("div", { class: "scroll" }, grid)) });
}
