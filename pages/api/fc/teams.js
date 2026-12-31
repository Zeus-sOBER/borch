// PUT /api/fc/teams { pin, player_id, teams: { slot: name | null } }
// Commissioner only. Slots left out are not touched. A pick can change until
// that team has a result; null clears a pick that has no games.
import { requireCommissioner } from '../../../lib/fc/auth.js'
import { fcDb, run } from '../../../lib/fc/db.js'
import { HttpError, requireId, requireName, route } from '../../../lib/fc/http.js'
import { getCurrentSeason } from '../../../lib/fc/league.js'
import { SLOT_KEYS, SLOTS } from '../../../lib/fc/slots.js'

const label = slot => SLOTS.find(s => s.key === slot).label

export default route({
  async PUT(body) {
    await requireCommissioner(body)
    const playerId = requireId(body.player_id, 'player_id')
    const picks = body.teams && typeof body.teams === 'object' ? Object.entries(body.teams) : []
    if (!picks.length) throw new HttpError(400, 'teams is required')

    const save = []
    const clear = []
    for (const [slot, value] of picks) {
      if (!SLOT_KEYS.includes(slot)) throw new HttpError(400, `Unknown draft slot: ${slot}`)
      if (value === null) clear.push(slot)
      else save.push({ slot, name: requireName(value, `${label(slot)} team`) })
    }

    const db = fcDb()
    const season = await getCurrentSeason(db)
    if (!await run(db.from('fc_players').select('id').eq('id', playerId).maybeSingle())) {
      throw new HttpError(404, 'Player not found')
    }
    const current = await run(
      db.from('fc_teams').select('id, slot, name').eq('season_id', season.id).eq('player_id', playerId)
    )
    const changing = current.filter(t =>
      clear.includes(t.slot) || save.some(s => s.slot === t.slot && s.name !== t.name))
    if (changing.length) {
      const ids = changing.map(t => t.id).join(',')
      const results = await run(
        db.from('fc_games').select('home_team_id, away_team_id')
          .or(`home_team_id.in.(${ids}),away_team_id.in.(${ids})`)
          .not('home_score', 'is', null)
      )
      const locked = changing.find(t => results.some(g => g.home_team_id === t.id || g.away_team_id === t.id))
      if (locked) throw new HttpError(409, `${locked.name} has already played, so that pick is locked`)
    }

    if (clear.length) {
      await run(db.from('fc_teams').delete().eq('season_id', season.id).eq('player_id', playerId).in('slot', clear))
    }
    if (save.length) {
      await run(db.from('fc_teams').upsert(
        save.map(s => ({ ...s, season_id: season.id, player_id: playerId })),
        { onConflict: 'season_id,player_id,slot' }
      ))
    }
    return { ok: true }
  },
})
