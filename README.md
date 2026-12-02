# EquipoPro ⚽

PWA para gestionar un equipo de fútbol amateur: próximo partido, convocatoria, pagos de inscripción/uniforme y arbitraje, rol de juegos y tabla. Funciona 100 % sin conexión (IndexedDB + Service Worker) y está lista para empaquetarse con PWABuilder para Microsoft Store.

## Estructura

```
equipopro/
├── index.html          # App shell, meta tags PWA, registro del SW
├── manifest.json       # Manifest completo (iconos, screenshots, categorías, shortcuts)
├── sw.js               # Cache-First (estáticos) · Network-First (datos) · push · sync
├── privacy.html        # Política de privacidad (la pide Microsoft Store)
├── .nojekyll           # Para GitHub Pages
├── css/app.css         # Estilos propios (sin CDN → funciona offline desde el 1er arranque)
├── js/
│   ├── mock-data.js    # Datos de prueba (fechas relativas a hoy)
│   ├── db.js           # Wrapper de IndexedDB (API tipo localForage) + cola de cambios
│   ├── sync.js         # Sincronización preparada para Supabase (desactivada)
│   └── app.js          # Lógica: vistas, asistencia, abonos, calendario, notificaciones
├── icons/              # 192/512 "any" + 192/512 "maskable"
├── screenshots/        # 3 narrow (540x1000) + 1 wide (1280x800)
└── tools/
    ├── make-icons.ps1  # Regenera los iconos
    └── screenshots.mjs # Regenera los screenshots (Edge headless + Node 22+)
```

## Probar en local

```powershell
python -m http.server 8765
```
Abre http://localhost:8765. Para empezar con datos de prueba limpios: DevTools → Application → Storage → *Clear site data*.

## Desplegar (GitHub Pages, gratis y con HTTPS)

1. Crea un repo público, p. ej. `equipopro`, y sube el **contenido** de esta carpeta a la raíz.
2. Repo → Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`.
3. Tu URL será `https://<usuario>.github.io/equipopro/`.

> ⚠️ Cada vez que cambies archivos, sube `VERSION` en `sw.js` (`v1.0.2`, …). Con Cache-First, si no lo haces los usuarios siguen viendo la versión anterior.

## Microsoft Store con PWABuilder

1. **Cuenta de desarrollador**: regístrate en https://partner.microsoft.com/dashboard (cuenta individual, pago único).
2. **Reserva el nombre**: Partner Center → Apps and games → *New product* → *MSIX or PWA app* → reserva "EquipoPro" (o el que esté libre).
3. En el producto: *Product management* → *Product identity*. Copia **Package/Identity/Name**, **Package/Identity/Publisher** (`CN=...`) y **Package/Properties/PublisherDisplayName**.
4. Ve a https://www.pwabuilder.com, pega tu URL desplegada y pulsa *Start*. Debe salir el manifest, el service worker y HTTPS en verde. (Las sugerencias opcionales no bloquean el paquete.)
5. *Package for stores* → **Windows** → *Generate package*. Pega los 3 valores del paso 3 (Package ID, Publisher ID, Publisher display name). Versión: `1.0.0`.
6. Descarga el zip. Contiene un `.msixbundle` (para la Store) y un `.classic.appxbundle` (Windows 10 antiguos).
7. Partner Center → tu app → *Start your submission*:
   - **Packages**: sube el `.msixbundle` (y el `.classic.appxbundle`).
   - **Properties**: categoría *Sports*; URL de privacidad: `https://<usuario>.github.io/equipopro/privacy.html`.
   - **Age ratings**: llena el cuestionario IARC.
   - **Store listings (Español México)**: descripción y screenshots (los de `screenshots/` o capturas de la app instalada; mínimo 1, 1366x768 o mayor recomendado para escritorio).
   - **Pricing**: gratis, mercados.
8. *Submit to the Store*. La certificación suele tardar 1–3 días hábiles.

Para actualizar la app publicada: si solo cambias el sitio (sube `VERSION` en `sw.js`) **no** necesitas reenviar nada; la app de la Store carga tu URL. Solo reenvía paquete si cambias el manifest (nombre, iconos, etc.).

## Activar backend (opcional)

- **Supabase**: crea la tabla `equipopro_state (key text primary key, value jsonb, updated_at timestamptz)` con RLS y llena `url` / `anonKey` en `js/sync.js` con `enabled: true`.
- **Push real**: genera llaves VAPID (`npx web-push generate-vapid-keys`), pon la pública en `VAPID_PUBLIC_KEY` de `js/app.js` y envía las notificaciones desde una Edge Function. El botón *Enviar prueba* ya funciona localmente sin servidor.
