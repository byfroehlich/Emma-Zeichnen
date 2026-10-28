// Meine Bilder: alle fertigen Bilder, groß anschauen, löschen nur mit Nachfrage.
import { deleteGalleryItem, listGallery, type GalleryItem } from "../store";
import { button, h, overlay, show, starBadge, topBar } from "../ui";
import { say } from "../voice";
import { goHome } from "./home";

export async function galleryScreen(): Promise<void> {
  const items = await listGallery().catch(() => [] as GalleryItem[]);
  const urls: string[] = [];
  const url = (b: Blob) => {
    const u = URL.createObjectURL(b);
    urls.push(u);
    return u;
  };

  const grid = h("div", { class: "card-grid gallery" });
  for (const it of items) {
    const src = url(it.blob);
    grid.append(button(h("img", { src, alt: it.title }), () => open(it, src), "card", it.title));
  }

  function open(it: GalleryItem, src: string) {
    const o = overlay(
      h("img", { class: "gallery-big", src, alt: it.title }),
      h(
        "div",
        { class: "celebrate-actions" },
        button("↩️", () => o.close(), "btn big", "Zurück"),
        button("🗑️", () => {
          o.close();
          const c = overlay(
            h("div", { class: "confirm-q" }, "Bild wegwerfen?"),
            h(
              "div",
              { class: "celebrate-actions" },
              button("❌", () => c.close(), "btn big", "Nein"),
              button("✅", async () => {
                c.close();
                await deleteGalleryItem(it.id);
                void galleryScreen();
              }, "btn big", "Ja"),
            ),
          );
        }, "btn big", "Löschen"),
      ),
    );
  }

  const el = h(
    "div",
    { class: "screen" },
    topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], starBadge(), []),
    h("div", { class: "scroll" }, items.length ? grid : h("div", { class: "empty" }, h("div", { class: "empty-icon" }, "🖼️"), "Noch keine Bilder")),
  );
  show({ el, destroy: () => urls.forEach((u) => URL.revokeObjectURL(u)) });
  say(items.length ? "Deine Bilder!" : "Hier landen deine fertigen Bilder.");
}
