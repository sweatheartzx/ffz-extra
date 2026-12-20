import { ID, LEGACY_ID, KEEP, PERIOD } from './shared';
import type { Point } from './types';

export function slotFor(t: number, server?: number | null) {
  if (!server) return Math.floor(t / PERIOD);
  const slot = (server * 1000) / PERIOD;
  return Number.isInteger(slot) ? slot + 0.000001 : slot;
}

let opening: Promise<IDBDatabase> | null,
  nextCleanup = 0;

async function historyDatabaseName() {
  const current = ID + '-history';
  const legacy = LEGACY_ID + '-history';
  // Reuse existing data in place, even in browsers without database discovery.
  if (!indexedDB.databases) return legacy;
  const databases = await indexedDB.databases().catch(() => null);
  if (!databases) return legacy;
  const names = new Set(databases.map((db) => db.name));
  return names.has(legacy) && !names.has(current) ? legacy : current;
}

function database() {
  return (opening ??= historyDatabaseName().then(openDatabase));
}

function openDatabase(name: string) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore('samples', { keyPath: ['stream', 'slot'] });
      store.createIndex('time', 't');
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Storage is busy'));
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
  });
}

export async function persist(point: Point, load: boolean) {
  const db = await database();
  return new Promise<Point[] | null>((resolve, reject) => {
    const tx = db.transaction('samples', 'readwrite');
    const store = tx.objectStore('samples');
    const cleanup = point.t >= nextCleanup;
    if (cleanup) {
      const cursor = store.index('time').openKeyCursor(IDBKeyRange.upperBound(point.t - KEEP, true));
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (entry) {
          store.delete(entry.primaryKey);
          entry.continue();
        }
      };
    }
    store.put(point);
    const rows =
      load &&
      store.getAll(
        IDBKeyRange.bound(
          [point.stream, Math.floor((point.t - KEEP) / PERIOD)],
          [point.stream, Number.MAX_SAFE_INTEGER],
        ),
      );
    tx.oncomplete = () => {
      if (cleanup) nextCleanup = point.t + 3600000;
      resolve(rows ? rows.result : null);
    };
    tx.onabort = () => reject(tx.error || new Error('Storage is unavailable'));
  });
}
