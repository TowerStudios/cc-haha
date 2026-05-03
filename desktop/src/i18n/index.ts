import { useCallback } from 'react'
import { useSettingsStore } from '../stores/settingsStore'
import { en, type TranslationKey } from './locales/en'
import { zh } from './locales/zh'

export type Locale = 'en' | 'zh'

const translations: Record<Locale, Record<string, string>> = { en, zh }

/**
 * Returns a display name for the currently active AI agent.
 * Uses the current model name if available, falling back to "AI" / "助手".
 */
export function getAgentDisplayName(locale: Locale): string {
  const state = useSettingsStore.getState()
  if (state.currentModel?.name) {
    return state.currentModel.name
  }
  const providerName = state.activeProviderName
  if (providerName) return providerName
  return locale === 'zh' ? '助手' : 'AI'
}

/**
 * Translate a key with optional interpolation params.
 * Falls back to the key itself if no translation is found.
 * Automatically injects {agentName} from the current model/provider if not provided.
 *
 * @example
 * translate('en', 'settings.providers.connected', { latency: '42' })
 * // => "Connected (42ms)"
 */
export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  let text = translations[locale]?.[key] ?? translations.en[key] ?? key
  const mergedParams = { agentName: getAgentDisplayName(locale), ...params }
  for (const [k, v] of Object.entries(mergedParams)) {
    text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
  }
  return text
}

/**
 * React hook that returns a `t()` function bound to the current locale.
 * Re-renders when the locale changes.
 *
 * @example
 * const t = useTranslation()
 * t('sidebar.newSession')  // => "New session" or "新建会话"
 */
export function useTranslation() {
  const locale = useSettingsStore((s) => s.locale)
  return useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(locale, key, params),
    [locale],
  )
}

/**
 * Get a translation outside of React (e.g. in stores).
 * Reads the current locale from the Zustand store directly.
 */
export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const locale = useSettingsStore.getState().locale
  return translate(locale, key, params)
}

export type { TranslationKey }
