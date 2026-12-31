import { useEffect, useState } from 'react'
import { useFc } from '../../components/fc/api'
import GameRow from '../../components/fc/GameRow'
import { C, Card, FcPage, OSWALD, PillBtn, SectionTitle, inputStyle, labelStyle } from '../../components/fc/ui'

function Schedule() {
  const { league, isCommissioner, myPlayerId } = useFc()
  const [player, setPlayer] = useState('all')
  const [show, setShow] = useState('left')
  const { games, players } = league

  // Someone who opened their personal link sees their own games first.
  useEffect(() => { if (myPlayerId != null) setPlayer(String(myPlayerId)) }, [myPlayerId])

  const mine = (g, id) => String(g.home.player_id) === String(id) || String(g.away.player_id) === String(id)
  const forPlayer = games.filter(g => player === 'all' || mine(g, player))
  const left = forPlayer.filter(g => !g.played)
  const done = forPlayer.filter(g => g.played)
  const shown = show === 'left' ? left : show === 'played' ? done : forPlayer
  const rounds = [...new Set(shown.map(g => g.matchday))].sort((a, b) => a - b)

  if (!games.length) {
    return (
      <>
        <SectionTitle>Schedule</SectionTitle>
        <Card><p style={{ margin: 0, color: C.muted }}>No games yet. The commissioner creates the schedule once every player has five teams.</p></Card>
      </>
    )
  }

  return (
    <>
      <SectionTitle sub={`${done.length} of ${forPlayer.length} games played. Play them in any order.`}>Schedule</SectionTitle>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 20 }}>
        <div style={{ minWidth: 180 }}>
          <label htmlFor="fc-player" style={labelStyle}>Player</label>
          <select id="fc-player" value={player} onChange={e => setPlayer(e.target.value)} style={inputStyle}>
            <option value="all">Everyone</option>
            {players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <PillBtn active={show === 'left'} onClick={() => setShow('left')}>To play {left.length}</PillBtn>
          <PillBtn active={show === 'played'} onClick={() => setShow('played')}>Played {done.length}</PillBtn>
          <PillBtn active={show === 'all'} onClick={() => setShow('all')}>All</PillBtn>
        </div>
      </div>
      {!shown.length && <Card><p style={{ margin: 0, color: C.muted }}>{show === 'left' ? 'All of these games have been played.' : 'No results here yet.'}</p></Card>}
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', alignItems: 'start' }}>
        {rounds.map(r => (
          <Card key={r} style={{ padding: 0, overflow: 'hidden' }}>
            <h3 style={{ margin: 0, padding: '10px 14px', background: C.surface, fontFamily: OSWALD, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', color: C.muted, fontWeight: 400 }}>Matchday {r}</h3>
            {shown.filter(g => g.matchday === r).map(g => (
              <GameRow key={g.id} game={g} canEnter={isCommissioner || (!g.played && myPlayerId != null && mine(g, myPlayerId))} />
            ))}
          </Card>
        ))}
      </div>
    </>
  )
}

export default function FcSchedule() {
  return <FcPage title="Schedule"><Schedule /></FcPage>
}
