import { useState } from 'react'
import { useFc } from '../../components/fc/api'
import { C, Card, FcPage, Notice, SectionTitle, btnPrimary, btnSecondary, inputStyle, labelStyle } from '../../components/fc/ui'

function Manage() {
  const { league, isCommissioner, authReady, addPlayer, newPlayerKey, removePlayer, createSchedule } = useFc()
  const [name, setName] = useState('')
  const [link, setLink] = useState(null)       // { id, name, url }
  const [confirm, setConfirm] = useState(null) // { id, action: 'link' | 'remove' }
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(null)
  const { players, slots, games, season } = league

  if (!authReady) return null
  if (!isCommissioner) return <Card><p style={{ margin: 0, color: C.muted }}>Unlock with the commissioner PIN to manage the league.</p></Card>

  const picks = p => slots.filter(s => p.teams[s.key]).length
  const ready = players.filter(p => p.draft_complete)
  const waiting = players.filter(p => !p.draft_complete)
  const pairKey = (a, b) => [a, b].sort((x, y) => x - y).join('|')
  const scheduled = new Set(games.map(g => pairKey(g.home.player_id, g.away.player_id)))
  const newPairs = ready.flatMap((a, i) => ready.slice(i + 1).filter(b => !scheduled.has(pairKey(a.id, b.id)))).length
  const perPair = slots.length * season.games_per_team

  const run = async (action, message) => {
    setBusy(true)
    setError(null)
    setSaved(null)
    setConfirm(null)
    try {
      await action()
      setSaved(message)
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }
  const showLink = (id, who, key) => {
    setCopied(false)
    setLink({ id, name: who, url: `${window.location.origin}/fc#key=${encodeURIComponent(key)}` })
  }
  const add = e => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Enter a name.')
    run(async () => {
      const out = await addPlayer(n)
      setName('')
      showLink(out.player.id, n, out.player_key)
    }, `${n} added.`)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied(true)
    } catch {
      document.getElementById('fc-link')?.select() // clipboard blocked: select it to copy by hand
    }
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <SectionTitle sub="Add players, send personal links and create the schedule.">Manage</SectionTitle>
      {error && <Notice>{error}</Notice>}
      {saved && <Notice color={C.green}>✓ {saved}</Notice>}

      {link && (
        <Card style={{ marginBottom: 20, borderColor: C.accent }}>
          <label htmlFor="fc-link" style={labelStyle}>Personal link for {link.name}</label>
          <div style={{ display: 'flex', gap: 10 }}>
            <input id="fc-link" readOnly value={link.url} onFocus={e => e.target.select()} style={inputStyle} />
            <button onClick={copy} style={btnPrimary}>{copied ? 'Copied' : 'Copy'}</button>
          </div>
          <p style={{ margin: '10px 0 0', color: C.muted, fontSize: 13 }}>Send it to {link.name} now. It is shown only once, and anyone who has it can enter {link.name}’s results.</p>
        </Card>
      )}

      <Card style={{ padding: 0, marginBottom: 20 }}>
        {players.map(p => {
          const asking = confirm?.id === p.id ? confirm.action : null
          return (
            <div key={p.id} style={{ padding: '12px 14px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 140px', minWidth: 0 }}>
                <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{p.name}</div>
                <div style={{ fontSize: 13, color: p.draft_complete ? C.green : C.muted }}>{picks(p)} of {slots.length} teams drafted</div>
              </div>
              {!asking && <button disabled={busy} style={btnSecondary} onClick={() => setConfirm({ id: p.id, action: 'link' })}>New link</button>}
              {!asking && !p.scheduled && <button disabled={busy} style={btnSecondary} onClick={() => setConfirm({ id: p.id, action: 'remove' })}>Remove</button>}
              {asking && (
                <div style={{ flexBasis: '100%', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ flex: '1 1 200px', fontSize: 14 }}>{asking === 'link' ? `${p.name}’s old link will stop working.` : `Remove ${p.name} and their picks?`}</span>
                  <button style={btnSecondary} onClick={() => setConfirm(null)}>Cancel</button>
                  {asking === 'link'
                    ? <button disabled={busy} style={btnPrimary} onClick={() => run(async () => { const out = await newPlayerKey(p.id); showLink(p.id, p.name, out.player_key) }, `New link made for ${p.name}.`)}>Make new link</button>
                    : <button disabled={busy} style={{ ...btnPrimary, background: C.red }} onClick={() => run(async () => { await removePlayer(p.id); if (link?.id === p.id) setLink(null) }, `${p.name} removed.`)}>Remove player</button>}
                </div>
              )}
            </div>
          )
        })}
        <form onSubmit={add} style={{ padding: 14 }}>
          <label htmlFor="fc-new-player" style={labelStyle}>Add a player</label>
          <div style={{ display: 'flex', gap: 10 }}>
            <input id="fc-new-player" value={name} maxLength={40} autoComplete="off" onChange={e => setName(e.target.value)} style={inputStyle} />
            <button type="submit" disabled={busy} style={btnPrimary}>Add</button>
          </div>
        </form>
      </Card>

      <Card>
        <h3 style={{ ...labelStyle, marginTop: 0 }}>Schedule</h3>
        <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.5 }}>
          {games.length ? `${games.length} games are scheduled. ` : 'No games are scheduled yet. '}
          {newPairs > 0
            ? `This adds ${newPairs * perPair} games, ${perPair} for each new pair of players. Existing games and results stay as they are.`
            : ready.length > 1 ? 'Every drafted player already has games against every other.' : 'At least two players need five teams first.'}
          {waiting.length > 0 && ` Still drafting: ${waiting.map(p => p.name).join(', ')}.`}
        </p>
        <button disabled={busy || !newPairs} onClick={() => run(createSchedule, 'The new games are on the schedule.')} style={{ ...btnPrimary, opacity: busy || !newPairs ? 0.5 : 1 }}>
          {games.length ? 'Add missing games' : 'Create schedule'}
        </button>
      </Card>
    </div>
  )
}

export default function FcManage() {
  return <FcPage title="Manage"><Manage /></FcPage>
}
