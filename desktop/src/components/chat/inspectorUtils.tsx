import type { ReactNode } from 'react'

export type LocalSlashCommandName = 'mcp' | 'skills' | 'help' | 'status' | 'cost' | 'context'

export type SessionInspectorTab = 'status' | 'usage' | 'context'

export const inspector = {
  bg: 'var(--color-surface)',
  panel: 'var(--color-surface-container-low)',
  line: 'var(--color-border)',
  rust: 'var(--color-primary)',
  ink: 'var(--color-text-primary)',
  muted: 'var(--color-text-tertiary)',
  green: 'var(--color-success)',
  greenBg: 'var(--color-success-container)',
  red: 'var(--color-error)',
  redBg: 'var(--color-error-container)',
}

export function formatNumber(value: number | undefined) {
  return new Intl.NumberFormat().format(value ?? 0)
}

export function formatDuration(seconds: number | undefined) {
  const total = Math.max(0, Math.round(seconds ?? 0))
  if (total < 60) return `${total}s`
  const minutes = Math.floor(total / 60)
  const remaining = total % 60
  return remaining ? `${minutes}m ${remaining}s` : `${minutes}m`
}

export function formatPercent(value: number | undefined) {
  const percent = Math.max(0, Math.min(100, value ?? 0))
  return `${percent.toFixed(percent >= 10 || Number.isInteger(percent) ? 0 : 1)}%`
}

export function sessionInspectorInitialTab(command: LocalSlashCommandName): SessionInspectorTab {
  if (command === 'cost') return 'usage'
  if (command === 'context') return 'context'
  return 'status'
}

export function InspectorSectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4">
      <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.24em]" style={{ color: inspector.ink }}>{children}</div>
      {action}
    </div>
  )
}

export function MetricCard({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="min-h-[82px] rounded-md border px-4 py-4 font-mono" style={{ borderColor: inspector.line, backgroundColor: inspector.panel }}>
      <div className="text-[12px] uppercase tracking-[0.2em]" style={{ color: inspector.ink }}>{label}</div>
      <div className="mt-3 whitespace-pre-line text-[15px] leading-6" style={{ color: inspector.ink }}>{value}</div>
      {detail && <div className="mt-1 text-[13px] leading-5" style={{ color: inspector.muted }}>{detail}</div>}
    </div>
  )
}

export function InspectorNotice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-md border px-4 py-3 text-[14px]" style={{ borderColor: inspector.line, backgroundColor: inspector.bg, color: inspector.ink }}>
      <span className="material-symbols-outlined text-[18px]" style={{ color: inspector.muted }}>info</span>
      <span>{children}</span>
    </div>
  )
}

export function KeyValueRows({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <div className="overflow-hidden rounded-md border font-mono" style={{ borderColor: inspector.line, backgroundColor: inspector.bg }}>
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[220px_minmax(0,1fr)] border-t first:border-t-0" style={{ borderColor: inspector.line }}>
          <div className="border-r px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.24em]" style={{ borderColor: inspector.line, backgroundColor: inspector.panel, color: inspector.ink }}>
            {label}
          </div>
          <div className="min-w-0 break-words px-4 py-3 text-[14px]" style={{ color: inspector.ink }}>{value}</div>
        </div>
      ))}
    </div>
  )
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-[var(--color-text-tertiary)]">
      <div className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-primary)] border-t-transparent" />
      {label}
    </div>
  )
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-10 text-center">
      <div className="text-sm font-semibold text-[var(--color-text-primary)]">{title}</div>
      <div className="mt-2 text-xs leading-6 text-[var(--color-text-tertiary)]">{body}</div>
    </div>
  )
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-error)]/20 bg-[var(--color-error)]/8 px-5 py-4 text-sm text-[var(--color-error)]">
      {message}
    </div>
  )
}

export function PanelShell({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string
  subtitle: string
  children: ReactNode
  onClose: () => void
}) {
  return (
    <div className="absolute bottom-full left-0 right-0 z-50 mb-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-container-lowest)] shadow-[var(--shadow-dropdown)]">
      <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] px-5 py-4">
        <div>
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">{title}</h3>
          <p className="mt-1 text-sm text-[var(--color-text-tertiary)]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
      <div className="max-h-[min(620px,72vh)] overflow-y-auto px-5 py-4">{children}</div>
    </div>
  )
}
