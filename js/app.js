/* EquipoPro - lógica principal */
(function () {
  const state = { config: null, jugadores: [], partidos: [], tabla: [] };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const money = (n) => '$' + Math.max(0, Math.round(n)).toLocaleString('es-MX');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Utilidades de fechas / partidos ---------- */
  const hoy = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  function fechaLarga(iso, hora) {
    const d = new Date(iso + 'T' + (hora || '00:00'));
    const txt = d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) + (hora ? ' · ' + hora + ' h' : '');
    return txt.charAt(0).toUpperCase() + txt.slice(1);
  }
  const proximoPartido = () => state.partidos.filter((p) => !p.resultado && p.fecha >= hoy())
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0];
  // Jornadas que generan cuota de arbitraje: las ya jugadas + la próxima
  function jornadasCobrables() {
    const prox = proximoPartido();
    return state.partidos.filter((p) => p.resultado || (prox && p.id === prox.id))
      .sort((a, b) => a.jornada - b.jornada);
  }

  /* ---------- Cálculos de pagos ---------- */
  function deudaJugador(j) {
    const insc = Math.max(0, state.config.inscripcion - (j.pagos.inscripcion || 0));
    const arb = jornadasCobrables().reduce((sum, p) =>
      sum + Math.max(0, state.config.arbitraje - (j.pagos.arbitraje?.[p.id] || 0)), 0);
    return { insc, arb, total: insc + arb };
  }
  function estadoInscripcion(j) {
    const abonado = j.pagos.inscripcion || 0;
    if (abonado >= state.config.inscripcion) return ['Pagado', 'ok'];
    if (abonado > 0) return ['Abono', 'warn'];
    return ['Pendiente', 'bad'];
  }

  /* ---------- Persistencia ---------- */
  async function save(key) {
    try {
      await DB.setItem(key, state[key]);
      await DB.queue({ key });
      Sync.requestSync();
    } catch (err) {
      console.error('No se pudo guardar', key, err);
      toast('No se pudo guardar en el dispositivo');
    }
  }

  /* ---------- Render: Dashboard ---------- */
  function renderInicio() {
    const p = proximoPartido();
    const box = $('#next-match');
    if (!p) {
      box.innerHTML = '<p class="muted">No hay partidos programados.</p>';
    } else {
      const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.cancha);
      box.innerHTML = `
        <span class="badge">Jornada ${p.jornada} · ${p.local ? 'Local' : 'Visitante'}</span>
        <h2 class="match-vs">${esc(state.config.equipo)} <small>vs</small> ${esc(p.rival)}</h2>
        <p class="match-date">📅 ${esc(fechaLarga(p.fecha, p.hora))}</p>
        <p class="match-place">📍 ${esc(p.cancha)}</p>
        <a class="btn btn-light" href="${maps}" target="_blank" rel="noopener">Abrir en Google Maps</a>`;
    }
    const c = contarAsistencia();
    $('#stat-confirmados').textContent = c.asiste;
    $('#stat-confirmados-sub').textContent = `de ${state.jugadores.length} · ${c.duda} en duda`;
    const saldo = state.jugadores.reduce((s, j) => s + deudaJugador(j).total, 0);
    $('#stat-saldo').textContent = money(saldo);
  }

  /* ---------- Render: Asistencia ---------- */
  function contarAsistencia() {
    const c = { asiste: 0, no: 0, duda: 0, sin: 0 };
    state.jugadores.forEach((j) => { c[j.asistencia || 'sin']++; });
    return c;
  }
  function renderAsistencia() {
    const p = proximoPartido();
    $('#asistencia-partido').textContent = p ? `vs ${p.rival} · ${fechaLarga(p.fecha, p.hora)}` : 'Sin partido próximo';
    const c = contarAsistencia();
    $('#asistencia-counters').innerHTML = `
      <div class="counter ok"><b>${c.asiste}</b>Asisten</div>
      <div class="counter warn"><b>${c.duda}</b>En duda</div>
      <div class="counter bad"><b>${c.no}</b>No asisten</div>
      <div class="counter"><b>${c.sin}</b>Sin respuesta</div>`;
    $('#asistencia-list').innerHTML = state.jugadores.map((j) => `
      <li class="player" data-id="${j.id}">
        <span class="dorsal">${esc(j.numero ?? '–')}</span>
        <span class="player-name">${esc(j.nombre)}<small>${esc(j.posicion || '')}</small></span>
        <div class="seg" role="group" aria-label="Asistencia de ${esc(j.nombre)}">
          <button data-estado="asiste" class="${j.asistencia === 'asiste' ? 'on ok' : ''}" title="Asiste">✔</button>
          <button data-estado="duda" class="${j.asistencia === 'duda' ? 'on warn' : ''}" title="En duda">?</button>
          <button data-estado="no" class="${j.asistencia === 'no' ? 'on bad' : ''}" title="No asiste">✖</button>
        </div>
      </li>`).join('');
  }

  /* ---------- Render: Pagos ---------- */
  function renderPagos() {
    $('#cfg-inscripcion').value = state.config.inscripcion;
    $('#cfg-arbitraje').value = state.config.arbitraje;
    const jornadas = jornadasCobrables();
    $('#pagos-list').innerHTML = state.jugadores.map((j) => {
      const d = deudaJugador(j);
      const [lbl, cls] = estadoInscripcion(j);
      const chips = jornadas.map((p) => {
        const ab = j.pagos.arbitraje?.[p.id] || 0;
        const c = ab >= state.config.arbitraje ? 'ok' : ab > 0 ? 'warn' : 'bad';
        return `<span class="chip ${c}" title="Abonado ${money(ab)}">J${p.jornada}</span>`;
      }).join('');
      return `
        <article class="card pago" data-id="${j.id}">
          <header><strong>${esc(j.nombre)}</strong><span class="pill pill-${cls}">${lbl}</span></header>
          <div class="pago-row"><span>Inscripción/uniforme</span><span>${money(j.pagos.inscripcion || 0)} / ${money(state.config.inscripcion)}</span></div>
          <div class="pago-row"><span>Arbitraje</span><span class="chips">${chips || '<span class="muted">—</span>'}</span></div>
          <footer>
            <span>Falta: <b class="${d.total ? 'text-danger' : 'text-ok'}">${money(d.total)}</b></span>
            <button class="btn btn-sm btn-primary" data-abono="${j.id}">Registrar abono</button>
          </footer>
        </article>`;
    }).join('');
  }

  /* ---------- Render: Calendario ---------- */
  let calTab = 'proximos';
  function renderCalendario() {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === calTab));
    const box = $('#cal-content');
    const orden = [...state.partidos].sort((a, b) => a.jornada - b.jornada);
    if (calTab === 'proximos') {
      const lista = orden.filter((p) => !p.resultado);
      box.innerHTML = lista.length ? lista.map((p) => `
        <article class="card match-row">
          <span class="badge">J${p.jornada}</span>
          <div><strong>vs ${esc(p.rival)}</strong><small>${esc(fechaLarga(p.fecha, p.hora))}<br>${esc(p.cancha)}</small></div>
          <button class="btn btn-sm btn-outline" data-resultado="${p.id}">Resultado</button>
        </article>`).join('') : '<p class="muted">No hay partidos pendientes.</p>';
    } else if (calTab === 'resultados') {
      const lista = orden.filter((p) => p.resultado);
      box.innerHTML = lista.length ? lista.map((p) => {
        const r = p.resultado; const cls = r.gf > r.gc ? 'ok' : r.gf < r.gc ? 'bad' : 'warn';
        const txt = r.gf > r.gc ? 'G' : r.gf < r.gc ? 'P' : 'E';
        return `
        <article class="card match-row">
          <span class="badge">J${p.jornada}</span>
          <div><strong>vs ${esc(p.rival)}</strong><small>${esc(fechaLarga(p.fecha))}</small></div>
          <span class="score ${cls}">${r.gf} - ${r.gc} <b>${txt}</b></span>
        </article>`; }).join('') : '<p class="muted">Aún no hay resultados.</p>';
    } else {
      const filas = [...state.tabla].map((t) => ({ ...t, pts: t.pg * 3 + t.pe, dg: t.gf - t.gc }))
        .sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf);
      box.innerHTML = `
        <div class="card table-wrap"><table>
          <thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>DG</th><th>Pts</th></tr></thead>
          <tbody>${filas.map((t, i) => `
            <tr class="${t.propio ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(t.equipo)}</td><td>${t.pj}</td><td>${t.pg}</td><td>${t.pe}</td><td>${t.pp}</td><td>${t.dg > 0 ? '+' : ''}${t.dg}</td><td><b>${t.pts}</b></td></tr>`).join('')}
          </tbody></table></div>
        <p class="muted small">Datos guardados en el dispositivo; disponibles sin conexión.</p>`;
    }
  }

  function renderAll() { renderInicio(); renderAsistencia(); renderPagos(); renderCalendario(); }

  /* ---------- Navegación ---------- */
  function showView() {
    const name = (location.hash || '#inicio').slice(1);
    const valid = ['inicio', 'asistencia', 'pagos', 'calendario'].includes(name) ? name : 'inicio';
    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== valid; });
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === valid));
    window.scrollTo(0, 0);
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
  }

  /* ---------- Eventos ---------- */
  function bindEvents() {
    window.addEventListener('hashchange', showView);

    $('#asistencia-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-estado]'); if (!btn) return;
      const j = state.jugadores.find((x) => x.id === btn.closest('.player').dataset.id);
      j.asistencia = j.asistencia === btn.dataset.estado ? null : btn.dataset.estado;
      renderAsistencia(); renderInicio();
      await save('jugadores');
    });

    $('#add-player-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target; const nombre = f.nombre.value.trim(); if (!nombre) return;
      state.jugadores.push({
        id: 'j' + Date.now(), nombre, numero: f.numero.value ? Number(f.numero.value) : null,
        posicion: '', asistencia: null, pagos: { inscripcion: 0, arbitraje: {} }
      });
      f.reset(); renderAll(); await save('jugadores'); toast('Jugador agregado');
    });

    ['inscripcion', 'arbitraje'].forEach((k) => {
      $('#cfg-' + k).addEventListener('change', async (e) => {
        const v = Number(e.target.value); if (!(v >= 0)) return;
        state.config[k] = v; renderAll(); await save('config'); toast('Cuotas actualizadas');
      });
    });

    // Abonos
    const dlg = $('#abono-dialog');
    let abonoJugador = null;
    function actualizarFalta() {
      const j = abonoJugador; if (!j) return;
      const concepto = $('#abono-concepto').value;
      $('#abono-jornada-wrap').hidden = concepto !== 'arbitraje';
      let falta;
      if (concepto === 'inscripcion') falta = state.config.inscripcion - (j.pagos.inscripcion || 0);
      else falta = state.config.arbitraje - (j.pagos.arbitraje?.[$('#abono-jornada').value] || 0);
      falta = Math.max(0, falta);
      const monto = Number($('#abono-monto').value) || 0;
      $('#abono-falta').innerHTML = `Falta por pagar: <b>${money(falta)}</b>` +
        (monto ? ` · Después del abono: <b>${money(falta - monto)}</b>` + (monto > falta ? ' <span class="text-danger">(excede lo que debe)</span>' : '') : '');
      $('#abono-monto').max = falta || '';
    }
    $('#pagos-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-abono]'); if (!btn) return;
      abonoJugador = state.jugadores.find((j) => j.id === btn.dataset.abono);
      $('#abono-title').textContent = 'Abono de ' + abonoJugador.nombre;
      $('#abono-jornada').innerHTML = jornadasCobrables().map((p) => `<option value="${p.id}">Jornada ${p.jornada} – vs ${esc(p.rival)}</option>`).join('');
      // Selecciona por defecto el primer concepto con saldo
      const d = deudaJugador(abonoJugador);
      $('#abono-concepto').value = d.insc > 0 || d.arb === 0 ? 'inscripcion' : 'arbitraje';
      const primeraDeuda = jornadasCobrables().find((p) => (abonoJugador.pagos.arbitraje?.[p.id] || 0) < state.config.arbitraje);
      if (primeraDeuda) $('#abono-jornada').value = primeraDeuda.id;
      $('#abono-monto').value = '';
      actualizarFalta();
      dlg.returnValue = '';
      dlg.showModal();
    });
    ['#abono-concepto', '#abono-jornada', '#abono-monto'].forEach((s) => $(s).addEventListener('input', actualizarFalta));
    dlg.addEventListener('close', async () => {
      if (dlg.returnValue !== 'ok' || !abonoJugador) return;
      const monto = Number($('#abono-monto').value);
      if (!(monto > 0)) return;
      const j = abonoJugador;
      if ($('#abono-concepto').value === 'inscripcion') {
        j.pagos.inscripcion = (j.pagos.inscripcion || 0) + monto;
      } else {
        const pid = $('#abono-jornada').value;
        j.pagos.arbitraje = j.pagos.arbitraje || {};
        j.pagos.arbitraje[pid] = (j.pagos.arbitraje[pid] || 0) + monto;
      }
      renderAll(); await save('jugadores');
      toast(`Abono de ${money(monto)} registrado · Falta ${money(deudaJugador(j).total)}`);
    });

    // Calendario
    $('.tabs').addEventListener('click', (e) => {
      const t = e.target.closest('.tab'); if (!t) return;
      calTab = t.dataset.tab; renderCalendario();
    });
    $('#cal-content').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-resultado]'); if (!btn) return;
      const p = state.partidos.find((x) => x.id === btn.dataset.resultado);
      const txt = prompt(`Marcador vs ${p.rival} (ej. 2-1, nuestros goles primero):`);
      const m = txt && txt.match(/^\s*(\d+)\s*-\s*(\d+)\s*$/);
      if (!m) { if (txt) toast('Formato inválido. Usa 2-1'); return; }
      p.resultado = { gf: Number(m[1]), gc: Number(m[2]) };
      actualizarTablaPropia(p.resultado);
      // Nueva convocatoria para el siguiente partido
      state.jugadores.forEach((j) => { j.asistencia = null; });
      renderAll(); await save('partidos'); await save('tabla'); await save('jugadores');
      toast('Resultado guardado');
    });

    // Notificaciones
    $('#notif-enable').addEventListener('click', activarNotificaciones);
    $('#notif-test').addEventListener('click', notificacionPrueba);

    // Estado de red
    const net = () => {
      const el = $('#net-status');
      el.textContent = navigator.onLine ? 'En línea' : 'Sin conexión';
      el.className = 'pill ' + (navigator.onLine ? 'pill-ok' : 'pill-warn');
    };
    window.addEventListener('online', net); window.addEventListener('offline', net); net();

    // Instalación
    let deferred;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('#install-btn').hidden = false; });
    $('#install-btn').addEventListener('click', async () => {
      if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#install-btn').hidden = true;
    });
    window.addEventListener('appinstalled', () => { $('#install-btn').hidden = true; toast('EquipoPro instalada'); });
  }

  function actualizarTablaPropia(r) {
    const t = state.tabla.find((x) => x.propio); if (!t) return;
    t.pj++; t.gf += r.gf; t.gc += r.gc;
    if (r.gf > r.gc) t.pg++; else if (r.gf < r.gc) t.pp++; else t.pe++;
  }

  /* ---------- Notificaciones (Web Push preparado) ---------- */
  // Para push real: genera llaves VAPID (npx web-push generate-vapid-keys), pon la pública aquí
  // y envía la suscripción a tu backend (Supabase Edge Function / Firebase Cloud Functions).
  const VAPID_PUBLIC_KEY = '';

  function urlB64ToUint8Array(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
  }

  async function activarNotificaciones() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) { toast('Este navegador no soporta notificaciones'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Permiso de notificaciones denegado'); return; }
    if (VAPID_PUBLIC_KEY && 'PushManager' in window) {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(VAPID_PUBLIC_KEY) });
      await DB.setItem('pushSubscription', sub.toJSON());
      // TODO: enviar sub.toJSON() a tu backend
    }
    toast('Notificaciones activadas');
  }

  async function notificacionPrueba() {
    if (!('Notification' in window)) { toast('Este navegador no soporta notificaciones'); return; }
    if (Notification.permission !== 'granted') { await activarNotificaciones(); if (Notification.permission !== 'granted') return; }
    const p = proximoPartido();
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification('⚽ Recordatorio de partido', {
      body: p ? `vs ${p.rival} · ${fechaLarga(p.fecha, p.hora)}\n📍 ${p.cancha}` : 'No hay partidos programados',
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'recordatorio',
      data: { url: './index.html#asistencia' }
    });
  }

  /* ---------- Inicio ---------- */
  async function init() {
    try {
      await DB.seed(window.MOCK_DATA);
      state.config = await DB.getItem('config');
      state.jugadores = (await DB.getItem('jugadores')) || [];
      state.partidos = (await DB.getItem('partidos')) || [];
      state.tabla = (await DB.getItem('tabla')) || [];
    } catch (err) {
      console.error('IndexedDB no disponible, usando datos en memoria', err);
      Object.assign(state, structuredClone(window.MOCK_DATA));
    }
    bindEvents();
    renderAll();
    showView();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
