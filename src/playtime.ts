// Spielzeit-Limit pro Tag. Gezählt wird nur, solange die App sichtbar ist.
// Ist die Zeit um, erscheint ein Pausenbildschirm, den nur Eltern (Rechenaufgabe) aufheben.
import { settings } from "./store";

const KEY = "emma-zeichnen-playtime";

interface Usage {
  day: string;
  ms: number;
  /** von Eltern zusätzlich freigegebene Minuten heute */
  bonus: number;
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function read(): Usage {
  try {
    const u = JSON.parse(localStorage.getItem(KEY) ?? "null") as Usage | null;
    if (u && u.day === today()) return u;
  } catch {
    /* egal */
  }
  return { day: today(), ms: 0, bonus: 0 };
}

function write(u: Usage): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(u));
  } catch {
    /* egal */
  }
}

export function minutesPlayedToday(): number {
  return Math.floor(read().ms / 60000);
}

export function grantMinutes(min: number): void {
  const u = read();
  u.bonus += min;
  write(u);
}

export function resetToday(): void {
  write({ day: today(), ms: 0, bonus: 0 });
}

export function timeIsUp(): boolean {
  if (!settings.timeLimit) return false;
  const u = read();
  return u.ms >= (settings.timeLimit + u.bonus) * 60000;
}

export function startPlaytimeClock(onTimeUp: () => void): void {
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const delta = now - last;
    last = now;
    if (document.hidden) return;
    const u = read();
    u.ms += Math.min(delta, 10000);
    write(u);
    if (timeIsUp()) onTimeUp();
  }, 5000);
}
