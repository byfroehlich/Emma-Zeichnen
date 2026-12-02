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

export type Spot = Point & { r: number };

/** Natürliche Farbe einer Fläche, für das bunte Vorschaubild (Punkt liegt mitten in der Fläche). */
export interface FillPoint extends Point {
  c: string;
}

/**
 * Patient im Tierarzt-Spiel. `svg` ist nur der Körper (ausmalbar), ohne Augen und Mund:
 * die zeichnet das Spiel animiert darüber. Verletzungen zeichnet das Spiel ebenfalls darüber,
 * an den Ankerpunkten unten.
 */
export interface Animal extends Motif {
  /** Strichbild als PNG (1600×1200, transparent), relativ zur App, z. B. "tiere/hund.png" */
  art: string;
  /** Augen: Mitte und Halbachsen des schwarzen, glänzenden Auges */
  eyes: Array<Point & { rx: number; ry: number }>;
  /** Mitte des Mauls; w = halbe Breite. Dort ist Platz frei für den animierten Mund. */
  mouth: Point & { w: number };
  /** Rote Bäckchen */
  cheeks: [Point, Point];
  /** Nasenspitze (für Taschentuch/Schnupfen) */
  nose: Point;
  /** Nase ist Teil der Zeichnung (dann malt das Gesicht keine eigene) */
  noseDrawn?: boolean;
  /** Freie Stellen auf Körper, Kopf, Beinen – für Schmutz, Wunden (Pflaster). Mindestens 3. */
  spots: Spot[];
  /** Stelle für eine Beule: auf dem Kopfumriss oben, Kreis ragt halb über die Linie. */
  bump: Spot;
  /** Verband/Seil: 2–4 Strecken quer über Körper/Glieder, jeweils ganz innerhalb der Figur. */
  wraps: Array<{ a: Point; b: Point }>;
  /** Splitter: Punkt auf einer Pfote und Richtung (Grad), in die er herausschaut. */
  splinter: (Point & { angle: number }) | null;
  /** Natürliche Farben für das Vorschaubild */
  colors: FillPoint[];
}
