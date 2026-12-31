/**
 * /api/fc/articles
 * GET              → { articles } for the current season, newest first
 * DELETE {pin,id}  → removes an article and what the writer remembers of it
 */
import { requireCommissioner } from '../../../lib/fc/auth'
import { fcDb } from '../../../lib/fc/db'
import { route, HttpError } from '../../../lib/fc/http'
import { getCurrentSeason } from '../../../lib/fc/league'
import { runArticles } from '../../../lib/fc/article-memory'

export default route({
  GET: async () => {
    const db = fcDb()
    const season = await getCurrentSeason(db)
    const articles = await runArticles(
      db.from('fc_articles')
        .select('id, article_type, matchday, title, content, created_at')
        .eq('season_id', season.id)
        .order('created_at', { ascending: false })
        .limit(50)
    )
    return { articles }
  },

  DELETE: async body => {
    await requireCommissioner(body)
    if (typeof body.id !== 'string' || !body.id) throw new HttpError(400, 'Article id is required')
    await runArticles(fcDb().from('fc_articles').delete().eq('id', body.id))
    return { ok: true }
  },
})
