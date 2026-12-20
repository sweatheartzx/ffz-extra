import { preview, ID, LEGACY_ID, PERIOD } from './shared';
import type { Point } from './types';

export function slotFor(t: number, server?: number | null) {
  if (!server) return Math.floor(t / PERIOD);
  const slot = (server * 1000) / PERIOD;
  return Number.isInteger(slot) ? slot + 0.000001 : slot;
}

let opening: Promise<IDBDatabase> | null;
interface Broadcast {
  stream: string;
  observed: number;
}

async function historyDatabaseName() {
  const current = ID + '-history';
  if (preview) return current;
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
    const req = indexedDB.open(name, 2);
    req.onupgradeneeded = (event) => {
      const current = req.result.createObjectStore('current');
      if (event.oldVersion === 0) {
        const store = req.result.createObjectStore('samples', { keyPath: ['stream', 'slot'] });
        store.createIndex('time', 't');
        return;
      }
      // v1 allowed multiple broadcasts per channel. Keep every sample from
      // the most recently observed one, even if it spans several days.
      const samples = req.transaction!.objectStore('samples');
      const cursor = samples.index('time').openCursor(null, 'prev');
      const latest = new Map<string, string>();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        const { stream, t } = row.value as Point;
        const login = stream.split('/')[0];
        if (!latest.has(login)) {
          latest.set(login, stream);
          current.put({ stream, observed: t }, login);
        } else if (latest.get(login) !== stream) row.delete();
        row.continue();
      };
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Storage is busy'));
    req.onsuccess = () => {
      const db = req.result;
      try {
        localStorage.removeItem(ID + '.retentionDays');
      } catch {
        /* Storage may be disabled. */
      }
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
  });
}

const stores = ['samples', 'current'];

export async function clearHistory() {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    for (const name of stores) tx.objectStore(name).clear();
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export async function hasCachedStream(login: string) {
  const db = await database();
  return new Promise<boolean>((resolve, reject) => {
    const read = db.transaction('current').objectStore('current').getKey(login);
    read.onsuccess = () => resolve(read.result !== undefined);
    read.onerror = () => reject(read.error);
  });
}

// Switch or clear only this channel. Updating the index and its samples in
// the same transaction prevents two tabs from keeping different broadcasts.
export async function updateBroadcast(
  login: string,
  stream: string | null,
  observed: number,
  point?: Point,
  load = false,
) {
  const db = await database();
  return new Promise<Point[] | null>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    const current = tx.objectStore('current');
    const samples = tx.objectStore('samples');
    const read = current.get(login);
    let rows: IDBRequest<Point[]> | undefined;
    read.onsuccess = () => {
      const old: Broadcast | undefined = read.result;
      if (old && old.observed > observed && old.stream !== stream) return;
      if (old && old.stream !== stream) {
        samples.delete(IDBKeyRange.bound([old.stream], [old.stream, []]));
      }
      if (!stream) {
        current.delete(login);
        return;
      }
      current.put({ stream, observed: Math.max(observed, old?.observed ?? 0) }, login);
      if (point) samples.put(point);
      if (load) rows = samples.getAll(IDBKeyRange.bound([stream], [stream, []]));
    };
    tx.oncomplete = () => resolve(rows?.result ?? null);
    tx.onabort = () => reject(tx.error || new Error('Storage is unavailable'));
  });
}
