import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { fcDb, run } from './db.js'
import { HttpError } from './http.js'

const sha256 = text => createHash('sha256').update(text).digest()

export const hashKey = key => sha256(key).toString('hex')

/** A personal key for a player. Only its hash is stored. */
export function newPlayerKey() {
  const key = randomBytes(24).toString('base64url')
  return { key, hash: hashKey(key) }
}

/**
 * Who is making this request? Throws unless the body has a valid commissioner
 * `pin` or `player_key`.
 */
export async function authenticate(body) {
  if (body.pin != null) {
    // No fallback PIN: the repository is where a default would leak.
    const expected = process.env.COMMISSIONER_PIN
    if (!expected) throw new HttpError(503, 'COMMISSIONER_PIN is not set on the server')
    if (typeof body.pin !== 'string' || !timingSafeEqual(sha256(body.pin), sha256(expected))) {
      throw new HttpError(401, 'Invalid PIN')
    }
    return { role: 'commissioner', player_id: null }
  }
  if (typeof body.player_key === 'string' && body.player_key) {
    const player = await run(
      fcDb().from('fc_players').select('id').eq('key_hash', hashKey(body.player_key)).maybeSingle()
    )
    if (!player) throw new HttpError(401, 'Invalid player link')
    return { role: 'player', player_id: player.id }
  }
  throw new HttpError(401, 'A commissioner PIN or player link is required')
}

export async function requireCommissioner(body) {
  const who = await authenticate(body)
  if (who.role !== 'commissioner') throw new HttpError(403, 'Only the commissioner can do this')
  return who
}
