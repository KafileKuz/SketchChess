import { useMemo, useState } from 'react'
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
import { useLang } from '../i18n'
import { CrownIcon, PlayIcon, SparkIcon, UserIcon } from '../components/Icons'

export default function LiveChess() {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const { user } = useAuth()
  const elo = useElo()
  const badges = useBadges()
  const founder = useFounder(user)
  const live = useLiveChess()
  const [streamTitle, setStreamTitle] = useState('')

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
      <div className="shop-head">
        <div>
          <h2 className="hand" style={{ marginTop: 0 }}>
            <span className="live-dot" /> Live Chess Stage
          </h2>
          <p className="hint" style={{ fontSize: '.95rem', opacity: .8 }}>
            {isTh
              ? 'ชมการแข่งขันสดของท็อปเซิร์ฟเวอร์และครีเอเตอร์ (CT) — กดต่อคิวผู้ชมเพื่อรับคำเชิญขึ้นกระดานได้ทันที'
              : 'Watch live top-server & Creator (CT) matches — join the Challenger Queue or invite viewers directly onto the board.'}
          </p>
        </div>

        <div className="row" style={{ flex: 'none' }}>
          {myLiveStream ? (
            <button onClick={() => { live.stopMyBroadcast(); playClick(); showToast(isTh ? 'หยุดการไลฟ์แล้ว' : 'Broadcast ended') }}>
              {isTh ? 'หยุดไลฟ์' : 'Stop Broadcast'}
            </button>
          ) : (
            <form className="row" style={{ flex: 'none' }} onSubmit={(e) => {
              e.preventDefault()
              if (!eligibleToBroadcast) {
                showToast(isTh ? 'ต้องมี Elo 2000+ หรือป้าย CT เพื่อเปิดไลฟ์บนหน้าหลัก' : 'Requires 2000+ Elo, CT badge, or verified host')
                return
              }
              live.startMyBroadcast({
                hostName: displayId.name,
                hostTitle: founder.kuzActive ? 'DEV' : badges.title,
                hostElo: displayId.elo,
                title: streamTitle.trim(),
              })
              playEquip()
              showToast(isTh ? 'เปิดไลฟ์ไปยังหน้าเมนูหลักแล้ว!' : 'You are LIVE on the Home Stage!')
            }}>
              <input
                value={streamTitle}
                onChange={(e) => setStreamTitle(e.target.value)}
                placeholder={isTh ? 'ชื่อห้องไลฟ์ของคุณ...' : 'Stream title...'}
                style={{ maxWidth: 190 }}
              />
              <button className="on" type="submit">
                <PlayIcon size={13} /> {isTh ? 'เปิด Live ขึ้นหน้าหลัก' : 'Go Live on Home'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Stream Selector Strip */}
      <div className="row" style={{ marginBottom: 14 }}>
        {live.streams.map((s) => (
          <button key={s.id} className={s.id === st.id ? 'on' : ''} onClick={() => live.selectStream(s.id)} style={{ flex: 'none' }}>
            <span className="live-dot" /> {s.hostTitle ? `[${s.hostTitle}] ` : ''}{s.hostName} vs {s.oppName} ({s.viewers})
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
            prismatic={st.hostTitle === 'DEV' || st.isMine && founder.kuzActive}
          />

          <div className="player-bar">
            <div className="player">
              <CrownIcon size={16} />
              {st.hostTitle && <span className="title-badge" style={{ marginLeft: 5, marginRight: 5, ...TITLE_META[st.hostTitle] }}>{st.hostTitle}</span>}
              <b>{st.hostName}</b> <small>({st.hostElo})</small>
            </div>
            <small style={{ opacity: .75 }}>{st.title}</small>
          </div>
        </div>

        <div className="live-side">
          <div className="shop-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b><SparkIcon size={15} /> {isTh ? `ผู้ชม & คิวท้าชิง (${st.spectators.length})` : `Spectators & Queue (${st.spectators.length})`}</b>
              <button
                className="on"
                style={{ flex: 'none', padding: '4px 10px', fontSize: '.78rem' }}
                onClick={() => {
                  live.joinQueue(st.id, displayId.name, displayId.elo, badges.title)
                  playEquip()
                  showToast(isTh ? 'เข้าคิวรอคำเชิญขึ้นสนามแล้ว!' : 'Joined the Challenger Queue!')
                }}
              >
                {isTh ? '+ เข้าคิวเล่น' : '+ Join Queue'}
              </button>
            </div>
            <div className="friends-list" style={{ marginTop: 8 }}>
              {st.spectators.map((sp) => (
                <div key={sp.name} className="friend-row">
                  <span className={`dot ${sp.inQueue ? 'online' : 'offline'}`} />
                  <div style={{ flex: 1 }}>
                    {sp.title && <span className="title-badge" style={{ marginRight: 5, ...TITLE_META[sp.title] }}>{sp.title}</span>}
                    <b>{sp.name}</b> <small style={{ opacity: .6 }}>({sp.elo})</small>
                  </div>
                  {(isHosting || founder.verified || badges.title === 'CT') && (
                    <button
                      className="on"
                      style={{ flex: 'none', padding: '3px 9px', fontSize: '.75rem' }}
                      onClick={() => {
                        const inv = live.inviteToBoard(st.id, sp.name, displayId.name, founder.kuzActive ? 'DEV' : (st.hostTitle || badges.title))
                        playEquip()
                        showToast(isTh ? `เชิญ ${sp.name} ขึ้นกระดานห้อง ${inv.roomCode} แล้ว!` : `Invited ${sp.name} to Stage Room ${inv.roomCode}!`)
                      }}
                    >
                      {isTh ? 'เชิญขึ้นสนาม' : 'Invite to Board'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="shop-card">
            <ChatPanel channelId={`live-${st.id}`} title={isTh ? 'แชตห้องไลฟ์' : 'Live Broadcast Chat'} />
          </div>
        </div>
      </div>
    </div>
  )
}
