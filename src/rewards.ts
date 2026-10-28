// Was sich mit Sternen freischaltet. Jedes fertige Bild gibt einen Stern.
import { progress, saveProgress } from "./store";

export interface Unlockable<T> {
  value: T;
  stars: number;
}

export type PatternId = "voll" | "streifen" | "punkte" | "glitzer" | "herzen" | "regenbogen";

export const COLORS: Unlockable<string>[] = [
  { value: "#e53935", stars: 0 }, // rot
  { value: "#fb8c00", stars: 0 }, // orange
  { value: "#fdd835", stars: 0 }, // gelb
  { value: "#43a047", stars: 0 }, // grün
  { value: "#29b6f6", stars: 0 }, // hellblau
  { value: "#1e63d6", stars: 0 }, // blau
  { value: "#8e44ad", stars: 0 }, // lila
  { value: "#f48fb1", stars: 0 }, // rosa
  { value: "#8d6e63", stars: 0 }, // braun
  { value: "#2b2b2b", stars: 0 }, // schwarz
  { value: "#ffffff", stars: 0 }, // weiß
  { value: "#f5c9a6", stars: 1 }, // haut
  { value: "#ff4fa3", stars: 2 }, // pink
  { value: "#26c6da", stars: 3 }, // türkis
  { value: "#a5e8c4", stars: 5 }, // mint
  { value: "#c5a3ff", stars: 6 }, // flieder
  { value: "#d4a017", stars: 7 }, // gold
  { value: "#1b5e20", stars: 9 }, // tannengrün
  { value: "#9e9e9e", stars: 10 }, // grau
  { value: "#c2185b", stars: 12 }, // himbeer
  { value: "#ffe0f0", stars: 14 }, // zartrosa
  { value: "#0d2c6b", stars: 16 }, // nachtblau
];

export const PATTERNS: Unlockable<PatternId>[] = [
  { value: "voll", stars: 0 },
  { value: "streifen", stars: 2 },
  { value: "punkte", stars: 4 },
  { value: "glitzer", stars: 6 },
  { value: "herzen", stars: 9 },
  { value: "regenbogen", stars: 12 },
];

export const STICKERS: Unlockable<string>[] = [
  { value: "⭐", stars: 0 },
  { value: "❤️", stars: 0 },
  { value: "🌸", stars: 0 },
  { value: "🦋", stars: 0 },
  { value: "🌈", stars: 1 },
  { value: "🐞", stars: 2 },
  { value: "🍓", stars: 3 },
  { value: "☀️", stars: 4 },
  { value: "🐱", stars: 5 },
  { value: "🎈", stars: 6 },
  { value: "🦄", stars: 7 },
  { value: "🐶", stars: 8 },
  { value: "🌻", stars: 9 },
  { value: "👑", stars: 10 },
  { value: "🐠", stars: 11 },
  { value: "🍭", stars: 12 },
  { value: "🦊", stars: 13 },
  { value: "🎀", stars: 14 },
  { value: "🐰", stars: 15 },
  { value: "🌙", stars: 16 },
  { value: "🦖", stars: 18 },
  { value: "🧁", stars: 20 },
  { value: "🐼", stars: 22 },
  { value: "✨", stars: 25 },
];

export function isUnlocked(u: Unlockable<unknown>): boolean {
  return progress.unlockAll || progress.stars >= u.stars;
}

export function available<T>(list: Unlockable<T>[]): T[] {
  return list.filter(isUnlocked).map((u) => u.value);
}

/** Vergibt einen Stern und liefert, was dadurch neu freigeschaltet wurde. */
export async function awardStar(key: string): Promise<{ colors: string[]; patterns: PatternId[]; stickers: string[] }> {
  const before = progress.stars;
  progress.stars += 1;
  progress.done[key] = (progress.done[key] ?? 0) + 1;
  await saveProgress();
  const fresh = <T>(list: Unlockable<T>[]) =>
    progress.unlockAll ? [] : list.filter((u) => u.stars > before && u.stars <= progress.stars).map((u) => u.value);
  return { colors: fresh(COLORS), patterns: fresh(PATTERNS), stickers: fresh(STICKERS) };
}

/** Nächste Belohnung, damit man sieht, worauf man hinarbeitet. */
export function nextReward(): { stars: number; label: string } | null {
  if (progress.unlockAll) return null;
  const all = [
    ...COLORS.map((u) => ({ stars: u.stars, label: "neue Farbe" })),
    ...PATTERNS.map((u) => ({ stars: u.stars, label: "neues Muster" })),
    ...STICKERS.map((u) => ({ stars: u.stars, label: "neuer Sticker" })),
  ]
    .filter((u) => u.stars > progress.stars)
    .sort((a, b) => a.stars - b.stars);
  return all[0] ?? null;
}
