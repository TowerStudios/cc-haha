/**
 * Preemptive token pressure tracking for the query loop.
 *
 * Monitors token usage across turns and generates advisory warnings
 * before the auto-compact threshold (~87%) is reached. Warnings are
 * injected into the existing self-audit prompt so the model can
 * self-trim proactively.
 *
 * Mirrors Context-Gateway's preemptive monitoring concept, but adapted
 * to cc-haha's architecture: no background worker needed since the
 * query loop already has per-turn token visibility.
 */

// ─── Types ────────────────────────────────────────────────────────────

export type TokenPressureState = {
  previousUsagePercent: number
  usageGrowthRate: number
  growthSampleCount: number
}

// ─── Constants ───────────────────────────────────────────────────────

const TOKEN_PRESSURE_THRESHOLD = 0.70 // warn at 70% of effective context
const AUTOCOMPACT_THRESHOLD = 0.87 // auto-compact fires at ~87%
const GROWTH_WINDOW = 3 // samples for growth rate
const COMPACTION_LOOP_GROWTH_RATE = 0.05 // >=5%/turn avg growth = risk

// ─── State ────────────────────────────────────────────────────────────

const tokenPressureMap = new Map<string, TokenPressureState>()

// ─── Public API ───────────────────────────────────────────────────────

export function getOrCreateTokenPressure(model: string): TokenPressureState {
  let state = tokenPressureMap.get(model)
  if (!state) {
    state = {
      previousUsagePercent: 0,
      usageGrowthRate: 0,
      growthSampleCount: 0,
    }
    tokenPressureMap.set(model, state)
  }
  return state
}

export function resetTokenPressure(model: string): void {
  tokenPressureMap.delete(model)
}

/**
 * Record a token usage sample for the given model.
 * Updates the rolling growth rate.
 */
export function recordTokenUsage(
  model: string,
  usagePercent: number,
): void {
  const state = getOrCreateTokenPressure(model)

  if (state.previousUsagePercent > 0) {
    const growth = usagePercent - state.previousUsagePercent
    const prevRate = state.usageGrowthRate
    const prevCount = state.growthSampleCount
    if (prevCount >= GROWTH_WINDOW) {
      // Rolling window: drop oldest sample
      state.usageGrowthRate = prevRate - prevRate / GROWTH_WINDOW + growth / GROWTH_WINDOW
    } else {
      // Growing window: average all samples
      state.usageGrowthRate = (prevRate * prevCount + growth) / (prevCount + 1)
      state.growthSampleCount = prevCount + 1
    }
  }

  state.previousUsagePercent = usagePercent
}

/**
 * Get token pressure warnings for the given model at the current usage.
 * Returns an empty array when no warnings are needed.
 */
export function getTokenPressureWarnings(
  model: string,
  currentUsagePercent: number,
): string[] {
  if (currentUsagePercent < TOKEN_PRESSURE_THRESHOLD) {
    return []
  }

  const state = getOrCreateTokenPressure(model)
  const warnings: string[] = []

  // Usage approaching auto-compact
  const usagePct = Math.round(currentUsagePercent * 100)
  const autoCompactPct = Math.round(AUTOCOMPACT_THRESHOLD * 100)
  if (currentUsagePercent < AUTOCOMPACT_THRESHOLD) {
    warnings.push(
      `Context at ${usagePct}% — auto-compact (~${autoCompactPct}%) ` +
        `may trigger soon. Consider consolidating.`,
    )
  } else {
    warnings.push(
      `Context at ${usagePct}% — may exceed auto-compact threshold ` +
        `(${autoCompactPct}%). Consider consolidating.`,
    )
  }

  // Compaction loop risk: high sustained growth
  if (
    state.growthSampleCount >= 2 &&
    state.usageGrowthRate >= COMPACTION_LOOP_GROWTH_RATE
  ) {
    const growthPct = Math.round(state.usageGrowthRate * 100)
    warnings.push(
      `Token usage grows ~${growthPct}%/turn on average — risk of ` +
        `compaction loop (context fills up again immediately after compact).`,
    )
  }

  return warnings
}

/**
 * Return the token pressure threshold (0.70).
 * Used by query.ts to decide whether to compute token usage for warnings.
 */
export function getTokenPressureThreshold(): number {
  return TOKEN_PRESSURE_THRESHOLD
}
