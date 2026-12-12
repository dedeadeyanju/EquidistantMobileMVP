import type { IncomingMessage, ServerResponse } from 'node:http'
import { apiKeysFromEnv, handleSearch } from '../server/httpApi'

export const maxDuration = 60

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleSearch(req, res, apiKeysFromEnv())
}
