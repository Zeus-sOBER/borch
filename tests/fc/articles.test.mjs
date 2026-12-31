import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLeague } from '../../lib/fc/league.js'
import { SLOT_KEYS } from '../../lib/fc/slots.js'
import { analyzeGame, formFor, streakFor, headToHead, gameStories } from '../../lib/fc/article-stories.js'
import { ARTICLE_TYPES, buildSystemPrompt, buildUserPrompt, splitHeadline } from '../../lib/fc/article-prompt.js'
import { articleEmbed, postArticle } from '../../lib/fc/article-discord.js'

const NAMES = [
  ['Arsenal', 'Real Madrid', 'Bayern Munich', 'France', 'Inter'],
  ['Liverpool', 'Barcelona', 'Dortmund', 'Brazil', 'PSG'],
  ['Chelsea', 'Sevilla', 'Leverkusen', 'Spain', 'Napoli'],
]
const players = ['Ana', 'Ben', 'Cy'].map((name, i) => ({ id: i + 1, name }))
const teams = players.flatMap((p, i) => SLOT_KEYS.map((slot, j) => (
  { id: p.id * 10 + j, player_id: p.id, slot, name: NAMES[i][j] })))

let nextId = 1
// Teams are player_id * 10 + slot number. No score means not played yet.
function game(matchday, homeTeam, awayTeam, hs = null, as = null) {
  const id = nextId++
  return {
    id, matchday,
    home_player_id: Math.floor(homeTeam / 10), away_player_id: Math.floor(awayTeam / 10),
    home_team_id: homeTeam, away_team_id: awayTeam, home_score: hs, away_score: as,
    played_at: hs === null ? null : new Date(Date.UTC(2027, 0, id)).toISOString(),
  }
}
const season = { id: 1, name: 'Season 1', games_per_team: 1 }
const league = buildLeague({ season, players, teams, games: [
  game(1, 10, 20, 0, 0), // Ana 0-0 Ben
  game(1, 30, 11, 1, 5), // Cy 1-5 Ana
  game(1, 21, 31, 2, 2), // Ben 2-2 Cy
  game(2, 12, 22, 3, 0), // Ana 3-0 Ben
  game(2, 32, 13),
] })
const empty = buildLeague({ season, players: [], teams: [], games: [] })

test('a draw has no winner, home or away', () => {
  const [goalless, , scoreDraw] = gameStories(league.games)
  for (const s of [goalless, scoreDraw]) {
    assert.equal(s.winner, null)
    assert.equal(s.loser, null)
  }
  assert.deepEqual(goalless.tags, ['goalless draw'])
  assert.deepEqual(scoreDraw.tags, ['draw'])
})

test('a win names the right side and tags the score', () => {
  const story = gameStories(league.games)[1]
  assert.equal(story.winner.player, 'Ana')
  assert.deepEqual(story.tags, ['thrashing'])
  assert.ok(gameStories(league.games)[3].tags.includes('clean sheet'))
})

test('an upset needs a real gap and real records', () => {
  const g = { ...league.games[0], home_score: 1, away_score: 0 }
  assert.ok(analyzeGame(g, { 1: { points: 1, played: 3 }, 2: { points: 7, played: 3 } }).tags.includes('upset'))
  assert.ok(!analyzeGame(g, { 1: { points: 0, played: 1 }, 2: { points: 4, played: 2 } }).tags.includes('upset'))
})

test('form, streaks and head to head count draws', () => {
  assert.equal(formFor(league.games, 'player_id', 1), 'DWW')
  assert.equal(formFor(league.games, 'player_id', 2), 'DDL')
  assert.equal(streakFor(league.games, 'player_id', 1), 'won 2 in a row, unbeaten in 3')
  assert.equal(streakFor(league.games, 'player_id', 2), 'without a win in 3')
  const { meetings, ...h } = headToHead(league.games, 1, 2)
  assert.deepEqual(h, { won: 1, drawn: 1, lost: 0, goalsFor: 3, goalsAgainst: 0 })
})

test('the prompt carries points, draws, all five teams and memory', () => {
  const p = buildSystemPrompt(league, '- "Old story": text')
  assert.match(p, /1\. Ana: 2W 1D 0L, goals 8-1 \(\+7\), 7 pts from 3 played/)
  assert.match(p, /Arsenal \(Ana\) 0-0 Liverpool \(Ben\), draw \[goalless draw\]/)
  for (const team of NAMES[0]) assert.ok(p.includes(team))
  assert.match(p, /Old story/)
  assert.doesNotMatch(p, /undefined|null|NaN|\[object/)
  assert.doesNotMatch(buildSystemPrompt(empty, ''), /undefined|null|NaN|\[object/)
})

test('every article type builds, or explains why it cannot', () => {
  for (const articleType of Object.keys(ARTICLE_TYPES)) {
    const ok = buildUserPrompt(league, { articleType, gameId: 5, customPrompt: 'Roast Ben' })
    assert.ok(ok.prompt, articleType)
    assert.doesNotMatch(ok.prompt, /undefined|null|NaN|\[object/)
    assert.ok(buildUserPrompt(empty, { articleType }).error, articleType)
  }
  assert.ok(buildUserPrompt(league, { articleType: 'match-preview', gameId: 1 }).error)
  assert.ok(buildUserPrompt(league, { articleType: 'matchday-recap', matchday: 2 }).prompt.includes('3-0'))
  assert.ok(buildUserPrompt(league, { articleType: 'nope' }).error)
})

test('the headline becomes the title', () => {
  assert.deepEqual(splitHeadline('# Ana **cruises**\n\nText', 'custom'), { title: 'Ana cruises', content: 'Text' })
  assert.deepEqual(splitHeadline('Text', 'matchday-recap', 2), { title: 'Matchday Recap, Matchday 2', content: 'Text' })
})

test('Discord posting is off until a channel is set', async () => {
  delete process.env.FC_DISCORD_WEBHOOK_URL
  delete process.env.FC_DISCORD_USE_MAIN
  const article = { article_type: 'custom', matchday: null, title: 'T', content: '@everyone hi' }
  assert.equal((await postArticle(article)).sent, false)
  assert.deepEqual(articleEmbed(article).allowed_mentions, { parse: [] })
})
