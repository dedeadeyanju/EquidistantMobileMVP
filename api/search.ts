import type { IncomingMessage, ServerResponse } from 'node:http'
import { apiKeysFromEnv, handleSearch } from '../server/httpApi.js'

export const maxDuration = 10

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleSearch(req, res, apiKeysFromEnv())
}
