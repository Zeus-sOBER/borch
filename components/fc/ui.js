// Look and layout for the /fc pages, matching pages/index.js and pages/schedule-submit.js.
import { useEffect, useState } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { FcProvider, useFc } from './api'

export const C = {
  bg: '#09090b', surface: '#101014', card: '#17171d', border: '#1f1f2e',
  accent: '#c9a84c', green: '#4caf7d', red: '#e05252', blue: '#4a90d9',
  purple: '#9b7fd4', text: '#e8eaed', muted: '#8b949e', subtle: '#2a2a3a',
}
export const OSWALD = "'Oswald', sans-serif"

export const inputStyle = {
  width: '100%', padding: '10px 12px', background: C.surface,
  border: `1px solid ${C.border}`, borderRadius: 4, color: C.text,
  fontSize: 16, boxSizing: 'border-box', minHeight: 44, fontFamily: 'inherit',
}
export const labelStyle = {
  display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 6,
  textTransform: 'uppercase', letterSpacing: 0.8, color: C.muted,
}
export const btnPrimary = {
  padding: '11px 24px', background: C.accent, color: C.bg, border: 'none',
  borderRadius: 4, fontWeight: 700, fontSize: 14, cursor: 'pointer', minHeight: 44,
}
export const btnSecondary = {
  ...btnPrimary, background: C.surface, color: C.text, border: `1px solid ${C.border}`,
}

export function useMobile() {
  const [m, setM] = useState(false)
  useEffect(() => {
    const check = () => setM(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return m
}

export function Card({ children, style }) {
  return <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 16, ...style }}>{children}</div>
}

export function SectionTitle({ children, sub }) {
  const isMobile = useMobile()
  return (
    <div style={{ marginBottom: 16 }}>
      <h2 style={{ fontFamily: OSWALD, fontSize: isMobile ? 18 : 24, fontWeight: 700, margin: 0, letterSpacing: 1, textTransform: 'uppercase' }}>{children}</h2>
      {sub && <p style={{ color: C.muted, margin: '4px 0 0', fontSize: 13 }}>{sub}</p>}
    </div>
  )
}

export function Notice({ color = C.red, children }) {
  return (
    <div role={color === C.red ? 'alert' : 'status'} style={{ background: C.surface, border: `1px solid ${color}`, color, padding: '10px 14px', borderRadius: 4, marginBottom: 16, fontSize: 14 }}>
      {children}
    </div>
  )
}

export function PillBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick} aria-pressed={active} style={{
      background: active ? C.accent : C.card, color: active ? '#000' : C.muted,
      border: `1px solid ${active ? C.accent : C.border}`, borderRadius: 6,
      padding: '6px 14px', cursor: 'pointer', fontFamily: OSWALD, fontSize: 13,
      letterSpacing: 0.5, minHeight: 40,
    }}>{children}</button>
  )
}

const BADGE_COLORS = ['#c9a84c', '#9b7fd4', '#4a90d9', '#4caf7d', '#e07b52', '#52c0e0', '#e052a0']
export function TeamBadge({ name, size = 26 }) {
  let h = 0
  for (const c of name || '') h = (h * 31 + c.charCodeAt(0)) | 0
  const color = BADGE_COLORS[Math.abs(h) % BADGE_COLORS.length]
  const initials = (name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div aria-hidden="true" style={{
      width: size, height: size, borderRadius: Math.round(size * 0.18), flexShrink: 0,
      background: color + '22', border: `1px solid ${color}66`, color,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: Math.round(size * 0.38), fontFamily: OSWALD, fontWeight: 700,
    }}>{initials}</div>
  )
}

const NAV = [
  { href: '/fc',          icon: '📊', label: 'Standings' },
  { href: '/fc/schedule', icon: '📅', label: 'Schedule' },
  { href: '/fc/results',  icon: '⚽', label: 'Result' },
  { href: '/fc/articles', icon: '📰', label: 'Articles' },
  { href: '/fc/draft',    icon: '📋', label: 'Draft' },
  { href: '/fc/manage',   icon: '⚙️', label: 'Manage', commissioner: true },
]

function AccessButton({ isMobile, open, setOpen }) {
  const { me, league, isCommissioner, signOut } = useFc()
  const style = color => ({
    background: color + '18', color, border: `1px solid ${color}44`, borderRadius: 6,
    padding: '6px 12px', minHeight: 40, cursor: 'pointer', fontFamily: OSWALD,
    fontSize: 11, letterSpacing: 1, whiteSpace: 'nowrap', textTransform: 'uppercase',
  })
  if (!me) return <button onClick={() => setOpen(!open)} aria-expanded={open} style={style(C.accent)}>🔒 {isMobile ? 'PIN' : 'Commissioner'}</button>
  const name = isCommissioner ? 'Comm' : league?.players.find(p => p.id === me.player_id)?.name || 'Player'
  return <button onClick={signOut} aria-label={`Signed in as ${name}. Sign out`} style={style(C.green)}>✓ {name} · Sign out</button>
}

function PinBar({ onDone }) {
  const { signIn } = useFc()
  const [pin, setPin] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault()
    if (!pin.trim()) return
    setBusy(true)
    try {
      await signIn({ pin: pin.trim() })
      onDone()
    } catch (err) {
      setError(err.status === 401 || err.status === 403 ? 'Wrong PIN. Try again.' : err.message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} style={{ background: C.card, borderTop: `1px solid ${C.border}`, padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <label htmlFor="fc-pin" style={{ ...labelStyle, margin: 0 }}>Commissioner PIN</label>
      <input id="fc-pin" type="password" autoFocus autoComplete="off" value={pin} onChange={e => { setPin(e.target.value); setError(null) }} style={{ ...inputStyle, width: 160 }} />
      <button type="submit" disabled={busy} style={btnPrimary}>Unlock</button>
      {error && <span role="alert" style={{ color: C.red, fontSize: 13 }}>{error}</span>}
    </form>
  )
}

function Shell({ title, children }) {
  const isMobile = useMobile()
  const { pathname } = useRouter()
  const { league, loadError, authError, isCommissioner } = useFc()
  const [pinOpen, setPinOpen] = useState(false)
  const items = NAV.filter(n => !n.commissioner || isCommissioner)
  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.text }}>
      <Head><title>{`${title} · FC 27 League`}</title></Head>
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, position: 'sticky', top: 0, zIndex: 100, paddingTop: 'env(safe-area-inset-top)' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', padding: isMobile ? '0 12px' : '0 24px', display: 'flex', alignItems: 'center', minHeight: 60 }}>
          <Link href="/fc" style={{ textDecoration: 'none', paddingRight: isMobile ? 12 : 24, marginRight: isMobile ? 12 : 24, borderRight: `1px solid ${C.border}` }}>
            <div style={{ fontFamily: OSWALD, fontSize: isMobile ? 16 : 21, fontWeight: 700, letterSpacing: 2, color: C.accent, lineHeight: 1 }}>FC 27</div>
            <div style={{ fontFamily: OSWALD, fontSize: 9, letterSpacing: 4, color: C.muted, marginTop: 3 }}>LEAGUE</div>
          </Link>
          <nav aria-label="FC 27 league" style={{ flex: 1, display: 'flex', gap: 2 }}>
            {isMobile
              ? <span style={{ fontFamily: OSWALD, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>{title}</span>
              : items.map(n => (
                <Link key={n.href} href={n.href} aria-current={pathname === n.href ? 'page' : undefined} style={{
                  color: pathname === n.href ? C.accent : C.muted, textDecoration: 'none',
                  borderBottom: `2px solid ${pathname === n.href ? C.accent : 'transparent'}`,
                  padding: '20px 14px', fontFamily: OSWALD, fontSize: 13, letterSpacing: 0.8, textTransform: 'uppercase',
                }}>{n.label}</Link>
              ))}
          </nav>
          {!isMobile && <Link href="/" style={{ color: C.muted, fontSize: 12, fontFamily: OSWALD, letterSpacing: 1, textDecoration: 'none', marginRight: 16 }}>🏈 NCAA</Link>}
          <AccessButton isMobile={isMobile} open={pinOpen} setOpen={setPinOpen} />
        </div>
        {pinOpen && <PinBar onDone={() => setPinOpen(false)} />}
      </div>

      <main style={{ maxWidth: 1160, margin: '0 auto', padding: isMobile ? '16px 12px 110px' : '36px 24px 40px' }}>
        {authError && <Notice>{authError}</Notice>}
        {loadError && <Notice>{league ? 'Could not refresh the league. The numbers below may be out of date.' : `Could not load the league. ${loadError}`}</Notice>}
        {!league && !loadError && <p style={{ color: C.muted, textAlign: 'center', paddingTop: 80, fontFamily: OSWALD, letterSpacing: 2 }}>LOADING LEAGUE…</p>}
        {league && children}
        {isMobile && <p style={{ textAlign: 'center', marginTop: 28 }}><Link href="/" style={{ color: C.muted, fontSize: 13 }}>Go to the NCAA league</Link></p>}
      </main>

      {isMobile && (
        <nav aria-label="FC 27 league" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 200, background: C.surface, borderTop: `2px solid ${C.border}`, display: 'flex', paddingBottom: 'env(safe-area-inset-bottom)', boxShadow: '0 -4px 20px rgba(0,0,0,0.4)' }}>
          {items.map(n => {
            const active = pathname === n.href
            return (
              <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined} style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '10px 2px 8px',
                minHeight: 58, textDecoration: 'none', color: active ? C.accent : C.muted,
                background: active ? C.accent + '12' : 'transparent', borderTop: `2px solid ${active ? C.accent : 'transparent'}`,
              }}>
                <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1 }}>{n.icon}</span>
                <span style={{ fontSize: 10, fontFamily: OSWALD, letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: active ? 700 : 400 }}>{n.label}</span>
              </Link>
            )
          })}
        </nav>
      )}
    </div>
  )
}

export function FcPage({ title, children }) {
  return <FcProvider><Shell title={title}>{children}</Shell></FcProvider>
}
