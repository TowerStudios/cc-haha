// Source: src/server/api/models.ts, src/server/api/settings.ts

export type PermissionMode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions' | 'dontAsk'

export type EffortLevel = 'low' | 'medium' | 'high' | 'max'
export type ThemeMode = 'light' | 'dark' | string

export type CustomTheme = {
  id: string
  name: string
  /** HSL base hue (0-360) — drives surface/background/text colors */
  baseH: number
  /** HSL base saturation (0-100) */
  baseS: number
  /** HSL base lightness (0-100) — ~95 for light, ~15 for dark */
  baseL: number
  /** HSL accent hue (0-360) — drives primary/accent colors */
  accentH: number
  /** HSL accent saturation (0-100) */
  accentS: number
  /** HSL accent lightness (0-100) */
  accentL: number
}
export type WebSearchMode = 'auto' | 'anthropic' | 'tavily' | 'brave' | 'disabled'

export type WebSearchSettings = {
  mode?: WebSearchMode
  tavilyApiKey?: string
  braveApiKey?: string
}

export type ModelInfo = {
  id: string
  name: string
  description: string
  context: string
}

export type UserSettings = {
  model?: string
  modelContext?: string
  effort?: EffortLevel
  alwaysThinkingEnabled?: boolean
  permissionMode?: PermissionMode
  theme?: ThemeMode
  skipWebFetchPreflight?: boolean
  webSearch?: WebSearchSettings
  compression?: CompressionConfig
  [key: string]: unknown
}

// ─── Context Compression Config ────────────────────────────────────────

export type CompressionStrategy = 'compresr' | 'external_provider' | 'simple' | 'trimming'

export type CompressionConfig = {
  enabled: boolean
  preemptive: {
    enabled: boolean
    triggerThreshold: number // percentage of context window (0-100)
  }
  toolOutput: {
    enabled: boolean
    strategy: CompressionStrategy
    minTokens: number
    targetRatio: number
  }
  toolDiscovery: {
    enabled: boolean
    strategy: 'relevance' | 'tool-search'
    tokenThreshold: number
  }
  costControl: {
    enabled: boolean
    sessionCap: number // USD per session (0 = unlimited)
    globalCap: number // USD across all sessions (0 = unlimited)
  }
}

export type CompressionStats = {
  totalRequests: number
  compressedRequests: number
  tokensSaved: number
  costSavedUsd: number
  originalCostUsd: number
  compressedCostUsd: number
  compressionRatio: number
}
