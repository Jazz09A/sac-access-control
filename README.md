# sac-access-control

Consola web SENIAT para control de acceso en sede (garita, taquilla y gerencia).

Next.js (App Router) + React 19 + Tailwind v4 + shadcn/ui. Talks to `sac-administrative-backend` over the LAN. On-premise: no cloud services required.

> Producto único de UI. El prototipo FACE-R (`app/` en el workspace) no se mantiene como kiosko paralelo: el kiosko de producto es `/gate` (MediaPipe local).

---

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Estilos | Tailwind CSS v4 (`@theme inline` en `app/globals.css`), shadcn/ui `new-york` |
| Paquete | `pnpm` (`packageManager: pnpm@10.33.0`, lockfile v9) |
| Tipos | TypeScript 5.7, `strict` |
| Iconos | `lucide-react` |
| Biometría | MediaPipe FaceLandmarker servido desde `public/vendor/mediapipe/` (local, no npm) |

---

## Arranque

```bash
pnpm install
cp .env.example .env.local
# editá .env.local (ver "Variables de entorno")
pnpm dev
```

La app queda en `http://localhost:3000`. Requiere el backend arriba (`sac-administrative-backend`, por defecto `http://localhost:8000`).

### Scripts

| Script | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | Build de producción |
| `pnpm start` | Sirve el build |
| `pnpm lint` | ESLint (config flat en `eslint.config.mjs`) |
| `pnpm typecheck` | `tsc --noEmit` |

> `next.config.mjs` **no** lleva `ignoreBuildErrors`. Un error de tipos rompe el build a propósito.

---

## Variables de entorno

Contrato completo y comentado en [`.env.example`](./.env.example). Resumen:

| Variable | Scope | Cuándo |
|---|---|---|
| `BACKEND_URL` | servidor | Origen del backend **sin** `/api/v1` al final. Lo usan el BFF (`/api/auth/*`, `/api/users`, `/api/reports/fiscals`) y `lib/api/client.ts` en servidor. |
| `NEXT_PUBLIC_BACKEND_URL` | **cliente** | Mismo origen, expuesto al navegador. Necesario para las llamadas que el browser hace directo (subida de foto en `/gate`, listados). |
| `AUTH_JWT_SECRET` | servidor | **Obligatoria en producción.** Ver abajo. |
| `API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL` | — | Alias heredados, opcionales. No hace falta definirlos. |

### El secreto compartido (causa habitual de "logout en bucle")

El backend firma el JWT con `SECRET_KEY` (`sac-administrative-backend/.env`) y el frontend lo verifica con `AUTH_JWT_SECRET`. **Ambos valores deben ser idénticos.**

Si difieren: el login funciona —el backend valida su propio token— pero el middleware rechaza la cookie en producción y redirige a `/login` en cada navegación. El síntoma es un logout en bucle **sin error visible en consola**.

Generar uno: `openssl rand -hex 32`.

---

## Estaciones

| Ruta | Layout | Uso |
|------|--------|-----|
| `/gate` | Fullscreen (`app/gate/layout.tsx`, sin `MainLayout`) | **Garita**: cara estable → recognize (sin botón); fallback **cédula** (sin RIF/nombre/motivo/fiscal); enroll manda solo cédula; destino = departamento → `POST /visits/` + ticket. Salida: `GET /visits?cedula=&open=true` (no fuerza hoy); 1 abierta → auto `PATCH .../exit`; varias → lista |
| `/gate/scan` | Fullscreen (hereda `app/gate/layout.tsx`) | **Escaneo**: ingreso/salida por documento de identidad o certificado fiscal. Código 2D leído **en el dispositivo** (jsQR) o número impreso leído por OCR en el servidor. No reemplaza la garita: convive con ella |
| `/desk` | Dashboard | **Taquilla**: cola FIFO (etiqueta = nombre o cédula), `PATCH .../call`, cronómetro `called_at`, `PATCH .../intake` `{name, reason, rif?}`, close express `atendido\|incompleto\|remitido` (exige nombre y motivo). Live WS o poll. En áreas con turnos activos muestra **Siguiente** (`POST /turns/next`) y **Repetir** |
| `/turnos/[areaId]` | Público (`app/turnos/layout.tsx`, sin auth) | **Pantalla TV de turnos**: turno llamado + puesto + funcionario, chime por llamado. WS público `/ws/turns/{area_id}` o sondeo. Ver `docs/turns-module.md` |
| `/turno/[token]` | Público (`app/turno/layout.tsx`, sin auth) | **Turno en el teléfono del portador** (llega por QR al registrar el ingreso): número, posición en cola, aviso al ser llamado (WS + sondeo). 410 al retirarse (número liberado) o al cambiar de día |
| `/admin/turnos` | Dashboard (admin) | Config del sistema de turnos: toggle por área, puestos con funcionario, enlace copiable de la TV |
| `/` | Dashboard | **Gerencia**: supervisión del flujo (no opera ingreso/taquilla). Atajos a Garita, Escaneo y Taquilla; pipeline del día (espera, taquilla, en sede, incompleto, salidas). Métricas, RIF y rendimiento por fiscal |
| `/search` | Dashboard | Búsqueda de visitas/contribuyentes |
| `/fiscals` | Dashboard | Fiscales sincronizados |
| `/settings` | Dashboard | Ajustes |
| `/contributors` | Dashboard | Gestión de contribuyentes — **en construcción** (ver abajo) |
| `/entry` | — | Redirige a `/gate`. No está en el menú |
| `/login` | — | Login |

Sidebar: Dashboard `/`, Garita `/gate`, Escaneo `/gate/scan`, Taquilla `/desk`, Búsqueda `/search`, Fiscales `/fiscals`, Ajustes `/settings`. **No hay «Registrar Entrada».**

---

## Auth

- Cookie httpOnly `sac_token` (login BFF `POST /api/auth/login`).
- Las credenciales viajan **solo en el cuerpo** del POST. El formulario declara `method="post"` y `action="/api/auth/login"` para que un submit sin JavaScript tampoco las ponga en la URL. El middleware elimina `password`, `access_token` y `refresh_token` de cualquier query string (y `username` en `/login`), y el BFF responde 400 si llegan por URL.
- `/login` y `/api/auth/*` se sirven con `Cache-Control: no-store`; todas las respuestas llevan `Referrer-Policy: no-referrer`.
- BFF `GET /api/auth/session` entrega `{ access_token }` al JS para el header Bearer hacia la API (`lib/api/auth-token.ts`).
- BFF `GET /api/auth/me` incluye `id` (UUID) del usuario autenticado.
- `middleware.ts` exige cookie. En producción **verifica** la firma JWT con `AUTH_JWT_SECRET`; en desarrollo solo exige la presencia de la cookie.

Tras un cambio del secreto hay que **volver a iniciar sesión**.

> Superficie conocida: `/api/auth/session` expone el token a JavaScript (ventana XSS). Está pendiente reducirla.

---

## MediaPipe (garita)

Los binarios viven en `public/vendor/mediapipe/` (`face_landmarker.task`, `vision_bundle.mjs`, `wasm`). `lib/gate/face-mesh.ts` los carga desde `/vendor/mediapipe`.

**No instalar MediaPipe por npm.** El modelo pesa ~3.7 MB y se sirve desde el propio origen.

---

## Escaneo de documentos (`/gate/scan`)

Estación de **ingreso alterno**: identifica por documento de identidad o certificado fiscal. **No reemplaza** la biometría ni la cédula manual de `/gate`; conviven.

> **Feature flag.** La estación aparece solo si el backend tiene `SCAN_ENABLED=true`. Con el flag apagado, el backend responde 403 en las rutas de lectura y la consola esconde el acceso (menú, atajo y la propia página). Se enciende/apaga desde el backend, sin recompilar el frontend.

| Capa | Archivo | Qué hace |
|---|---|---|
| Cámara | `lib/scan/camera.ts` | Fuerza la cámara **trasera**, enciende la **linterna** de forma continua y pide **enfoque continuo** |
| Código 2D | `lib/scan/code2d.ts` | Decodifica con `jsQR` **en el dispositivo**: al servidor solo llega el texto |
| Captura | `lib/scan/capture.ts` | Recorta a la guía visual, comprime a ≤ 45 KB y devuelve **una** imagen estática |
| Identificadores | `lib/scan/identifiers.ts` | Réplica en TS de `identifiers.py` del backend (cédula / RIF) |
| API | `services/scanning.ts` | `/scanning/capabilities`, `/scanning/resolve`, `/scanning/ocr` |

Reglas que no se deben romper:

- **Nunca** enviar video ni múltiples fotogramas. Una captura estática por lectura.
- El código 2D **no** se manda como imagen: se decodifica localmente.
- El OCR es del servidor; el cliente solo recorta y comprime.

### Instalable / pantalla completa

`app/manifest.ts` declara `display: "fullscreen"` y `orientation: "portrait"`; `public/sw.js` (registrado por `components/providers/pwa-register.tsx`) hace la app instalable y deja el shell cacheado para que la estación abra aunque caiga la LAN. **La API nunca se cachea**: un dato viejo en control de acceso es peor que no tener dato.

> La linterna y el enfoque continuo dependen del navegador y del dispositivo. Cuando no están disponibles, la estación sigue siendo usable (el badge lo indica).

---

## i18n

Claves `es` y `en` en `lib/i18n-messages.ts`. El locale está **fijo a `es`** (`components/providers/locale-provider.tsx`). No hay switch de idioma.

---

## Design system

Tokens, radios y jerarquía tipográfica documentados en [`docs/design-system.md`](./docs/design-system.md). La fuente de verdad ejecutable es `app/globals.css` (`@theme inline`).

---

## Qué no está

- Ticket térmico
- Export Excel / PDF
- Dos frontends de producto
- Tests automatizados (pendiente: Vitest + Playwright)
- `DELETE /api/v1/contributors/{id}` — la UI de contribuyentes no debe ofrecer borrado hasta que exista el endpoint

---

## Estructura

```
app/                  rutas (App Router) + BFF en app/api/
components/
  ui/                 primitivas shadcn/ui
  dashboard/ desk/ gate/ scan/ contributors/ ...
  layout/ providers/  chrome de la app
lib/
  api/                cliente HTTP, token, sesión
  gate/               captura, face-mesh, pose, estabilidad
  scan/               cámara trasera, código 2D, recorte, identificadores
  desk/               lógica de cola
  design-tokens.ts    tokens consumibles desde TS
services/             llamadas a la API por dominio
schemas/              tipos de payload
types/                tipos compartidos
docs/                 documentación técnica
```
