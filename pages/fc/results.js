import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useFc } from '../../components/fc/api'
import { C, Card, FcPage, Notice, OSWALD, SectionTitle, btnPrimary, btnSecondary, inputStyle, labelStyle } from '../../components/fc/ui'

const parseGoals = v => (/^\d{1,2}$/.test(v) ? Number(v) : null)

function ScoreInput({ id, label, sub, value, onChange }) {
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={{ display: 'block', textAlign: 'center', marginBottom: 6 }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 700, overflowWrap: 'anywhere' }}>{label}</span>
        <span style={{ display: 'block', fontSize: 12, color: C.muted }}>{sub}</span>
      </label>
      <input id={id} type="text" inputMode="numeric" maxLength={2} autoComplete="off" value={value}
        onChange={e => onChange(e.target.value.replace(/\D/g, ''))}
        style={{ ...inputStyle, textAlign: 'center', fontSize: 28, fontWeight: 700, padding: '12px 8px' }} />
    </div>
  )
}

function ResultForm() {
  const router = useRouter()
  const { league, me, authReady, isCommissioner, myPlayerId, saveResult, clearResult } = useFc()
  const [gameId, setGameId] = useState('')
  const [home, setHome] = useState('')
  const [away, setAway] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)

  const { games, standings } = league
  // Players enter their own unplayed games. Corrections need the commissioner PIN.
  const allowed = games.filter(g => isCommissioner || (!g.played && [g.home.player_id, g.away.player_id].includes(myPlayerId)))
  const game = allowed.find(g => String(g.id) === gameId)

  const pick = id => {
    const g = allowed.find(x => String(x.id) === id)
    setGameId(id)
    setHome(g && g.played ? String(g.home_score) : '')
    setAway(g && g.played ? String(g.away_score) : '')
    setError(null)
    setConfirmClear(false)
  }

  // Open on the game that was tapped in the schedule.
  const linked = router.query.game
  useEffect(() => {
    if (linked && me) pick(String(linked))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked, me])

  if (!authReady) return null
  if (!me) {
    return (
      <Card>
        <p style={{ margin: '0 0 8px', fontWeight: 700 }}>Open your personal link to enter a result.</p>
        <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>The commissioner has a link for each player. The commissioner can also unlock this page with the PIN button above.</p>
      </Card>
    )
  }

  const h = parseGoals(home)
  const a = parseGoals(away)
  const ready = game && h != null && a != null
  const outcome = !ready ? null
    : h === a ? 'Draw. Both players get 1 point.'
    : `${(h > a ? game.home : game.away).player} gets 3 points.`

  const run = async (action, message) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      setSaved(message)
      if (router.query.game) router.replace('/fc/results', undefined, { shallow: true })
      pick('')
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }
  const submit = e => {
    e.preventDefault()
    setSaved(null)
    if (!game) return setError('Choose the game you played.')
    if (h == null || a == null) return setError('Enter both scores. Use 0 if a team did not score.')
    run(() => saveResult(game.id, h, a), `${game.home.team} ${h}–${a} ${game.away.team} saved. Standings are up to date.`)
  }

  const option = g => (
    <option key={g.id} value={g.id}>
      {`MD${g.matchday}: ${g.home.team} (${g.home.player}) v ${g.away.team} (${g.away.player})${g.played ? ` ${g.home_score}–${g.away_score}` : ''}`}
    </option>
  )

  return (
    <>
      {saved && <Notice color={C.green}>✓ {saved}</Notice>}
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit}>
        <Card style={{ padding: 20 }}>
          <label htmlFor="fc-game" style={labelStyle}>Game</label>
          <select id="fc-game" value={gameId} onChange={e => { setSaved(null); pick(e.target.value) }} style={{ ...inputStyle, marginBottom: 20 }}>
            <option value="">Choose a game</option>
            <optgroup label="To play">{allowed.filter(g => !g.played).map(option)}</optgroup>
            {isCommissioner && <optgroup label="Played (choose to correct)">{allowed.filter(g => g.played).map(option)}</optgroup>}
          </select>

          {game && (
            <>
              {game.played && <Notice color={C.accent}>This game is saved as {game.home_score}–{game.away_score}. Saving again replaces that score.</Notice>}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 12, alignItems: 'end' }}>
                <ScoreInput id="fc-home" label={game.home.team} sub={game.home.player} value={home} onChange={v => { setError(null); setHome(v) }} />
                <div aria-hidden="true" style={{ color: C.muted, fontSize: 20, paddingBottom: 18 }}>–</div>
                <ScoreInput id="fc-away" label={game.away.team} sub={game.away.player} value={away} onChange={v => { setError(null); setAway(v) }} />
              </div>
              <p aria-live="polite" style={{ textAlign: 'center', minHeight: 20, margin: '12px 0 16px', fontSize: 14, color: C.green }}>{outcome}</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                {game.played && (confirmClear
                  ? <button type="button" disabled={busy} style={{ ...btnSecondary, color: C.red }} onClick={() => { setSaved(null); run(() => clearResult(game.id), 'Result removed. The game is back on the schedule.') }}>Yes, remove it</button>
                  : <button type="button" disabled={busy} style={btnSecondary} onClick={() => setConfirmClear(true)}>Remove result</button>)}
                <button type="submit" disabled={busy} style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }}>{busy ? 'Saving…' : 'Save result'}</button>
              </div>
            </>
          )}
          {!allowed.length && <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>You have no games left to enter. Ask the commissioner to correct a saved score.</p>}
        </Card>
      </form>

      <h3 style={{ ...labelStyle, margin: '28px 0 10px' }}>Standings now</h3>
      <Card style={{ padding: 0 }}>
        {standings.players.map((r, i) => (
          <div key={r.player_id} style={{ display: 'flex', gap: 12, padding: '10px 14px', borderTop: i ? `1px solid ${C.border}` : 'none' }}>
            <span style={{ color: C.muted, fontFamily: OSWALD }}>{r.position}</span>
            <span style={{ flex: 1 }}>{r.player}</span>
            <span style={{ color: C.muted, fontSize: 13 }}>{r.played} played</span>
            <span style={{ fontFamily: OSWALD, color: C.accent, fontWeight: 700 }}>{r.points} pts</span>
          </div>
        ))}
      </Card>
    </>
  )
}

export default function FcResults() {
  return (
    <FcPage title="Result">
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <SectionTitle sub="Either player in a game can save its score. Only the commissioner can correct it afterwards.">Enter a result</SectionTitle>
        <ResultForm />
      </div>
    </FcPage>
  )
}
