import "./style.css";
import { unlockAudio } from "./audio";
import { startPlaytimeClock, timeIsUp } from "./playtime";
import { goHome, greet } from "./screens/home";
import { pauseScreen } from "./screens/parents";
import { loadState } from "./store";

// iPad: kein Zoomen, kein Lupen-/Kontextmenü beim langen Drücken
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("dblclick", (e) => e.preventDefault());

// Ton und Stimme dürfen erst nach einer Berührung starten (iOS). Nach dem Wechsel
// in den Hintergrund pausiert iOS den Ton, deshalb bei jeder Berührung wieder aufwecken.
document.addEventListener(
  "pointerdown",
  () => {
    unlockAudio();
    greet();
  },
  { capture: true },
);

await loadState();
goHome();
if (timeIsUp()) pauseScreen();
startPlaytimeClock(pauseScreen);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((e) => console.warn("Offline-Modus nicht verfügbar", e));
}
