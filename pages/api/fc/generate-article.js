/**
 * /api/fc/generate-article — FC 27 article writer
 * Same flow as /api/generate-article: write, save, post, remember.
 *
 * POST { pin, articleType, matchday?, gameId?, customPrompt? }
 *   → { article, saved, discord: { sent, reason? } }
 */
import Anthropic from '@anthropic-ai/sdk'
import { aiRequest, getReplyText } from '../../../lib/ai'
import { requireCommissioner } from '../../../lib/fc/auth'
import { fcDb } from '../../../lib/fc/db'
import { route, HttpError } from '../../../lib/fc/http'
import { getLeague } from '../../../lib/fc/league'
import { buildSystemPrompt, buildUserPrompt, splitHeadline } from '../../../lib/fc/article-prompt'
import { getArticleMemory, rememberArticle, runArticles } from '../../../lib/fc/article-memory'
import { postArticle } from '../../../lib/fc/article-discord'

// Writing can take longer than the default function limit.
export const config = { maxDuration: 60 }

async function writeArticle(system, prompt) {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  let response
  try {
    response = await anthropic.messages.create({
      ...aiRequest('writer', 1800),
      system,
      messages: [{ role: 'user', content: prompt }],
    })
  } catch (err) {
    console.error('[fc articles] AI error:', err.message)
    throw new HttpError(502, 'The AI writer could not be reached. Try again in a minute.')
  }
  if (response.stop_reason === 'max_tokens') throw new HttpError(502, 'The article was cut off. Try again.')
  try {
    return getReplyText(response)
  } catch (err) {
    throw new HttpError(502, err.message)
  }
}

export default route({
  POST: async body => {
    await requireCommissioner(body)

    const { articleType, gameId, customPrompt } = body
    const matchday = body.matchday ?? null
    if (matchday !== null && (!Number.isSafeInteger(matchday) || matchday < 1)) {
      throw new HttpError(400, 'Matchday must be a whole number')
    }

    const db = fcDb()
    const league = await getLeague(db)
    const request = buildUserPrompt(league, { articleType, matchday, gameId, customPrompt })
    if (request.error) throw new HttpError(400, request.error)

    // Read first: if the article tables are missing, stop before paying for an article.
    const memory = await getArticleMemory(db, league.season.id)
    const text = await writeArticle(buildSystemPrompt(league, memory), request.prompt)

    const game = articleType === 'match-preview' ? league.games.find(g => g.id === gameId) : null
    const draft = {
      season_id: league.season.id,
      article_type: articleType,
      matchday: game ? game.matchday : matchday,
      ...splitHeadline(text, articleType, matchday),
    }

    let article
    try {
      article = await runArticles(db.from('fc_articles').insert(draft).select().single())
    } catch (err) {
      // Hand the text back so it is not lost, but do not announce an unsaved article.
      console.error('[fc articles] save error:', err.message)
      return { article: draft, saved: false, discord: { sent: false, reason: 'Not saved' } }
    }

    const [discord] = await Promise.all([postArticle(article), rememberArticle(db, article)])
    return { article, saved: true, discord }
  },
})
