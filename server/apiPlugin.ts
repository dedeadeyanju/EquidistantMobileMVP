import { loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'
import { handleSearch, handleSuggest } from './httpApi.js'

export function equidistantApi(mode: string): Plugin {
  const attach = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      const path = req.url?.split('?')[0]
      if (path !== '/api/search' && path !== '/api/suggest') return next()
      const keys = credentials(mode)
      const task = path === '/api/suggest' ? handleSuggest(req, res, keys) : handleSearch(req, res, keys)
      void task.catch((error) => {
        console.error('[search] plugin', error instanceof Error ? error.name : 'error')
        if (!res.writableEnded) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'upstream', message: 'Something went wrong. Try again.' }))
        }
      })
    })
  }

  return {
    name: 'equidistant-api',
    configureServer: attach,
    configurePreviewServer: attach,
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
