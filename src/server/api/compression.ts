/**
 * Compression Settings REST API
 *
 * GET  /api/compression/config  — read compression config
 * PUT  /api/compression/config  — write compression config
 * GET  /api/compression/stats   — return empty compression stats
 */

import { SettingsService } from '../services/settingsService.js'
import { ApiError, errorResponse } from '../middleware/errorHandler.js'

const DEFAULT_COMPRESSION_CONFIG = {
  enabled: false,
  preemptive: { enabled: false, triggerThreshold: 80 },
  toolOutput: { enabled: false, strategy: 'simple', minTokens: 300, targetRatio: 0.5 },
  toolDiscovery: { enabled: false, strategy: 'relevance', tokenThreshold: 512 },
  costControl: { enabled: false, sessionCap: 0, globalCap: 0 },
}

const settingsService = new SettingsService()

export async function handleCompressionApi(
  req: Request,
  url: URL,
  segments: string[],
): Promise<Response> {
  try {
    const sub = segments[2] // 'config' | 'stats'

    switch (sub) {
      case 'config':
        return await handleConfig(req)

      case 'stats':
        return await handleStats(req)

      default:
        throw ApiError.notFound(`Unknown compression endpoint: ${sub}`)
    }
  } catch (error) {
    return errorResponse(error)
  }
}

async function handleConfig(req: Request): Promise<Response> {
  if (req.method === 'GET') {
    const settings = await settingsService.getUserSettings()
    const compression = settings.compression || DEFAULT_COMPRESSION_CONFIG
    return Response.json(compression)
  }

  if (req.method === 'PUT') {
    const body = await parseJsonBody(req)
    await settingsService.updateUserSettings({ compression: body })
    return Response.json({ ok: true })
  }

  throw methodNotAllowed(req.method)
}

async function handleStats(_req: Request): Promise<Response> {
  return Response.json({
    tokensSaved: 0,
    costSavedUsd: 0,
    compressionRatio: 0,
  })
}

async function parseJsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    return (await req.json()) as Record<string, unknown>
  } catch {
    throw ApiError.badRequest('Invalid JSON body')
  }
}

function methodNotAllowed(method: string): ApiError {
  return new ApiError(405, `Method ${method} not allowed`, 'METHOD_NOT_ALLOWED')
}
