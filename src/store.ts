// Lokaler Speicher in IndexedDB: Einstellungen, Fortschritt, Galerie.
// Alles bleibt auf dem Gerät, nichts geht ins Netz.

export type TraceLevel = "leicht" | "mittel" | "schwer";
export type PenMode = "auto" | "an" | "aus";

export interface Settings {
  name: string;
  music: boolean;
  voice: boolean;
  /** Gesamtlautstärke 0..1 */
  volume: number;
  traceLevel: TraceLevel;
  /** Nur der Stift malt: auto = sobald ein Stift erkannt wurde. */
  penOnly: PenMode;
  /** Spielzeit-Limit in Minuten, 0 = aus */
  timeLimit: number;
}

export interface Progress {
  stars: number;
  /** Anzahl abgeschlossener Runden je Motiv / Nachmal-Vorlage / Tier */
  done: Record<string, number>;
  /** Elternschalter: alles freischalten */
  unlockAll: boolean;
}

export interface GalleryItem {
  id: string;
  created: number;
  title: string;
  blob: Blob;
}

const DEFAULT_SETTINGS: Settings = {
  name: "Emma",
  music: true,
  voice: true,
  volume: 0.8,
  traceLevel: "leicht",
  penOnly: "auto",
  timeLimit: 0,
};

const DEFAULT_PROGRESS: Progress = { stars: 0, done: {}, unlockAll: false };

let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open("emma-zeichnen", 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore("kv");
        d.createObjectStore("gallery", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const t = d.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => resolve(req.result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

export const settings: Settings = { ...DEFAULT_SETTINGS };
export const progress: Progress = { ...DEFAULT_PROGRESS, done: {} };

export async function loadState(): Promise<void> {
  try {
    const [s, p] = await Promise.all([
      tx<Settings | undefined>("kv", "readonly", (st) => st.get("settings")),
      tx<Progress | undefined>("kv", "readonly", (st) => st.get("progress")),
    ]);
    Object.assign(settings, DEFAULT_SETTINGS, s ?? {});
    Object.assign(progress, DEFAULT_PROGRESS, { done: {} }, p ?? {});
  } catch (e) {
    console.warn("Speicher nicht verfügbar, es geht ohne weiter.", e);
  }
  // Safari darf den Speicher sonst bei Platzmangel räumen.
  navigator.storage?.persist?.().catch(() => {});
}

export function saveSettings(): Promise<void> {
  return tx("kv", "readwrite", (st) => st.put({ ...settings }, "settings")).then(
    () => {},
    (e) => console.warn(e),
  );
}

export function saveProgress(): Promise<void> {
  return tx("kv", "readwrite", (st) => st.put({ ...progress, done: { ...progress.done } }, "progress")).then(
    () => {},
    (e) => console.warn(e),
  );
}

export async function resetProgress(): Promise<void> {
  Object.assign(progress, DEFAULT_PROGRESS, { done: {} });
  await saveProgress();
}

export function addGalleryItem(title: string, blob: Blob): Promise<void> {
  const item: GalleryItem = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, created: Date.now(), title, blob };
  return tx("gallery", "readwrite", (st) => st.put(item)).then(() => {});
}

export async function listGallery(): Promise<GalleryItem[]> {
  const all = await tx<GalleryItem[]>("gallery", "readonly", (st) => st.getAll());
  return all.sort((a, b) => b.created - a.created);
}

export function deleteGalleryItem(id: string): Promise<void> {
  return tx("gallery", "readwrite", (st) => st.delete(id)).then(() => {});
}

// ---------- Abzeichen der geheilten Tiere ----------

export interface Badge {
  count: number;
  img: Blob;
  last: number;
}

export async function loadBadges(): Promise<Record<string, Badge>> {
  try {
    return (await tx<Record<string, Badge> | undefined>("kv", "readonly", (st) => st.get("badges"))) ?? {};
  } catch {
    return {};
  }
}

export async function saveBadge(id: string, img: Blob): Promise<void> {
  const all = await loadBadges();
  all[id] = { count: (all[id]?.count ?? 0) + 1, img, last: Date.now() };
  await tx("kv", "readwrite", (st) => st.put(all, "badges")).catch((e) => console.warn(e));
}
