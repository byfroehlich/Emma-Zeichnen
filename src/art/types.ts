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

/** Natürliche Farbe einer Fläche, für das bunte Vorschaubild (Punkt liegt mitten in der Fläche). */
export interface FillPoint extends Point {
  c: string;
}

/**
 * Patient im Tierarzt-Spiel. `svg` ist nur der Körper (ausmalbar), ohne Augen und Mund:
 * die zeichnet das Spiel animiert darüber (blinzeln, schauen, traurig/fröhlich, kauen).
 */
export interface Animal extends Motif {
  /** Mittelpunkt und Radius des Augapfels (weiß, Rand 6 px); Pupille und Glanzpunkte kommen dazu. */
  eyes: [Point & { r: number }, Point & { r: number }];
  /** Mitte des Mauls; w = halbe Breite. Dort ist Platz frei für den animierten Mund. */
  mouth: Point & { w: number };
  /** Rote Bäckchen */
  cheeks: [Point, Point];
  /** Stellen für Wunden, jeweils mitten in einer großen Fläche des Körpers. */
  wounds: Array<Point & { r: number }>;
  /** Lieblingsfutter als Emoji, z. B. "🥕". */
  food: string[];
  /** Natürliche Farben für das Vorschaubild */
  colors: FillPoint[];
}
