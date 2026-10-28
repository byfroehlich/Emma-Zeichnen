// Startseite: vier große Spiele, Galerie, Sammelalbum. Elternbereich klein oben rechts.
import { settings } from "../store";
import { button, h, show, starBadge } from "../ui";
import { say } from "../voice";
import { albumScreen } from "./album";
import { coloringScreen } from "./coloring";
import { galleryScreen } from "./gallery";
import { motifPicker } from "./motifPicker";
import { parentGate } from "./parents";
import { tracePicker } from "./tracePicker";
import { vetPicker } from "./vet";

let greeted = false;

export function goHome(): void {
  const tile = (icon: string, label: string, cls: string, run: () => void) =>
    button([h("span", { class: "tile-icon" }, icon), h("span", { class: "tile-label" }, label)], () => {
      say(label);
      run();
    }, `tile ${cls}`, label);

  const name = settings.name.trim();
  const el = h(
    "div",
    { class: "screen home" },
    h(
      "header",
      { class: "home-top" },
      starBadge(),
      h("h1", { class: "home-title" }, name ? `${name} malt` : "Malen"),
      button("⚙️", () => parentGate(), "btn icon parent-btn", "Eltern"),
    ),
    h(
      "div",
      { class: "home-grid" },
      tile("🖍️", "Ausmalen", "t1", motifPicker),
      tile("✏️", "Nachmalen", "t2", () => tracePicker()),
      tile("🩺", "Tierarzt", "t3", vetPicker),
      tile("🎨", "Freies Malen", "t4", () => coloringScreen(null)),
    ),
    h("div", { class: "home-bottom" }, tile("🖼️", "Meine Bilder", "small t5", galleryScreen), tile("🎁", "Schatzkiste", "small t6", albumScreen)),
  );
  show({ el });
  if (greeted) say("Was möchtest du machen?");
}

/** Begrüßung erst nach der ersten Berührung (Ton ist vorher gesperrt). */
export function greet(): void {
  if (greeted) return;
  greeted = true;
  const name = settings.name.trim();
  say(name ? `Hallo ${name}! Was möchtest du malen?` : "Hallo! Was möchtest du malen?");
}
