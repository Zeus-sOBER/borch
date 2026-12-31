/**
 * lib/fc/article-prompt.js — soccer prompts for the FC 27 article writer
 * Pure functions: league data in, prompt text out. No database or AI call.
 */
import { formFor, streakFor, headToHead, gameStories, resultFor } from './article-stories.js'

export const ARTICLE_TYPES = {
  'matchday-recap': 'Matchday Recap',
  'power-rankings': 'Power Rankings',
  'league-preview': 'League Preview',
  'match-preview': 'Match Preview',
  'team-spotlight': 'Team Spotlight',
  'rivalry-breakdown': 'Rivalry Breakdown',
  custom: 'Feature Story',
}

const RECENT_LIMIT = 25
const UPCOMING_LIMIT = 12

const side = s => `${s.team} (${s.player})`
const signed = n => (n > 0 ? `+${n}` : `${n}`)
const fixtureLine = g => `Matchday ${g.matchday}: ${side(g.home)} vs ${side(g.away)}`

function resultLine({ game: g, winner, isDraw, tags }) {
  const outcome = isDraw ? 'draw' : `${winner.player} won`
  const notes = tags.filter(t => t !== 'draw')
  return `Matchday ${g.matchday}: ${side(g.home)} ${g.home_score}-${g.away_score} ${side(g.away)}, ${outcome}` +
    (notes.length ? ` [${notes.join(', ')}]` : '')
}

const record = r => `${r.won}W ${r.drawn}D ${r.lost}L, goals ${r.goals_for}-${r.goals_against} (${signed(r.goal_difference)}), ${r.points} pts from ${r.played} played`

function playerTable(league) {
  return league.standings.players.map(r => `${r.position}. ${r.player}: ${record(r)}`).join('\n')
}

function teamTable(league) {
  return league.standings.teams.map(r => `${r.position}. ${r.team} (${r.player}): ${record(r)}`).join('\n')
}

function profiles(league) {
  return league.players.map(p => {
    const squad = league.slots
      .map(s => (p.teams?.[s.key] ? `${p.teams[s.key].name} (${s.label})` : null))
      .filter(Boolean)
    const left = league.games.filter(g => !g.played && (g.home.player_id === p.id || g.away.player_id === p.id)).length
    return [
      `${p.name}`,
      `  Drafted teams: ${squad.join(', ') || 'none yet'}`,
      `  Last five, oldest first: ${formFor(league.games, 'player_id', p.id) || 'no games yet'}`,
      `  Current run: ${streakFor(league.games, 'player_id', p.id) || 'nothing notable'}`,
      `  Games left: ${left}`,
    ].join('\n')
  }).join('\n')
}

function rivalries(league) {
  const lines = []
  league.players.forEach((a, i) => league.players.slice(i + 1).forEach(b => {
    const h = headToHead(league.games, a.id, b.id)
    lines.push(h.meetings.length
      ? `${a.name} vs ${b.name}: ${a.name} has ${h.won}W ${h.drawn}D ${h.lost}L, goals ${h.goalsFor}-${h.goalsAgainst}`
      : `${a.name} vs ${b.name}: not yet played`)
  }))
  return lines.join('\n')
}

const bySoonest = (a, b) => a.matchday - b.matchday || (a.id > b.id ? 1 : -1)
const forMatchday = (games, matchday) => (matchday ? games.filter(g => g.matchday === matchday) : games)

function leagueData(league) {
  const stories = gameStories(league.games)
  const upcoming = league.games.filter(g => !g.played).sort(bySoonest)
  const { total, played, remaining } = league.summary
  return `SEASON PROGRESS: ${played} of ${total} games played, ${remaining} left.

PLAYER TABLE (this decides the title):
${playerTable(league) || 'No players yet.'}

TEAM TABLE:
${teamTable(league) || 'No teams yet.'}

PLAYERS AND THEIR TEAMS:
${profiles(league) || 'No players yet.'}

HEAD TO HEAD BETWEEN PLAYERS:
${rivalries(league) || 'Not enough players yet.'}

LATEST RESULTS, newest first${stories.length > RECENT_LIMIT ? ` (last ${RECENT_LIMIT} of ${stories.length})` : ''}:
${stories.slice(-RECENT_LIMIT).reverse().map(resultLine).join('\n') || 'No games played yet.'}

NEXT FIXTURES${upcoming.length > UPCOMING_LIMIT ? ` (first ${UPCOMING_LIMIT} of ${upcoming.length})` : ''}:
${upcoming.slice(0, UPCOMING_LIMIT).map(fixtureLine).join('\n') || 'None left.'}`
}

export function buildSystemPrompt(league, memoryText) {
  return `You are the lead soccer writer for a private EA Sports FC 27 league played between friends on the game. Write like a sharp British football columnist: lively, personal, with light banter between the friends.

HOW THIS LEAGUE WORKS
- The people in the league are called players. Each drafts five teams: one Premier League, one Spanish, one German, one international and one wildcard. The international team is a national team.
- A player controls their own team in every game, so a team's result is its player's result.
- A win is 3 points, a draw is 1 point each, a loss is 0, as in the Premier League. A draw is a real result: never describe it as a win or a loss for either side.
- The title goes to the player, not a team: a player's points are the combined points of their five teams. The team table is only for colour. There are no playoffs, rounds of elimination or overtime.

RULES
1. Use only the data below. The database holds final scores and nothing else, so never invent goalscorers, assists, minutes, possession, cards, injuries, transfers, crowds or quotes. Tell the story through scores, points, form and matchups.
2. If a game is not listed as a result, it has not been played. Do not predict an exact score.
3. A real club's or country's real-life news and results are not part of this league. Do not bring them in.
4. Name the player with their team, for example "Arsenal, in Sam's hands".
5. Use soccer terms: match, goals, clean sheet, table, matchday. No American football terms.
6. Form letters are W, D and L with the latest result last.
7. Start with a headline on its own line as "# Headline", then the article. Use "##" for section headings. No notes about these instructions.

LEAGUE DATA
${leagueData(league)}

EARLIER ARTICLES, newest first (continue their running jokes and storylines without repeating them; where an old article disagrees with the league data, the league data is right):
${memoryText || 'None yet. This is the first article of the season.'}`
}

function matchPreview(league, game) {
  const block = s => {
    const row = league.standings.teams.find(r => r.team_id === s.team_id)
    return `${side(s)}
  This team: ${row ? record(row) : 'no games yet'}; form ${formFor(league.games, 'team_id', s.team_id) || 'no games yet'}
  This player: form ${formFor(league.games, 'player_id', s.player_id) || 'no games yet'}; ${streakFor(league.games, 'player_id', s.player_id) || 'no notable run'}`
  }
  const h = headToHead(league.games, game.home.player_id, game.away.player_id)
  const sameTeams = gameStories(h.meetings).filter(({ game: g }) =>
    [g.home.team_id, g.away.team_id].includes(game.home.team_id) &&
    [g.home.team_id, g.away.team_id].includes(game.away.team_id))

  return `Write a 300 to 450 word preview of this match.

${fixtureLine(game)}

${block(game.home)}

${block(game.away)}

MEETINGS BETWEEN THESE TWO PLAYERS: ${h.meetings.length
    ? `${game.home.player} has ${h.won}W ${h.drawn}D ${h.lost}L`
    : 'none yet'}
MEETINGS BETWEEN THESE TWO TEAMS:
${sameTeams.map(resultLine).join('\n') || 'none yet'}

Cover what is at stake in the table, both players' form and their history. Give each side two short "Keys to the match" grounded in the data. End with one line on what a win, or a draw, would mean.`
}

/** Returns { prompt } or { error } when the request cannot be written about. */
export function buildUserPrompt(league, { articleType, matchday, gameId, customPrompt }) {
  const stories = gameStories(league.games)

  switch (articleType) {
    case 'matchday-recap': {
      const covered = stories.filter(s => !matchday || s.game.matchday === matchday)
      if (!covered.length) return { error: `No results to recap yet${matchday ? ` for matchday ${matchday}` : ''}.` }
      const results = (matchday ? covered : covered.slice(-10)).map(resultLine).join('\n')
      return { prompt: `Write a 400 to 600 word recap of ${matchday ? `matchday ${matchday}` : 'the latest results'}.

RESULTS TO COVER:
${results}

Include: an opening on the biggest story, "Match of the day", "Who gained, who slipped" covering points won and dropped (a draw can be either), "Stat of the day" from the data, and "What's next" from the next fixtures.` }
    }
    case 'power-rankings':
      if (!stories.length) return { error: 'Power rankings need at least one result.' }
      return { prompt: `Write 400 to 600 words of power rankings after ${matchday ? `matchday ${matchday}` : 'the latest results'}. Rank all ${league.players.length} players, one section each, on form as well as points, and say when your order differs from the table. Mention each player's best and worst performing drafted team where they have played. End with "Under pressure": who most needs points and why.` }
    case 'league-preview': {
      const next = forMatchday(league.games.filter(g => !g.played), matchday).sort(bySoonest)
      if (!next.length) return { error: `No unplayed games${matchday ? ` on matchday ${matchday}` : ' left'} to preview.` }
      return { prompt: `Write a 400 to 600 word preview of the coming matches.

MATCHES TO PREVIEW (the only source for who plays whom):
${next.slice(0, 10).map(fixtureLine).join('\n')}

Give each match two or three sentences on form, history and what the points would mean. Finish with "Match to watch".` }
    }
    case 'match-preview': {
      const game = league.games.find(g => g.id === gameId)
      if (!game) return { error: 'Choose a match to preview.' }
      if (game.played) return { error: 'That match has already been played.' }
      return { prompt: matchPreview(league, game) }
    }
    case 'team-spotlight':
      if (!stories.length) return { error: 'A team spotlight needs at least one result.' }
      return { prompt: `Write a 300 to 450 word spotlight on the drafted team with the most interesting season so far, judged from the team table and results. Cover its results, what it has done for its player's league position, how it compares with that player's other four teams, and its next fixture if listed.

RESULTS BY TEAM:
${league.standings.teams.filter(t => t.played).map(t => `${t.team} (${t.player}): ${stories
        .filter(s => [s.game.home.team_id, s.game.away.team_id].includes(t.team_id))
        .map(s => `${resultFor(s.game, 'team_id', t.team_id)} ${s.game.home.team} ${s.game.home_score}-${s.game.away_score} ${s.game.away.team}`)
        .join('; ')}`).join('\n')}` }
    case 'rivalry-breakdown':
      if (league.players.length < 2) return { error: 'A rivalry needs at least two players.' }
      return { prompt: 'Write a 400 to 550 word breakdown of the best rivalry between two players, chosen from the head to head records and how close they are in the table. Cover how it stands, the results that shaped it, which drafted teams swing it, and what their remaining games could change. End with one line they would both send to the group chat.' }
    case 'custom':
      if (!customPrompt?.trim()) return { error: 'Describe what the custom article should be about.' }
      return { prompt: `Write an article of up to 600 words following the commissioner's request below. If it asks for something the league data does not show, say so in the article instead of making it up.

REQUEST:
${customPrompt.trim()}` }
    default:
      return { error: `Unknown article type. Use one of: ${Object.keys(ARTICLE_TYPES).join(', ')}.` }
  }
}

/** Splits "# Headline" from the body, with a plain title when it is missing. */
export function splitHeadline(text, articleType, matchday) {
  const match = text.trim().match(/^#\s+(.+)\n+([\s\S]+)$/)
  if (match) return { title: match[1].replace(/\*+/g, '').trim().slice(0, 200), content: match[2].trim() }
  return { title: ARTICLE_TYPES[articleType] + (matchday ? `, Matchday ${matchday}` : ''), content: text.trim() }
}
