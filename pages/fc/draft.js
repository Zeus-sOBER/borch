import { useState } from 'react'
import { useFc } from '../../components/fc/api'
import { C, Card, FcPage, Notice, OSWALD, SectionTitle, TeamBadge, btnPrimary, inputStyle, labelStyle } from '../../components/fc/ui'

const HINTS = { international: 'National team', wildcard: 'Any team' }
const same = s => s.trim().toLowerCase()

function DraftForm({ player, onSaved }) {
  const { league, saveDraft } = useFc()
  const { slots, players } = league
  const [picks, setPicks] = useState(() => Object.fromEntries(slots.map(s => [s.key, player.teams[s.key]?.name || ''])))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault()
    // Send only the slots that changed, so a team that has already played is left alone.
    const changed = slots.filter(s => picks[s.key].trim() !== (player.teams[s.key]?.name || ''))
    if (!changed.length) return setError('Nothing has changed.')
    const names = slots.map(s => same(picks[s.key])).filter(Boolean)
    if (new Set(names).size < names.length) return setError('The same team is entered twice.')
    for (const other of players) {
      const taken = other.id !== player.id && slots.map(s => other.teams[s.key]).find(t => t && names.includes(same(t.name)))
      if (taken) return setError(`${taken.name} already belongs to ${other.name}.`)
    }
    setBusy(true)
    setError(null)
    try {
      await saveDraft(player.id, Object.fromEntries(changed.map(s => [s.key, picks[s.key].trim() || null])))
      onSaved(`${player.name}’s draft is saved. ${names.length} of ${slots.length} teams picked.`)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit}>
      {error && <Notice>{error}</Notice>}
      {slots.map(s => (
        <div key={s.key} style={{ marginBottom: 14 }}>
          <label htmlFor={`fc-${s.key}`} style={labelStyle}>{s.label}</label>
          <input id={`fc-${s.key}`} value={picks[s.key]} maxLength={60} autoComplete="off" style={inputStyle} placeholder={HINTS[s.key] || 'Team name'}
            onChange={e => { onSaved(null); setPicks(p => ({ ...p, [s.key]: e.target.value })) }} />
        </div>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between' }}>
        <span style={{ color: C.muted, fontSize: 13 }}>You can save a part-finished draft.</span>
        <button type="submit" disabled={busy} style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }}>{busy ? 'Saving…' : 'Save draft'}</button>
      </div>
    </form>
  )
}

function Draft() {
  const { league, authReady, isCommissioner } = useFc()
  const [chosen, setChosen] = useState('')
  const [saved, setSaved] = useState(null)
  const { players, slots } = league
  const player = players.find(p => String(p.id) === chosen)

  return (
    <>
      <SectionTitle sub="Each player drafts five teams. A team can belong to only one player.">Draft</SectionTitle>
      {saved && <Notice color={C.green}>✓ {saved}</Notice>}
      {authReady && !isCommissioner && <p style={{ color: C.muted, fontSize: 14, margin: '0 0 20px' }}>The commissioner enters the picks after unlocking with the PIN.</p>}
      {isCommissioner && players.length > 0 && (
        <Card style={{ padding: 20, maxWidth: 560, marginBottom: 32 }}>
          <label htmlFor="fc-drafter" style={labelStyle}>Player</label>
          <select id="fc-drafter" value={chosen} onChange={e => { setChosen(e.target.value); setSaved(null) }} style={{ ...inputStyle, marginBottom: player ? 20 : 0 }}>
            <option value="">Choose a player</option>
            {players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {player && <DraftForm key={player.id} player={player} onSaved={setSaved} />}
        </Card>
      )}

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
        {players.map(p => (
          <Card key={p.id} style={{ padding: 0, overflow: 'hidden' }}>
            <h3 style={{ margin: 0, padding: '12px 14px', background: C.surface, fontFamily: OSWALD, fontSize: 16, letterSpacing: 0.5 }}>{p.name}</h3>
            {slots.map(s => {
              const t = p.teams[s.key]
              return (
                <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', borderTop: `1px solid ${C.border}` }}>
                  {t ? <TeamBadge name={t.name} /> : <div style={{ width: 26, height: 26, border: `1px dashed ${C.muted}66`, borderRadius: 5, flexShrink: 0 }} />}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, color: t ? C.text : C.muted, overflowWrap: 'anywhere' }}>{t ? t.name : 'Not picked'}</div>
                    <div style={{ fontSize: 12, color: C.muted }}>{s.label}</div>
                  </div>
                </div>
              )
            })}
          </Card>
        ))}
      </div>
      {!players.length && <Card><p style={{ margin: 0, color: C.muted }}>No players yet. The commissioner adds them on the Manage page.</p></Card>}
    </>
  )
}

export default function FcDraft() {
  return <FcPage title="Draft"><Draft /></FcPage>
}
