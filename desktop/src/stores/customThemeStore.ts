import { create } from 'zustand'
import type { CustomTheme } from '../types/settings'

const STORAGE_KEY = 'custom-themes-v3'
const MAX_THEMES = 6

const EVERFOREST_DARK: CustomTheme = {
  id: 'everforest-dark',
  name: 'Everforest Dark',
  baseH: 206,
  baseS: 13,
  baseL: 20,
  accentH: 83,
  accentS: 34,
  accentL: 63,
}

function hexToHSL(hex: string): { h: number; s: number; l: number } {
  let r = 0, g = 0, b = 0
  const hx = hex.replace('#', '')
  if (hx.length === 3) {
    r = parseInt(hx[0]! + hx[0], 16)
    g = parseInt(hx[1]! + hx[1], 16)
    b = parseInt(hx[2]! + hx[2], 16)
  } else if (hx.length >= 6) {
    r = parseInt(hx.substring(0, 2), 16)
    g = parseInt(hx.substring(2, 4), 16)
    b = parseInt(hx.substring(4, 6), 16)
  }
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0, l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) }
}

function migrateOldTheme(t: any): CustomTheme {
  // Already new format
  if (t.baseH !== undefined) return t as CustomTheme
  // Old hex format — convert
  const surfaceHSL = t.colorSurface ? hexToHSL(t.colorSurface) : { h: 30, s: 15, l: 95 }
  const primaryHSL = t.colorPrimary ? hexToHSL(t.colorPrimary) : { h: 18, s: 50, l: 37 }
  return {
    id: t.id,
    name: t.name,
    baseH: surfaceHSL.h,
    baseS: surfaceHSL.s,
    baseL: surfaceHSL.l,
    accentH: primaryHSL.h,
    accentS: primaryHSL.s,
    accentL: primaryHSL.l,
  }
}

function loadThemes(): CustomTheme[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      // Try migrating from v2
      const oldRaw = localStorage.getItem('custom-themes-v2')
      if (oldRaw) {
        const parsed = JSON.parse(oldRaw) as unknown[]
        const migrated = parsed.map(migrateOldTheme)
        saveThemes(migrated)
        localStorage.removeItem('custom-themes-v2')
        return migrated
      }
      saveThemes([EVERFOREST_DARK])
      return [EVERFOREST_DARK]
    }
    const parsed = JSON.parse(raw) as unknown[]
    return parsed.map(migrateOldTheme)
  } catch {
    return [EVERFOREST_DARK]
  }
}

function saveThemes(themes: CustomTheme[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(themes))
}

type CustomThemeStoreState = {
  themes: CustomTheme[]
  activeCustomThemeId: string | null
  addTheme: (theme: CustomTheme) => boolean
  removeTheme: (id: string) => void
  setActiveCustomTheme: (id: string | null) => void
  canAddTheme: () => boolean
}

export const useCustomThemeStore = create<CustomThemeStoreState>((set, get) => ({
  themes: loadThemes(),
  activeCustomThemeId: null,

  canAddTheme: () => {
    const { themes } = get()
    return themes.length < MAX_THEMES
  },

  addTheme: (theme) => {
    const { themes, canAddTheme } = get()
    if (!canAddTheme()) return false
    const exists = themes.find((t) => t.id === theme.id)
    if (exists) {
      set({
        themes: themes.map((t) => (t.id === theme.id ? theme : t)),
        activeCustomThemeId: theme.id,
      })
    } else {
      set({ themes: [...themes, theme], activeCustomThemeId: theme.id })
    }
    saveThemes(get().themes)
    return true
  },

  removeTheme: (id) => {
    const { themes, activeCustomThemeId } = get()
    const filtered = themes.filter((t) => t.id !== id)
    set({
      themes: filtered,
      activeCustomThemeId: activeCustomThemeId === id ? null : activeCustomThemeId,
    })
    saveThemes(filtered)
  },

  setActiveCustomTheme: (id) => {
    set({ activeCustomThemeId: id })
  },
}))
