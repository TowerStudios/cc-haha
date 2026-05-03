import { api } from './client'
import type { PermissionMode, UserSettings, CompressionConfig, CompressionStats } from '../types/settings'

export type CliLauncherStatus = {
  supported: boolean
  command: string
  installed: boolean
  launcherPath: string
  binDir: string
  pathConfigured: boolean
  pathInCurrentShell: boolean
  availableInNewTerminals: boolean
  needsTerminalRestart: boolean
  configTarget: string | null
  lastError: string | null
}

export const settingsApi = {
  getUser() {
    return api.get<UserSettings>('/api/settings/user')
  },

  updateUser(settings: Partial<UserSettings>) {
    return api.put<{ ok: true }>('/api/settings/user', settings)
  },

  getPermissionMode() {
    return api.get<{ mode: PermissionMode }>('/api/permissions/mode')
  },

  setPermissionMode(mode: PermissionMode) {
    return api.put<{ ok: true; mode: PermissionMode }>('/api/permissions/mode', { mode })
  },

  getCliLauncherStatus() {
    return api.get<CliLauncherStatus>('/api/settings/cli-launcher')
  },

  getCompressionConfig() {
    return api.get<CompressionConfig>('/api/compression/config')
  },

  updateCompressionConfig(config: Partial<CompressionConfig>) {
    return api.put<{ ok: true }>('/api/compression/config', config)
  },

  getCompressionStats() {
    return api.get<CompressionStats>('/api/compression/stats')
  },
}
