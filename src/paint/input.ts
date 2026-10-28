// Stifteingabe mit Handballen-Erkennung.
// Ein Strich gleichzeitig. Sobald ein Stift im Spiel ist, zählt Touch auf der Malfläche nicht mehr
// (Einstellung "Nur Stift malt": auto/an/aus). Landet der Handballen zuerst und dann der Stift,
// wird der Handballen-Strich verworfen.
import { settings } from "../store";

export interface InputPoint {
  x: number;
  y: number;
  /** 0..1, bei Finger/Maus 0.5 */
  pressure: number;
  tiltX: number;
  tiltY: number;
  pen: boolean;
  time: number;
}

export interface StrokeHandlers {
  start(p: InputPoint): void;
  move(points: InputPoint[]): void;
  end(): void;
  /** Strich abbrechen und rückgängig machen (Handballen erkannt). */
  cancel(): void;
}

let penSeen = false;
let lastPenTime = 0;

export function penOnlyActive(): boolean {
  return settings.penOnly === "an" || (settings.penOnly === "auto" && penSeen);
}

export function attachStrokeInput(
  target: HTMLElement,
  toCanvas: (clientX: number, clientY: number) => { x: number; y: number },
  h: StrokeHandlers,
): () => void {
  let activeId: number | null = null;
  let activeIsPen = false;
  const touches = new Set<number>();

  const point = (e: PointerEvent): InputPoint => {
    const { x, y } = toCanvas(e.clientX, e.clientY);
    const pen = e.pointerType === "pen";
    // Manche Stifte ohne Druckstufen melden 0 oder 0.5 – dann neutral bleiben.
    let pressure = e.pressure;
    if (!pen || pressure <= 0) pressure = 0.5;
    return { x, y, pressure, tiltX: e.tiltX || 0, tiltY: e.tiltY || 0, pen, time: e.timeStamp };
  };

  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const pen = e.pointerType === "pen";
    if (pen) {
      penSeen = true;
      lastPenTime = performance.now();
    }
    if (e.pointerType === "touch") {
      touches.add(e.pointerId);
      if (penOnlyActive() || performance.now() - lastPenTime < 600) return;
      // Zwei Finger: kein Malen (Zoom-Versuch o. ä.)
      if (touches.size > 1) {
        if (activeId !== null && !activeIsPen) {
          h.cancel();
          activeId = null;
        }
        return;
      }
    }
    if (activeId !== null) {
      // Stift schlägt Finger/Handballen
      if (pen && !activeIsPen) {
        h.cancel();
        activeId = null;
      } else return;
    }
    e.preventDefault();
    activeId = e.pointerId;
    activeIsPen = pen;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* ältere Safari */
    }
    h.start(point(e));
  };

  const move = (e: PointerEvent) => {
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    if (activeIsPen) lastPenTime = performance.now();
    const list = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    h.move((list.length ? list : [e]).map(point));
  };

  const up = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    if (e.pointerId !== activeId) return;
    if (activeIsPen) lastPenTime = performance.now();
    activeId = null;
    if (e.type === "pointercancel" && !activeIsPen) h.cancel();
    else h.end();
  };

  target.addEventListener("pointerdown", down);
  target.addEventListener("pointermove", move);
  target.addEventListener("pointerup", up);
  target.addEventListener("pointercancel", up);
  return () => {
    target.removeEventListener("pointerdown", down);
    target.removeEventListener("pointermove", move);
    target.removeEventListener("pointerup", up);
    target.removeEventListener("pointercancel", up);
  };
}
