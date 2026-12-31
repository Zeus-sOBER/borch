export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Messages for the database rules a request can run into.
const CONFLICTS = {
  fc_teams_drafted_once: 'That team has already been drafted',
  fc_players_name_unique: 'A player with that name already exists',
  fc_games_pair_matchday: 'The schedule was just created by another request',
}

function toHttpError(err) {
  if (err instanceof HttpError) return err
  // Table missing: Postgres 42P01, or PostgREST's schema cache PGRST205.
  if (err?.code === '42P01' || err?.code === 'PGRST205') {
    return new HttpError(503, 'FC league tables are missing. Run database/fc-league.sql in Supabase.')
  }
  if (err?.code === '23505') {
    const rule = Object.keys(CONFLICTS).find(name => err.message?.includes(name))
    return new HttpError(409, CONFLICTS[rule] || 'That already exists')
  }
  if (err?.code === '23503') return new HttpError(409, 'That is still used by scheduled games')
  return null
}

/** Build an API route from { GET, POST, ... }. Each returns the JSON to send. */
export function route(methods) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    const method = Object.hasOwn(methods, req.method) ? methods[req.method] : null
    if (!method) {
      res.setHeader('Allow', Object.keys(methods).join(', '))
      return res.status(405).json({ error: 'Method not allowed' })
    }
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {}
      return res.status(200).json(await method(body, req, res))
    } catch (err) {
      const known = toHttpError(err)
      if (!known) console.error('[fc]', req.method, req.url, err)
      return res.status(known?.status || 500).json({ error: known?.message || 'Something went wrong' })
    }
  }
}

export function requireId(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new HttpError(400, `${label} is required and must be a number`)
  return value
}

/** Trim and collapse spaces, so "Real  Madrid " and "Real Madrid" match. */
export function requireName(value, label) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  if (!name || name.length > 60) throw new HttpError(400, `${label} must be 1 to 60 characters`)
  return name
}
