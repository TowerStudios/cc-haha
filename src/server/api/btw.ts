/**
 * BTW ("By The Way") API — 临时提问，不进入对话历史
 *
 * POST /api/sessions/:id/btw
 * Body: { question: string }
 * Returns: { answer: string }
 *
 * 获取当前会话上下文，用 Haiku 模型做一次轻量回答。
 */

import { ApiError, errorResponse } from '../middleware/errorHandler.js'
import { sessionService } from '../services/sessionService.js'
import { ProviderService } from '../services/providerService.js'

const BTW_SYSTEM_PROMPT = `You are a helpful assistant answering a quick question from the user. The user is in the middle of a coding session and wants a brief, concise answer without interrupting their workflow.

Guidelines:
- Answer in 2-4 sentences maximum
- Be direct and to the point
- If the question references files or code changes in the conversation context, you can reference them
- Do NOT suggest running commands or making changes — just answer the question
- Use the same language as the user's question`

export async function handleBtwApi(
  req: Request,
  url: URL,
  segments: string[]
): Promise<Response> {
  try {
    if (req.method !== 'POST') {
      return Response.json(
        { error: 'METHOD_NOT_ALLOWED', message: `Method ${req.method} not allowed` },
        { status: 405 }
      )
    }

    const sessionId = segments[2]
    if (!sessionId) {
      throw ApiError.badRequest('Session ID is required')
    }

    let body: { question?: string }
    try {
      body = (await req.json()) as { question?: string }
    } catch {
      throw ApiError.badRequest('Invalid JSON body')
    }

    if (!body.question || typeof body.question !== 'string' || !body.question.trim()) {
      throw ApiError.badRequest('question (non-empty string) is required')
    }

    // Get session context (recent messages)
    const session = await sessionService.getSession(sessionId)
    if (!session) {
      throw ApiError.notFound(`Session not found: ${sessionId}`)
    }

    // Build context from recent messages (last 20, max ~4000 chars total)
    const contextMessages = session.messages
      .filter((m) => m.type === 'user' || m.type === 'assistant')
      .slice(-20)
      .map((m) => {
        const text = typeof m.content === 'string'
          ? m.content
          : Array.isArray(m.content)
            ? m.content
                .filter((b: any) => b.type === 'text')
                .map((b: any) => b.text)
                .join('\n')
            : ''
        return {
          role: m.type === 'user' ? 'user' as const : 'assistant' as const,
          content: text.slice(0, 500), // truncated per message
        }
      })
      .filter((m) => m.content.length > 0)

    // Get provider
    const providerService = new ProviderService()
    const { activeId, providers } = await providerService.listProviders()
    const provider = activeId
      ? providers.find((p) => p.id === activeId)
      : providers[0]

    if (!provider?.baseUrl || !provider?.apiKey) {
      throw ApiError.badRequest('No active provider configured')
    }

    const model = provider.models.haiku || provider.models.main
    const url_ = `${provider.baseUrl.replace(/\/+$/, '')}/v1/messages`

    // Build messages array
    const apiMessages: Array<{ role: 'user' | 'assistant'; content: string }> = []

    // Add context if available
    if (contextMessages.length > 0) {
      apiMessages.push({
        role: 'user',
        content: `Here is the conversation context for reference:\n\n${contextMessages
          .map((m) => `[${m.role}]: ${m.content}`)
          .join('\n\n')}`,
      })
      apiMessages.push({
        role: 'assistant',
        content: 'Understood. I have the conversation context.',
      })
    }

    // The actual question
    apiMessages.push({
      role: 'user',
      content: body.question.trim(),
    })

    const response = await fetch(url_, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': provider.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        system: BTW_SYSTEM_PROMPT,
        messages: apiMessages,
      }),
      signal: AbortSignal.timeout(20_000),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')
      throw new ApiError(response.status, errorText)
    }

    const result = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>
    }
    const answer = result.content?.find((b) => b.type === 'text')?.text

    if (!answer) {
      throw ApiError.internal('No answer generated')
    }

    return Response.json({ answer })
  } catch (error) {
    return errorResponse(error)
  }
}
