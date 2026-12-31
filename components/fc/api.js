// Every call the /fc pages make to /api/fc goes through this file, so a change
// to a route or response shape only has to be made here.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const KEY_STORE = 'fc_player_key'
const PIN_STORE = 'dynasty_comm_pin' // same commissioner PIN session as the NCAA dashboard
const REFRESH_MS = 30000

async function call(path, method = 'GET', body) {
  const res = await fetch(`/api/fc/${path}`, {
    method, cache: 'no-store',
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(json.error || `The league server returned an error (${res.status}).`)
    err.status = res.status
    throw err
  }
  return json
}

const FcCtx = createContext(null)
export const useFc = () => useContext(FcCtx)

export function FcProvider({ children }) {
  const [league, setLeague] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [creds, setCreds] = useState({})
  const [me, setMe] = useState(null)
  const [authError, setAuthError] = useState(null)
  const [authReady, setAuthReady] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setLeague(await call('league'))
      setLoadError(null)
    } catch (e) {
      setLoadError(e.message)
    }
  }, [])

  // Load now, when the tab regains focus, and every 30 seconds while it is visible.
  useEffect(() => {
    refresh()
    const tick = () => { if (document.visibilityState === 'visible') refresh() }
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [refresh])

  const signIn = useCallback(async next => {
    const who = await call('auth', 'POST', next)
    setCreds(next)
    setMe(who)
    setAuthError(null)
    if (next.pin) sessionStorage.setItem(PIN_STORE, next.pin)
    if (next.player_key) localStorage.setItem(KEY_STORE, next.player_key)
    return who
  }, [])

  const signOut = useCallback(() => {
    sessionStorage.removeItem(PIN_STORE)
    localStorage.removeItem(KEY_STORE)
    setCreds({})
    setMe(null)
  }, [])

  // A personal link is /fc#key=... The part after # never reaches the server,
  // and it is removed from the address bar once it has been read.
  useEffect(() => {
    const restore = async () => {
      const linkKey = new URLSearchParams(window.location.hash.slice(1)).get('key')
      if (linkKey) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      const pin = sessionStorage.getItem(PIN_STORE)
      const key = localStorage.getItem(KEY_STORE)
      const next = linkKey ? { player_key: linkKey } : pin ? { pin } : key ? { player_key: key } : null
      if (next) {
        try {
          await signIn(next)
        } catch (e) {
          if (e.status === 401 || e.status === 403) {
            // Leave a rejected PIN in place: the NCAA dashboard owns that entry.
            if (next.player_key && next.player_key === key) localStorage.removeItem(KEY_STORE)
            if (next.player_key) setAuthError('This personal link no longer works. Ask the commissioner for a new one.')
          } else {
            setAuthError(e.message)
          }
        }
      }
      setAuthReady(true)
    }
    restore()
    // Opening a personal link while already on this page only changes the hash.
    const onHash = () => { if (window.location.hash.includes('key=')) restore() }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [signIn])

  const write = useCallback(async (method, path, body) => {
    const out = await call(path, method, { ...creds, ...body })
    await refresh()
    return out
  }, [creds, refresh])

  const value = {
    league, loadError, refresh, creds, me, authReady, authError, signIn, signOut,
    isCommissioner: me?.role === 'commissioner',
    myPlayerId: me?.role === 'player' ? me.player_id : null,
    // Both return player_key, which the server shows only once.
    addPlayer: name => write('POST', 'players', { name }),
    newPlayerKey: id => write('PATCH', 'players', { id, new_key: true }),
    removePlayer: id => write('DELETE', 'players', { id }),
    saveDraft: (player_id, teams) => write('PUT', 'teams', { player_id, teams }),
    createSchedule: () => write('POST', 'schedule', {}),
    saveResult: (id, home_score, away_score) => write('PATCH', 'games', { id, home_score, away_score }),
    clearResult: id => write('PATCH', 'games', { id, clear: true }),
  }
  return <FcCtx.Provider value={value}>{children}</FcCtx.Provider>
}
