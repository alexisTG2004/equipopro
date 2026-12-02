/* Sincronización con backend (preparado para Supabase).
 * Mientras SYNC_CONFIG.enabled = false la app trabaja solo con IndexedDB.
 *
 * Para activarlo con Supabase:
 *   1. Crea una tabla `equipopro_state` con columnas: key text primary key, value jsonb, updated_at timestamptz.
 *   2. Activa RLS y crea políticas para tu usuario/equipo.
 *   3. Llena url y anonKey abajo y pon enabled: true.
 * La anon key de Supabase es pública por diseño; la seguridad la dan las políticas RLS.
 */
(function () {
  const SYNC_CONFIG = {
    enabled: false,
    url: '',      // ej. https://xxxx.supabase.co
    anonKey: '',  // anon public key
    table: 'equipopro_state'
  };

  async function pushChanges() {
    if (!SYNC_CONFIG.enabled || !navigator.onLine) return { skipped: true };
    const pending = await DB.readQueue();
    if (!pending.length) return { pushed: 0 };

    // Solo enviamos el último valor de cada clave
    const latest = {};
    pending.forEach((c) => { latest[c.key] = c; });
    const rows = await Promise.all(Object.keys(latest).map(async (key) => ({
      key, value: await DB.getItem(key), updated_at: new Date().toISOString()
    })));

    const res = await fetch(`${SYNC_CONFIG.url}/rest/v1/${SYNC_CONFIG.table}`, {
      method: 'POST',
      headers: {
        apikey: SYNC_CONFIG.anonKey,
        Authorization: `Bearer ${SYNC_CONFIG.anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify(rows)
    });
    if (!res.ok) throw new Error('Sync falló: ' + res.status);
    await DB.clearQueue();
    return { pushed: rows.length };
  }

  async function requestSync() {
    const reg = await navigator.serviceWorker?.ready;
    if (reg && 'sync' in reg) {
      try { await reg.sync.register('equipopro-sync'); return; } catch (e) { /* sin permiso: seguimos */ }
    }
    return pushChanges().catch((e) => console.warn(e));
  }

  // El SW avisa cuando el navegador dispara el evento `sync`
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.type === 'SYNC_REQUESTED') pushChanges().catch((err) => console.warn(err));
  });
  window.addEventListener('online', () => pushChanges().catch((err) => console.warn(err)));

  window.Sync = { config: SYNC_CONFIG, pushChanges, requestSync };
})();
