# Estación de escaneo (`/gate/scan`)

Módulo de **ingreso alterno** por documento de identidad o certificado fiscal.
Convive con la garita biométrica (`/gate`): no la reemplaza, no la modifica y
no cambia sus rutas.

---

## 1. Objetivo operativo

En garita hay dos formas de identificar a una persona:

| Vía | Estación | Identificador | Red |
|---|---|---|---|
| Biometría | `/gate` | Rostro + cédula | Biometría (imagen) + foto |
| Cédula manual | `/gate` | Cédula tecleada | Mínimo |
| **Documento** | **`/gate/scan`** | **Código 2D o número impreso** | **Solo el identificador** (o un recorte de ~40 KB) |

El módulo busca tres cosas:

1. **Latencia mínima** en la garita: sin video, sin esperas.
2. **Poca red**: el código 2D se resuelve en el dispositivo.
3. **Nada de garita**: todo corre on-premise, sin servicios externos.

---

## 2. Control de hardware

`lib/scan/camera.ts` hace tres cosas que el navegador no hace solo:

| Capacidad | Cómo | Si no está disponible |
|---|---|---|
| Cámara **trasera** | Se enumeran los dispositivos y se busca el que el navegador etiqueta como trasero (`back`/`rear`/`environment`). Plan B: `facingMode: 'environment'` | Se usa la cámara frontal y el badge lo avisa |
| **Linterna** continua | `track.applyConstraints({ advanced: [{ torch: true }] })` | El badge muestra "Linterna no disponible" |
| **Enfoque continuo** | `track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] })` | Se sigue con el enfoque por defecto |

La linterna se enciende **mientras la estación está abierta** y se apaga al
salir: estandariza la luz, elimina las sombras y evita que la cámara pierda
milisegundos reajustando la exposición.

Todas las capacidades se aplican con `applyConstraints` y **se ignoran en
silencio** si el dispositivo no las soporta. La estación nunca queda inservible
por falta de una de ellas.

---

## 3. Captura y optimización de carga

### Código 2D (resolución en el borde)

```
fotograma → canvas 480px → jsQR → texto del identificador
```

- **Cero peticiones de red** para *interpretar* el código. Al servidor solo
  viaja el texto ya decodificado.
- jsQR (`lib/scan/code2d.ts`) lee QR y códigos de barras lineales en el mismo
  bucle, sin WASM ni binarios extra.
- El bucle corre a ~8 fps (`DECODE_INTERVAL_MS = 120`) y solo cuando la
  estación está en modo de escaneo y no está ocupada.
- Si el código decodificado no trae un identificador fiscal, **se sigue
  escaneando**: no se interrumpe al operador.

### Documento impreso (recorte + compresión)

```
fotograma → recorte a la guía → reescalado → JPEG progresivo → ≤ 45 KB
```

- El recorte deshace el `object-cover` del vídeo (`guideToSourceRect` en
  `lib/scan/capture.ts`), así que la guía que ve el operador es exactamente la
  región que se envía.
- La compresión baja la calidad en escalones (`0.78 → 0.30`) y, si todavía no
  cabe, reduce el lienzo un 30 %. El objetivo es **una carga útil de unas
  pocas decenas de kilobytes**.
- El modo `document` (franja para certificados fiscales) envía **una sola
  imagen estática**. El modo `cedula` envía una ráfaga corta — ver abajo.
  Nunca video.

### Cédula de identidad (modo `cedula`)

El modo por defecto de la estación encuadra la tarjeta completa con una guía
en proporción **ID-1** (85.6 × 53.98 mm ≈ 1.586) y pide 1920×1080 a la
cámara: el número impreso es chico y el OCR necesita más píxeles por letra
que un código 2D.

```
fotograma → recorte ID-1 (~1600 px, ~95 KB) → control de calidad → ráfaga 1-3 → servidor
```

- **Control de calidad local** (`lib/scan/quality.ts`, ~7 fps): varianza del
  Laplaciano (desenfoque), % de píxeles saturados (reflejos del laminado),
  brillo medio y densidad de bordes (tarjeta ausente/lejos). El overlay muestra
  el problema concreto ("Enfoca", "Hay reflejos: inclina la tarjeta",
  "Acércate", "Falta luz") **sin llamar al servidor**.
- **Autocaptura**: con calidad `ok` sostenida ≥ 500 ms se dispara una ráfaga
  de hasta 3 fotogramas separados ~150 ms (`captureCedulaBurst`). También hay
  botón manual de respaldo.
- El servidor corre **consenso entre fotogramas** y devuelve el número
  `V12345678` + `V-12.345.678` en `id_card`. **El operador siempre confirma**:
  la tarjeta de confirmación permite editar la nacionalidad (V/E) y los
  dígitos; sin edición se usa la decisión ya devuelta, con edición se
  re-resuelve como captura manual.
- **Fallback de galería**: si la cámara falla o se niega el permiso, un
  `<input type="file">` acepta una foto que se comprime en el dispositivo
  (`compressImageFile`, respeta EXIF) y viaja por el mismo endpoint.

> La cédula SAIME **no tiene MRZ** ni código de barras decodificable: el
> "código rojo" del reverso es control interno de material del SAIME. Solo se
> lee el anverso.

---

## 4. Lectura y validación

| Origen | Quién lee | Qué viaja |
|---|---|---|
| Código 2D | El dispositivo (jsQR) | El texto del identificador |
| Número impreso | El servidor (OCR) | El recorte comprimido |
| Cédula (anverso) | El servidor (OCR por anclas) | 1-3 fotogramas comprimidos |

El servidor (`sac-administrative-backend/src/services/scanning/`) limpia la
imagen (escala de grises + umbral de contraste extremo; en modo cédula,
preproceso de tarjeta completa con CLAHE), la lee con el motor de OCR
restringido a la lista blanca `A-Z0-9-` y **cruza el identificador contra la
base de datos en el mismo ciclo**: una ida al servidor, una respuesta con la
decisión de acceso. Para la cédula la respuesta incluye `id_card`
(`normalized`, `formatted`, `warnings`, `candidates`, `frames_processed`).

Motores OCR en orden: `rapidocr` (RapidOCR/ONNX, palabras con posición) →
`tesseract` (TSV con cajas) → `builtin` (degradado). El extractor de cédula
(`venezuela.py`) usa anclas ("REPÚBLICA BOLIVARIANA DE VENEZUELA", "CÉDULA DE
IDENTIDAD", "SAIME") y descarta fechas/serie/oficina.

Códigos 2D: `POST /api/v1/scanning/resolve` · Texto impreso y cédula: `POST /api/v1/scanning/ocr`
(campo `images`, 1-`SCAN_MAX_FRAMES`; `image` legado sigue aceptado)

### Decisiones de acceso

| Situación | Resultado |
|---|---|
| Ficha registrada (por cédula o por RIF) | **Autorizado** |
| Cédula de un funcionario de la SENIAT | **Autorizado**, con `fiscal_officer: true` |
| Sin ficha, pero el identificador vino de código 2D o captura manual | **Autorizado** — el identificador es exacto y la garita crea la ficha al registrar el ingreso |
| Sin ficha y la lectura vino de OCR | **Denegado** — una lectura óptica sin coincidencia es probablemente una lectura mal hecha |
| RIF con dígito verificador inválido | **Denegado**, salvo que la ficha exista (la base manda) |
| Identificador ilegible | **Denegado** |

En todos los casos la interfaz muestra **qué se leyó**, con qué confianza y
qué lecturas crudas vio el motor, para que el operador pueda reintentar o escribir la
cédula a mano.

---

## 5. Instalable y a pantalla completa

- `app/manifest.ts` → `display: "fullscreen"`, `orientation: "portrait"`.
- `public/sw.js` → shell cacheado para que la estación abra aunque caiga la LAN.
  **La API nunca se cachea**: un dato viejo en control de acceso es peor que no
  tener dato.
- `components/providers/pwa-register.tsx` registra el service worker.

> El modo instalable exige HTTPS (o `localhost`). En la LAN on-premise hay que
> servir la consola por HTTPS o la instalación no aparece, aunque la estación
> funcione igual.

---

## 6. Feature flag

El módulo está detrás de `SCAN_ENABLED` (backend, default `false`).

| Estado | Backend | Consola |
|---|---|---|
| `false` | `/scanning/resolve` y `/scanning/ocr` → **403**. `/capabilities` → 200 con `enabled: false` | Esconde el acceso en el menú, en los atajos del dashboard y el botón de `/gate`. `/gate/scan` muestra "Escaneo deshabilitado" |
| `true` | Todo activo | Estación disponible |

- El flag vive **solo en el backend**: se cambia en `.env` y se reinicia el backend. **No hay que recompilar el frontend.**
- La consola es **fail-closed**: si la consulta a `capabilities` falla (backend caído, sin red), la estación se considera apagada.
- `components/providers/scan-feature-provider.tsx` es el único punto que consulta el flag; el resto de la UI solo lee `useScanFeature()`.

---

## 7. Puntos de extensión

| Quiero… | Toco… |
|---|---|
| Otro formato de código 2D | `lib/scan/code2d.ts` |
| Otra forma de recortar | `lib/scan/capture.ts` (`guideToSourceRect`, `captureCrop`) |
| Otro umbral de calidad de la cédula | `lib/scan/quality.ts` (constantes documentadas) |
| Otro prefijo o formato de RIF | `lib/scan/identifiers.ts` **y** `identifiers.py` del backend (se mantienen en paralelo) |
| Normalización V/E de la cédula | `lib/scan/identifiers.ts` **y** `venezuela.py` del backend (espejo) |
| Anclas/regex del extractor de cédula | `src/services/scanning/venezuela.py` del backend |
| Otro motor de OCR | `src/services/scanning/ocr/` del backend (`SCAN_OCR_ENGINE`) |
| Otra política de acceso | `src/services/scanning/service.py` del backend (`_decide`) |

> La normalización de identificadores está **duplicada a propósito** (TS y
> Python) para que el dispositivo pueda mostrar lo que leyó sin ida al
> servidor. Si se cambia una, hay que cambiar la otra.
