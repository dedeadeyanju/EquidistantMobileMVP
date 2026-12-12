import type { IncomingMessage, ServerResponse } from 'node:http'
import { apiKeysFromEnv, handleSuggest } from '../server/httpApi'

export const maxDuration = 15

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleSuggest(req, res, apiKeysFromEnv())
}
