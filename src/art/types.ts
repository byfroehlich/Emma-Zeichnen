/** Strichzeichnung im festen Format: viewBox 0 0 800 600 (Querformat 4:3). */
export interface Motif {
  id: string;
  /** Deutscher Name, wird vorgelesen ("Die Katze"). */
  name: string;
  /** Inhalt des <svg>-Elements ohne das <svg>-Tag selbst. */
  svg: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Animal extends Motif {
  /** Mitte des Mauls, Ziel fürs Füttern (viewBox-Koordinaten). */
  mouth: Point;
  /** Stellen für Wunden, jeweils mitten in einer großen Fläche des Körpers. */
  wounds: Array<Point & { r: number }>;
  /** Lieblingsfutter als Emoji, z. B. "🥕". */
  food: string[];
}
