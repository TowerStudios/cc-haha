/**
 * Proxy Handler — protocol-translating reverse proxy for OpenAI-compatible APIs.
 *
 * Receives Anthropic Messages API requests from the CLI, transforms them to
 * OpenAI Chat Completions or Responses API format, forwards to the upstream
 * provider, and transforms the response back to Anthropic format.
 *
 * Derived from cc-switch (https://github.com/farion1231/cc-switch)
 * Original work by Jason Young, MIT License
 */

import { ProviderService } from '../services/providerService.js'
import {
  FormatDetectorChain,
  type FormatDetector,
  type ProxyHandlers,
} from './detectors.js'
import { anthropicToOpenaiChat } from './transform/anthropicToOpenaiChat.js'
import { anthropicToOpenaiResponses } from './transform/anthropicToOpenaiResponses.js'
import { openaiChatToAnthropic } from './transform/openaiChatToAnthropic.js'
import { openaiResponsesToAnthropic } from './transform/openaiResponsesToAnthropic.js'
import { openaiChatStreamToAnthropic } from './streaming/openaiChatStreamToAnthropic.js'
import { openaiResponsesStreamToAnthropic } from './streaming/openaiResponsesStreamToAnthropic.js'
import type { AnthropicRequest } from './transform/types.js'

const providerService = new ProviderService()

// ─── Format handlers ──────────────────────────────────────────────────

const openaiChatHandlers: ProxyHandlers = {
  transformRequest: (body) => anthropicToOpenaiChat(body),
  transformResponse: (body, model) => openaiChatToAnthropic(body, model),
  transformStream: (stream, model) => openaiChatStreamToAnthropic(stream, model),
  endpoint: '/v1/chat/completions',
}

const openaiResponsesHandlers: ProxyHandlers = {
  transformRequest: (body) => anthropicToOpenaiResponses(body),
  transformResponse: (body, model) => openaiResponsesToAnthropic(body, model),
  transformStream: (stream, model) => openaiResponsesStreamToAnthropic(stream, model),
  endpoint: '/v1/responses',
}

// ─── Detectors ────────────────────────────────────────────────────────

const openaiChatDetector: FormatDetector = {
  name: 'openai_chat',
  format: 'openai_chat',
  handlers: openaiChatHandlers,
}

const openaiResponsesDetector: FormatDetector = {
  name: 'openai_responses',
  format: 'openai_responses',
  handlers: openaiResponsesHandlers,
}

const detectorChain = new FormatDetectorChain([
  openaiChatDetector,
  openaiResponsesDetector,
])

export async function handleProxyRequest(req: Request, url: URL): Promise<Response> {
  const providerMatch = url.pathname.match(/^\/proxy\/providers\/([^/]+)\/v1\/messages$/)
  const providerId = providerMatch ? decodeURIComponent(providerMatch[1]!) : undefined
  const isActiveProxyPath = url.pathname === '/proxy/v1/messages'

  // Only handle POST /proxy/v1/messages or POST /proxy/providers/:providerId/v1/messages
  if (req.method !== 'POST' || (!isActiveProxyPath && !providerMatch)) {
    return Response.json(
      {
        error: 'Not Found',
        message: 'Proxy only handles POST /proxy/v1/messages and POST /proxy/providers/:providerId/v1/messages',
      },
      { status: 404 },
    )
  }

  // Read active/default provider config or an explicitly-scoped provider config.
  const config = await providerService.getProviderForProxy(providerId)
  if (!config) {
    return Response.json(
      {
        type: 'error',
        error: {
          type: 'invalid_request_error',
          message: providerId
            ? `Provider "${providerId}" is not configured for proxy`
            : 'No active provider configured for proxy',
        },
      },
      { status: 400 },
    )
  }

  if (config.apiFormat === 'anthropic') {
    return Response.json(
      {
        type: 'error',
        error: {
          type: 'invalid_request_error',
          message: providerId
            ? `Provider "${providerId}" uses anthropic format — proxy not needed`
            : 'Active provider uses anthropic format — proxy not needed',
        },
      },
      { status: 400 },
    )
  }

  // Parse request body
  let body: AnthropicRequest
  try {
    body = (await req.json()) as AnthropicRequest
  } catch {
    return Response.json(
      { type: 'error', error: { type: 'invalid_request_error', message: 'Invalid JSON in request body' } },
      { status: 400 },
    )
  }

  const isStream = body.stream === true
  const baseUrl = config.baseUrl.replace(/\/+$/, '')

  try {
    const detector = detectorChain.get(config.apiFormat)
    if (!detector) {
      return Response.json(
        {
          type: 'error',
          error: {
            type: 'invalid_request_error',
            message: `Unsupported apiFormat: ${config.apiFormat}`,
          },
        },
        { status: 400 },
      )
    }
    return await handleProxyRequestWithDetector(
      body,
      baseUrl,
      config.apiKey,
      isStream,
      detector.handlers,
    )
  } catch (err) {
    console.error('[Proxy] Upstream request failed:', err)
    return Response.json(
      {
        type: 'error',
        error: {
          type: 'api_error',
          message: err instanceof Error ? err.message : String(err),
        },
      },
      { status: 502 },
    )
  }
}

/**
 * Handle a proxy request using the given format detector's handlers.
 * Unifies the openai_chat and openai_responses paths into one function.
 */
async function handleProxyRequestWithDetector(
  body: AnthropicRequest,
  baseUrl: string,
  apiKey: string,
  isStream: boolean,
  handlers: ProxyHandlers,
): Promise<Response> {
  const transformed = handlers.transformRequest(body)
  const url = `${baseUrl}${handlers.endpoint}`

  const upstream = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(transformed),
    signal: isStream ? AbortSignal.timeout(30_000) : AbortSignal.timeout(300_000),
  })

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '')
    return Response.json(
      {
        type: 'error',
        error: {
          type: 'api_error',
          message: `Upstream returned HTTP ${upstream.status}: ${errText.slice(0, 500)}`,
        },
      },
      { status: upstream.status },
    )
  }

  if (isStream) {
    if (!upstream.body) {
      return Response.json(
        { type: 'error', error: { type: 'api_error', message: 'Upstream returned no body for stream' } },
        { status: 502 },
      )
    }
    const anthropicStream = handlers.transformStream(upstream.body, body.model)
    return new Response(anthropicStream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  }

  // Non-streaming
  const responseBody = await upstream.json()
  const anthropicResponse = handlers.transformResponse(responseBody, body.model)
  return Response.json(anthropicResponse)
}
