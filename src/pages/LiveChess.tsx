import { useEffect, useMemo, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Board } from '../components/Board'
import type { PieceCode } from '../chess/pieces'
import { useLiveChess, streamFenAt } from '../store/live'
import { useAuth } from '../store/auth'
import { useElo } from '../store/elo'
import { resolveDisplayIdentity, TITLE_META, useBadges } from '../store/badges'
import { useFounder } from '../store/founder'
import { ChatPanel } from '../components/ChatPanel'
import { showToast } from '../components/Toast'
import { playClick, playEquip } from '../game/sound'
import { go } from '../router'
import { useLang } from '../i18n'
import { CrownIcon, GlobeIcon, PlayIcon, SparkIcon, UserIcon } from '../components/Icons'

type LiveRoom = { fen?: string; code: string; minutes: number; ply: number; last?: string; turn: string }

function MiniPreview({ fen }: { fen?: string }) {
  const pieces = 'KQRBNPkqrbnp'
  const cells = (fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').replaceAll('/', '').replace(/[1-8]/g, (n) => ' '.repeat(+n))
  return (
    <span className="mini-position" aria-hidden="true">
      {[...cells].map((x, i) => (
        <i key={i}>{x === ' ' ? '' : String.fromCharCode(9812 + pieces.indexOf(x))}</i>
      ))}
    </span>
  )
}

export default function LiveChess() {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const l = (th: string, en: string) => (isTh ? th : en)
  const { user } = useAuth()
  const elo = useElo()
  const badges = useBadges()
  const founder = useFounder(user)
  const live = useLiveChess()
  const [streamTitle, setStreamTitle] = useState('')
  const [publicGames, setPublicGames] = useState<LiveRoom[] | null>(null)
  const [publicErr, setPublicErr] = useState(false)

  useEffect(() => {
    let disposed = false
    let timer = 0
    async function poll() {
      try {
        const res = await fetch('/api/chess/live', { signal: AbortSignal.timeout(6000) })
        if (!res.ok) throw Error()
        const list = await res.json()
        if (!Array.isArray(list)) throw Error()
        if (!disposed) { setPublicGames(list); setPublicErr(false) }
      } catch {
        if (!disposed) setPublicErr(true)
      }
      if (!disposed) timer = window.setTimeout(poll, 8000)
    }
    void poll()
    return () => { disposed = true; clearTimeout(timer) }
  }, [])

  const activePersona = founder.kuzActive ? 'kuz' : badges.personaMode
  const displayId = resolveDisplayIdentity(user ? user.name : 'You', elo.rating, elo.formatted, activePersona)
  const eligibleToBroadcast = elo.rating >= 2000 || badges.title === 'CT' || badges.title === 'GM' || badges.title === 'IM' || founder.verified

  const st = live.activeStream
  const { fen, lastMove } = useMemo(() => streamFenAt(st), [st.id, st.ply])

  const pieces = useMemo(() => {
    const g = new Chess(fen)
    const out: { sq: Square; code: PieceCode }[] = []
    for (const row of g.board()) for (const c of row) if (c) out.push({ sq: c.square, code: (c.color + c.type) as PieceCode })
    return out
  }, [fen])

  const myLiveStream = live.streams.find((x) => x.isMine)
  const isHosting = st.isMine

  return (
    <div className="page">
      {/* Section 1: Real-Time Public Online Matches (/api/chess/live) */}
      <section className="live-public-section">
        <div className="live-public-head">
          <h3>
            <span className="live-dot" aria-hidden="true" />
            {l('เกมออนไลน์สาธารณะที่กำลังเล่นสด', 'Real-Time Public Online Matches')}
          </h3>
          <button type="button" className="btn-accent" onClick={() => go('online')}>
            <GlobeIcon size={15} /> {l('จับคู่ออนไลน์', 'Play Online')}
          </button>
        </div>

        {publicErr ? (
          <div className="live-public-empty">
            <span>{l('กำลังเชื่อมต่อฟีดเกมสด…', 'Reconnecting to live match feed…')}</span>
            <button type="button" onClick={() => go('online')}>{l('ไปหน้าล็อบบี้ออนไลน์', 'Open Online Lobby')}</button>
          </div>
        ) : !publicGames ? (
          <div className="live-public-empty">
            <span>{l('กำลังค้นหาเกมสาธารณะ…', 'Looking for active public matches…')}</span>
          </div>
        ) : publicGames.length === 0 ? (
          <div className="live-public-empty">
            <span>{l('ยังไม่มีเกมสาธารณะที่กำลังเล่นในขณะนี้ (ห้องส่วนตัวจะไม่แสดงที่นี่)', 'No public matches in progress right now. Private rooms stay unlisted.')}</span>
            <button type="button" className="on" onClick={() => go('online', 'mode=quick&min=5')}>
              <PlayIcon size={13} /> {l('เริ่มแมตช์สาธารณะ', 'Start a Public Match')}
            </button>
          </div>
        ) : (
          publicGames.map((x) => (
            <button type="button" className="club-stream" key={x.code} onClick={() => go('online', `room=${x.code}&watch=1`)}>
              <MiniPreview fen={x.fen} />
              <b>{x.code}</b>
              <span style={{ color: 'var(--ink-soft)', fontSize: '.86rem' }}>
                {x.minutes ? `${x.minutes} min` : '∞'} · {l(`ตาที่ ${x.ply}`, `Ply ${x.ply}`)} {x.last ? `(${x.last})` : ''}
              </span>
              <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{l('เข้าชมสด →', 'Watch Live →')}</span>
            </button>
          ))
        )}
      </section>

      {/* Section 2: Featured Studio Broadcast Stage */}
      <div className="shop-head">
        <div>
          <h2 className="editorial-h2" style={{ marginTop: 0, display: 'inline-flex', alignItems: 'center', gap: 9 }}>
            <span className="live-dot" aria-hidden="true" /> Live Chess Stage
          </h2>
          <p className="hint" style={{ fontSize: '.92rem', opacity: 0.85, marginTop: 4 }}>
            {l(
              'ชมการแข่งขันสาธิตของท็อปเซิร์ฟเวอร์และครีเอเตอร์ (CT) — กดต่อคิวผู้ชมเพื่อรับคำเชิญขึ้นกระดานได้ทันที',
              'Watch featured top-server & Creator (CT) broadcasts — join the Challenger Queue or invite viewers directly onto the board.',
            )}
          </p>
        </div>

        <div className="row" style={{ flex: 'none' }}>
          {myLiveStream ? (
            <button type="button" onClick={() => { live.stopMyBroadcast(); playClick(); showToast(l('หยุดการไลฟ์แล้ว', 'Broadcast ended')) }}>
              {l('หยุดไลฟ์', 'Stop Broadcast')}
            </button>
          ) : (
            <form
              className="row"
              style={{ flex: 'none' }}
              onSubmit={(e) => {
                e.preventDefault()
                if (!eligibleToBroadcast) {
                  showToast(l('ต้องมี Elo 2000+ หรือป้าย CT เพื่อเปิดไลฟ์บนเวที', 'Requires 2000+ Elo, CT badge, or verified host'))
                  return
                }
                live.startMyBroadcast({
                  hostName: displayId.name,
                  hostTitle: founder.kuzActive ? 'DEV' : badges.title,
                  hostElo: displayId.elo,
                  title: streamTitle.trim(),
                })
                playEquip()
                showToast(l('เปิดไลฟ์บน Live Stage แล้ว!', 'You are LIVE on the Stage!'))
              }}
            >
              <input
                value={streamTitle}
                onChange={(e) => setStreamTitle(e.target.value)}
                placeholder={l('ชื่อห้องไลฟ์ของคุณ…', 'Stream title…')}
                style={{ maxWidth: 190 }}
              />
              <button className="on" type="submit">
                <PlayIcon size={13} /> {l('เปิด Live', 'Go Live')}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        {live.streams.map((s) => (
          <button key={s.id} type="button" className={s.id === st.id ? 'on' : ''} onClick={() => live.selectStream(s.id)} style={{ flex: 'none' }}>
            <span className="live-dot" aria-hidden="true" /> {s.hostTitle ? `[${s.hostTitle}] ` : ''}{s.hostName} vs {s.oppName} ({s.viewers})
          </button>
        ))}
      </div>

      <div className="live-layout">
        <div className="board-col">
          <div className="player-bar">
            <div className="player">
              <UserIcon size={16} />
              {st.oppTitle && <span className="title-badge" style={{ marginLeft: 5, marginRight: 5, ...TITLE_META[st.oppTitle] }}>{st.oppTitle}</span>}
              <b>{st.oppName}</b> <small>({st.oppElo})</small>
            </div>
            <span className="tag legendary">LIVE · {st.viewers}</span>
          </div>

          <Board
            pieces={pieces}
            orientation="w"
            movableColor={null}
            sideToMove="w"
            dests={() => []}
            onMove={() => false}
            lastMove={lastMove ? [lastMove[0] as Square, lastMove[1] as Square] : null}
            interactive={false}
            prismatic={st.hostTitle === 'DEV' || (st.isMine && founder.kuzActive)}
          />

          <div className="player-bar">
            <div className="player">
              <CrownIcon size={16} />
              {st.hostTitle && <span className="title-badge" style={{ marginLeft: 5, marginRight: 5, ...TITLE_META[st.hostTitle] }}>{st.hostTitle}</span>}
              <b>{st.hostName}</b> <small>({st.hostElo})</small>
            </div>
            <small style={{ color: 'var(--ink-soft)' }}>{st.title}</small>
          </div>
        </div>

        <div className="live-side">
          <div className="shop-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <b><SparkIcon size={15} /> {l(`ผู้ชม & คิวท้าชิง (${st.spectators.length})`, `Spectators & Queue (${st.spectators.length})`)}</b>
              <button
                type="button"
                className="on"
                style={{ flex: 'none', padding: '4px 10px', fontSize: '.78rem' }}
                onClick={() => {
                  live.joinQueue(st.id, displayId.name, displayId.elo, badges.title)
                  playEquip()
                  showToast(l('เข้าคิวรอคำเชิญขึ้นสนามแล้ว!', 'Joined the Challenger Queue!'))
                }}
              >
                {l('+ เข้าคิวเล่น', '+ Join Queue')}
              </button>
            </div>
            <div className="friends-list" style={{ marginTop: 10 }}>
              {st.spectators.map((sp) => (
                <div key={sp.name} className="friend-row">
                  <span className={`dot ${sp.inQueue ? 'online' : 'offline'}`} />
                  <div style={{ flex: 1 }}>
                    {sp.title && <span className="title-badge" style={{ marginRight: 5, ...TITLE_META[sp.title] }}>{sp.title}</span>}
                    <b>{sp.name}</b> <small style={{ opacity: 0.65 }}>({sp.elo})</small>
                  </div>
                  {(isHosting || founder.verified || badges.title === 'CT') && (
                    <button
                      type="button"
                      className="on"
                      style={{ flex: 'none', padding: '3px 9px', fontSize: '.75rem' }}
                      onClick={() => {
                        const inv = live.inviteToBoard(st.id, sp.name, displayId.name, founder.kuzActive ? 'DEV' : (st.hostTitle || badges.title))
                        playEquip()
                        showToast(l(`เชิญ ${sp.name} ขึ้นกระดานห้อง ${inv.roomCode} แล้ว!`, `Invited ${sp.name} to Stage Room ${inv.roomCode}!`))
                      }}
                    >
                      {l('เชิญขึ้นสนาม', 'Invite to Board')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="shop-card">
            <ChatPanel channelId={`live-${st.id}`} title={l('แชตห้องไลฟ์', 'Live Broadcast Chat')} />
          </div>
        </div>
      </div>
    </div>
  )
}
