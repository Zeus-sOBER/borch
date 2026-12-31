import { useState } from 'react'
import Link from 'next/link'
import { useFc } from '../../components/fc/api'
import GameRow from '../../components/fc/GameRow'
import { C, Card, FcPage, OSWALD, PillBtn, SectionTitle, TeamBadge, useMobile } from '../../components/fc/ui'

function Table({ rows, nameHead, renderName, highlightTop, idOf }) {
  const isMobile = useMobile()
  const cols = [
    ['P', 'Played', r => r.played], ['W', 'Won', r => r.won], ['D', 'Drawn', r => r.drawn], ['L', 'Lost', r => r.lost],
    ...(isMobile ? [] : [['GF', 'Goals for', r => r.goals_for], ['GA', 'Goals against', r => r.goals_against]]),
    ['GD', 'Goal difference', r => (r.goal_difference > 0 ? `+${r.goal_difference}` : r.goal_difference)],
    ['Pts', 'Points', r => r.points],
  ]
  const pad = isMobile ? '10px 5px' : '12px 14px'
  const th = { padding: pad, color: C.muted, fontSize: 11, fontFamily: OSWALD, letterSpacing: 1, fontWeight: 400, borderBottom: `1px solid ${C.border}`, textAlign: 'center' }
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}>
        <thead>
          <tr style={{ background: C.surface }}>
            <th scope="col" style={{ ...th, width: 30 }}><abbr title="Position" style={{ textDecoration: 'none' }}>#</abbr></th>
            <th scope="col" style={{ ...th, textAlign: 'left' }}>{nameHead}</th>
            {cols.map(([h, full]) => <th key={h} scope="col" style={th}><abbr title={full} style={{ textDecoration: 'none' }}>{h}</abbr></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const lead = highlightTop && r.position === 1
            return (
              <tr key={idOf(r)} style={{ borderTop: `1px solid ${C.border}`, background: lead ? C.accent + '0d' : 'transparent' }}>
                <td style={{ padding: pad, textAlign: 'center', fontFamily: OSWALD, color: lead ? C.accent : C.muted }}>{r.position}</td>
                <td style={{ padding: pad, width: '100%', maxWidth: 0 }}>{renderName(r)}</td>
                {cols.map(([h, , get]) => (
                  <td key={h} style={{ padding: pad, textAlign: 'center', fontSize: 14, whiteSpace: 'nowrap', ...(h === 'Pts' ? { fontFamily: OSWALD, fontSize: 17, fontWeight: 700, color: C.accent } : {}) }}>{get(r)}</td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}

const clip = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

function Standings() {
  const { league } = useFc()
  const [owner, setOwner] = useState('all')
  const { players, games, slots, standings, summary } = league
  const played = games.filter(g => g.played)
  const recent = [...played].sort((a, b) => String(b.played_at || '').localeCompare(String(a.played_at || ''))).slice(0, 5)
  const slotLabel = key => slots.find(s => s.key === key)?.label
  const teamRows = standings.teams.filter(r => owner === 'all' || String(r.player_id) === owner)

  if (!players.length) return <Card><p style={{ margin: 0, color: C.muted }}>No players yet. The commissioner can add them after unlocking with the PIN.</p></Card>

  return (
    <div style={{ display: 'grid', gap: 36 }}>
      <section>
        <SectionTitle sub={games.length ? `${summary.played} of ${summary.total} games played` : 'The schedule has not been created yet.'}>Standings</SectionTitle>
        <Table rows={standings.players} nameHead="Player" idOf={r => r.player_id} highlightTop={played.length > 0}
          renderName={r => <div style={{ fontWeight: 700, ...clip }}>{r.player}</div>} />
        <p style={{ color: C.muted, fontSize: 13, margin: '10px 0 0' }}>Each player’s five teams combined. Win 3, draw 1, then goal difference, then goals scored.</p>
      </section>

      {standings.teams.length > 0 && (
        <section>
          <SectionTitle sub="Every drafted team on its own record.">Team table</SectionTitle>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            <PillBtn active={owner === 'all'} onClick={() => setOwner('all')}>All teams</PillBtn>
            {players.map(p => <PillBtn key={p.id} active={owner === String(p.id)} onClick={() => setOwner(String(p.id))}>{p.name}</PillBtn>)}
          </div>
          <Table rows={teamRows} nameHead="Team" idOf={r => r.team_id}
            renderName={r => (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TeamBadge name={r.team} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, ...clip }}>{r.team}</div>
                  <div style={{ fontSize: 12, color: C.muted, ...clip }}>{r.player} · {slotLabel(r.slot)}</div>
                </div>
              </div>
            )} />
        </section>
      )}

      {recent.length > 0 && (
        <section>
          <SectionTitle>Latest results</SectionTitle>
          <Card style={{ padding: 0, overflow: 'hidden' }}>{recent.map(g => <GameRow key={g.id} game={g} />)}</Card>
          <p style={{ margin: '12px 0 0' }}><Link href="/fc/schedule" style={{ color: C.accent, fontSize: 14 }}>See the full schedule</Link></p>
        </section>
      )}
    </div>
  )
}

export default function FcHome() {
  return <FcPage title="Standings"><Standings /></FcPage>
}
