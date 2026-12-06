/**
 * Minimal IndexedDB wrapper for Qada's offline store.
 *
 * v4: ajout du store "reports" pour le cache hors-ligne de la liste
 * des rapports (liste générale uniquement, pas le détail).
 * v5: ajout du store "scanQueue" (passages de badge horodatés, sans séance).
 * Le bump de version force l'exécution de onupgradeneeded sur tous
 * les appareils existants — les stores déjà présents sont protégés
 * par les guards `if (!contains(...))`.
 */

const DB_NAME = "qada-offline";
const DB_VERSION = 5;

export const STORES = {
  members: "members",
  sessions: "sessions",
  reports: "reports",
  attendanceQueue: "attendanceQueue",
  attendanceCache: "attendanceCache",
  membershipQueue: "membershipQueue",
  scanQueue: "scanQueue",
  meta: "meta",
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this environment"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.members)) {
        db.createObjectStore(STORES.members, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.sessions)) {
        db.createObjectStore(STORES.sessions, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.reports)) {
        db.createObjectStore(STORES.reports, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.attendanceQueue)) {
        db.createObjectStore(STORES.attendanceQueue, {
          keyPath: "client_op_id",
        });
      }
      if (!db.objectStoreNames.contains(STORES.attendanceCache)) {
        db.createObjectStore(STORES.attendanceCache, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORES.membershipQueue)) {
        db.createObjectStore(STORES.membershipQueue, {
          keyPath: "client_op_id",
        });
      }
      if (!db.objectStoreNames.contains(STORES.scanQueue)) {
        db.createObjectStore(STORES.scanQueue, {
          keyPath: "client_op_id",
        });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

async function withStore<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = fn(store);

    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));

    if (request) {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    } else {
      tx.oncomplete = () => resolve(undefined as T);
    }
  });
}

export async function idbGet<T>(
  storeName: StoreName,
  key: IDBValidKey,
): Promise<T | undefined> {
  return withStore<T>(storeName, "readonly", (store) => store.get(key));
}

export async function idbGetAll<T>(storeName: StoreName): Promise<T[]> {
  return withStore<T[]>(storeName, "readonly", (store) => store.getAll());
}

export async function idbPut<T>(storeName: StoreName, value: T): Promise<void> {
  await withStore(storeName, "readwrite", (store) => store.put(value));
}

export async function idbPutAll<T>(
  storeName: StoreName,
  values: T[],
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    for (const value of values) store.put(value as any);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

export async function idbDelete(
  storeName: StoreName,
  key: IDBValidKey,
): Promise<void> {
  await withStore(storeName, "readwrite", (store) => store.delete(key));
}

export async function idbReplaceAll<T>(
  storeName: StoreName,
  values: T[],
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    store.clear();
    for (const value of values) store.put(value as any);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

export async function idbClear(storeName: StoreName): Promise<void> {
  await withStore(storeName, "readwrite", (store) => store.clear());
}
