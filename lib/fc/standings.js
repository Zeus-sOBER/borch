// League tables, always computed from the results so they cannot drift.

export const POINTS = { win: 3, draw: 1, loss: 0 }

// Never test a score for truthiness: 0-0 is a real result.
export const isPlayed = game => game.home_score != null && game.away_score != null

/**
 * entries: [{ id, name, ...anything to keep on the row }]
 * sideId(game, 'home' | 'away') returns the entry id for that side.
 * Order: points, goal difference, goals scored. Entries level on all three
 * share a position and are listed by name.
 */
export function computeStandings(entries, games, sideId) {
  const rows = new Map(entries.map(e => [e.id, {
    entry: e, played: 0, won: 0, drawn: 0, lost: 0, goals_for: 0, goals_against: 0,
  }]))

  const record = (row, scored, conceded) => {
    if (!row) return
    row.played++
    row.goals_for += scored
    row.goals_against += conceded
    if (scored > conceded) row.won++
    else if (scored === conceded) row.drawn++
    else row.lost++
  }
  for (const g of games) {
    if (!isPlayed(g)) continue
    record(rows.get(sideId(g, 'home')), g.home_score, g.away_score)
    record(rows.get(sideId(g, 'away')), g.away_score, g.home_score)
  }

  const table = [...rows.values()].map(({ entry, ...r }) => ({
    ...entry,
    ...r,
    goal_difference: r.goals_for - r.goals_against,
    points: r.won * POINTS.win + r.drawn * POINTS.draw + r.lost * POINTS.loss,
  }))
  const compare = (a, b) =>
    b.points - a.points || b.goal_difference - a.goal_difference || b.goals_for - a.goals_for
  table.sort((a, b) => compare(a, b) || a.name.localeCompare(b.name))
  table.forEach((row, i) => {
    row.position = i > 0 && compare(table[i - 1], row) === 0 ? table[i - 1].position : i + 1
  })
  return table
}
