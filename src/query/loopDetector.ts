/**
 * Lightweight loop and failure detection for the query loop.
 *
 * Design constraints:
 *   - No external dependencies, no I/O, no async.
 *   - Pure data-in/data-out — decisions are made by the caller.
 *   - Minimal state: a rolling window of recent tool calls + error flags.
 *
 * Mirrors Cellium's HeuristicEngine loop detection but stripped to
 * the essentials: cc-haha doesn't need a pluggable rule registry,
 * just a few checks that fire before the next API call.
 */

import type { ToolUseBlock } from '@anthropic-ai/sdk/resources/index.mjs'
import { djb2Hash } from '../utils/hash.js'

// ─── Types ────────────────────────────────────────────────────────────

export type LoopDetectResult =
  | { kind: 'none' }
  | { kind: 'exact_repeat'; toolName: string; count: number; window: number }
  | { kind: 'similar_repeat'; toolName: string; count: number; window: number }
  | { kind: 'pattern_loop'; pattern: string[] }

type ToolCallRecord = {
  toolName: string
  paramsHash: string
}

export type FailureTrackResult =
  | { kind: 'none' }
  | { kind: 'consecutive_failures'; count: number; window: number }

// ─── Constants ───────────────────────────────────────────────────────

const LOOP_WINDOW = 6
const EXACT_REPEAT_THRESHOLD = 3
const SIMILAR_REPEAT_THRESHOLD = 3
const PATTERN_LOOP_THRESHOLD = 2 // full cycle repeated
const FAILURE_WINDOW = 3
const FAILURE_THRESHOLD = 3

// ─── Loop Detector ────────────────────────────────────────────────────

export type LoopDetector = {
  history: ToolCallRecord[]
}

export function createLoopDetector(): LoopDetector {
  return { history: [] }
}

/**
 * Compute a cheap params fingerprint. Fast-path for undefined/null/empty.
 * For objects, JSON-serialize with sorted keys for stability.
 */
function hashParams(input: Record<string, unknown> | undefined): string {
  if (!input) return 'nil'
  const keys = Object.keys(input)
  if (keys.length === 0) return 'nil'
  // Sort keys for deterministic hashing; omit values over 200 chars
  const safe: Record<string, unknown> = {}
  for (const k of keys) {
    const v = input[k]
    if (typeof v === 'string' && v.length > 200) {
      safe[k] = v.slice(0, 100) + '…' + v.slice(-100)
    } else {
      safe[k] = v
    }
  }
  // Use djb2 hash for fast, deterministic, collision-resistant output
  const json = JSON.stringify(safe, Object.keys(safe).sort())
  return djb2Hash(json).toString()
}

/**
 * Simple Levenshtein distance for short strings (param hash comparison).
 * Only computed when tool names match, so call volume is bounded.
 */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(0),
  )
  for (let i = 0; i <= a.length; i++) matrix[i]![0] = i
  for (let j = 0; j <= b.length; j++) matrix[0]![j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      matrix[i]![j] = Math.min(
        matrix[i - 1]![j]! + 1,
        matrix[i]![j - 1]! + 1,
        matrix[i - 1]![j - 1]! + cost,
      )
    }
  }
  return matrix[a.length]![b.length]!
}

export function recordToolCall(
  detector: LoopDetector,
  toolUseBlocks: ToolUseBlock[],
): void {
  for (const block of toolUseBlocks) {
    detector.history.push({
      toolName: block.name,
      paramsHash: hashParams(block.input as Record<string, unknown> | undefined),
    })
    if (detector.history.length > LOOP_WINDOW * 3) {
      detector.history = detector.history.slice(-LOOP_WINDOW * 2)
    }
  }
}

export function detectLoop(detector: LoopDetector): LoopDetectResult {
  const recent = detector.history.slice(-LOOP_WINDOW)
  // Need at least EXACT_REPEAT_THRESHOLD calls to detect anything
  if (recent.length < EXACT_REPEAT_THRESHOLD) return { kind: 'none' }

  // 1. Exact repeat: same tool + same hash, last N calls
  if (recent.length >= EXACT_REPEAT_THRESHOLD) {
    const last = recent[recent.length - 1]!
    const allMatch = recent
      .slice(-EXACT_REPEAT_THRESHOLD)
      .every(r => r.toolName === last.toolName && r.paramsHash === last.paramsHash)
    if (allMatch) {
      return {
        kind: 'exact_repeat',
        toolName: last.toolName,
        count: EXACT_REPEAT_THRESHOLD,
        window: recent.length,
      }
    }
  }

  // 2. Similar repeat: same tool + hash similarity > 80%, recent window
  if (recent.length >= SIMILAR_REPEAT_THRESHOLD) {
    const byTool = new Map<string, ToolCallRecord[]>()
    for (const r of recent) {
      const list = byTool.get(r.toolName) || []
      list.push(r)
      byTool.set(r.toolName, list)
    }
    for (const [toolName, calls] of byTool) {
      if (calls.length < SIMILAR_REPEAT_THRESHOLD) continue
      let similarCount = 0
      for (let i = 0; i < calls.length - 1; i++) {
        for (let j = i + 1; j < calls.length; j++) {
          const dist = levenshtein(calls[i]!.paramsHash, calls[j]!.paramsHash)
          const maxLen = Math.max(
            calls[i]!.paramsHash.length,
            calls[j]!.paramsHash.length,
          )
          const similarity = maxLen > 0 ? 1 - dist / maxLen : 1
          if (similarity > 0.8) similarCount++
        }
      }
      if (similarCount >= SIMILAR_REPEAT_THRESHOLD - 1) {
        return {
          kind: 'similar_repeat',
          toolName,
          count: similarCount + 1,
          window: recent.length,
        }
      }
    }
  }

  // 3. Pattern loop: A→B→A→B→A… in recent calls
  if (recent.length >= 5) {
    for (let patternLen = 2; patternLen <= 3; patternLen++) {
      const required = patternLen * PATTERN_LOOP_THRESHOLD
      if (recent.length < required) continue
      const pattern = recent.slice(-patternLen).map(r => r.toolName)
      const repeated: string[] = []
      for (let i = 0; i < PATTERN_LOOP_THRESHOLD; i++) {
        for (const name of pattern) repeated.push(name)
      }
      const actualRepeated: string[] = []
      for (let i = recent.length - repeated.length; i < recent.length; i++) {
        actualRepeated.push(recent[i]!.toolName)
      }
      if (
        JSON.stringify(actualRepeated) === JSON.stringify(repeated) &&
        new Set(repeated).size >= 2
      ) {
        return { kind: 'pattern_loop', pattern: repeated }
      }
    }
  }

  return { kind: 'none' }
}

// ─── Failure Tracker ──────────────────────────────────────────────────

export type FailureTracker = {
  consecutiveFailures: number
}

export function createFailureTracker(): FailureTracker {
  return { consecutiveFailures: 0 }
}

/**
 * Check whether a batch of tool results contains any errors.
 * A result is "failed" if it is a user message whose tool_result block
 * has is_error: true, or if the content string contains well-known
 * error markers (permission denied, file not found, etc.).
 */
function hasToolErrors(
  toolResults: Array<{ type: string; message?: { content?: unknown } }>,
): boolean {
  const ERROR_MARKERS = /(?:EACCES|EPERM|ENOENT|not found|permission denied|access denied|command not found|ModuleNotFoundError|ImportError|Traceback \(most recent call last\))/i
  for (const tr of toolResults) {
    if (tr.type !== 'user') continue
    const msg = tr.message
    if (!msg || !Array.isArray(msg.content)) continue
    for (const block of msg.content) {
      if (typeof block === 'object' && block && 'type' in block) {
        if (block.type === 'tool_result') {
          if (block.is_error) return true
          if (typeof block.content === 'string' && ERROR_MARKERS.test(block.content))
            return true
        }
      }
    }
  }
  return false
}

export function recordToolResult(
  tracker: FailureTracker,
  toolResults: Array<{ type: string; message?: { content?: unknown } }>,
): void {
  if (hasToolErrors(toolResults)) {
    tracker.consecutiveFailures++
  } else {
    tracker.consecutiveFailures = 0
  }
}

export function detectFailure(tracker: FailureTracker): FailureTrackResult {
  if (tracker.consecutiveFailures >= FAILURE_THRESHOLD) {
    return {
      kind: 'consecutive_failures',
      count: tracker.consecutiveFailures,
      window: FAILURE_WINDOW,
    }
  }
  return { kind: 'none' }
}
