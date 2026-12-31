// Commissioner only.
// POST   { pin, name }                - add a player; returns their key once
// PATCH  { pin, id, name?, new_key? } - rename, or replace the key
// DELETE { pin, id }                  - only while the player has no games
import { newPlayerKey, requireCommissioner } from '../../../lib/fc/auth.js'
import { fcDb, run } from '../../../lib/fc/db.js'
import { HttpError, requireId, requireName, route } from '../../../lib/fc/http.js'

export default route({
  async POST(body) {
    await requireCommissioner(body)
    const name = requireName(body.name, 'Player name')
    const { key, hash } = newPlayerKey()
    const player = await run(fcDb().from('fc_players').insert({ name, key_hash: hash }).select('id, name').single())
    return { player, player_key: key }
  },

  async PATCH(body) {
    await requireCommissioner(body)
    const id = requireId(body.id, 'Player id')
    const changes = {}
    if (body.name !== undefined) changes.name = requireName(body.name, 'Player name')
    const fresh = body.new_key === true ? newPlayerKey() : null
    if (fresh) changes.key_hash = fresh.hash
    if (!Object.keys(changes).length) throw new HttpError(400, 'Nothing to change')
    const player = await run(
      fcDb().from('fc_players').update(changes).eq('id', id).select('id, name').maybeSingle()
    )
    if (!player) throw new HttpError(404, 'Player not found')
    return fresh ? { player, player_key: fresh.key } : { player }
  },

  async DELETE(body) {
    await requireCommissioner(body)
    const id = requireId(body.id, 'Player id')
    // The database refuses this while any game uses the player's teams.
    const removed = await run(fcDb().from('fc_players').delete().eq('id', id).select('id'))
    if (!removed.length) throw new HttpError(404, 'Player not found')
    return { ok: true }
  },
})
