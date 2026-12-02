/* Capa de persistencia sobre IndexedDB (API tipo localForage: getItem / setItem / removeItem).
 * Sin dependencias externas para que funcione 100% offline y no dependa de un CDN. */
(function () {
  const DB_NAME = 'equipopro';
  const DB_VERSION = 1;
  const STORE = 'kv';
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function tx(store, mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      const result = fn(s);
      t.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
      t.onerror = () => reject(t.error);
    }));
  }

  const DB = {
    getItem: (key) => tx(STORE, 'readonly', (s) => s.get(key)),
    setItem: (key, value) => tx(STORE, 'readwrite', (s) => { s.put(value, key); }).then(() => value),
    removeItem: (key) => tx(STORE, 'readwrite', (s) => { s.delete(key); }),

    /* Cola de cambios pendientes para sincronizar con el backend */
    queue: (change) => tx('outbox', 'readwrite', (s) => { s.add({ ...change, ts: Date.now() }); }),
    readQueue: () => tx('outbox', 'readonly', (s) => s.getAll()),
    clearQueue: () => tx('outbox', 'readwrite', (s) => { s.clear(); }),

    /* Carga los datos de prueba si la base está vacía */
    async seed(mock) {
      const ready = await DB.getItem('seeded');
      if (ready) return false;
      await DB.setItem('config', mock.config);
      await DB.setItem('jugadores', mock.jugadores);
      await DB.setItem('partidos', mock.partidos);
      await DB.setItem('tabla', mock.tabla);
      await DB.setItem('seeded', true);
      return true;
    }
  };

  window.DB = DB;
})();
