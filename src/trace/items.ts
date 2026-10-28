// Nachmal-Vorlagen: Formen, Zahlen, Buchstaben. Pfade im Feld 0..100, ein Eintrag pro Strich in Schreibreihenfolge.

export type TraceGroup = "formen" | "zahlen" | "buchstaben";

export interface TraceItem {
  id: string;
  group: TraceGroup;
  /** Was auf der Kachel steht / angesagt wird */
  label: string;
  strokes: string[];
  /** Belohnungsbild nach dem Nachmalen */
  emoji: string;
  /** Satz nach dem Nachmalen */
  phrase: string;
  /** Für Zahlen: so viele Bilder werden gezählt */
  count?: number;
}

const shapes: Array<[string, string, string[], string, string]> = [
  ["strich", "Strich", ["M15 50 L85 50"], "🐛", "Ein langer Strich, wie eine Raupe!"],
  ["welle", "Welle", ["M10 50 Q20 22 30 50 T50 50 T70 50 T90 50"], "🌊", "Wellen, wie im Meer!"],
  ["zickzack", "Zickzack", ["M10 70 L26 30 L42 70 L58 30 L74 70 L90 30"], "⚡", "Zickzack, wie ein Blitz!"],
  ["kreis", "Kreis", ["M50 12 C28 12 12 28 12 50 C12 72 28 88 50 88 C72 88 88 72 88 50 C88 28 72 12 50 12"], "⚽", "Ein Kreis, rund wie ein Ball!"],
  ["quadrat", "Quadrat", ["M18 18 L18 82 L82 82 L82 18 Z"], "🎁", "Ein Quadrat, wie ein Geschenk!"],
  ["dreieck", "Dreieck", ["M50 12 L14 84 L86 84 Z"], "⛺", "Ein Dreieck, wie ein Zelt!"],
  ["herz", "Herz", ["M50 85 C20 62 8 45 14 30 C20 14 44 12 50 32 C56 12 80 14 86 30 C92 45 80 62 50 85"], "❤️", "Ein Herz!"],
  ["stern", "Stern", ["M50 8 L61 38 L93 38 L67 57 L77 88 L50 70 L23 88 L33 57 L7 38 L39 38 Z"], "⭐", "Ein Stern!"],
  ["spirale", "Spirale", ["M50 50 C50 44 58 44 58 50 C58 60 42 60 42 50 C42 36 66 36 66 50 C66 70 34 70 34 50 C34 26 76 26 76 50 C76 82 24 82 24 50"], "🐌", "Eine Spirale, wie ein Schneckenhaus!"],
];

const NUMBER_WORDS = ["Null", "Eins", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun"];
const NUMBER_EMOJI = ["🍽️", "🍎", "🐞", "🎈", "🍓", "🐟", "🌸", "🧁", "🦋", "⭐"];

const numbers: Record<string, string[]> = {
  "0": ["M50 10 C20 10 20 90 50 90 C80 90 80 10 50 10"],
  "1": ["M32 28 L55 10 L55 90"],
  "2": ["M25 30 C25 4 75 4 75 30 C75 52 40 66 25 90 L78 90"],
  "3": ["M27 20 C42 2 78 6 74 30 C72 46 56 50 45 50 C62 50 80 56 78 74 C75 96 38 96 25 82"],
  "4": ["M56 10 L20 65 L82 65", "M62 38 L62 90"],
  "5": ["M33 10 L29 46 C46 36 78 40 76 66 C74 94 35 96 24 80", "M33 10 L74 10"],
  "6": ["M70 14 C50 2 26 20 24 55 C22 85 40 92 52 92 C70 92 78 78 78 66 C78 50 64 42 52 42 C38 42 26 52 24 62"],
  "7": ["M22 10 L78 10 L40 90"],
  "8": ["M50 10 C22 10 22 46 50 50 C80 54 80 90 50 90 C20 90 20 54 50 50 C78 46 78 10 50 10"],
  "9": ["M76 32 C76 12 62 8 50 8 C32 8 24 20 24 32 C24 48 38 56 50 56 C64 56 76 46 76 32 L74 90"],
};

const letters: Record<string, [string[], string, string]> = {
  A: [["M50 10 L18 90", "M50 10 L82 90", "M31 60 L69 60"], "Apfel", "🍎"],
  B: [["M25 10 L25 90", "M25 10 L55 10 C80 10 80 48 55 48 L25 48", "M25 48 L60 48 C88 48 88 90 60 90 L25 90"], "Ball", "⚽"],
  C: [["M80 25 C70 8 40 5 27 22 C12 40 15 75 35 87 C52 96 72 90 80 75"], "Clown", "🤡"],
  D: [["M25 10 L25 90", "M25 10 L45 10 C90 10 90 90 45 90 L25 90"], "Delfin", "🐬"],
  E: [["M25 10 L25 90", "M25 10 L75 10", "M25 50 L65 50", "M25 90 L75 90"], "Elefant", "🐘"],
  F: [["M25 10 L25 90", "M25 10 L75 10", "M25 50 L65 50"], "Fisch", "🐟"],
  G: [["M80 25 C70 8 40 5 27 22 C12 40 15 75 35 87 C55 97 80 88 80 60 L55 60"], "Giraffe", "🦒"],
  H: [["M25 10 L25 90", "M75 10 L75 90", "M25 50 L75 50"], "Hund", "🐶"],
  I: [["M50 10 L50 90"], "Igel", "🦔"],
  J: [["M65 10 L65 70 C65 95 30 95 28 72"], "Jojo", "🪀"],
  K: [["M28 10 L28 90", "M75 10 L28 58", "M42 45 L76 90"], "Katze", "🐱"],
  L: [["M28 10 L28 90 L75 90"], "Löwe", "🦁"],
  M: [["M20 90 L20 10 L50 60 L80 10 L80 90"], "Maus", "🐭"],
  N: [["M25 90 L25 10 L75 90 L75 10"], "Nase", "👃"],
  O: [["M50 10 C10 10 10 90 50 90 C90 90 90 10 50 10"], "Orange", "🍊"],
  P: [["M28 10 L28 90", "M28 10 L55 10 C82 10 82 52 55 52 L28 52"], "Pinguin", "🐧"],
  Q: [["M50 10 C10 10 10 90 50 90 C90 90 90 10 50 10", "M58 68 L84 94"], "Quietscheente", "🦆"],
  R: [["M28 10 L28 90", "M28 10 L55 10 C82 10 82 52 55 52 L28 52", "M50 52 L78 90"], "Rakete", "🚀"],
  S: [["M76 22 C68 6 30 5 26 26 C22 46 74 46 76 68 C78 92 30 96 22 76"], "Sonne", "☀️"],
  T: [["M20 10 L80 10", "M50 10 L50 90"], "Tomate", "🍅"],
  U: [["M25 10 L25 62 C25 96 75 96 75 62 L75 10"], "Uhr", "⏰"],
  V: [["M20 10 L50 90 L80 10"], "Vogel", "🐦"],
  W: [["M12 10 L30 90 L50 30 L70 90 L88 10"], "Wal", "🐳"],
  X: [["M22 10 L78 90", "M78 10 L22 90"], "Xylofon", "🎶"],
  Y: [["M22 10 L50 50", "M78 10 L50 50 L50 90"], "Yak", "🐃"],
  Z: [["M22 10 L78 10 L22 90 L78 90"], "Zebra", "🦓"],
};

export const TRACE_ITEMS: TraceItem[] = [
  ...shapes.map(([id, label, strokes, emoji, phrase]) => ({ id: `form-${id}`, group: "formen" as const, label, strokes, emoji, phrase })),
  ...Object.entries(numbers).map(([n, strokes]) => ({
    id: `zahl-${n}`,
    group: "zahlen" as const,
    label: n,
    strokes,
    emoji: NUMBER_EMOJI[+n],
    phrase: +n === 0 ? "Null. Der Teller ist leer!" : `${NUMBER_WORDS[+n]}! Zähl mit:`,
    count: +n,
  })),
  ...Object.entries(letters).map(([l, [strokes, word, emoji]]) => ({
    id: `buchstabe-${l}`,
    group: "buchstaben" as const,
    label: l,
    strokes,
    emoji,
    phrase: `${l} wie ${word}!`,
  })),
];

export const NUMBER_SPOKEN = NUMBER_WORDS;
