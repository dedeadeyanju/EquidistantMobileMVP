import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'
import { SearchError, searchPlaces, suggestAddresses } from './search'

export function equidistantApi(mode: string): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      const path = req.url?.split('?')[0]
      if (path !== '/api/search' && path !== '/api/suggest') return next()
      const task = path === '/api/suggest' ? handleSuggest(req, res, mode) : handle(req, res, mode)
      void task.catch((error) => {
        console.error('[search] plugin', error instanceof Error ? error.name : 'error')
        send(res, 500, { error: 'upstream', message: 'Something went wrong. Try again.' })
      })
    })
  }

  return {
    name: 'equidistant-api',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}

async function handle(req: IncomingMessage, res: ServerResponse, mode: string) {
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
  const env = credentials(mode)
  try {
    const result = await searchPlaces(
      {
        from: endpoint(payload.from),
        to: endpoint(payload.to),
      },
      env,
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

async function handleSuggest(req: IncomingMessage, res: ServerResponse, mode: string) {
  if (req.method !== 'GET') {
    send(res, 405, { error: 'invalid', message: 'Use GET.' })
    return
  }
  const query = new URL(req.url || '/', 'http://localhost').searchParams.get('q') || ''
  const env = credentials(mode)
  try {
    const suggestions = await suggestAddresses(query, env.googleMapsApiKey)
    send(res, 200, { suggestions })
  } catch (error) {
    if (error instanceof SearchError) {
      send(res, error.failure.error === 'config' ? 500 : 502, error.failure)
      return
    }
    throw error
  }
}

function credentials(mode: string) {
  const file = loadEnv(mode, process.cwd(), '')
  return {
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || file.GOOGLE_MAPS_API_KEY || '',
    tflAppId: process.env.TFL_APP_ID || file.TFL_APP_ID || '',
    tflAppKey: process.env.TFL_APP_KEY || file.TFL_APP_KEY || '',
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
