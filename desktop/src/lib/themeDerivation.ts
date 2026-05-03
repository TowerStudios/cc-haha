/**
 * Derives the full set of CSS custom properties from 6 HSL primary values,
 * inspired by the Minimal Theme approach (base/accent HSL drives all UI colors).
 */

export type HSLValues = {
  baseH: number; baseS: number; baseL: number
  accentH: number; accentS: number; accentL: number
}

export type DerivedCSSVars = Record<string, string>

/**
 * Given 6 HSL values, compute all CSS custom property values
 * for surface, text, accent, and border colors.
 *
 * Light/dark is determined by baseL: > 50 = light scheme, < 50 = dark scheme.
 */
export function deriveThemeCSSVars(hsl: HSLValues): DerivedCSSVars {
  const { baseH, baseS, baseL, accentH, accentS, accentL } = hsl
  const dark = baseL <= 50

  const hslStr = (h: number, s: number, l: number) =>
    `hsl(${h}, ${clamp(s, 0, 100)}%, ${clamp(l, 0, 100)}%)`

  const clamp = (n: number, min: number, max: number) =>
    Math.min(max, Math.max(min, n))

  // ── Surface layers: step down (light) or up (dark) from baseL ──
  // Increased step sizes for better visual separation
  const dir = dark ? 1 : -1
  const bgSurface  = hslStr(baseH, baseS, baseL)
  const bgLow     = hslStr(baseH, baseS, clamp(baseL + dir * 7, 1, 99))   // was 3 — increased for more contrast
  const bgHigh    = hslStr(baseH, baseS, clamp(baseL + dir * 12, 1, 99))  // was 7
  const bgHighest = hslStr(baseH, baseS, clamp(baseL + dir * 18, 1, 99)) // was 12

  // ── Text: flip around the lightness axis ──
  const txDir = dark ? 1 : -1
  const tx1 = hslStr(baseH, clamp(baseS - 10, 0, 100), clamp(baseL + txDir * 70, 3, 97))
  const tx2 = hslStr(baseH, clamp(baseS - 20, 0, 100), clamp(baseL + txDir * 50, 5, 95))
  const tx3 = hslStr(baseH, clamp(baseS - 30, 0, 100), clamp(baseL + txDir * 30, 8, 92))

  // ── Border: midway between surface and text ──
  const border = hslStr(baseH, clamp(baseS - 10, 0, 100), clamp(baseL + txDir * 25, 5, 90))

  // ── Accent: with light/dark variant ──
  const accentDir = dark ? 1 : -1
  const ax1 = hslStr(accentH, accentS, accentL)
  const ax2 = hslStr(accentH, accentS, clamp(accentL + accentDir * 12, 3, 97))
  const ax3 = hslStr(accentH, accentS, clamp(accentL + accentDir * 6, 4, 96))

  return {
    '--color-surface': bgSurface,
    '--color-chat-bg': bgSurface,
    '--color-background': bgSurface,
    '--color-surface-container': bgHigh,
    '--color-surface-container-low': bgLow,
    '--color-surface-container-high': bgHigh,
    '--color-surface-container-highest': bgHighest,
    '--color-surface-container-lowest': dark
      ? hslStr(baseH, baseS, clamp(baseL - 8, 0, 100))
      : hslStr(baseH, baseS, clamp(baseL + 8, 0, 100)),
    '--color-text-primary': tx1,
    '--color-text-secondary': tx2,
    '--color-text-tertiary': tx3,
    '--color-on-surface': tx1,
    '--color-on-surface-variant': tx2,
    '--color-primary': ax1,
    '--color-primary-container': ax2,
    '--color-primary-fixed': ax3,
    '--color-primary-fixed-dim': ax2,
    '--color-on-primary': dark
      ? hslStr(accentH, clamp(accentS - 30, 0, 100), clamp(accentL - 30, 3, 97))
      : hslStr(accentH, clamp(accentS - 30, 0, 100), clamp(accentL + 50, 3, 97)),
    '--color-outline': tx3,
    '--color-outline-variant': border,
    '--color-border': border,
    '--color-border-focus': ax1,
    '--color-surface-hover': hslStr(baseH, baseS, clamp(baseL + dir * 5, 0, 100)),
    '--color-surface-dim': bgLow,
    '--color-surface-sidebar': bgLow,
    '--color-sidebar-filter-bg': 'transparent',
    '--color-sidebar-filter-border': border,
    '--color-sidebar-search-bg': bgLow,
    '--color-sidebar-search-border': border,
    '--color-sidebar-item-hover': hslStr(baseH, baseS, clamp(baseL + dir * 5, 0, 100)),
    '--color-sidebar-item-active': hslStr(baseH, baseS, clamp(baseL + dir * 8, 0, 100)),
    '--color-sidebar-item-active-border': `hsla(${accentH}, ${accentS}%, ${accentL}%, 0.2)`,
    '--color-surface-selected': bgHigh,
    '--color-surface-user-msg': dark
      ? `hsla(${baseH}, ${baseS}%, ${clamp(baseL + 7, 0, 100)}%, 0.85)`
      : bgHigh,
    '--color-btn-primary-fg': dark
      ? hslStr(accentH, clamp(accentS - 30, 0, 100), clamp(accentL - 30, 3, 97))
      : hslStr(accentH, clamp(accentS - 30, 0, 100), clamp(accentL + 50, 3, 97)),
    '--gradient-btn-primary': `linear-gradient(135deg, ${ax1}, ${ax2})`,
    '--gradient-btn-primary-hover': `linear-gradient(135deg, ${ax2}, ${ax1})`,
    '--shadow-button-primary': `0 8px 24px hsla(${accentH}, ${accentS}%, ${accentL}%, 0.18)`,
    '--shadow-dropdown': dark
      ? `0 16px 40px hsla(0, 0%, 0%, 0.42)`
      : `0 4px 20px hsla(${baseH}, ${baseS}%, ${clamp(baseL - 80, 0, 100)}%, 0.06), 0 12px 40px hsla(${baseH}, ${baseS}%, ${clamp(baseL - 80, 0, 100)}%, 0.10)`,
  }
}

/**
 * Apply derived CSS variables from HSL values to a DOM element.
 */
export function applyHSLToElement(hsl: HSLValues, element: HTMLElement = document.documentElement) {
  const vars = deriveThemeCSSVars(hsl)
  for (const [key, value] of Object.entries(vars)) {
    element.style.setProperty(key, value)
  }
}

/**
 * Remove all theme-derived custom properties from a DOM element.
 */
export function clearThemeVars(element: HTMLElement = document.documentElement) {
  const keys = Object.keys(deriveThemeCSSVars({
    baseH: 0, baseS: 0, baseL: 95,
    accentH: 0, accentS: 0, accentL: 50,
  }))
  for (const key of keys) {
    element.style.removeProperty(key)
  }
}
