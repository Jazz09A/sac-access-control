# Sistema de diseño — SAC (Control de Acceso SENIAT)

Lenguaje visual extraído de la referencia `SeguroMapaMock.tsx` (app móvil de
proveedores). **No se portó el mock**: se extrajeron paleta, radios, tipografía,
sombras, superficies y estados, y se adaptaron a una consola administrativa
densa (Next.js 16 + React 19 + Tailwind v4 + shadcn/ui).

- Fuente de verdad: `app/globals.css` (3 capas de tokens).
- Espejo consumible desde TS: `lib/design-tokens.ts`.
- Aplicado hoy: **Dashboard** (`app/(dashboard)/page.tsx` + `components/dashboard/*`)
  y el shell (`components/layout/*`) + primitivas (`components/ui/{card,button,badge,input}.tsx`).
- Pendiente: **gate / desk / bienes** (ver §8).

---

## 1. Cómo está construido

Tres capas, en este orden dentro de `app/globals.css`:

| Capa | Dónde | Qué es | Quién lo cambia |
|---|---|---|---|
| 1. Primitivas | `--sac-*` en `:root` y `.dark` | Valores crudos de la referencia | Cambios de marca |
| 2. Semánticas | `--background`, `--primary`, `--surface-sunken`, `--tag`… | Alias con propósito | Cambios de tema/UX |
| 3. Componente | `--card-radius`, `--button-height`, `--input-radius`… | Ajustes por componente | Ajustes finos |

Regla: **un componente nunca escribe un hex**. Usa la utilidad Tailwind que
expone la capa semántica (`bg-surface-raised`, `text-muted-foreground`,
`shadow-card`, `rounded-pill`…).

Las primitivas de la capa 1 se redefinen en `.dark`, así que la mayoría de los
tokens semánticos heredan automáticamente el modo oscuro. Solo se sobrescriben
en `.dark` los valores que necesitan contraste propio (primary, accent,
destructive, chart-\*).

---

## 2. Tokens de color

### 2.1 Primitivas (valores de la referencia)

| Token | Valor | Uso |
|---|---|---|
| `--sac-ink` | `#0d1117` | Texto fuerte, logo, botón primario. En modo oscuro se invierte a `#e6edf8` |
| `--sac-on-brand` | `#0d1117` | Texto sobre relleno de marca. En oscuro `#04122b` |
| `--sac-navy` | `#031330` | Base del modo oscuro, stage de la referencia |
| `--sac-brand` | `#5b93e8` | Acento azul: chip seleccionado, pin activo, íconos |
| `--sac-brand-strong` | `#2f5fb3` | Texto sobre tag azul (`#e3ecfb`) |
| `--sac-brand-soft` | `#e3ecfb` | Fondo de tag / chips suaves |
| `--sac-surface` | `#eef2f6` | Fondo de pantalla |
| `--sac-surface-panel` | `#d6e3f8` | Panel azul (contenedor de stats) |
| `--sac-surface-flat` | `#e6ebf1` | Panel secundario plano |
| `--sac-surface-raised` | `#ffffff` | Superficie elevada (cards, items, stat cards) |
| `--sac-muted` | `#6b7686` | Texto secundario y labels |
| `--sac-muted-strong` | `#7b8594` | Unidad de una stat |
| `--sac-border` | `#d9e2ec` | Línea de borde (azulada, no gris) |
| `--sac-danger` | `#cf3d3d` | Estado destructivo (oscuro: `#f87171`) |
| `--sac-success` | `#2f7d5b` | Estado positivo (oscuro: `#4ade80`) |

### 2.2 Semánticos shadcn (no se renombran — siguen resolviendo)

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--background` | `#eef2f6` | `#031330` | Fondo de la app |
| `--foreground` | `#0d1117` | `#e6edf8` | Texto por defecto |
| `--card` | `#ffffff` | `#0e2b57` | Superficie de card |
| `--popover` | `#ffffff` | `#0e2b57` | Menús y popovers |
| `--primary` | `#5b93e8` | `#8fb6f2` | Acción principal / estado activo |
| `--primary-foreground` | `#0d1117` | `#04122b` | Texto sobre `primary` |
| `--secondary` | `#eef2f6` | `#0e2b57` | Superficie secundaria |
| `--muted` | `#e6ebf1` | `#08213f` | Superficie apagada (skeletons) |
| `--muted-foreground` | `#6b7686` | `#93a6c1` | Texto secundario |
| `--accent` | `#e3ecfb` | `#14355f` | Hover de superficies suaves |
| `--accent-foreground` | `#2f5fb3` | `#cfe0fb` | Texto sobre `accent` |
| `--destructive` | `#cf3d3d` | `#f87171` | Error / acción destructiva |
| `--border` | `#d9e2ec` | `#17365f` | Bordes |
| `--input` | `#ffffff` | `#061a3a` | Fondo de inputs (inset en oscuro) |
| `--ring` | `#5b93e8` | `#8fb6f2` | Anillo de foco |
| `--focus-purple` | `#5b93e8` | `#8fb6f2` | Alias legacy (mantener nombre) |
| `--chart-1..5` | rampa azul | rampa azul | Series de gráficos |
| `--sidebar-*` | escala plana | escala navy | Shell lateral |

> **Contraste:** `--primary-foreground` es ink y no blanco a propósito — blanco
> sobre `#5b93e8` da 3.13:1 (no cumple AA en texto chico); ink sobre `#5b93e8`
> da 6.05:1 ✅

### 2.3 Semánticos nuevos (SAC)

| Token | Utilidad Tailwind | Claro | Oscuro | Uso |
|---|---|---|---|---|
| `--surface-sunken` | `bg-surface-sunken` | `#d6e3f8` | `#0b2747` | Panel azul que contiene stat cards |
| `--surface-raised` | `bg-surface-raised` | `#ffffff` | `#0e2b57` | Card / item / stat card |
| `--surface-flat` | `bg-surface-flat` | `#e6ebf1` | `#08213f` | Panel secundario plano |
| `--surface-grid` | `bg-blue-grid` | grid azul 56px | grid azul 56px | Superficie de grilla (referencia: `.map`) |
| `--brand` | `bg-brand` / `text-brand` | `#5b93e8` | `#5b93e8` | Acento de marca (íconos, chips activos) |
| `--brand-strong` | `text-brand-strong` | `#2f5fb3` | `#a9c8f6` | Texto de marca intenso |
| `--ink` | `bg-ink` / `text-ink` | `#0d1117` | `#e6edf8` | Relleno fuerte (logo, botón `ink`) |
| `--navy` | `bg-navy` | `#031330` | `#031330` | Base navy |
| `--tag` | `bg-tag` | `#e3ecfb` | `#14355f` | Fondo de tag blando |
| `--tag-foreground` | `text-tag-foreground` | `#2f5fb3` | `#a9c8f6` | Texto de tag |
| `--glass` | `.glass` | `rgba(255,255,255,.82)` + blur 14px | `rgba(8,33,63,.82)` | Superficie de vidrio (sheet/overlay) |

### 2.4 Sombras

| Token | Utilidad | Valor | Uso |
|---|---|---|---|
| `--sac-shadow-soft` | `shadow-soft` | `0 4px 10px rgba(30,60,120,.25)` | Énfasis flotante / hover de card |
| `--sac-shadow-float` | `shadow-float` | `0 2px 8px rgba(0,0,0,.08)` | Pills y elementos flotantes |
| `--sac-shadow-card` | `shadow-card` | `0 1px 2px rgba(13,17,23,.04), 0 8px 24px rgba(30,60,120,.08)` | Card elevada |
| `--sac-shadow-panel` | `shadow-panel` | `0 24px 80px rgba(3,19,48,.18)` | Shell de la app, popovers |

**Regla:** ninguna sombra usa negro puro salvo `--sac-shadow-float`. Las
elevaciones usan tinte azul (`rgba(30,60,120,…)`).

---

## 3. Radios

Todo sale de un solo knob: `--radius: 1rem` (16px). La escala se deriva en
`@theme inline`.

| Token | Utilidad | Valor | Uso de referencia |
|---|---|---|---|
| `--radius-tag` | `rounded-tag` | 12px | `.tag` (tag blando) |
| `--radius-sm` | `rounded-sm` | 12px | control pequeño |
| `--radius-md` | `rounded-md` | 14px | control mediano |
| `--radius-lg` | `rounded-lg` | 16px | card genérica |
| `--radius-xl` | `rounded-xl` | 20px | `.stat` (stat card) |
| `--radius-chip` | `rounded-chip` | 20px | `.chip` (chip) |
| `--radius-pill` | `rounded-pill` | 22px | `.go` (botón), `.nav button` |
| `--radius-sheet` | `rounded-sheet` | 26px | `.panel`, `.sheet` |
| `--radius-logo` | `rounded-logo` | 8px | `.logo` |
| — | `rounded-full` | 50% | `.round` (botón circular) |

Alturas táctiles: **44px mínimo** en botones (`h-11`) e inputs (`h-11`).
Los botones `size="sm"` miden 36px (altura de `.chip`).

---

## 4. Jerarquía tipográfica

Familia: **Outfit** → **Inter** → `system-ui` → `sans-serif`.
El import de Google Fonts usa `display=swap`; si el equipo queda sin red, la
pila de fallback cubre el hueco tipográfico sin romper el layout.

| Token | Utilidad | Valor | Uso |
|---|---|---|---|
| `--text-display` | `text-display` | 30px / 500 / lh 1.1 / -0.02em | h1 de pantalla |
| `--text-title` | `text-title` | 18px / 500 | Heading de panel |
| `--text-stat` | `text-stat` | 28px / 400 | Valor de stat (con `tabular-nums`) |
| `--text-unit` | `text-unit` | 16px / 400 | Unidad pegada al valor |
| `--text-label` | `text-label` | 11px / 500 | Label sobre valor, con `text-muted-foreground` |
| — | `text-sm` / `text-xs` | 14px / 12px | Body y meta |

`--font-mono` pasa a una pila de monoespaciada de sistema (antes apuntaba a
`Geist Mono`, que no estaba cargada).

---

## 5. Patrones de superficie

Cuatro superficies, en este orden de elevación:

1. **`bg-background`** — lienzo de la app (`#eef2f6` / navy).
2. **`bg-surface-flat`** — panel secundario (`#e6ebf1`): listas, tablas secundarias.
3. **`bg-surface-sunken`** — panel azul (`#d6e3f8`): el contenedor de stats del
   Dashboard (equivalente a `.panel` de la referencia).
4. **`bg-surface-raised`** — card / item / stat card (`#ffffff`): lo que flota
   por encima de un panel.

Regla de composición: **un panel plano o azul con items elevados adentro**.
Nunca una card blanca directamente sobre el fondo de la app.

### Patrones del Dashboard (traducción de la referencia)

| Referencia | Dashboard SAC |
|---|---|
| `.panel` (azul) + `.stat` (blanco) | `<section className="rounded-sheet bg-surface-sunken p-4">` + celdas `bg-surface-raised rounded-xl shadow-card` |
| `.panel.plain` (plano) | `bg-surface-flat` |
| `.item` (blanco, radio 18) | `rounded-xl bg-surface-raised px-3.5 py-2.5` |
| `.stat small` + `.ico` | `text-label text-muted-foreground` + chip `size-[22px] rounded-full bg-surface-flat` con ícono `text-brand` |
| `.stat b` + `span` (unidad) | `text-stat` + `text-unit text-muted-foreground` |
| `.nav button` (pill) | `rounded-pill bg-surface-raised shadow-card` + ícono en chip circular |
| `.tag` | `Badge variant="tag"` / `bg-tag text-tag-foreground` |

---

## 6. Estados

| Estado | Tratamiento |
|---|---|
| Loading | `Skeleton` (`bg-accent`, `animate-pulse`) con la misma silueta del contenido final |
| Empty | Item elevado con `text-muted-foreground` + acción cuando aplica |
| Error | `border-destructive/25 bg-destructive/10` + `text-destructive`, con `role="alert"` |
| Hover | `bg-surface-flat` en superficies; `hover:shadow-soft` en cards |
| Focus | `focus-visible:ring-2 focus-visible:ring-ring/60` (solo anillo, sin desplazamiento) |
| Disabled | `opacity-50` + `pointer-events-none` |
| Activo | `bg-primary text-primary-foreground` (chip/ícono) o `bg-ink text-background` (CTA fuerte) |

Movimiento: `280ms` con `cubic-bezier(0.22,1,0.36,1)` (definido en
`--default-transition-duration` / `--default-transition-timing-function`).
Se respeta `prefers-reduced-motion`.

### Regla de contraste del texto muted

`--muted-foreground` (`#6b7686`) alcanza **4.67:1 sobre superficie elevada
blanca** (cumple AA) pero baja a **3.86:1 sobre panel plano** y **3.56:1 sobre
panel azul**. Por eso:

| Dónde | Token a usar |
|---|---|
| Dentro de una card blanca (`.stat`, `.item`, filas elevadas) | `text-muted-foreground` ✓ |
| Eyebrow / label sobre panel tintado o sobre el fondo de la app | `text-foreground` ✓ |
| Texto de estado (emergente, ámbar, verde) | `text-*-600 dark:text-*-200` |

En modo oscuro el muted (`#93a6c1`) pasa 6.4:1 sobre navy, así que ahí sí se
puede usar `text-muted-foreground` en cualquier superficie.

---

## 7. Cómo agregar un token nuevo

1. **Primitiva** — si el valor es crudo, agregala en `--sac-*` dentro de
   `:root` **y** en `.dark` (si tiene equivalente oscuro).
2. **Semántica** — definí el alias con propósito en el bloque `:root`
   semántico; solo redefiní en `.dark` si necesitás otro valor.
3. **Tailwind** — exponelo en `@theme inline` con el namespace correcto:
   - color → `--color-*` (genera `bg-*`, `text-*`, `border-*`, `ring-*`)
   - radio → `--radius-*` (`rounded-*`)
   - sombra → `--shadow-*` (`shadow-*`)
   - tamaño de texto → `--text-*` (+ `--text-*-–line-height`)
   - imagen de fondo → `--background-image-*` (`bg-*`)
4. **Documentación** — agregá la fila en la tabla de §2 y, si es una
   superficie nueva, en §5.
5. **Consumo** — usá la utilidad (`bg-nuevo`), nunca el hex.

Ejemplo real de este trabajo:

```css
/* 1. primitiva */
--sac-surface-panel: #d6e3f8;

/* 2. semántica */
--surface-sunken: var(--sac-surface-panel);

/* 3. Tailwind */
@theme inline { --color-surface-sunken: var(--surface-sunken); }
```

```tsx
<section className="rounded-sheet bg-surface-sunken p-4" />
```

Si además lo necesitás en JS, agregá el alias a `cssVars` en
`lib/design-tokens.ts`.

---

## 8. Estado de aplicación

| Área | Estado |
|---|---|
| `app/globals.css` (tokens, tipografía, motion) | ✅ aplicado |
| `components/ui/card.tsx` | ✅ aplicado (radio 20px, `shadow-card`, borde `border`) |
| `components/ui/button.tsx` | ✅ aplicado (44px, `rounded-pill`, variante `ink`) |
| `components/ui/badge.tsx` | ✅ aplicado (variantes `tag` / `brand`, radio 12px) |
| `components/ui/input.tsx` | ✅ aplicado (44px, radio 20px, foco `ring`) |
| `components/dashboard/*` + `app/(dashboard)/page.tsx` | ✅ aplicado |
| `components/layout/*` (shell) + `components/auth/*` + `components/dev/*` | ✅ aplicado |
| `components/gate/*` | ⏳ pendiente — sigue con `bg-white/[0.03]` hardcodeado |
| `components/desk/*` | ⏳ pendiente — idem |
| `components/assets/*`, `components/search/*`, `components/contributors/*`, `components/forms/*`, `components/fiscals/*`, `components/visits/*` | ⏳ pendiente — idem |

### Qué implica "pendiente"

Esas pantallas siguen usando utilidades ad-hoc (`bg-white/[0.03]`,
`border-white/8`, `bg-white/[0.06]`). En **modo oscuro** (el default) se ven
correctas: blanco al 3% sobre navy equivale a una elevación sutil. En **modo
claro** quedan planas, porque blanco al 3% sobre `#eef2f6` no se distingue del
fondo. El fix es mecánico: `bg-white/[0.03]` → `bg-surface-raised`,
`border-white/8` → `border-border/70`, `bg-white/[0.06]` → `bg-surface-flat`.

### Checklist al tocar una pantalla pendiente

- [ ] Reemplazar superficies hardcodeadas por tokens (`bg-surface-*`, `border-border`).
- [ ] Radios: usar `rounded-xl` / `rounded-sheet` / `rounded-pill` según la escala.
- [ ] Texto de estado: siempre con par `text-*-600 dark:text-*-200`.
- [ ] Botones: `default` ya mide 44px; no forzar alturas menores.
- [ ] Verificar foco visible en todas las acciones.
