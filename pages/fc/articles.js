import { useCallback, useEffect, useState } from 'react'
import { FcPage, Card, SectionTitle, Notice, C, OSWALD, inputStyle, labelStyle, btnPrimary, btnSecondary } from '../../components/fc/ui'
import { useFc } from '../../components/fc/api'
import { ARTICLE_TYPES } from '../../lib/fc/article-prompt'

async function send(url, method, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data
}

function Writer({ onWritten }) {
  const { league, creds } = useFc()
  const [articleType, setArticleType] = useState('matchday-recap')
  const [matchday, setMatchday] = useState('')
  const [gameId, setGameId] = useState('')
  const [customPrompt, setCustomPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  const matchdays = [...new Set((league?.games || []).map(g => g.matchday))].sort((a, b) => a - b)
  const upcoming = (league?.games || []).filter(g => !g.played)
  const needsMatchday = ['matchday-recap', 'power-rankings', 'league-preview'].includes(articleType)

  async function write(e) {
    e.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      const { article, saved, discord } = await send('/api/fc/generate-article', 'POST', {
        pin: creds.pin,
        articleType,
        ...(needsMatchday && matchday && { matchday: Number(matchday) }),
        ...(articleType === 'match-preview' && gameId && { gameId: Number(gameId) }),
        ...(articleType === 'custom' && { customPrompt }),
      })
      setNotice(saved
        ? { color: C.green, text: `Published. ${discord.sent ? 'Posted to Discord.' : `Not posted to Discord: ${discord.reason}.`}` }
        : { color: C.red, text: 'The article was written but not saved. Copy it from below before you leave.' })
      onWritten(article, saved)
    } catch (err) {
      setNotice({ color: C.red, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <SectionTitle sub="Uses the current results and table">Write an article</SectionTitle>
      <form onSubmit={write} style={{ display: 'grid', gap: 14 }}>
        <label style={labelStyle}>
          Type
          <select style={inputStyle} value={articleType} onChange={e => setArticleType(e.target.value)}>
            {Object.entries(ARTICLE_TYPES).map(([key, label]) => (
              <option key={key} value={key}>{key === 'custom' ? 'Custom' : label}</option>
            ))}
          </select>
        </label>
        {needsMatchday && (
          <label style={labelStyle}>
            Matchday
            <select style={inputStyle} value={matchday} onChange={e => setMatchday(e.target.value)}>
              <option value="">Latest</option>
              {matchdays.map(m => <option key={m} value={m}>Matchday {m}</option>)}
            </select>
          </label>
        )}
        {articleType === 'match-preview' && (
          <label style={labelStyle}>
            Match
            <select style={inputStyle} value={gameId} onChange={e => setGameId(e.target.value)} required>
              <option value="">Choose a match</option>
              {upcoming.map(g => (
                <option key={g.id} value={g.id}>
                  Matchday {g.matchday}: {g.home.team} ({g.home.player}) vs {g.away.team} ({g.away.player})
                </option>
              ))}
            </select>
          </label>
        )}
        {articleType === 'custom' && (
          <label style={labelStyle}>
            What should it be about?
            <textarea style={{ ...inputStyle, minHeight: 90 }} value={customPrompt}
              onChange={e => setCustomPrompt(e.target.value)} required />
          </label>
        )}
        <button type="submit" style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }} disabled={busy}>
          {busy ? 'Writing, up to a minute...' : 'Write and publish'}
        </button>
      </form>
      {notice && <div style={{ marginTop: 14 }}><Notice color={notice.color}>{notice.text}</Notice></div>}
    </Card>
  )
}

function Body({ content }) {
  return content.split(/\n+/).map((line, i) => {
    const text = line.replace(/\*+|^[-•]\s+/g, '')
    if (/^#{1,4}\s/.test(line)) {
      return <h3 key={i} style={{ fontFamily: OSWALD, margin: '18px 0 6px' }}>{text.replace(/^#+\s*/, '')}</h3>
    }
    return <p key={i} style={{ margin: '0 0 10px', lineHeight: 1.65 }}>{/^[-•*]\s/.test(line) ? `• ${text.trim()}` : text}</p>
  })
}

function Articles() {
  const { isCommissioner, creds } = useFc()
  const [articles, setArticles] = useState(null)
  const [unsaved, setUnsaved] = useState(null)
  const [error, setError] = useState(null)
  const [confirming, setConfirming] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/fc/articles')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setArticles(data.articles)
      setError(null)
    } catch (err) {
      setError(err.message || 'The articles could not be loaded.')
    }
  }, [])
  useEffect(() => { load() }, [load])

  async function remove(id) {
    try {
      await send('/api/fc/articles', 'DELETE', { pin: creds.pin, id })
      setConfirming(null)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 760, margin: '0 auto' }}>
      {isCommissioner && (
        <Writer onWritten={(article, saved) => {
          setUnsaved(saved ? null : article)
          if (saved) load()
        }} />
      )}
      {error && <Notice color={C.red}>{error}</Notice>}
      {!articles && !error && <p>Loading articles...</p>}
      {articles?.length === 0 && !unsaved && (
        <Notice color={C.muted}>
          No articles yet. {isCommissioner ? 'Write the first one above.' : 'The commissioner can write one once results come in.'}
        </Notice>
      )}
      {[...(unsaved ? [unsaved] : []), ...(articles || [])].map(a => (
        <Card key={a.id || 'unsaved'}>
          <SectionTitle sub={[
            ARTICLE_TYPES[a.article_type],
            a.matchday && `Matchday ${a.matchday}`,
            a.created_at ? new Date(a.created_at).toLocaleDateString() : 'Not saved',
          ].filter(Boolean).join(' · ')}>{a.title}</SectionTitle>
          <Body content={a.content} />
          {isCommissioner && a.id && (confirming === a.id ? (
            <div style={{ display: 'flex', gap: 10 }}>
              <button style={btnPrimary} onClick={() => remove(a.id)}>Delete for good</button>
              <button style={btnSecondary} onClick={() => setConfirming(null)}>Keep</button>
            </div>
          ) : (
            <button style={btnSecondary} onClick={() => setConfirming(a.id)}>Delete</button>
          ))}
        </Card>
      ))}
    </div>
  )
}

export default function FcArticlesPage() {
  return <FcPage title="Articles"><Articles /></FcPage>
}
