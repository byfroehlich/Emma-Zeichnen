// Welche Verletzungen jedes Tier hat und was es gern isst (Entwurf, Abschnitt 2).
export type Injury = "schmutz" | "wunde" | "verband" | "beule" | "splitter" | "fieber" | "schnupfen";

export interface Case {
  injuries: Injury[];
  food: string;
  /** Ansage beim Ankommen, nach "Oh je, …" */
  problem: string;
}

export const CASES: Record<string, Case> = {
  hund: { injuries: ["schmutz", "wunde"], food: "🦴", problem: "ist in eine Pfütze gefallen und hat sich das Knie aufgeschrammt" },
  katze: { injuries: ["verband"], food: "🐟", problem: "hat sich in der Wolle verheddert" },
  hase: { injuries: ["beule", "wunde"], food: "🥕", problem: "ist gegen einen Baum gehoppelt" },
  panda: { injuries: ["schnupfen", "fieber"], food: "🎋", problem: "ist erkältet" },
  baer: { injuries: ["splitter", "schmutz"], food: "🍯", problem: "hat einen Splitter in der Pfote" },
  loewe: { injuries: ["verband", "schmutz"], food: "🍖", problem: "hat seine Mähne verfilzt" },
  tiger: { injuries: ["splitter", "wunde"], food: "🍖", problem: "hat sich beim Klettern verletzt" },
  chinchilla: { injuries: ["schmutz", "schnupfen"], food: "🥕", problem: "hat sich im Sand gewälzt und ist erkältet" },
  giraffe: { injuries: ["verband", "beule"], food: "🌿", problem: "hat sich den Hals verheddert" },
  faultier: { injuries: ["verband", "splitter"], food: "🌺", problem: "hat sich in den Lianen verheddert" },
  koboldmaki: { injuries: ["fieber", "wunde"], food: "🍓", problem: "hat Fieber" },
};

/** Werkzeug je Verletzung: Symbol in der Leiste und Name für die Ansage. */
export const TOOLS: Record<Injury, { icon: string; name: string; hint: string }> = {
  schmutz: { icon: "🧽", name: "Waschlappen", hint: "Nimm den Waschlappen und reib den Schmutz weg!" },
  wunde: { icon: "🩹", name: "Pflaster", hint: "Klebe ein Pflaster auf die Wunde!" },
  verband: { icon: "✂️", name: "Schere", hint: "Nimm die Schere und schneide es los!" },
  beule: { icon: "🧊", name: "Kühlpack", hint: "Leg den Kühlpack auf die Beule und halte ihn kurz fest!" },
  splitter: { icon: "🪡", name: "Pinzette", hint: "Zieh den Splitter mit der Pinzette heraus!" },
  fieber: { icon: "🌡️", name: "Thermometer", hint: "Miss das Fieber mit dem Thermometer!" },
  schnupfen: { icon: "🤧", name: "Taschentuch", hint: "Halte das Taschentuch an die Nase!" },
};

/** In Paket 1 gebaute Verletzungen; Tiere mit anderen Fällen kommen mit Paket 2 dazu. */
export const READY: Injury[] = ["schmutz", "wunde", "verband", "beule"];
