/**
 * Request format detector — strategy pattern for proxy format detection.
 *
 * Abstracts the apiFormat switching logic into pluggable detectors.
 * Each detector knows how to identify one API format and its handlers
 * know how to process the request.
 *
 * Mirrors Context-Gateway's Detector pattern: a Detect() interface
 * with concrete implementations per format, composed via a chain.
 */

import type { AnthropicRequest } from './transform/types.js'

// ─── Types ────────────────────────────────────────────────────────────

export type RequestFormat = 'anthropic' | 'openai_chat' | 'openai_responses'

export type ProxyHandlers = {
  transformRequest: (body: AnthropicRequest) => Record<string, unknown>
  transformResponse: (body: unknown, model: string) => unknown
  transformStream: (upstream: ReadableStream<Uint8Array>, model: string) => ReadableStream<Uint8Array>
  endpoint: string
}

// ─── Detector interface ───────────────────────────────────────────────

export interface FormatDetector {
  readonly name: string
  readonly format: RequestFormat
  readonly handlers: ProxyHandlers
}

// ─── Detector chain ───────────────────────────────────────────────────

export class FormatDetectorChain {
  private detectors: Map<RequestFormat, FormatDetector>

  constructor(detectors: FormatDetector[]) {
    this.detectors = new Map()
    for (const d of detectors) {
      this.detectors.set(d.format, d)
    }
  }

  get(format: RequestFormat): FormatDetector | undefined {
    return this.detectors.get(format)
  }

  has(format: RequestFormat): boolean {
    return this.detectors.has(format)
  }
}
