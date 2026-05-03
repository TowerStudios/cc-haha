import { useState, useRef, useEffect } from 'react'
import { api, ApiError } from '../../api/client'
import { Modal } from '../shared/Modal'

interface BtwModalProps {
  open: boolean
  sessionId: string
  initialQuery: string
  onClose: () => void
}

export function BtwModal({ open, sessionId, initialQuery, onClose }: BtwModalProps) {
  const [query, setQuery] = useState(initialQuery)
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const hasAsked = useRef(false)

  useEffect(() => {
    if (open) {
      setQuery(initialQuery)
      setAnswer('')
      setError('')
      setLoading(false)
      hasAsked.current = false
      // Auto-submit the initial query
      if (initialQuery.trim()) {
        submitQuery(initialQuery.trim())
      }
    }
  }, [open, initialQuery, sessionId])

  const submitQuery = async (q: string) => {
    if (!q.trim() || loading) return
    setLoading(true)
    setError('')
    setAnswer('')

    try {
      const res = await api.post<{ answer: string }>(
        `/api/sessions/${sessionId}/btw`,
        { question: q.trim() },
        { timeout: 25_000 }
      )
      setAnswer(res.answer)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError('Unknown error')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = () => {
    if (query.trim() && !loading) {
      hasAsked.current = true
      submitQuery(query.trim())
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
    if (e.key === 'Escape' && !loading) {
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-5 w-[560px] max-w-full flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
          Quick Question (BTW)
        </h3>
        <p className="text-[11px] text-[var(--color-text-tertiary)] -mt-3">
          This answer is temporary and will not be saved to the conversation.
        </p>

        {/* Question input */}
        <textarea
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a quick side question..."
          rows={2}
          className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)] resize-none"
        />

        {/* Submit button */}
        <div className="flex justify-end">
          <button
            onClick={handleSubmit}
            disabled={!query.trim() || loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[image:var(--gradient-btn-primary)] text-[var(--color-btn-primary-fg)] shadow-[var(--shadow-button-primary)] disabled:opacity-40"
          >
            {loading ? 'Thinking...' : 'Ask'}
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-tertiary)]">
            <div className="animate-spin w-3.5 h-3.5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full" />
            Getting answer...
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="rounded-lg bg-[var(--color-error-container)] text-[var(--color-error)] px-3 py-2 text-xs">
            {error}
          </div>
        )}

        {/* Answer */}
        {answer && !loading && (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-container-low)] px-4 py-3">
            <div className="text-xs text-[var(--color-text-secondary)] whitespace-pre-wrap leading-relaxed">
              {answer}
            </div>
          </div>
        )}

        {/* Keyboard hint */}
        <div className="text-[10px] text-[var(--color-text-tertiary)] flex gap-3">
          <span><kbd className="px-1 py-0.5 rounded bg-[var(--color-surface-container-high)] text-[10px]">Enter</kbd> Ask</span>
          <span><kbd className="px-1 py-0.5 rounded bg-[var(--color-surface-container-high)] text-[10px]">Esc</kbd> Close</span>
        </div>
      </div>
    </Modal>
  )
}
