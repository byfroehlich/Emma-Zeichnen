// Ausmalen (mit Vorlage) und freies Malen (ohne Vorlage).
import type { Motif } from "../art/types";
import { celebrate } from "../celebrate";
import { sfx } from "../audio";
import { PaintSurface } from "../paint/engine";
import { button, h, show, starBadge, topBar } from "../ui";
import { say } from "../voice";
import { goHome } from "./home";
import { motifPicker } from "./motifPicker";
import { createToolbox } from "./toolbox";

export function coloringScreen(motif: Motif | null): void {
  const undoBtn = button("↩️", () => surface.undo(), "btn icon", "Rückgängig");
  const updateUndo = () => undoBtn.classList.toggle("disabled", !surface.canUndo);
  const surface = new PaintSurface({ lineArt: motif?.svg, onAction: updateUndo });
  surface.tool = motif ? "fuellen" : "filzstift";
  const box = createToolbox(surface);
  updateUndo();

  const finish = async () => {
    if (surface.actions < 3 && surface.coverage() < 0.03) {
      sfx("oops");
      say("Mal noch ein bisschen weiter!");
      return;
    }
    const blob = await surface.toBlob();
    const key = motif ? `motiv:${motif.id}` : "frei";
    await celebrate(key, motif?.name ?? "Mein Bild", blob, [
      { icon: "🎨", label: "Weiter", run: () => {} },
      { icon: motif ? "🖼️" : "📄", label: motif ? "Neues Bild" : "Neues Blatt", run: () => (motif ? motifPicker() : coloringScreen(null)) },
      { icon: "🏠", label: "Start", run: goHome },
    ]);
  };

  const el = h(
    "div",
    { class: "screen paint-screen" },
    topBar(
      [button("🏠", goHome, "btn icon", "Zurück zum Start"), motif ? button("🖼️", motifPicker, "btn icon", "Andere Bilder") : null],
      starBadge(),
      [undoBtn, button("🗑️", () => (sfx("pop"), surface.clearAll()), "btn icon", "Alles löschen"), button("✅", finish, "btn icon done", "Fertig")],
    ),
    h("div", { class: "paint-row" }, box.left, h("main", { class: "stage" }, surface.el), box.right),
  );

  show({ el, destroy: () => surface.destroy() });
  void surface.ready().then(() => {
    say(motif ? `${motif.name}. Tippe in eine Fläche, dann wird sie bunt.` : "Ein leeres Blatt. Mal, was du willst!");
  });
}
