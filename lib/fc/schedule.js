// Schedule builder. Pure: no database, and the random source can be passed in.
//
// Each drafted team plays `gamesPerTeam` games against each other player, and a
// game counts for both players. At 2 games per team, two players meet 10 times,
// so 3 players play 30 games in total, 20 each.

function shuffle(items, random) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Team pairings for two players. Every block of `n` games uses each team once
 * per side, so each team plays exactly `gamesPerTeam` times, and no matchup
 * repeats until all n opponents have been met.
 */
function pairTeams(teamsA, teamsB, gamesPerTeam, random) {
  const n = teamsA.length
  const a = shuffle(teamsA, random)
  const b = shuffle(teamsB, random)
  const order = [...a.keys()]
  let shifts = []
  const pairings = []
  for (let round = 0; round < gamesPerTeam; round++) {
    if (!shifts.length) shifts = shuffle(order, random)
    const shift = shifts.pop()
    for (const i of shuffle(order, random)) pairings.push([a[i], b[(i + shift) % n]])
  }
  return pairings
}

const pairKey = (x, y) => [Number(x), Number(y)].sort((p, q) => p - q).join('-')

/**
 * Build games for every pair of players that has none yet. Existing games are
 * never changed, so a player added mid-season only brings new games. On each
 * matchday every pair meets once, and late joiners catch up from matchday 1.
 *
 * players: [{ id, teamIds: [five ids] }]
 * existing: rows with home_player_id and away_player_id
 */
export function buildMissingGames({ players, existing = [], gamesPerTeam = 2, random = Math.random }) {
  const scheduled = new Set(existing.map(g => pairKey(g.home_player_id, g.away_player_id)))
  const homeEdge = new Map(players.map(p => [p.id, 0])) // home games minus away games
  const count = (home, away) => {
    homeEdge.set(home, (homeEdge.get(home) || 0) + 1)
    homeEdge.set(away, (homeEdge.get(away) || 0) - 1)
  }
  existing.forEach(g => count(g.home_player_id, g.away_player_id))

  const games = []
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i], players[j]]
      if (scheduled.has(pairKey(a.id, b.id))) continue
      // Like a two-legged tie: every team has one leg at home and one away.
      // An odd last leg alternates game by game instead. Whoever has had fewer
      // home games starts at home; level pairs take turns.
      const edge = homeEdge.get(a.id) - homeEdge.get(b.id)
      const aFirst = edge === 0 ? (i + j) % 2 === 1 : edge < 0
      const n = a.teamIds.length
      pairTeams(a.teamIds, b.teamIds, gamesPerTeam, random).forEach(([teamA, teamB], k) => {
        const leg = Math.floor(k / n)
        const oddLastLeg = gamesPerTeam % 2 === 1 && leg === gamesPerTeam - 1
        const aHome = ((oddLastLeg ? k % n : leg) % 2 === 0) === aFirst
        const [home, away] = aHome ? [a, b] : [b, a]
        games.push({
          matchday: k + 1,
          home_player_id: home.id,
          away_player_id: away.id,
          home_team_id: aHome ? teamA : teamB,
          away_team_id: aHome ? teamB : teamA,
        })
        count(home.id, away.id)
      })
    }
  }
  return games
}
