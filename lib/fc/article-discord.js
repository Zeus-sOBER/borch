/**
 * lib/fc/article-discord.js — where FC 27 articles are posted
 *
 *   FC_DISCORD_WEBHOOK_URL      posts to that channel
 *   FC_DISCORD_USE_MAIN=true    posts to the NCAA channel when no FC webhook is set
 *   neither                     does not post
 */
import { ARTICLE_TYPES } from './article-prompt.js'

export function articleEmbed(article) {
  const text = article.content.replace(/[#*_~`>]/g, '').trim()
  return {
    embeds: [{
      title: article.title.slice(0, 256),
      description: text.length > 280 ? `${text.slice(0, 280).trim()}...` : text,
      color: 0x27AE60,
      author: { name: '⚽ FC 27 League' },
      fields: [
        { name: 'Type', value: ARTICLE_TYPES[article.article_type], inline: true },
        ...(article.matchday ? [{ name: 'Matchday', value: String(article.matchday), inline: true }] : []),
      ],
      footer: { text: 'FC 27 League • AI-Generated' },
      timestamp: new Date().toISOString(),
    }],
    // Article text must never ping the server.
    allowed_mentions: { parse: [] },
  }
}

export async function postArticle(article) {
  const payload = articleEmbed(article)
  const url = process.env.FC_DISCORD_WEBHOOK_URL
  if (!url) {
    if (process.env.FC_DISCORD_USE_MAIN !== 'true') return { sent: false, reason: 'No FC 27 channel set' }
    const { sendDiscordEmbed } = await import('../discord')
    return sendDiscordEmbed(payload)
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    })
    return resp.ok ? { sent: true } : { sent: false, reason: `Discord answered ${resp.status}` }
  } catch (e) {
    console.error('[fc discord] webhook error:', e.message)
    return { sent: false, reason: 'Discord could not be reached' }
  }
}
