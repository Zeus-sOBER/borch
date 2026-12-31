import Link from 'next/link'
import { C, OSWALD, TeamBadge } from './ui'

function Side({ side, won }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <TeamBadge name={side.team} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: won ? 700 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{side.team}</div>
        <div style={{ fontSize: 12, color: C.muted }}>{side.player}</div>
      </div>
    </div>
  )
}

export default function GameRow({ game: g, canEnter }) {
  const { played } = g // never judged from the score: 0-0 is a real result
  const score = won => ({ fontFamily: OSWALD, fontSize: 18, fontWeight: 700, color: won ? C.accent : C.text, lineHeight: '34px', textAlign: 'right' })
  const homeWon = played && g.home_score > g.away_score
  const awayWon = played && g.away_score > g.home_score
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto auto', gap: 12, alignItems: 'center', padding: '10px 14px', borderTop: `1px solid ${C.border}` }}>
      <div style={{ display: 'grid', gap: 6 }}>
        <Side side={g.home} won={homeWon} />
        <Side side={g.away} won={awayWon} />
      </div>
      {played ? (
        <div style={{ display: 'grid', gap: 6 }}>
          <span style={score(homeWon)}>{g.home_score}</span>
          <span style={score(awayWon)}>{g.away_score}</span>
        </div>
      ) : <span style={{ fontSize: 12, color: C.muted }}>{canEnter ? '' : 'Not played'}</span>}
      {canEnter
        ? <Link href={`/fc/results?game=${encodeURIComponent(g.id)}`} style={{ color: played ? C.muted : C.accent, border: `1px solid ${played ? C.border : C.accent + '66'}`, borderRadius: 6, padding: '10px 12px', fontSize: 13, textDecoration: 'none', whiteSpace: 'nowrap' }}>{played ? 'Correct' : 'Enter result'}</Link>
        : <span />}
    </div>
  )
}
