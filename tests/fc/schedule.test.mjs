import test from 'node:test'
import assert from 'node:assert/strict'
import { buildMissingGames } from '../../lib/fc/schedule.js'

const makePlayers = n => Array.from({ length: n }, (_, i) => ({
  id: i + 1,
  teamIds: [1, 2, 3, 4, 5].map(t => (i + 1) * 10 + t),
}))

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const of = (games, id) => games.filter(g => g.home_player_id === id || g.away_player_id === id)

test('game counts: 5 per pair, 15 for 3 players with 10 each', () => {
  for (const [n, total, each] of [[2, 5, 5], [3, 15, 10], [4, 30, 15], [5, 50, 20]]) {
    const players = makePlayers(n)
    const games = buildMissingGames({ players })
    assert.equal(games.length, total)
    for (const p of players) assert.equal(of(games, p.id).length, each)
  }
})

test('each team plays gamesPerTeam games against each other player, with no repeated matchup', () => {
  const players = makePlayers(3)
  for (let seed = 1; seed <= 50; seed++) for (const gamesPerTeam of [1, 2, 3]) {
    const games = buildMissingGames({ players, gamesPerTeam, random: seeded(seed) })
    assert.equal(games.length, 15 * gamesPerTeam)
    for (const p of players) for (const rival of players) {
      if (p === rival) continue
      for (const team of p.teamIds) {
        const opponents = games.flatMap(g =>
          g.home_team_id === team && g.away_player_id === rival.id ? [g.away_team_id]
            : g.away_team_id === team && g.home_player_id === rival.id ? [g.home_team_id] : [])
        assert.equal(opponents.length, gamesPerTeam)
        assert.equal(new Set(opponents).size, gamesPerTeam)
      }
    }
  }
})

test('teams belong to the player on their side', () => {
  const players = makePlayers(4)
  const owner = new Map(players.flatMap(p => p.teamIds.map(t => [t, p.id])))
  for (const g of buildMissingGames({ players })) {
    assert.equal(owner.get(g.home_team_id), g.home_player_id)
    assert.equal(owner.get(g.away_team_id), g.away_player_id)
    assert.notEqual(g.home_player_id, g.away_player_id)
  }
})

test('every pair meets once per matchday, over 5 matchdays', () => {
  const games = buildMissingGames({ players: makePlayers(3) })
  for (let day = 1; day <= 5; day++) assert.equal(games.filter(g => g.matchday === day).length, 3)
})

test('home games are even for 3 players', () => {
  const games = buildMissingGames({ players: makePlayers(3) })
  for (const id of [1, 2, 3]) assert.equal(games.filter(g => g.home_player_id === id).length, 5)
})

test('the schedule is random', () => {
  const players = makePlayers(3)
  assert.notDeepEqual(
    buildMissingGames({ players, random: seeded(1) }),
    buildMissingGames({ players, random: seeded(2) })
  )
})

test('adding a fourth player only adds that player\'s 15 games', () => {
  const existing = buildMissingGames({ players: makePlayers(3) })
  const before = structuredClone(existing)
  const added = buildMissingGames({ players: makePlayers(4), existing })
  assert.deepEqual(existing, before)
  assert.equal(added.length, 15)
  assert.equal(of(added, 4).length, 15)
  assert.deepEqual(buildMissingGames({ players: makePlayers(4), existing: [...existing, ...added] }), [])
})
