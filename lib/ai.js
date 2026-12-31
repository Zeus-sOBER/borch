/**
 * lib/ai.js: the one place that names Claude models.
 *
 * When Anthropic retires a model, change it here and nowhere else.
 * Current models: https://platform.claude.com/docs/en/about-claude/model-deprecations
 *
 *   const response = await anthropic.messages.create({
 *     ...aiRequest('writer', 1800),
 *     messages: [{ role: 'user', content: prompt }],
 *   })
 *   const text = getReplyText(response)
 */
export const AI_MODELS = {
  writer: 'claude-sonnet-5-6', // articles, lore, sheet and screenshot parsing
  quick:  'claude-haiku-5-5',  // short timeline blurbs and Discord replies
  stats:  'claude-opus-5-6',   // dense team-stats screenshots
}

const EFFORT = { writer: 'low', quick: 'low', stats: 'medium' }

// These models think before they reply, and that thinking counts toward
// max_tokens. Without this room a short limit can run out before any text.
const THINKING_ROOM = 8000

// Current models count the same text as up to about 35% more tokens than the
// models these limits were first written for.
const TOKENIZER_GROWTH = 1.35

/** Model settings for one request. replyTokens is the limit for the visible reply. */
export function aiRequest(role, replyTokens) {
  if (!AI_MODELS[role]) throw new Error(`Unknown AI model role: ${role}`)
  return {
    model: AI_MODELS[role],
    max_tokens: Math.ceil(replyTokens * TOKENIZER_GROWTH) + THINKING_ROOM,
    output_config: { effort: EFFORT[role] },
  }
}

/**
 * The text of a Claude reply, from the SDK or from a raw fetch body.
 * A reply can start with thinking blocks, so never read content[0] directly.
 * With no usable text this throws, or returns `fallback` when one is given.
 */
export function getReplyText(response, fallback) {
  const text = (response?.content || [])
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('')

  let problem = null
  if (response?.type === 'error') problem = response.error?.message || 'AI request failed'
  else if (response?.stop_reason === 'refusal') problem = 'The AI declined this request'
  else if (!text.trim()) problem = `The AI returned no text (stop reason: ${response?.stop_reason || 'unknown'})`

  if (!problem) return text
  if (fallback === undefined) throw new Error(problem)
  console.error('[ai] using fallback text:', problem)
  return fallback
}
