/**
 * lib/fc/article-memory.js — story memory for the FC 27 article writer
 * ─────────────────────────────────────────────────────────────────────────────
 * Same idea as lib/narrative.js, in its own table (fc_narrative_log) so soccer
 * and NCAA stories never mix. Results are not copied here: article-stories.js
 * reads them from the games, so a corrected score cannot leave an old story.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { run } from './db.js'
import { HttpError } from './http.js'

const EXCERPT_LENGTH = 500

/** Like run(), but names the right setup file when the article tables are missing. */
export async function runArticles(query) {
  try {
    return await run(query)
  } catch (err) {
    if (err?.code === '42P01' || err?.code === 'PGRST205') {
      throw new HttpError(503, 'The article tables are missing. Run database/fc-articles.sql in Supabase.')
    }
    throw err
  }
}

export async function getArticleMemory(db, seasonId, limit = 8) {
  const entries = await runArticles(
    db.from('fc_narrative_log')
      .select('matchday, title, summary')
      .eq('season_id', seasonId)
      .eq('include_in_context', true)
      .order('created_at', { ascending: false })
      .limit(limit)
  )
  return entries
    .map(e => `- "${e.title}"${e.matchday ? ` (matchday ${e.matchday})` : ''}: ${e.summary}`)
    .join('\n')
}

export async function rememberArticle(db, article) {
  const text = article.content.replace(/[#*_`>]/g, '').replace(/\s+/g, ' ').trim()
  const { error } = await db.from('fc_narrative_log').insert({
    event_type: 'article',
    season_id: article.season_id,
    matchday: article.matchday,
    title: article.title,
    summary: text.length > EXCERPT_LENGTH ? `${text.slice(0, EXCERPT_LENGTH)}...` : text,
    article_id: article.id,
  })
  if (error) console.error('[fc narrative] write error:', error.message)
  return !error
}
