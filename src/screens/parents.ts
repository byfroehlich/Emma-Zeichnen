// Elternbereich hinter einer Rechenaufgabe.
import { applyVolume, syncMusic } from "../audio";
import { grantMinutes, minutesPlayedToday, resetToday } from "../playtime";
import { progress, resetProgress, saveProgress, saveSettings, settings, type PenMode, type TraceLevel } from "../store";
import { button, h, overlay, show, topBar } from "../ui";
import { say, stopVoice } from "../voice";
import { goHome } from "./home";

/** Rechenaufgabe, die ein Vorschulkind nicht nebenbei löst. */
export function parentGate(onOk: () => void = parentsScreen, onCancel?: () => void): void {
  stopVoice();
  const a = 11 + Math.floor(Math.random() * 9);
  const b = 3 + Math.floor(Math.random() * 7);
  let input = "";
  const display = h("div", { class: "gate-input" }, "?");
  const pad = h("div", { class: "keypad" });
  const o = overlay(h("div", { class: "gate-title" }, "Für Eltern"), h("div", { class: "gate-q" }, `${a} + ${b} =`), display, pad);
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"];
  for (const k of keys) {
    pad.append(
      button(k, () => {
        if (k === "⌫") input = input.slice(0, -1);
        else if (k === "OK") {
          if (Number(input) === a + b) {
            o.close();
            onOk();
          } else {
            o.close();
            onCancel?.();
          }
          return;
        } else if (input.length < 3) input += k;
        display.textContent = input || "?";
      }, `key${k === "OK" ? " ok" : ""}`),
    );
  }
  pad.append(button("✕", () => (o.close(), onCancel?.()), "key cancel", "Abbrechen"));
}

function segmented<T extends string | number>(options: Array<[T, string]>, get: () => T, set: (v: T) => void): HTMLElement {
  const wrap = h("div", { class: "seg" });
  const render = () =>
    wrap.replaceChildren(
      ...options.map(([v, label]) =>
        button(label, () => {
          set(v);
          render();
        }, `seg-btn${get() === v ? " active" : ""}`),
      ),
    );
  render();
  return wrap;
}

function row(label: string, control: HTMLElement, hint?: string): HTMLElement {
  return h("div", { class: "set-row" }, h("div", { class: "set-label" }, label, hint ? h("small", {}, hint) : null), control);
}

export function parentsScreen(): void {
  const save = () => void saveSettings();

  const nameInput = h("input", { class: "text-input", type: "text", value: settings.name, maxlength: "20", autocomplete: "off", autocapitalize: "words" }) as HTMLInputElement;
  nameInput.addEventListener("change", () => {
    settings.name = nameInput.value.trim();
    save();
  });
  const volume = h("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(settings.volume), class: "slider" }) as HTMLInputElement;
  volume.addEventListener("input", () => {
    settings.volume = Number(volume.value);
    applyVolume();
    save();
  });

  const played = h("span", {}, `${minutesPlayedToday()} Min.`);

  const el = h(
    "div",
    { class: "screen parents" },
    topBar([button("🏠", goHome, "btn icon", "Zurück zum Start")], "Eltern", []),
    h(
      "div",
      { class: "scroll settings" },
      h("h2", {}, "Kind"),
      row("Name", nameInput, "Wird in Begrüßung und Lob gesagt. Leer lassen für ohne Namen."),
      h("h2", {}, "Ton"),
      row("Musik", segmented<"an" | "aus">([["an", "An"], ["aus", "Aus"]], () => (settings.music ? "an" : "aus"), (v) => {
        settings.music = v === "an";
        syncMusic();
        save();
      })),
      row("Sprache", segmented<"an" | "aus">([["an", "An"], ["aus", "Aus"]], () => (settings.voice ? "an" : "aus"), (v) => {
        settings.voice = v === "an";
        save();
        if (settings.voice) say("Hallo!");
      })),
      row("Lautstärke", volume),
      h("h2", {}, "Malen"),
      row("Nachmalen", segmented<TraceLevel>([["leicht", "Leicht"], ["mittel", "Mittel"], ["schwer", "Schwer"]], () => settings.traceLevel, (v) => {
        settings.traceLevel = v;
        save();
      }), "Wie genau die Linie getroffen werden muss."),
      row("Nur Stift malt", segmented<PenMode>([["auto", "Automatisch"], ["an", "Immer"], ["aus", "Nie"]], () => settings.penOnly, (v) => {
        settings.penOnly = v;
        save();
      }), "Automatisch: Sobald der Stift benutzt wurde, malen Finger und Handballen nicht mehr auf dem Bild."),
      h("h2", {}, "Spielzeit"),
      row("Limit pro Tag", segmented<number>([[0, "Aus"], [15, "15 Min."], [30, "30 Min."], [45, "45 Min."], [60, "60 Min."]], () => settings.timeLimit, (v) => {
        settings.timeLimit = v;
        save();
      }), "Danach erscheint eine Pause. Weiter geht es nur über diese Rechenaufgabe."),
      row("Heute gespielt", h("div", { class: "inline" }, played, button("Zurücksetzen", () => {
        resetToday();
        played.textContent = "0 Min.";
      }, "btn small"))),
      h("h2", {}, "Belohnungen"),
      row(`Sterne: ${progress.stars}`, h("div", { class: "inline" },
        segmented<"an" | "aus">([["aus", "Normal"], ["an", "Alles frei"]], () => (progress.unlockAll ? "an" : "aus"), (v) => {
          progress.unlockAll = v === "an";
          void saveProgress();
        }),
      ), "„Alles frei“ schaltet alle Farben, Muster und Sticker sofort frei."),
      row("Fortschritt", button("Sterne auf 0 setzen", () => {
        const c = overlay(
          h("div", { class: "confirm-q" }, "Alle Sterne und Freischaltungen zurücksetzen? Die Bilder bleiben."),
          h("div", { class: "celebrate-actions" }, button("Abbrechen", () => c.close(), "btn"), button("Zurücksetzen", async () => {
            c.close();
            await resetProgress();
            parentsScreen();
          }, "btn danger")),
        );
      }, "btn small")),
      h("h2", {}, "Info"),
      h("p", { class: "info" }, "Alles bleibt auf diesem Gerät. Keine Käufe, keine Werbung, kein Internet nötig. Installieren: in Safari „Teilen“ → „Zum Home-Bildschirm“."),
      h("p", { class: "info small" }, `Version ${__APP_VERSION__}`),
    ),
  );
  show({ el });
}

export function pauseScreen(): void {
  if (document.querySelector(".pause")) return;
  stopVoice();
  const o = overlay(
    h("div", { class: "pause-moon" }, "🌙"),
    h("div", { class: "pause-text" }, "Pause!"),
    button("⚙️", () => parentGate(() => {
      grantMinutes(15);
      o.close();
    }), "btn icon parent-btn", "Eltern"),
  );
  o.el.classList.add("pause");
  say("Die Malzeit ist für heute um. Bis bald!");
}
