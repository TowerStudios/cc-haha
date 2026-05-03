import { useEffect, useRef, useState } from 'react'
import { sessionsApi, type SessionContextSnapshot, type SessionInspectionResponse, type SessionUsageSnapshot } from '../../api/sessions'
import { useTranslation } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import type { SlashCommandOption } from './composerUtils'
import {
  inspector,
  formatNumber,
  formatDuration,
  formatPercent,
  MetricCard,
  InspectorNotice,
  KeyValueRows,
  LoadingState,
  EmptyState,
  ErrorState,
  InspectorSectionTitle,
  type LocalSlashCommandName,
  type SessionInspectorTab,
} from './inspectorUtils'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object')
}

function isSessionInspectionResponse(value: unknown): value is SessionInspectionResponse {
  if (!isRecord(value)) return false
  if (typeof value.active !== 'boolean') return false
  if (!isRecord(value.status)) return false
  return (
    typeof value.status.sessionId === 'string' &&
    typeof value.status.workDir === 'string' &&
    typeof value.status.permissionMode === 'string'
  )
}

function assertSessionInspectionResponse(value: unknown, t: (key: TranslationKey, params?: Record<string, string | number>) => string): SessionInspectionResponse {
  if (isSessionInspectionResponse(value)) return value
  throw new Error(t('slash.inspector.error.unavailable'))
}

type ContextCategory = SessionContextSnapshot['categories'][number]

function isCapacityCategory(category: ContextCategory) {
  const name = category.name.toLowerCase()
  return category.isDeferred || name.includes('free') || name.includes('autocompact')
}

function ContextStackedBar({ categories, rawMaxTokens }: { categories: ContextCategory[]; rawMaxTokens: number }) {
  const activeCategories = categories.filter((category) => !isCapacityCategory(category) && category.tokens > 0)
  if (activeCategories.length === 0) return null

  return (
    <div className="overflow-hidden rounded-full" style={{ backgroundColor: inspector.panel }}>
      <div className="flex h-2.5 w-full">
        {activeCategories.map((category) => (
          <div
            key={category.name}
            title={`${category.name}: ${formatNumber(category.tokens)} tokens`}
            style={{
              width: `${Math.max(0.5, (category.tokens / rawMaxTokens) * 100)}%`,
              backgroundColor: category.color,
            }}
          />
        ))}
      </div>
    </div>
  )
}

function CategoryBreakdown({ categories, rawMaxTokens, t }: { categories: ContextCategory[]; rawMaxTokens: number; t: (key: TranslationKey, params?: Record<string, string | number>) => string }) {
  const visibleCategories = categories.filter((category) => category.tokens > 0)
  if (visibleCategories.length === 0) {
    return <EmptyState title={t('slash.inspector.context.noCategoriesTitle')} body={t('slash.inspector.context.noCategoriesBody')} />
  }

  return (
    <div className="rounded-md border px-5 py-5 font-mono" style={{ borderColor: inspector.line, backgroundColor: inspector.panel }}>
      <InspectorSectionTitle>{t('slash.inspector.context.categoryTitle')}</InspectorSectionTitle>
      <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
        {visibleCategories.map((category) => {
          const percent = rawMaxTokens > 0 ? (category.tokens / rawMaxTokens) * 100 : 0
          const muted = isCapacityCategory(category)
          return (
            <div key={category.name} className="min-w-0">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 truncate text-[14px] font-semibold" style={{ color: muted ? inspector.muted : inspector.ink }}>
                    {category.name}
                  </span>
                </div>
                <div className="shrink-0 text-right leading-tight">
                  <div className="text-sm" style={{ color: inspector.ink }}>{formatNumber(category.tokens)}</div>
                  <div className="mt-0.5 text-[12px]" style={{ color: inspector.muted }}>{formatPercent(percent)}</div>
                </div>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full" style={{ backgroundColor: inspector.panel }}>
                <div
                  className={muted ? 'h-full rounded-full opacity-65' : 'h-full rounded-full'}
                  style={{
                    width: `${Math.min(100, Math.max(0.5, percent))}%`,
                    backgroundColor: muted ? inspector.muted : inspector.rust,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ContextStatPill({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 font-mono">
      <div className="truncate text-[12px] font-semibold uppercase tracking-[0.22em]" style={{ color: inspector.muted }}>{label}</div>
      <div className="mt-2 truncate text-[16px] font-semibold" style={{ color: inspector.ink }}>{value}</div>
      {detail && <div className="mt-1 truncate text-[13px]" style={{ color: inspector.muted }}>{detail}</div>}
    </div>
  )
}

function ContextOverview({ context, categories, t }: { context: SessionContextSnapshot; categories: ContextCategory[]; t: (key: TranslationKey, params?: Record<string, string | number>) => string }) {
  const usedPercent = Math.min(100, Math.max(0, context.percentage))
  const freeTokens = Math.max(0, context.rawMaxTokens - context.totalTokens)
  const freePercent = context.rawMaxTokens > 0 ? (freeTokens / context.rawMaxTokens) * 100 : 0
  return (
    <div className="rounded-md border px-5 py-6" style={{ borderColor: inspector.line, backgroundColor: inspector.panel }}>
      <div className="mb-8 flex items-start justify-between gap-4">
        <InspectorSectionTitle>{t('slash.inspector.context.windowUsage')}</InspectorSectionTitle>
        <span className="rounded-sm border px-2 py-1 font-mono text-xs" style={{ borderColor: inspector.line, backgroundColor: inspector.panel, color: inspector.muted }}>{context.model}</span>
      </div>
      <div className="font-mono text-[24px] font-semibold" style={{ color: inspector.ink }}>
        {formatNumber(context.totalTokens)}
        <span className="mx-1.5" style={{ color: inspector.ink }}>/</span>
        <span>{formatNumber(context.rawMaxTokens)}</span>
        <span className="ml-3 align-middle text-sm font-normal" style={{ color: inspector.rust }}>[{formatPercent(usedPercent)} {t('slash.inspector.context.used')}]</span>
      </div>
      <div className="mt-7">
        <ContextStackedBar categories={categories} rawMaxTokens={context.rawMaxTokens} />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-md border px-4 py-3" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
          <ContextStatPill label={t('slash.inspector.context.free')} value={formatNumber(freeTokens)} detail={formatPercent(freePercent)} />
        </div>
        <div className="rounded-md border px-4 py-3" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
          <ContextStatPill label={t('slash.inspector.context.messages')} value={formatNumber(context.messageBreakdown?.assistantMessageTokens ?? 0)} detail={t('slash.inspector.context.assistant')} />
        </div>
        <div className="rounded-md border px-4 py-3" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
          <ContextStatPill label={t('slash.inspector.context.toolResults')} value={formatNumber(context.messageBreakdown?.toolResultTokens ?? 0)} />
        </div>
        <div className="rounded-md border px-4 py-3" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
          <ContextStatPill label={t('slash.inspector.context.context')} value={formatPercent(usedPercent)} />
        </div>
      </div>
    </div>
  )
}

function ContextTab({
  context,
  error,
  loading,
  t,
}: {
  context?: SessionContextSnapshot
  error?: string
  loading?: boolean
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}) {
  if (error && !context) return <ErrorState message={error} />
  if (loading && !context) return <LoadingState label={t('slash.inspector.context.loading')} />
  if (!context) {
    return <EmptyState title={t('slash.inspector.context.emptyTitle')} body={t('slash.inspector.context.emptyBody')} />
  }

  const categories = Array.isArray(context.categories) ? context.categories : []
  return (
    <div className="space-y-6">
      <ContextOverview context={context} categories={categories} t={t} />
      <CategoryBreakdown categories={categories} rawMaxTokens={context.rawMaxTokens} t={t} />
    </div>
  )
}

function statusDisplayLabel(status: string, t: (key: TranslationKey, params?: Record<string, string | number>) => string) {
  const normalized = status.toLowerCase()
  if (normalized === 'connected') return t('slash.inspector.status.connected')
  if (normalized === 'failed') return t('slash.inspector.status.failed')
  return status
}

function InspectorStatusBadge({ status, t }: { status: string; t: (key: TranslationKey, params?: Record<string, string | number>) => string }) {
  const normalized = status.toLowerCase()
  const isConnected = normalized === 'connected'
  const isFailed = normalized === 'failed'
  const badgeStyle = isConnected
    ? { backgroundColor: inspector.greenBg, color: inspector.green }
    : isFailed
      ? { backgroundColor: inspector.redBg, color: inspector.red }
      : { backgroundColor: 'var(--color-surface-container-high)', color: 'var(--color-text-tertiary)' }
  const dotClass = isConnected ? 'bg-[var(--color-success)]' : isFailed ? 'bg-[var(--color-error)]' : 'bg-[var(--color-text-tertiary)]'

  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]" style={badgeStyle}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {statusDisplayLabel(status, t)}
    </span>
  )
}

function McpServerIcon({ status }: { status: string }) {
  const isFailed = status === 'failed'
  const icon = isFailed ? 'power_off' : 'dns'
  return (
    <span className="material-symbols-outlined text-[20px]" style={{ color: isFailed ? inspector.red : inspector.green }}>
      {icon}
    </span>
  )
}

function UsageTab({
  usage,
  context,
  error,
  t,
}: {
  usage?: SessionUsageSnapshot
  context?: SessionContextSnapshot
  error?: string
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}) {
  if (error && !usage) return <ErrorState message={error} />
  if (!usage) {
    return <EmptyState title={t('slash.inspector.usage.emptyTitle')} body={t('slash.inspector.usage.emptyBody')} />
  }

  const usageHasTokens = (
    usage.totalInputTokens +
    usage.totalOutputTokens +
    usage.totalCacheReadInputTokens +
    usage.totalCacheCreationInputTokens
  ) > 0
  const apiUsage = context?.apiUsage
  const useContextUsageFallback = !usageHasTokens && !!apiUsage
  const totalInputTokens = useContextUsageFallback ? apiUsage.input_tokens : usage.totalInputTokens
  const totalOutputTokens = useContextUsageFallback ? apiUsage.output_tokens : usage.totalOutputTokens
  const totalCacheReadInputTokens = useContextUsageFallback ? apiUsage.cache_read_input_tokens : usage.totalCacheReadInputTokens
  const totalCacheCreationInputTokens = useContextUsageFallback ? apiUsage.cache_creation_input_tokens : usage.totalCacheCreationInputTokens
  const models = Array.isArray(usage.models) && usage.models.length > 0
    ? usage.models
    : useContextUsageFallback
      ? [{
          model: context?.model ?? 'current-model',
          displayName: context?.model ?? t('slash.inspector.status.activeModel'),
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          cacheReadInputTokens: totalCacheReadInputTokens,
          cacheCreationInputTokens: totalCacheCreationInputTokens,
          webSearchRequests: 0,
          costUSD: 0,
          costDisplay: 'n/a',
          contextWindow: context?.rawMaxTokens ?? 0,
          maxOutputTokens: 0,
        }]
      : []
  const sourceLabel = useContextUsageFallback
    ? t('slash.inspector.usage.source.contextSnapshot')
    : usage.source === 'transcript'
      ? t('slash.inspector.usage.source.transcript')
      : t('slash.inspector.usage.source.currentProcess')

  return (
    <div className="space-y-7">
      {useContextUsageFallback && (
        <InspectorNotice>
          {t('slash.inspector.usage.contextSnapshotNotice')}
        </InspectorNotice>
      )}
      {usage.source === 'transcript' && (
        <div className="rounded-md border px-4 py-3 text-sm" style={{ borderColor: inspector.line, backgroundColor: inspector.bg, color: inspector.muted }}>
          {t('slash.inspector.usage.transcriptNotice')}
        </div>
      )}
      {usage.hasUnknownModelCost && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
          {t('slash.inspector.usage.unknownCost')}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label={t('slash.inspector.usage.totalCost')} value={useContextUsageFallback ? 'n/a' : usage.costDisplay} />
        <MetricCard label={t('slash.inspector.usage.source')} value={sourceLabel} />
        <MetricCard label={t('slash.inspector.usage.apiDuration')} value={usage.source === 'transcript' || useContextUsageFallback ? '0ms' : formatDuration(usage.totalAPIDuration)} />
        <MetricCard label={usage.source === 'transcript' ? t('slash.inspector.usage.usageSpan') : t('slash.inspector.usage.wallDuration')} value={useContextUsageFallback ? '0ms' : formatDuration(usage.totalDuration)} />
        <MetricCard
          label={t('slash.inspector.usage.codeChanges')}
          value={`${formatNumber(usage.totalLinesAdded)}/${formatNumber(usage.totalLinesRemoved)}`}
        />
        <MetricCard label={t('slash.inspector.usage.input')} value={formatNumber(totalInputTokens)} />
        <MetricCard label={t('slash.inspector.usage.output')} value={formatNumber(totalOutputTokens)} />
        <MetricCard label={t('slash.inspector.usage.cacheReadWrite')} value={`${formatNumber(totalCacheReadInputTokens)} / ${formatNumber(totalCacheCreationInputTokens)}`} />
        <MetricCard label={t('slash.inspector.usage.webSearch')} value={formatNumber(usage.totalWebSearchRequests)} />
      </div>
      <section>
        <div className="mb-3 text-[22px] font-semibold" style={{ color: inspector.ink }}>{t('slash.inspector.usage.byModel')}</div>
        {models.length === 0 ? (
          <EmptyState title={t('slash.inspector.usage.noModelTitle')} body={t('slash.inspector.usage.noModelBody')} />
        ) : (
          <div className="overflow-hidden rounded-md border font-mono" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
            {models.map((model) => (
              <div key={model.model} className="border-t first:border-t-0" style={{ borderColor: inspector.line }}>
                <div className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-4 border-b px-4 py-3" style={{ borderColor: inspector.line }}>
                  <div className="min-w-0 truncate text-[13px] font-semibold" style={{ color: inspector.ink }}>{model.displayName || model.model}</div>
                  <div className="text-right text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: inspector.ink }}>{t('slash.inspector.usage.tokens')}</div>
                </div>
                <div className="grid grid-cols-[160px_minmax(0,1fr)_120px] items-center gap-4 border-b px-4 py-3 last:border-b-0" style={{ borderColor: inspector.line }}>
                  <div className="text-[12px] uppercase tracking-[0.18em]" style={{ color: inspector.ink }}>{t('slash.inspector.usage.input')}</div>
                  <div className="h-1 overflow-hidden rounded-full" style={{ backgroundColor: inspector.panel }}>
                    <div className="h-full rounded-full" style={{ backgroundColor: inspector.rust, width: '95%' }} />
                  </div>
                  <div className="text-right text-[13px]" style={{ color: inspector.ink }}>{formatNumber(model.inputTokens)}</div>
                </div>
                <div className="grid grid-cols-[160px_minmax(0,1fr)_120px] items-center gap-4 px-4 py-3">
                  <div className="text-[12px] uppercase tracking-[0.18em]" style={{ color: inspector.ink }}>{t('slash.inspector.usage.output')}</div>
                  <div className="h-1 overflow-hidden rounded-full" style={{ backgroundColor: inspector.panel }}>
                    <div className="h-full rounded-full" style={{ backgroundColor: inspector.rust, width: `${Math.max(4, Math.min(100, (model.outputTokens / Math.max(1, model.inputTokens)) * 100))}%` }} />
                  </div>
                  <div className="text-right text-[13px]" style={{ color: inspector.ink }}>{formatNumber(model.outputTokens)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function StatusTab({
  data,
  commands,
  t,
}: {
  data: SessionInspectionResponse
  commands?: SlashCommandOption[]
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}) {
  const mcpServers = Array.isArray(data.status.mcpServers) ? data.status.mcpServers : []
  const tools = Array.isArray(data.status.tools) ? data.status.tools : []
  const model = data.status.model ?? data.context?.model ?? data.usage?.models?.[0]?.displayName ?? data.usage?.models?.[0]?.model ?? t('slash.inspector.status.unknown')
  const slashCommandCount = (data.status.slashCommandCount ?? 0) > 0
    ? data.status.slashCommandCount
    : commands?.length ?? 0
  const connectedMcp = mcpServers.filter((server) => server.status === 'connected').length
  const failedMcp = mcpServers.filter((server) => server.status === 'failed').length
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label={t('slash.inspector.status.cliStatus')}
          value={(
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: data.active ? inspector.green : inspector.red }} />
              {data.active ? t('slash.inspector.status.running') : t('slash.inspector.status.notRunning')}
            </span>
          )}
        />
        <MetricCard label={t('slash.inspector.status.activeModel')} value={model} />
        <MetricCard
          label={t('slash.inspector.status.mcpConnections')}
          value={(
            <span>
              <span style={{ color: inspector.green }}>{formatNumber(connectedMcp)}</span>
              <span className="mx-5" style={{ color: inspector.ink }}>/</span>
              <span style={{ color: inspector.red }}>{formatNumber(failedMcp)}</span>
            </span>
          )}
          detail={(
            <span>
              <span style={{ color: inspector.green }}>{t('slash.inspector.status.connected')}</span>
              <span className="mx-5" style={{ color: inspector.ink }} />
              <span style={{ color: inspector.red }}>{t('slash.inspector.status.failed')}</span>
            </span>
          )}
        />
        <MetricCard label={t('slash.inspector.status.registeredTools')} value={`${formatNumber(tools.length)} / ${formatNumber(slashCommandCount)} ${t('slash.inspector.status.commands')}`} />
      </div>
      <section>
        <InspectorSectionTitle>{t('slash.inspector.status.sessionMetadata')}</InspectorSectionTitle>
        <KeyValueRows
          rows={[
            [t('slash.inspector.status.version'), data.status.version ?? t('slash.inspector.status.unknown')],
            [t('slash.inspector.status.sessionId'), <span className="font-mono text-[13px]">{data.status.sessionId}</span>],
            [t('slash.inspector.status.workingDirectory'), <span className="font-mono text-[13px]">{data.status.cwd ?? data.status.workDir}</span>],
            [t('slash.inspector.status.permissionMode'), <span className="rounded-sm px-1.5 py-1" style={{ backgroundColor: inspector.panel }}>{data.status.permissionMode}</span>],
            [t('slash.inspector.status.authToken'), data.status.apiKeySource ?? t('slash.inspector.status.unknown')],
            [t('slash.inspector.status.outputStyle'), data.status.outputStyle ?? t('slash.inspector.status.default')],
          ]}
        />
      </section>
      {mcpServers.length > 0 && (
        <section>
          <InspectorSectionTitle
            action={<button type="button" className="font-mono text-[12px] tracking-[0.18em]" style={{ color: inspector.rust }} onMouseEnter={(e) => e.currentTarget.style.color = inspector.ink} onMouseLeave={(e) => e.currentTarget.style.color = inspector.rust}>↻ {t('slash.inspector.status.refresh')}</button>}
          >
            {t('slash.inspector.status.mcpServers')}
          </InspectorSectionTitle>
          <div className="grid gap-3 lg:grid-cols-2">
            {mcpServers.map((server) => (
              <div
                key={`${server.name}:${server.status}`}
                className="flex min-h-[48px] items-center justify-between gap-4 rounded-md border px-4 py-3 font-mono"
                style={{
                  borderColor: server.status === 'failed' ? inspector.redBg : inspector.line,
                  backgroundColor: server.status === 'failed' ? inspector.redBg : inspector.panel,
                }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <McpServerIcon status={server.status} />
                  <span className="min-w-0 truncate text-[14px]" style={{ color: inspector.ink }}>{server.name}</span>
                </div>
                <InspectorStatusBadge status={server.status} t={t} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function SessionInspectorShell({
  selectedTab,
  tabs,
  onSelectTab,
  onClose,
  children,
  t,
}: {
  selectedTab: SessionInspectorTab
  tabs: Array<{ id: SessionInspectorTab; label: string }>
  onSelectTab: (tab: SessionInspectorTab) => void
  onClose: () => void
  children: React.ReactNode
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}) {
  return (
    <div
      className="absolute bottom-full left-0 right-0 z-50 mb-4 overflow-hidden rounded-[10px] border"
      style={{ backgroundColor: inspector.bg, borderColor: inspector.line, color: inspector.ink, boxShadow: `0 28px 80px color-mix(in srgb, ${inspector.ink} 22%, transparent)` }}
    >
      <div className="grid min-h-[64px] grid-cols-[1fr_auto_1fr] items-center border-b px-6" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
        <div className="font-mono text-[16px] font-semibold uppercase" style={{ color: inspector.rust }}>{t('slash.inspector.title')}</div>
        <div className="flex items-center gap-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="relative h-10 px-0 font-sans text-sm transition-colors"
              style={{ color: selectedTab === tab.id ? inspector.rust : inspector.muted }}
              onMouseEnter={(e) => { if (selectedTab !== tab.id) e.currentTarget.style.color = inspector.rust }}
              onMouseLeave={(e) => { if (selectedTab !== tab.id) e.currentTarget.style.color = inspector.muted }}
            >
              {tab.label}
              {selectedTab === tab.id && <span className="absolute bottom-1 left-0 right-0 h-[2px]" style={{ backgroundColor: inspector.rust }} />}
            </button>
          ))}
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('slash.inspector.close')}
            className="flex h-10 w-10 items-center justify-center transition-colors"
            style={{ color: inspector.rust }}
            onMouseEnter={(e) => e.currentTarget.style.color = inspector.ink}
            onMouseLeave={(e) => e.currentTarget.style.color = inspector.rust}
          >
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>
      </div>
      <div className="max-h-[min(540px,58vh)] overflow-y-auto px-6 py-6" style={{ backgroundColor: inspector.bg }}>{children}</div>
    </div>
  )
}

export function SessionInspectorPanel({
  command,
  sessionId,
  commands,
  onClose,
}: {
  command: LocalSlashCommandName
  sessionId?: string
  commands?: SlashCommandOption[]
  onClose: () => void
}) {
  const t = useTranslation()
  const [selectedTab, setSelectedTab] = useState<SessionInspectorTab>(() => {
    if (command === 'cost') return 'usage'
    if (command === 'context') return 'context'
    return 'status'
  })
  const [data, setData] = useState<SessionInspectionResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [contextLoading, setContextLoading] = useState(false)
  const [contextError, setContextError] = useState<string | null>(null)
  const contextRequestSessionRef = useRef<string | null>(null)

  useEffect(() => {
    if (command !== 'status' && command !== 'cost' && command !== 'context') return
    if (command === 'cost') setSelectedTab('usage')
    else if (command === 'context') setSelectedTab('context')
    else setSelectedTab('status')
  }, [command])

  useEffect(() => {
    if (!sessionId) {
      setError(t('slash.inspector.error.noActiveSession'))
      return
    }
    let cancelled = false
    setData(null)
    setError(null)
    setContextLoading(false)
    setContextError(null)
    contextRequestSessionRef.current = null
    sessionsApi.getInspection(sessionId, { includeContext: false })
      .then((response) => {
        if (!cancelled) setData(assertSessionInspectionResponse(response, t))
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [sessionId, t])

  useEffect(() => {
    if (!sessionId || selectedTab !== 'context' || data === null || data.context) return
    if (contextRequestSessionRef.current === sessionId) return
    contextRequestSessionRef.current = sessionId
    let cancelled = false
    setContextLoading(true)
    setContextError(null)
    sessionsApi.getInspection(sessionId, { includeContext: true, timeout: 45_000 })
      .then((response) => {
        if (cancelled) return
        const inspected = assertSessionInspectionResponse(response, t)
        setData((current) => current
          ? {
              ...current,
              context: inspected.context,
              errors: {
                ...(current.errors ?? {}),
                ...(inspected.errors ?? {}),
              },
            }
          : inspected)
        setContextError(inspected.errors?.context ?? null)
      })
      .catch((err) => {
        if (!cancelled) setContextError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setContextLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [data, selectedTab, sessionId, t])

  const tabs: Array<{ id: SessionInspectorTab; label: string }> = [
    { id: 'status', label: t('slash.inspector.tab.status') },
    { id: 'usage', label: t('slash.inspector.tab.usage') },
    { id: 'context', label: t('slash.inspector.tab.context') },
  ]

  return (
    <SessionInspectorShell selectedTab={selectedTab} tabs={tabs} onSelectTab={setSelectedTab} onClose={onClose} t={t}>
      {error ? (
        <ErrorState message={error} />
      ) : data === null ? (
        <LoadingState label={t('slash.inspector.loading')} />
      ) : selectedTab === 'usage' ? (
        <UsageTab usage={data.usage} context={data.context} error={data.errors?.usage} t={t} />
      ) : selectedTab === 'context' ? (
        <ContextTab
          context={data.context ?? data.contextEstimate}
          error={contextError ?? data.errors?.context}
          loading={contextLoading && !data.contextEstimate}
          t={t}
        />
      ) : (
        <StatusTab data={data} commands={commands} t={t} />
      )}
    </SessionInspectorShell>
  )
}
