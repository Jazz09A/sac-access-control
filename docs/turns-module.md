# Sistema de turnos (`/turnos/[areaId]`)

Pantalla pública por área: muestra el turno llamado, el puesto destino y el
nombre del funcionario, y suena un chime en cada llamado. Es **opt-in por
coordinación/división**: el admin activa el módulo y define los puestos.

Contrato con el backend (`sac-administrative-backend`): ver
`docs/api_documentation.md` → sección "Turnos".

---

## 1. Piezas

| Pieza | Ruta | Acceso |
|---|---|---|
| Pantalla TV | `/turnos/[areaId]` | **Pública** (sin login; `middleware.ts` la excluye) |
| Config admin | `/admin/turnos` | Admin: toggle por área, puestos, enlace copiable de la TV |
| Botones del funcionario | `components/desk/turn-controls.tsx` en `/desk` | Operador con puesto asignado |

Servicio: `services/turns.ts`. WS: `lib/api/visits-ws.ts`
(`buildTurnsWebSocketUrl` → `/api/v1/ws/turns/{area_id}`, **sin token**).
Sonido: `lib/turns/sound.ts` (chime WebAudio, sin assets).

---

## 2. Flujo

1. El admin activa turnos en un área y crea puestos con funcionario fijo
   (`/admin/turnos`). Al asignar funcionario el backend también lo adscribe
   al área.
2. En `/desk`, `TurnControls` aparece solo si `GET /turns/me` devuelve
   `enabled` + `station`. **Siguiente** = `POST /turns/next` (cierra la
   atención actual con el estado elegido y llama al próximo de la cola FIFO
   del área). **Repetir** = `POST /turns/recall` (re-anuncia sin avanzar).
   Si el backend responde `intake_required`, la UI pide nombre/motivo y
   reintenta.
3. La TV (`/turnos/[areaId]`) carga el snapshot por
   `GET /turns/display/{area_id}` y luego vive del WS público:
   `turn.snapshot`, `turn.called` (anuncia + flash + chime) y
   `turn.refresh` (refetch del snapshot). Si el socket muere, cae a sondeo.

---

## 3. Datos que NO viaja la TV

El canal es público a propósito (la TV no tiene sesión y el JWT de operador
vence a los 30 minutos). El payload solo lleva ticket, nombre abreviado
("Juan P."), puesto y nombre del funcionario (opcional por puesto con
`show_officer_name`). Nunca cédula, RIF ni motivo.

## 4. Sonido

Autoplay bloqueado sin gesto del usuario: la pantalla muestra un botón
"Activar sonido" que crea el `AudioContext`; a partir de ahí cada
`turn.called` reproduce el chime.
