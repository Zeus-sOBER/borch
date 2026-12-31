// Every write must be refused before it reaches the database. No database is
// configured here, so a route that skipped the check would fail with a 500.
import test from 'node:test'
import assert from 'node:assert/strict'
import auth from '../../pages/api/fc/auth.js'
import games from '../../pages/api/fc/games.js'
import players from '../../pages/api/fc/players.js'
import schedule from '../../pages/api/fc/schedule.js'
import teams from '../../pages/api/fc/teams.js'

async function call(handler, method, body) {
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this },
    json(data) { this.data = data; return this },
  }
  await handler({ method, body, url: '/test' }, res)
  return res
}

const writes = [
  [auth, 'POST'], [games, 'PATCH'], [players, 'POST'], [players, 'PATCH'],
  [players, 'DELETE'], [schedule, 'POST'], [teams, 'PUT'],
]

test('writes without a valid PIN are refused', async () => {
  process.env.COMMISSIONER_PIN = 'right'
  for (const [handler, method] of writes) {
    for (const body of [undefined, {}, { pin: '' }, { pin: 'wrong' }, { pin: 0 }, { pin: ['right'] }]) {
      assert.equal((await call(handler, method, body)).code, 401)
    }
  }
})

test('there is no default PIN', async () => {
  delete process.env.COMMISSIONER_PIN
  for (const pin of ['', 'undefined', 'dynasty2024']) {
    assert.equal((await call(schedule, 'POST', { pin })).code, 503)
  }
})

test('blank or invalid scores are refused, never saved as 0', async () => {
  process.env.COMMISSIONER_PIN = 'right'
  for (const score of ['', null, undefined, '0', -1, 1.5, 100, NaN]) {
    const res = await call(games, 'PATCH', { pin: 'right', id: 1, home_score: 0, away_score: score })
    assert.equal(res.code, 400)
  }
})
