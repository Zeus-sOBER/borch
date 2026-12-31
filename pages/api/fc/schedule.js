// POST /api/fc/schedule { pin, reshuffle? } - commissioner only.
// Adds games for every pair of fully drafted players that has none yet, and
// leaves existing games alone. reshuffle starts over, only before any result.
import { requireCommissioner } from '../../../lib/fc/auth.js'
import { fcDb, run } from '../../../lib/fc/db.js'
import { HttpError, route } from '../../../lib/fc/http.js'
import { getCurrentSeason, getGames } from '../../../lib/fc/league.js'
import { buildMissingGames } from '../../../lib/fc/schedule.js'
import { SLOT_KEYS } from '../../../lib/fc/slots.js'
import { isPlayed } from '../../../lib/fc/standings.js'

export default route({
  async POST(body) {
    await requireCommissioner(body)
    const db = fcDb()
    const season = await getCurrentSeason(db)
    const [teams, current] = await Promise.all([
      run(db.from('fc_teams').select('id, player_id').eq('season_id', season.id).order('id')),
      getGames(db, season.id),
    ])

    const teamIds = new Map()
    for (const t of teams) teamIds.set(t.player_id, [...(teamIds.get(t.player_id) || []), t.id])
    const players = [...teamIds]
      .filter(([, ids]) => ids.length === SLOT_KEYS.length)
      .map(([id, ids]) => ({ id, teamIds: ids }))
    if (players.length < 2) throw new HttpError(409, 'At least two players need all five teams first')

    let existing = current
    if (body.reshuffle === true && current.length) {
      if (current.some(isPlayed)) throw new HttpError(409, 'Results have been entered, so the schedule cannot be reshuffled')
      await run(db.from('fc_games').delete().eq('season_id', season.id).is('home_score', null))
      existing = []
    }

    const games = buildMissingGames({ players, existing, gamesPerTeam: season.games_per_team })
    // One insert, so either every new game is saved or none is.
    if (games.length) await run(db.from('fc_games').insert(games.map(g => ({ ...g, season_id: season.id }))))
    return { ok: true, created: games.length }
  },
})
