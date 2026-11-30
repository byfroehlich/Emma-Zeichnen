// Abschluss eines Bildes: in die Galerie, Stern vergeben, feiern, Neues zeigen.
import { sfx } from "./audio";
import { awardStar, nextReward } from "./rewards";
import { addGalleryItem, progress } from "./store";
import { button, confetti, h, overlay } from "./ui";
import { praise, say } from "./voice";

export interface CelebrateAction {
  label: string;
  icon: string;
  run: () => void;
}

export interface CelebrateExtra {
  /** Zusätzlicher Inhalt, z. B. ein neu freigeschaltetes Tier */
  el: HTMLElement;
  /** Wird nach dem Lob angesagt */
  speech: string;
}

export async function celebrate(key: string, title: string, image: Blob | null, actions: CelebrateAction[], extra?: CelebrateExtra): Promise<void> {
  if (image) await addGalleryItem(title, image).catch((e) => console.warn(e));
  const fresh = await awardStar(key);
  sfx("success");
  confetti();
  praise();

  const preview = image ? h("img", { class: "celebrate-img", src: URL.createObjectURL(image), alt: "" }) : null;
  const newItems = [...fresh.colors.map((c) => h("span", { class: "swatch-mini", style: { background: c } })), ...fresh.patterns.map((p) => h("span", { class: "new-pattern" }, patternEmoji(p))), ...fresh.stickers.map((s) => h("span", { class: "new-sticker" }, s))];
  const next = nextReward();

  const o = overlay(
    h("div", { class: "big-star" }, "⭐"),
    preview,
    h("div", { class: "celebrate-count" }, `${progress.stars}`, h("span", {}, " ⭐")),
    extra?.el,
    newItems.length ? h("div", { class: "unlocked" }, h("div", { class: "unlocked-title" }, "Neu für dich! 🎁"), h("div", { class: "unlocked-items" }, ...newItems)) : null,
    !newItems.length && next ? h("div", { class: "next-hint" }, `Noch ${next.stars - progress.stars} ⭐ bis zur nächsten Überraschung 🎁`) : null,
    h(
      "div",
      { class: "celebrate-actions" },
      ...actions.map((a) =>
        button([h("span", { class: "btn-icon" }, a.icon), h("span", { class: "btn-label" }, a.label)], () => {
          o.close();
          if (preview) URL.revokeObjectURL(preview.src);
          a.run();
        }, "btn big"),
      ),
    ),
  );

  if (extra) {
    setTimeout(() => {
      sfx("unlock");
      say(extra.speech, { interrupt: false });
    }, 1400);
  }
  if (newItems.length) {
    setTimeout(() => {
      sfx("unlock");
      say(fresh.stickers.length ? "Du hast einen neuen Sticker bekommen!" : fresh.patterns.length ? "Ein neues Muster ist frei!" : "Du hast eine neue Farbe bekommen!", { interrupt: false });
    }, extra ? 3800 : 1400);
  }
}

export function patternEmoji(p: string): string {
  return { voll: "🟥", streifen: "〰️", punkte: "🔴", glitzer: "✨", herzen: "💗", regenbogen: "🌈" }[p] ?? "•";
}
