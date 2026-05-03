import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useSessionStore } from '../../stores/sessionStore'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from '../../i18n'
import { ProjectFilter } from './ProjectFilter'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import type { SessionListItem } from '../../types/session'
import { useTabStore, SETTINGS_TAB_ID, SCHEDULED_TAB_ID } from '../../stores/tabStore'
import { useChatStore } from '../../stores/chatStore'

const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
const isWindows = typeof navigator !== 'undefined' && /Win/.test(navigator.platform)

type TimeGroup = 'today' | 'yesterday' | 'last7days' | 'last30days' | 'older'

const TIME_GROUP_ORDER: TimeGroup[] = ['today', 'yesterday', 'last7days', 'last30days', 'older']

export function Sidebar() {
  const sessions = useSessionStore((s) => s.sessions)
  const selectedProjects = useSessionStore((s) => s.selectedProjects)
  const error = useSessionStore((s) => s.error)
  const fetchSessions = useSessionStore((s) => s.fetchSessions)
  const deleteSession = useSessionStore((s) => s.deleteSession)
  const renameSession = useSessionStore((s) => s.renameSession)
  const addToast = useUIStore((s) => s.addToast)
  const sidebarOpen = useUIStore((s) => s.sidebarOpen)
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const tabs = useTabStore((s) => s.tabs)
  const closeTab = useTabStore((s) => s.closeTab)
  const disconnectSession = useChatStore((s) => s.disconnectSession)
  const [searchQuery, setSearchQuery] = useState('')
  const [contextMenu, setContextMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [pendingDeleteSessionId, setPendingDeleteSessionId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const chatSessions = useChatStore((s) => s.sessions)
  const seenRunningRef = useRef(new Set<string>())

  useEffect(() => {
    fetchSessions()
  }, [fetchSessions])

  useEffect(() => {
    if (!contextMenu || sidebarOpen) return
    setContextMenu(null)
  }, [contextMenu, sidebarOpen])

  useEffect(() => {
    if (!contextMenu) return
    const close = () => setContextMenu(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [contextMenu])

  const filteredSessions = useMemo(() => {
    let result = sessions
    if (selectedProjects.length > 0) {
      result = result.filter((s) => selectedProjects.includes(s.projectPath))
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter((s) => s.title.toLowerCase().includes(q))
    }
    return result
  }, [sessions, selectedProjects, searchQuery])

  // Track previous chat states to detect idle→running transitions
  const prevChatStatesRef = useRef<Record<string, string>>({})
  const prevActiveTabIdRef = useRef<string | null>(null)
  useEffect(() => {
    // When user switches away from a session, mark it as seen
    // but only if it's not currently running (running sessions stay green)
    if (prevActiveTabIdRef.current && prevActiveTabIdRef.current !== activeTabId) {
      const prevSession = chatSessions[prevActiveTabIdRef.current]
      const isRunning = prevSession && prevSession.chatState !== 'idle'
      if (!isRunning) {
        seenRunningRef.current.add(prevActiveTabIdRef.current)
      }
    }
    prevActiveTabIdRef.current = activeTabId

    for (const [sessionId, session] of Object.entries(chatSessions)) {
      const prev = prevChatStatesRef.current[sessionId]
      if (prev && prev === 'idle' && session.chatState !== 'idle') {
        // Session just started running — reset seen status so green dot shows
        seenRunningRef.current.delete(sessionId)
      }
      prevChatStatesRef.current[sessionId] = session.chatState
    }
  }, [chatSessions, activeTabId])

  const timeGroups = useMemo(() => groupByTime(filteredSessions), [filteredSessions])

  const handleContextMenu = useCallback((e: React.MouseEvent, id: string) => {
    e.preventDefault()
    setContextMenu({ id, x: e.clientX, y: e.clientY })
  }, [])

  const handleDelete = useCallback((id: string) => {
    setContextMenu(null)
    setPendingDeleteSessionId(id)
  }, [])

  const confirmDelete = useCallback(async () => {
    if (!pendingDeleteSessionId) return
    await deleteSession(pendingDeleteSessionId)
    disconnectSession(pendingDeleteSessionId)
    closeTab(pendingDeleteSessionId)
    setPendingDeleteSessionId(null)
  }, [closeTab, deleteSession, disconnectSession, pendingDeleteSessionId])

  const handleStartRename = useCallback((id: string, currentTitle: string) => {
    setContextMenu(null)
    setRenamingId(id)
    setRenameValue(currentTitle)
  }, [])

  const handleFinishRename = useCallback(async () => {
    if (renamingId && renameValue.trim()) {
      await renameSession(renamingId, renameValue.trim())
    }
    setRenamingId(null)
    setRenameValue('')
  }, [renamingId, renameValue, renameSession])

  const startDraggingRef = useRef<(() => Promise<void>) | null>(null)

  useEffect(() => {
    if (!isTauri) return
    import(/* @vite-ignore */ '@tauri-apps/api/window')
      .then(({ getCurrentWindow }) => {
        const win = getCurrentWindow()
        startDraggingRef.current = () => win.startDragging()
      })
      .catch(() => {})
  }, [])

  const handleSidebarDrag = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, input, textarea, select, a, [role="button"]')) return
    startDraggingRef.current?.()
  }, [])

  const t = useTranslation()

  const timeGroupLabels: Record<TimeGroup, string> = {
    today: t('sidebar.timeGroup.today'),
    yesterday: t('sidebar.timeGroup.yesterday'),
    last7days: t('sidebar.timeGroup.last7days'),
    last30days: t('sidebar.timeGroup.last30days'),
    older: t('sidebar.timeGroup.older'),
  }

  return (
    <aside
      onMouseDown={handleSidebarDrag}
      className="sidebar-panel relative h-full flex flex-col bg-[var(--color-surface-sidebar)] border-r border-[var(--color-border)] select-none"
      data-state={sidebarOpen ? 'open' : 'closed'}
      aria-label="Sidebar"
    >
      {/* ── Header: hamburger menu ── */}
      <div className={`flex ${sidebarOpen ? 'px-3' : 'justify-center'} ${isTauri && !isWindows ? 'pt-[44px]' : 'pt-3'} pb-3`}>
        {/* Hamburger menu */}
        <TooltipWrapper label={t('sidebar.collapse')} disabled={false}>
          <button
            type="button"
            onClick={toggleSidebar}
            data-testid={sidebarOpen ? 'sidebar-collapse-button' : 'sidebar-expand-button'}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-container-high)] transition-colors"
            aria-label={sidebarOpen ? t('sidebar.collapse') : t('sidebar.expand')}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>
        </TooltipWrapper>
      </div>

      {/* ── New chat + Scheduled buttons ── */}
      <div className="px-3 pb-2 flex flex-col gap-2">
        <TooltipWrapper label={t('sidebar.newSession') + ' (Ctrl+Shift+O)'} disabled={sidebarOpen}>
          <button
            onClick={async () => {
              try {
                const currentTabId = useTabStore.getState().activeTabId
                const currentSession = currentTabId
                  ? useSessionStore.getState().sessions.find((s) => s.id === currentTabId)
                  : null
                const workDir = currentSession?.workDir || undefined
                const sessionId = await useSessionStore.getState().createSession(workDir)
                useTabStore.getState().openTab(sessionId, t('sidebar.newSession'))
                useChatStore.getState().connectToSession(sessionId)
              } catch (error) {
                addToast({
                  type: 'error',
                  message: error instanceof Error ? error.message : t('sidebar.sessionListFailed'),
                })
              }
            }}
            className="flex h-10 items-center rounded-full font-medium transition-all duration-200 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] justify-start gap-3"
            style={{
              width: sidebarOpen ? '100%' : '40px',
              padding: sidebarOpen ? '0 16px' : '0',
            }}
          >
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="shrink-0 ml-[10px]">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span
              className="truncate text-sm overflow-hidden transition-all duration-200"
              style={{
                maxWidth: sidebarOpen ? '200px' : '0',
                opacity: sidebarOpen ? 1 : 0,
              }}
            >
              {t('sidebar.newSession')}
            </span>
          </button>
        </TooltipWrapper>

        <TooltipWrapper label={t('sidebar.scheduled')} disabled={sidebarOpen}>
          <button
            onClick={() => useTabStore.getState().openTab(SCHEDULED_TAB_ID, t('sidebar.scheduled'), 'scheduled')}
            className="flex h-10 items-center rounded-full font-medium transition-all duration-200 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] justify-start gap-3"
            style={{
              width: sidebarOpen ? '100%' : '40px',
              padding: sidebarOpen ? '0 16px' : '0',
            }}
          >
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 ml-[10px]">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span
              className="truncate text-sm overflow-hidden transition-all duration-200"
              style={{
                maxWidth: sidebarOpen ? '200px' : '0',
                opacity: sidebarOpen ? 1 : 0,
              }}
            >
              {t('sidebar.scheduled')}
            </span>
          </button>
        </TooltipWrapper>
      </div>

      {/* ── Main content area ── */}
      {sidebarOpen ? (
        <>
          {/* Search + Project filter */}
          <div className="relative z-20 flex-none px-3 pb-3">
            <div className="flex h-10 items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] pl-3 pr-2 transition-colors focus-within:border-[var(--color-border-focus)]">
              <span className="pointer-events-none flex shrink-0 items-center text-[var(--color-text-tertiary)]">
                <SearchIcon />
              </span>
              <input
                id="sidebar-search"
                type="text"
                placeholder={t('sidebar.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-w-0 flex-1 bg-transparent pl-2.5 pr-0 text-[13px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none"
              />
              {selectedProjects.length > 0 && (
                <span className="mx-1.5 h-4 w-px bg-[var(--color-border)]" aria-hidden="true" />
              )}
              <ProjectFilter variant="embedded" />
            </div>
          </div>

          {/* Session list */}
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="sidebar-scroll-area min-h-0 flex-1 overflow-y-auto px-3">
              {error && (
                <div className="mx-1 mt-2 rounded-xl border border-[var(--color-error)]/25 bg-[var(--color-error)]/5 px-3 py-2">
                  <div className="text-xs font-medium text-[var(--color-error)]">{t('sidebar.sessionListFailed')}</div>
                  <div className="mt-1 text-[11px] text-[var(--color-text-tertiary)] break-words">{error}</div>
                  <button
                    onClick={() => fetchSessions()}
                    className="mt-2 text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                  >
                    {t('common.retry')}
                  </button>
                </div>
              )}
              {filteredSessions.length === 0 && !error && (
                <div className="px-3 py-4 text-center text-xs text-[var(--color-text-tertiary)]">
                  {searchQuery ? t('sidebar.noMatching') : t('sidebar.noSessions')}
                </div>
              )}
              {TIME_GROUP_ORDER.map((group) => {
                const items = timeGroups.get(group)
                if (!items || items.length === 0) return null
                return (
                  <div key={group} className="mb-1">
                    <div className="px-3 pb-1 pt-4 text-[11px] font-semibold tracking-wide text-[var(--color-text-tertiary)]">
                      {timeGroupLabels[group]}
                    </div>
                    {items.map((session) => (
                      <div key={session.id} className="relative">
                        {renamingId === session.id ? (
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onBlur={handleFinishRename}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleFinishRename()
                              if (e.key === 'Escape') {
                                setRenamingId(null)
                                setRenameValue('')
                              }
                            }}
                            className="mx-2 w-[calc(100%-16px)] rounded-lg border border-[var(--color-border-focus)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none"
                          />
                        ) : (
                          <button
                            onClick={() => {
                              seenRunningRef.current.add(session.id)
                              useTabStore.getState().openTab(session.id, session.title)
                              useChatStore.getState().connectToSession(session.id)
                            }}
                            onContextMenu={(e) => handleContextMenu(e, session.id)}
                            className={`
                              group w-full rounded-full px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-border-focus)]
                              ${session.id === activeTabId
                                ? 'bg-[var(--color-surface-container-high)] text-[var(--color-text-primary)]'
                                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]'
                              }
                            `}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${
                                  session.id !== activeTabId
                                  && !seenRunningRef.current.has(session.id)
                                  && tabs.find((t) => t.sessionId === session.id)?.status === 'running'
                                    ? 'animate-pulse'
                                    : ''
                                }`}
                                style={{
                                  backgroundColor: (() => {
                                    if (session.id === activeTabId) return 'var(--color-primary)'
                                    if (seenRunningRef.current.has(session.id)) return 'var(--color-surface-container-high)'
                                    // Only show green for sessions that are currently running
                                    if (tabs.find((t) => t.sessionId === session.id)?.status === 'running') return 'var(--color-success)'
                                    return 'var(--color-surface-container-high)'
                                  })(),
                                }}
                              />
                              <span className="flex-1 truncate font-medium tracking-[-0.01em]">{session.title || 'Untitled'}</span>
                              {!session.workDirExists && (
                                <span
                                  className="flex-shrink-0 text-[10px] text-[var(--color-warning)]"
                                  title={session.workDir ?? ''}
                                >
                                  {t('sidebar.missingDir')}
                                </span>
                              )}
                              <span className="flex-shrink-0 text-[10px] text-[var(--color-text-tertiary)] opacity-0 transition-opacity group-hover:opacity-100">
                                {formatRelativeTime(session.modifiedAt)}
                              </span>
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="flex-1" aria-hidden="true" />
      )}

      {/* ── Footer: settings gear ── */}
      <div className={`border-t border-[var(--color-border)] p-3 ${sidebarOpen ? '' : 'flex justify-center'}`}>
        <TooltipWrapper label={t('sidebar.settings')} disabled={!sidebarOpen}>
          <button
            onClick={() => useTabStore.getState().openTab(SETTINGS_TAB_ID, t('sidebar.settings'), 'settings')}
            aria-label={t('sidebar.settings')}
            className={`
              flex items-center gap-2.5 transition-colors duration-150 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]
              ${sidebarOpen
                ? 'w-full rounded-full px-3 py-2.5 text-sm'
                : 'h-10 w-10 justify-center rounded-full'
              }
            `}
          >
            <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </span>
            {sidebarOpen && <span className="truncate">{t('sidebar.settings')}</span>}
          </button>
        </TooltipWrapper>
      </div>

      {/* ── Context menu ── */}
      {contextMenu && sidebarOpen && (
        <div
          className="fixed z-50 min-w-[140px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-[var(--shadow-dropdown)] overflow-hidden"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            onClick={() => {
              const session = sessions.find((s) => s.id === contextMenu.id)
              handleStartRename(contextMenu.id, session?.title || '')
            }}
            className="w-full px-3 py-2 text-left text-xs text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            {t('common.rename')}
          </button>
          <button
            onClick={() => handleDelete(contextMenu.id)}
            className="w-full px-3 py-2 text-left text-xs text-[var(--color-error)] transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            {t('common.delete')}
          </button>
        </div>
      )}

      <ConfirmDialog
        open={pendingDeleteSessionId !== null}
        onClose={() => setPendingDeleteSessionId(null)}
        onConfirm={confirmDelete}
        title={t('common.delete')}
        body={pendingDeleteSessionId ? t('sidebar.confirmDelete') : ''}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        confirmVariant="danger"
      />
    </aside>
  )
}

function TooltipWrapper({
  children,
  label,
  disabled,
}: {
  children: React.ReactNode
  label: string
  disabled: boolean
}) {
  const [visible, setVisible] = useState(false)
  const showRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const triggerRef = useRef<HTMLDivElement | null>(null)
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 })

  const show = () => {
    if (disabled) return
    showRef.current = setTimeout(() => {
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect()
        // Position to right of the element, vertically centered
        setTooltipPos({
          top: rect.top + rect.height / 2,
          left: rect.right + 8,
        })
      }
      setVisible(true)
    }, 500)
  }
  const hide = () => {
    if (showRef.current) clearTimeout(showRef.current)
    setVisible(false)
  }

  return (
    <div className="relative" ref={triggerRef} onMouseEnter={show} onMouseLeave={hide}>
      {children}
      {visible && createPortal(
        <div
          className="fixed z-[99999] px-2.5 py-1.5 rounded-md bg-[var(--color-surface-container-highest)] text-[var(--color-text-primary)] text-xs whitespace-nowrap pointer-events-none shadow-[var(--shadow-dropdown)]"
          style={{ top: tooltipPos.top, left: tooltipPos.left, transform: 'translateY(-50%)' }}
        >
          {label}
        </div>,
        document.body,
      )}
    </div>
  )
}

/* ── Utility functions ── */

function groupByTime(sessions: SessionListItem[]): Map<TimeGroup, SessionListItem[]> {
  const groups = new Map<TimeGroup, SessionListItem[]>()
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86400000
  const sevenDaysAgo = startOfToday - 7 * 86400000
  const thirtyDaysAgo = startOfToday - 30 * 86400000

  for (const session of sessions) {
    const ts = new Date(session.modifiedAt).getTime()
    let group: TimeGroup
    if (ts >= startOfToday) group = 'today'
    else if (ts >= startOfYesterday) group = 'yesterday'
    else if (ts >= sevenDaysAgo) group = 'last7days'
    else if (ts >= thirtyDaysAgo) group = 'last30days'
    else group = 'older'

    if (!groups.has(group)) groups.set(group, [])
    groups.get(group)!.push(session)
  }

  return groups
}

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'now'
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h`
  const day = Math.floor(hr / 24)
  if (day < 30) return `${day}d`
  return `${Math.floor(day / 30)}mo`
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}
