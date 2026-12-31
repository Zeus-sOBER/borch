import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLeague } from '../../lib/fc/league.js'

const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Ben' }, { id: 3, name: 'Cy' }]
const teams = players.flatMap(p => ['premier_league', 'wildcard'].map((slot, i) => ({
  id: p.id * 10 + i, player_id: p.id, slot, name: `${p.name} ${slot}`,
})))
let nextId = 1
const game = (home, away, home_score = null, away_score = null, h = 0, a = 0) => ({
  id: nextId++, matchday: 1, home_player_id: home, away_player_id: away,
  home_team_id: home * 10 + h, away_team_id: away * 10 + a, home_score, away_score,
  played_at: home_score == null ? null : '2026-12-31T00:00:00Z',
})
const league = games => buildLeague({ season: { id: 1 }, players, teams, games })
const row = (l, id) => l.standings.players.find(r => r.player_id === id)

test('win is 3 points, loss is 0', () => {
  const l = league([game(1, 2, 2, 1)])
  assert.deepEqual(row(l, 1), {
    player_id: 1, player: 'Ana', position: 1, played: 1, won: 1, drawn: 0, lost: 0,
    goals_for: 2, goals_against: 1, goal_difference: 1, points: 3,
  })
  assert.equal(row(l, 2).points, 0)
  assert.equal(row(l, 2).lost, 1)
})

test('a draw gives both players 1 point and no loss', () => {
  const l = league([game(1, 2, 2, 2)])
  for (const id of [1, 2]) {
    const { points, drawn, lost, won } = row(l, id)
    assert.deepEqual({ points, drawn, lost, won }, { points: 1, drawn: 1, lost: 0, won: 0 })
  }
})

test('0-0 is a played draw; a game without scores is not played', () => {
  const l = league([game(1, 2, 0, 0), game(1, 3)])
  assert.deepEqual(l.games.map(g => g.played), [true, false])
  assert.deepEqual(l.summary, { total: 2, played: 1, remaining: 1 })
  assert.equal(row(l, 1).played, 1)
  assert.equal(row(l, 1).points, 1)
  assert.equal(row(l, 3).played, 0)
})

test('ties break on goal difference, then goals scored', () => {
  const byDifference = league([game(1, 3, 1, 0), game(2, 3, 3, 0)])
  assert.deepEqual(byDifference.standings.players.map(r => r.player_id), [2, 1, 3])
  const byGoals = league([game(1, 3, 1, 0), game(2, 3, 4, 3)])
  assert.deepEqual(byGoals.standings.players.map(r => r.player_id), [2, 1, 3])
})

test('players level on everything share a position', () => {
  assert.deepEqual(league([]).standings.players.map(r => r.position), [1, 1, 1])
  assert.deepEqual(league([game(1, 2, 1, 1)]).standings.players.map(r => r.position), [1, 1, 3])
})

test('player table adds up all their teams; team table keeps them apart', () => {
  const l = league([game(1, 2, 2, 0, 0, 0), game(2, 1, 1, 1, 0, 1)])
  assert.equal(row(l, 1).points, 4)
  const team = id => l.standings.teams.find(r => r.team_id === id)
  assert.equal(team(10).points, 3)
  assert.equal(team(11).points, 1)
  assert.equal(team(10).player, 'Ana')
})
