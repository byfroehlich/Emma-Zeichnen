// Album "Meine Patienten": ein Abzeichen je geheiltem Tier, mit Emmas eigenen Farben.
import { ANIMALS } from "../art/animals";
import { loadBadges } from "../store";
import { button, h, show, starBadge, topBar } from "../ui";
import { thumbImg } from "../vet/roster";
import { say } from "../voice";
import { goHome } from "./home";
import { vetPicker } from "./vet";

export async function albumScreen(): Promise<void> {
  const badges = await loadBadges();
  const urls: string[] = [];
  const healedCount = Object.keys(badges).length;
  const grid = h(
    "div",
    { class: "album-badges" },
    ...ANIMALS.map((a) => {
      const b = badges[a.id];
      if (!b) return h("div", { class: "badge-slot empty" }, thumbImg(a, "locked-animal"), h("span", { class: "badge-q" }, "?"));
      const u = URL.createObjectURL(b.img);
      urls.push(u);
      return button(
        [h("img", { src: u, alt: a.name }), b.count > 1 ? h("span", { class: "badge-count" }, `×${b.count}`) : null],
        () => say(`${a.name}. ${b.count === 1 ? "Einmal" : `${b.count} Mal`} gesund gemacht!`),
        "badge-slot",
        a.name,
      );
    }),
  );
  show({
    el: h(
      "div",
      { class: "screen" },
      topBar([button("🏠", goHome, "btn icon", "Zurück zum Start"), button("🐾", vetPicker, "btn icon", "Tierarzt")], starBadge(), []),
      h("div", { class: "scroll" }, h("h2", { class: "album-title" }, "Meine Patienten"), grid),
    ),
    destroy: () => urls.forEach((u) => URL.revokeObjectURL(u)),
  });
  say(healedCount ? `Du hast schon ${healedCount} ${healedCount === 1 ? "Tier" : "Tiere"} gesund gemacht!` : "Hier kommen die Abzeichen von deinen Patienten hin.");
}
