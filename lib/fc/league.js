import { run } from './db.js'
import { HttpError } from './http.js'
import { SLOTS, SLOT_KEYS } from './slots.js'
import { computeStandings, isPlayed } from './standings.js'

const PAGE = 1000 // Supabase returns at most 1000 rows per request

export async function getCurrentSeason(db) {
  const season = await run(
    db.from('fc_seasons').select('id, name, games_per_team').eq('is_current', true).maybeSingle()
  )
  if (!season) throw new HttpError(503, 'No current FC season. Run database/fc-league.sql in Supabase.')
  return season
}

export async function getGames(db, seasonId) {
  const games = []
  for (;;) {
    const page = await run(
      db.from('fc_games').select('*').eq('season_id', seasonId)
        .order('matchday').order('id').range(games.length, games.length + PAGE - 1)
    )
    games.push(...page)
    if (page.length < PAGE) return games
  }
}

/** Everything the site shows. Pure, so it can be tested without a database. */
export function buildLeague({ season, players, teams, games }) {
  const playerName = new Map(players.map(p => [p.id, p.name]))
  const teamById = new Map(teams.map(t => [t.id, t]))
  const scheduled = new Set(games.flatMap(g => [g.home_player_id, g.away_player_id]))
  const played = games.filter(isPlayed).length

  const side = (g, where) => ({
    player_id: g[`${where}_player_id`],
    player: playerName.get(g[`${where}_player_id`]),
    team_id: g[`${where}_team_id`],
    team: teamById.get(g[`${where}_team_id`])?.name,
  })

  const rename = ({ id, name, ...row }) => ({ player_id: id, player: name, ...row })
  const playerRows = computeStandings(players, games, (g, w) => g[`${w}_player_id`]).map(rename)
  const teamRows = computeStandings(
    teams.map(t => ({ id: t.id, name: t.name, slot: t.slot, player_id: t.player_id, player: playerName.get(t.player_id) })),
    games,
    (g, w) => g[`${w}_team_id`]
  ).map(({ id, name, ...row }) => ({ team_id: id, team: name, ...row }))

  return {
    season,
    slots: SLOTS,
    players: players.map(p => {
      const own = teams.filter(t => t.player_id === p.id)
      return {
        id: p.id,
        name: p.name,
        teams: Object.fromEntries(SLOT_KEYS.map(slot => {
          const team = own.find(t => t.slot === slot)
          return [slot, team ? { id: team.id, name: team.name } : null]
        })),
        draft_complete: own.length === SLOT_KEYS.length,
        scheduled: scheduled.has(p.id),
      }
    }),
    games: games.map(g => ({
      id: g.id,
      matchday: g.matchday,
      home: side(g, 'home'),
      away: side(g, 'away'),
      home_score: g.home_score,
      away_score: g.away_score,
      played: isPlayed(g),
      played_at: g.played_at,
    })),
    standings: { players: playerRows, teams: teamRows },
    summary: { total: games.length, played, remaining: games.length - played },
  }
}

export async function getLeague(db) {
  const season = await getCurrentSeason(db)
  const [players, teams, games] = await Promise.all([
    run(db.from('fc_players').select('id, name').order('id')), // never select key_hash here
    run(db.from('fc_teams').select('id, player_id, slot, name').eq('season_id', season.id).order('id')),
    getGames(db, season.id),
  ])
  return buildLeague({ season, players, teams, games })
}
