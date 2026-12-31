// PATCH /api/fc/games
// { pin | player_key, id, home_score, away_score } - enter a result
// { pin, id, clear: true }                         - undo a result
// Players can enter their own unplayed games. Corrections need the PIN.
import { authenticate } from '../../../lib/fc/auth.js'
import { fcDb, run } from '../../../lib/fc/db.js'
import { HttpError, requireId, route } from '../../../lib/fc/http.js'
import { isPlayed } from '../../../lib/fc/standings.js'

// Only real integers. Number('') is 0, which would turn a blank into a 0-0.
const isScore = n => Number.isInteger(n) && n >= 0 && n <= 99

export default route({
  async PATCH(body) {
    const who = await authenticate(body)
    const id = requireId(body.id, 'Game id')
    const clear = body.clear === true
    if (!clear && !(isScore(body.home_score) && isScore(body.away_score))) {
      throw new HttpError(400, 'Both scores are required, as whole numbers from 0 to 99')
    }

    const db = fcDb()
    const game = await run(db.from('fc_games').select('*').eq('id', id).maybeSingle())
    if (!game) throw new HttpError(404, 'Game not found')

    const isPlayer = who.role === 'player'
    const alreadyEntered = 'This result is already entered. Ask the commissioner to change it.'
    if (isPlayer) {
      if (![game.home_player_id, game.away_player_id].includes(who.player_id)) {
        throw new HttpError(403, 'You can only enter results for your own games')
      }
      if (clear || isPlayed(game)) throw new HttpError(403, alreadyEntered)
    }

    let update = db.from('fc_games').update(clear
      ? { home_score: null, away_score: null, played_at: null }
      : {
          home_score: body.home_score,
          away_score: body.away_score,
          played_at: game.played_at || new Date().toISOString(),
        }).eq('id', id)
    // If both players submit at once, only the first one counts.
    if (isPlayer) update = update.is('home_score', null)
    const saved = await run(update.select('id'))
    if (!saved.length) throw new HttpError(409, alreadyEntered)
    return { ok: true }
  },
})
