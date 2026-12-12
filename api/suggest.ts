import type { IncomingMessage, ServerResponse } from 'node:http'
import { apiKeysFromEnv, handleSuggest } from '../server/httpApi.js'

export const maxDuration = 10

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleSuggest(req, res, apiKeysFromEnv())
}
