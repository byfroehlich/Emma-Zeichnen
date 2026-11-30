// Sprachführung über die eingebaute deutsche Systemstimme (läuft auf dem iPad offline).
import { duckMusic } from "./audio";
import { settings } from "./store";

let voice: SpeechSynthesisVoice | null = null;

function pickVoice(): void {
  const all = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("de"));
  // Lokale Stimmen bevorzugen, die funktionieren ohne Netz.
  const local = all.filter((v) => v.localService);
  const pool = local.length ? local : all;
  // Bessere Qualität zuerst (auf dem iPad unter Bedienungshilfen → Gesprochene Inhalte → Stimmen ladbar)
  const quality = (v: SpeechSynthesisVoice) => (/premium/i.test(v.name) ? 2 : /enhanced|erweitert|verbessert/i.test(v.name) ? 1 : 0);
  const preferred = ["Anna", "Petra", "Helena", "Marlene", "Vicki"];
  const rank = (v: SpeechSynthesisVoice) => quality(v) * 10 + (preferred.some((p) => v.name.includes(p)) ? 1 : 0);
  voice = [...pool].sort((a, b) => rank(b) - rank(a))[0] ?? null;
}

if ("speechSynthesis" in window) {
  pickVoice();
  speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
}

export function say(text: string, opts: { interrupt?: boolean } = {}): void {
  if (!settings.voice || !("speechSynthesis" in window)) return;
  const t = text.replaceAll("{name}", settings.name.trim());
  if (opts.interrupt !== false) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t);
  u.lang = "de-DE";
  if (voice) u.voice = voice;
  u.rate = 0.95;
  u.pitch = 1.15;
  u.onstart = () => duckMusic(true);
  u.onend = u.onerror = () => {
    if (!speechSynthesis.speaking) duckMusic(false);
  };
  speechSynthesis.speak(u);
}

export function stopVoice(): void {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  duckMusic(false);
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

const PRAISE_NAMED = [
  "Super gemacht, {name}!",
  "Wow, {name}, das ist wunderschön!",
  "Toll, {name}!",
  "Das hast du prima gemacht, {name}!",
];
const PRAISE = ["Super gemacht!", "Wunderschön!", "Toll!", "Klasse!", "Prima!", "Juhu, geschafft!", "Das sieht toll aus!"];

export function praise(): void {
  say(settings.name.trim() && Math.random() < 0.5 ? pick(PRAISE_NAMED) : pick(PRAISE));
}

export function smallPraise(): void {
  say(pick(["Gut!", "Prima!", "Ja!", "Weiter so!", "Super!"]));
}

/** "Der Hund" → "der Hund", für die Mitte eines Satzes. */
export function low(name: string): string {
  return name.replace(/^(Der|Die|Das) /, (m) => m.toLowerCase());
}
