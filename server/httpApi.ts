import type { IncomingMessage, ServerResponse } from 'node:http'
import { SearchError, searchPlaces, suggestAddresses, type ApiKeys } from './search.js'

export function apiKeysFromEnv(): ApiKeys {
  return {
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    tflAppId: process.env.TFL_APP_ID || '',
    tflAppKey: process.env.TFL_APP_KEY || '',
  }
}

export async function handleSearch(req: IncomingMessage, res: ServerResponse, keys: ApiKeys) {
  if (req.method !== 'POST') {
    send(res, 405, { error: 'invalid', message: 'Use POST.' })
    return
  }

  let body: unknown
  try {
    body = JSON.parse(await readBody(req))
  } catch {
    send(res, 400, { error: 'invalid', message: 'Enter both locations.' })
    return
  }

  const payload = body && typeof body === 'object' ? (body as { from?: unknown; to?: unknown }) : {}
  try {
    const result = await searchPlaces(
      {
        from: endpoint(payload.from),
        to: endpoint(payload.to),
      },
      keys,
    )
    send(res, 200, result)
  } catch (error) {
    if (error instanceof SearchError) {
      const status = error.failure.error === 'config' ? 500 : error.failure.error === 'rate_limit' ? 429 : error.failure.error === 'upstream' ? 502 : 400
      send(res, status, error.failure)
      return
    }
    throw error
  }
}

export async function handleSuggest(req: IncomingMessage, res: ServerResponse, keys: ApiKeys) {
  if (req.method !== 'GET') {
    send(res, 405, { error: 'invalid', message: 'Use GET.' })
    return
  }
  const query = new URL(req.url || '/', 'http://localhost').searchParams.get('q') || ''
  try {
    const suggestions = await suggestAddresses(query, keys.googleMapsApiKey)
    send(res, 200, { suggestions })
  } catch (error) {
    if (error instanceof SearchError) {
      send(res, error.failure.error === 'config' ? 500 : 502, error.failure)
      return
    }
    throw error
  }
}

function endpoint(value: unknown) {
  if (!value || typeof value !== 'object') return {}
  const record = value as Record<string, unknown>
  return {
    query: typeof record.query === 'string' ? record.query : undefined,
    label: typeof record.label === 'string' ? record.label : undefined,
    lat: typeof record.lat === 'number' ? record.lat : undefined,
    lng: typeof record.lng === 'number' ? record.lng : undefined,
    placeId: typeof record.placeId === 'string' ? record.placeId : undefined,
  }
}

function readBody(req: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 10_000) {
        reject(new Error('too_large'))
        req.destroy()
        return
      }
      chunks.push(Buffer.from(chunk))
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  if (res.writableEnded) return
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}
