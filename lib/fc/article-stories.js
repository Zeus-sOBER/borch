/**
 * lib/fc/article-stories.js — turns FC 27 results into storylines
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure functions, no database. The soccer counterpart of analyzeGame and
 * buildCoachMomentum in lib/narrative.js, which cannot be reused: they have no
 * draw, so a level score is recorded as an away win.
 *
 * Everything is worked out from the current results each time an article is
 * written, so correcting a score also corrects the story.
 *
 * A game has the shape returned by GET /api/fc/league:
 *   { id, matchday, home: { player_id, player, team_id, team }, away: {same},
 *     home_score, away_score, played, played_at }
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** Played games, oldest first. Games can be played out of matchday order. */
export function playedGames(games = []) {
  return games
    .filter(g => g.played)
    .sort((a, b) =>
      (Date.parse(a.played_at) || 0) - (Date.parse(b.played_at) || 0) ||
      (a.matchday ?? 0) - (b.matchday ?? 0) ||
      (a.id > b.id ? 1 : -1))
}

/**
 * Describe one played game. For a draw, winner and loser are both null.
 * pointsBefore maps player_id to { points, played } ahead of this game.
 */
export function analyzeGame(game, pointsBefore = {}) {
  const { home_score: hs, away_score: as } = game
  const margin = Math.abs(hs - as)
  const isDraw = margin === 0
  const winner = isDraw ? null : hs > as ? game.home : game.away
  const loser = isDraw ? null : hs > as ? game.away : game.home

  const tags = []
  if (isDraw) tags.push(hs === 0 ? 'goalless draw' : 'draw')
  if (margin === 1) tags.push('one-goal game')
  if (margin >= 4) tags.push('thrashing')
  if (!isDraw && Math.min(hs, as) === 0) tags.push('clean sheet')
  if (hs + as >= 7) tags.push('goal fest')

  if (winner) {
    const w = pointsBefore[winner.player_id]
    const l = pointsBefore[loser.player_id]
    // Only call it an upset once both have a real record behind them.
    if (w?.played >= 3 && l?.played >= 3 && l.points - w.points >= 4) tags.push('upset')
  }
  return { winner, loser, isDraw, margin, tags }
}

/** 'W', 'D' or 'L' for one side; key is 'player_id' or 'team_id'. */
export function resultFor(game, key, id) {
  const isHome = game.home[key] === id
  const mine = isHome ? game.home_score : game.away_score
  const theirs = isHome ? game.away_score : game.home_score
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'D'
}

const involves = (game, key, id) => game.home[key] === id || game.away[key] === id

/** Last five results, oldest first, e.g. "WDLWW". */
export function formFor(games, key, id) {
  return playedGames(games)
    .filter(g => involves(g, key, id))
    .slice(-5)
    .map(g => resultFor(g, key, id))
    .join('')
}

/** Current run in plain words, or null when there is nothing worth saying. */
export function streakFor(games, key, id) {
  const results = playedGames(games).filter(g => involves(g, key, id)).map(g => resultFor(g, key, id))
  const run = test => {
    let n = 0
    while (n < results.length && test(results[results.length - 1 - n])) n++
    return n
  }
  const wins = run(r => r === 'W')
  const losses = run(r => r === 'L')
  const draws = run(r => r === 'D')
  const unbeaten = run(r => r !== 'L')
  const winless = run(r => r !== 'W')

  if (wins >= 2 && unbeaten === wins) return `won ${wins} in a row`
  if (losses >= 2 && winless === losses) return `lost ${losses} in a row`
  if (wins >= 2) return `won ${wins} in a row, unbeaten in ${unbeaten}`
  if (losses >= 2) return `lost ${losses} in a row, without a win in ${winless}`
  if (draws >= 2) return `drawn ${draws} in a row`
  if (unbeaten >= 3) return `unbeaten in ${unbeaten}`
  if (winless >= 3) return `without a win in ${winless}`
  return null
}

/** Record between two players across all their teams. */
export function headToHead(games, idA, idB) {
  const meetings = playedGames(games).filter(g =>
    involves(g, 'player_id', idA) && involves(g, 'player_id', idB))
  const record = { won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, meetings }
  for (const g of meetings) {
    const r = resultFor(g, 'player_id', idA)
    record[r === 'W' ? 'won' : r === 'L' ? 'lost' : 'drawn']++
    const isHome = g.home.player_id === idA
    record.goalsFor += isHome ? g.home_score : g.away_score
    record.goalsAgainst += isHome ? g.away_score : g.home_score
  }
  return record
}

/** Every played game, oldest first, with its story tags. */
export function gameStories(games) {
  const before = {}
  return playedGames(games).map(game => {
    const story = analyzeGame(game, before)
    for (const side of [game.home, game.away]) {
      const now = before[side.player_id] || { points: 0, played: 0 }
      const r = resultFor(game, 'player_id', side.player_id)
      before[side.player_id] = {
        points: now.points + (r === 'W' ? 3 : r === 'D' ? 1 : 0),
        played: now.played + 1,
      }
    }
    return { game, ...story }
  })
}
