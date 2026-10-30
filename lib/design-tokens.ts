/**
 * SAC design tokens — consumibles desde TypeScript.
 *
 * Espejo de `app/globals.css` (capa 1: primitivas). Sirve para los casos donde
 * hace falta el valor en JS (Recharts, canvas, gradients, exportes) en vez de
 * una utilidad CSS.
 *
 * Regla del proyecto: el CSS es la fuente de verdad. Si cambiás un valor acá,
 * actualizá también `--sac-*` en `app/globals.css`.
 */

/* ------------------------------------------------------------------ */
/* Color — primitivas de la referencia (SeguroMapaMock)                 */
/* ------------------------------------------------------------------ */
export const palette = {
  /** Texto fuerte, logo y botón primario (referencia: `.logo`, `.go`). */
  ink: '#0d1117',
  /** Navy de marca — base del modo oscuro (referencia: `.sm` stage). */
  navy: '#031330',
  /** Acento azul — chip seleccionado, pin activo (referencia: `.chip.on`). */
  brand: '#5b93e8',
  /** Texto sobre tag azul (referencia: `.tag`). */
  brandStrong: '#2f5fb3',
  /** Fondo de tag / chips suaves (referencia: `.tag`). */
  brandSoft: '#e3ecfb',
  /** Superficie clara de pantalla (referencia: `.phone`). */
  surface: '#eef2f6',
  /** Panel azul (referencia: `.panel`). */
  surfacePanel: '#d6e3f8',
  /** Panel secundario plano (referencia: `.panel.plain`). */
  surfaceFlat: '#e6ebf1',
  /** Superficie elevada — cards e items (referencia: `.stat`, `.item`). */
  surfaceRaised: '#ffffff',
  /** Texto secundario (referencia: `.stat small`, `.loc`). */
  muted: '#6b7686',
  /** Unidad de una stat (referencia: `.stat b span`). */
  mutedStrong: '#7b8594',
  /** Línea de borde azulada. */
  border: '#d9e2ec',
  /** Estado destructivo. */
  danger: '#cf3d3d',
  /** Estado positivo. */
  success: '#2f7d5b',
} as const

/** Paleta categórica para gráficos (derivada de la familia azul). */
export const chartPalette = {
  light: ['#2f5fb3', '#5b93e8', '#8fb6f2', '#7d8aa5', '#b3c9ea'],
  dark: ['#8fb6f2', '#5b93e8', '#2f5fb3', '#a9c8f6', '#7d8aa5'],
} as const

/* ------------------------------------------------------------------ */
/* Radio — escala derivada de `--radius` (16px)                         */
/* ------------------------------------------------------------------ */
export const radius = {
  /** 12px — tag blando (referencia: `.tag`). */
  tag: 12,
  /** 12px — control pequeño. */
  sm: 12,
  /** 14px — control mediano. */
  md: 14,
  /** 16px — card genérica. */
  lg: 16,
  /** 20px — stat card (referencia: `.stat`). */
  chip: 20,
  /** 20px — item de lista (referencia: `.item`). */
  xl: 20,
  /** 22px — botón y nav pill (referencia: `.go`, `.nav button`). */
  pill: 22,
  /** 26px — panel y sheet (referencia: `.panel`, `.sheet`). */
  sheet: 26,
  /** 8px — marca del logo (referencia: `.logo`). */
  logo: 8,
} as const

/* ------------------------------------------------------------------ */
/* Tipografía                                                          */
/* ------------------------------------------------------------------ */
export const typography = {
  /** h1 de la referencia: 30px / 500 / 1.1 / -0.02em. */
  display: { size: 30, weight: 500, lineHeight: 1.1, letterSpacing: '-0.02em' },
  /** Heading de panel: 18px / 500. */
  title: { size: 18, weight: 500, lineHeight: 1.3, letterSpacing: '-0.01em' },
  /** Valor de stat: 28px / 400. */
  stat: { size: 28, weight: 400, lineHeight: 1.1, letterSpacing: '-0.02em' },
  /** Label de stat: 11px / 500. */
  label: { size: 11, weight: 500, lineHeight: 1.2, letterSpacing: '0' },
  /** Unidad de stat: 16px / 400. */
  unit: { size: 16, weight: 400, lineHeight: 1.2, letterSpacing: '0' },
} as const

/* ------------------------------------------------------------------ */
/* Elevación — sombras con tinte azul, nunca negro puro                */
/* ------------------------------------------------------------------ */
export const elevation = {
  /** 0 4px 10px rgba(30,60,120,.25) — pin / énfasis flotante. */
  soft: '0 4px 10px rgba(30,60,120,.25)',
  /** 0 2px 8px rgba(0,0,0,.08) — nav pill / elemento flotante. */
  float: '0 2px 8px rgba(0,0,0,.08)',
  /** Card elevada — sombra suave con tinte azul. */
  card: '0 1px 2px rgba(13,17,23,.04), 0 8px 24px rgba(30,60,120,.08)',
} as const

/* ------------------------------------------------------------------ */
/* Superficies semánticas (exposición a CSS)                           */
/* ------------------------------------------------------------------ */

/** Variables CSS de la capa semántica (`:root` / `.dark` en globals.css). */
export const cssVars = {
  background: '--background',
  foreground: '--foreground',
  primary: '--primary',
  primaryForeground: '--primary-foreground',
  muted: '--muted',
  mutedForeground: '--muted-foreground',
  border: '--border',
  card: '--card',
  sunken: '--surface-sunken',
  raised: '--surface-raised',
  flat: '--surface-flat',
  brand: '--brand',
  brandStrong: '--brand-strong',
  ink: '--ink',
  tag: '--tag',
  tagForeground: '--tag-foreground',
  navy: '--navy',
  glass: '--glass',
  shadowSoft: '--sac-shadow-soft',
  shadowFloat: '--sac-shadow-float',
  shadowCard: '--sac-shadow-card',
} as const

export type SacCssVar = (typeof cssVars)[keyof typeof cssVars]

/**
 * Lee el valor real de un token del tema activo (útil para Recharts/canvas).
 * Debe llamarse en el cliente, después del montaje.
 */
export function cssVar(name: SacCssVar, fallback = ''): string {
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/** Devuelve la paleta de gráfico que corresponde al tema activo. */
export function activeChartPalette(isDark: boolean): readonly string[] {
  return isDark ? chartPalette.dark : chartPalette.light
}
