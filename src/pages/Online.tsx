import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Square } from 'chess.js'
import { Board } from '../components/Board'
import { PromotionPicker } from '../components/PromotionPicker'
import { CopyIcon, FlagIcon, GlobeIcon, UsersIcon } from '../components/Icons'
import { Piece } from '../chess/pieces'
import { go } from '../router'
import { useAuth } from '../store/auth'
import { useLang } from '../i18n'
import { settings, useBoardGame } from '../game/useBoardGame'
import { archive, exportScore } from '../game/records'
import { useClub, codePattern, recent, type Snapshot, type Color, type RequestMode } from '../online/club'

function useWords() {
  const { lang } = useLang()
  return (th: string, en: string) => (lang === 'th' ? th : en)
}

export function InkPair() {
  return (
    <div className="ink-pair" aria-hidden="true">
      <Piece code="wn" />
      <svg viewBox="0 0 100 52">
        <path d="M3 35Q41 -13 95 28M81 29L95 28L91 15" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" pathLength="1" />
      </svg>
      <Piece code="bn" />
    </div>
  )
}

function Lobby({ query }: { query: URLSearchParams }) {
  const preset = Number(query.get('min') ?? 5)
  const friend = query.has('friend')
  useLayoutEffect(() => {
    if (friend && innerWidth < 760) document.querySelector('.club-spread section+section')?.scrollIntoView({ block: 'center' })
  }, [friend])
  const l = useWords()
  const [time, setTime] = useState([0, 3, 5, 10].includes(preset) ? preset : 5)
  const [id, setId] = useState('')
  const [bad, setBad] = useState(false)
  const [resume] = useState(() => { try { return localStorage.getItem(recent) || '' } catch { return '' } })
  return (
    <section className="club-lobby">
      <header className="club-head-clean">
        <div className="club-head-clean-left">
          <div className="club-head-icon"><GlobeIcon size={24} /></div>
          <div>
            <h1>{l('เล่นออนไลน์', 'Play online')}</h1>
            <p>{l('ห้องเกมเรียลไทม์ผ่าน Cloudflare ไม่ต้องสมัครก็เล่นได้ ไม่มีผลต่ออันดับ', 'Real-time Cloudflare rooms. No sign-up needed. Unrated matches.')}</p>
          </div>
        </div>
        <button type="button" onClick={() => go('live')}>
          <span className="live-dot" aria-hidden="true" /> {l('ดูเกมที่กำลังเล่น', 'Watch live games')} →
        </button>
      </header>
      <div className={friend ? 'club-spread for-friend' : 'club-spread'}>
        <section>
          <h2>{l('จับคู่ด่วน', 'Quick match')}</h2>
          <p>{l('เลือกเวลาต่อฝ่ายเพื่อจับคู่ เกมสาธารณะเปิดให้คนอื่นเข้าชมได้', 'Choose a time per player. Public matches appear on the live feed.')}</p>
          <div className="club-times">
            {[3, 5, 10, 0].map((n) => (
              <button key={n} type="button" aria-pressed={time === n} onClick={() => setTime(n)}>
                <b>{n ? `${n}+0` : '∞'}</b>
                <span>{n ? (n === 10 ? 'Rapid' : 'Blitz') : l('ไม่จับเวลา', 'Untimed')}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn-accent club-primary" onClick={() => go('online', `mode=quick&min=${time}`)}>
            <GlobeIcon size={18} /> {l('หาคู่แข่ง', 'Find opponent')}
          </button>
          <button type="button" className="club-link" onClick={() => go('live')}>
            {l('ดูเกมที่กำลังเล่น', 'Watch live games')} →
          </button>
        </section>
        <section>
          <h2>{l('เล่นกับเพื่อน', 'Play a friend')}</h2>
          <p>{l('สร้างห้องส่วนตัวแล้วส่งลิงก์หรือรหัส 8 ตัวให้เพื่อน', 'Create a private room and share the invite link or 8-character code.')}</p>
          <button type="button" className="on club-primary" onClick={() => go('online', `mode=create&min=${time}`)}>
            <UsersIcon size={17} /> {l('สร้างห้องส่วนตัว', 'Create private room')} · {time ? `${time} ${l('นาที', 'min')}` : '∞'}
          </button>
          <form onSubmit={(e) => { e.preventDefault(); if (!codePattern.test(id)) return setBad(true); go('online', `room=${id}`) }}>
            <label htmlFor="room-code">{l('มีรหัสห้องแล้วใช่ไหม', 'Have a room code?')}</label>
            <div className="club-entry">
              <input
                id="room-code"
                autoComplete="off"
                value={id}
                maxLength={10}
                placeholder="ABCD 2345"
                onChange={(e) => { setBad(false); setId(e.target.value.toUpperCase().replace(/[\s-]/g, '').slice(0, 8)) }}
              />
              <button type="submit" className="on">{l('เข้าห้อง', 'Join')}</button>
            </div>
            {bad && <p role="alert" style={{ color: 'var(--danger)' }}>{l('ตรวจรหัส 8 ตัวอีกครั้ง', 'Check the 8-character code.')}</p>}
          </form>
        </section>
      </div>
      {codePattern.test(resume) && (
        <button type="button" className="club-resume" onClick={() => go('online', `room=${resume}`)}>
          ↩ {l('กลับห้องล่าสุด', 'Reopen last room')} · {resume}
        </button>
      )}
    </section>
  )
}

function Clock({ s, side, offset }: { s: Snapshot; side: Color; offset: MutableRefObject<number> }) {
  const active = s.status === 'playing' && side === s.turn && !!s.minutes
  const [, tick] = useState(0)
  useEffect(() => {
    if (!active) return
    const h = setInterval(() => tick((v) => v + 1), 200)
    return () => clearInterval(h)
  }, [active])
  const ms = active ? s.due - Date.now() - offset.current : s.left[side]
  const sec = Math.max(0, Math.ceil(ms / 1000))
  return (
    <time className={active ? 'running' + (sec <= 20 ? ' low' : '') : ''}>
      {s.minutes ? `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` : '∞'}
    </time>
  )
}

function Match({ mode, room, min }: { mode: RequestMode; room: string; min: number }) {
  const l = useWords()
  const { user } = useAuth()
  const { state: s, online, pending, send, error, signal, fatal, offset, chat } = useClub(mode, room, min)
  const G = useBoardGame()
  const { g } = G
  const [confirm, setConfirm] = useState(false)
  const [copied, setCopied] = useState(false)
  const [promo, setPromo] = useState<[Square, Square] | null>(null)
  const [mute, setMute] = useState(false)
  const [cool, wait] = useState(false)
  const [draft, write] = useState('')
  const chatLog = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (chatLog.current) chatLog.current.scrollTop = chatLog.current.scrollHeight }, [chat, mute])
  const [quiet, setQuiet] = useState(false)
  const [queued, queue] = useState<[Square, Square] | null>(null)
  const synced = useRef({ round: 0, ply: 0 })
  const scored = useRef(0)
  const log = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!s) return
    const prior = synced.current
    if (s.round !== prior.round || s.status === 'over' || !online) queue(null)
    if (prior.round !== s.round || prior.ply !== s.moves.length) {
      setPromo(null); setConfirm(false)
      if (prior.round === s.round && prior.ply + 1 === s.moves.length) {
        const last = s.moves[s.moves.length - 1]
        G.play(last, { isLocalPlayer: g.turn() === s.me })
      } else {
        G.load()
        for (const move of s.moves) g.move(move)
        G.sync()
      }
      synced.current = { round: s.round, ply: s.moves.length }
      if (log.current) log.current.scrollTop = log.current.scrollHeight
    }
    if (s.status === 'over') {
      setPromo(null); setConfirm(false)
      if (s.me !== 'watch' && scored.current !== s.round) {
        archive(g, 'online', s.winner, `room-${s.code}-${s.round}`)
        scored.current = s.round
      }
    }
  }, [s])

  const sent = useRef('')
  useLayoutEffect(() => {
    if (!online) { queue(null); return }
    if (!queued || pending || !s || s.me !== s.turn || s.status === 'over') return
    queue(null)
    const key = `${s.round}:${s.moves.length}`
    const [a, b] = queued
    if (sent.current !== key && g.turn() === s.me && G.dests(a).includes(b)) {
      sent.current = key
      send('move', { uci: a + b + (G.needsPromo(a, b) ? 'q' : '') })
    }
  }, [s, queued, pending, online])

  const exit = () => go(mode === 'watch' ? 'live' : 'online')
  const back = <button type="button" onClick={exit}>← {mode === 'watch' ? l('ดูเกมอื่น', 'Other games') : l('กลับล็อบบี้', 'Lobby')}</button>

  if (fatal || !s) {
    return (
      <div className="club-loading">
        <InkPair />
        <h2 role="status">
          {fatal
            ? fatal === 'away'
              ? l('เจ้าของห้องออฟไลน์ ลองอีกครั้งเมื่อเพื่อนกลับมา', 'Host offline. Try again when your friend returns.')
              : fatal === 'busy'
                ? l('ห้องไม่ว่าง ลองใหม่อีกครั้ง', 'Busy. Try again shortly.')
                : l('ไม่พบห้องหรือห้องหมดอายุ', 'Room not found or expired')
            : l('กำลังเชื่อมต่อ…', 'Connecting…')}
        </h2>
        {!fatal && <p>{l('ต้องเปิดใช้คุกกี้ของเว็บไซต์นี้', 'Allow cookies for this site to keep your seat.')}</p>}
        {back}
      </div>
    )
  }

  const bottom = s.me === 'b' ? 'b' : 'w'
  const top = bottom === 'b' ? 'w' : 'b'
  const watching = s.me === 'watch'
  const waiting = s.status === 'waiting'
  const over = s.status === 'over'
  const canMove = online && !pending && !watching && !waiting && !over && s.me === s.turn
  const link = `${location.origin}/#/online?room=${s.code}`
  const side = (c: Color) => (c === 'w' ? l('ขาว', 'White') : l('ดำ', 'Black'))

  const player = (c: Color) => (
    <div className="seat">
      <span className={`presence${s.present[c] && online ? ' here' : ''}`} />
      {s.me === c && user?.avatar && <img src={user.avatar} width="26" height="26" alt="" style={{ borderRadius: '50%' }} />}
      <b className="seat-label">{side(c)}{s.me === c ? ` · ${user?.name || l('คุณ', 'You')}` : ''}</b>
      <small>{waiting && c === 'b' ? l('รอผู้เล่น', 'Open seat') : !s.present[c] && !over ? l('หลุดการเชื่อมต่อ', 'Offline') : ''}</small>
      <Clock s={s} side={c} offset={offset} />
    </div>
  )

  const outcome = s.winner ? (s.winner === s.me ? l('คุณชนะ', 'You won') : side(s.winner) + l('ชนะ', ' wins')) : l('เสมอ', 'Draw')
  const reason: Record<string, string> = {
    mate: l('รุกฆาต', 'Checkmate'),
    agreed: l('ตกลงเสมอ', 'Draw agreed'),
    resign: l('ยอมแพ้', 'Resignation'),
    time: l('หมดเวลา', 'Time expired'),
    repeat: l('ตำแหน่งซ้ำสามครั้ง', 'Threefold repetition'),
    material: l('หมากไม่พอรุกฆาต', 'Insufficient material'),
    fifty: l('กฎ 50 ตา', '50-move rule'),
    stalemate: l('อับ', 'Stalemate'),
    limit: l('ครบ 300 ตา', '300 move limit'),
  }
  const title = !online
    ? l('กำลังเชื่อมต่อใหม่…', 'Reconnecting…')
    : over
      ? outcome
      : waiting
        ? s.listed ? l('กำลังหาคู่แข่ง…', 'Finding opponent…') : l('รอเพื่อนเข้าห้อง', 'Waiting for a friend')
        : pending
          ? l('กำลังส่งตาเดิน…', 'Sending move…')
          : watching
            ? side(s.turn) + l('เดิน', ' to move')
            : canMove ? l('ตาคุณเดิน', 'Your move') : l('ตาคู่แข่ง', 'Their move')
  const notes = [l('ขอให้สนุก', 'Have fun!'), l('เดินสวยมาก', 'Nice move!'), l('ขอบคุณ', 'Thanks!'), l('เกมนี้สนุกมาก', 'Good game!')]

  function push(from: Square, to: Square, promotion = '') {
    if (!canMove) return false
    if (!promotion && G.needsPromo(from, to)) { setPromo([from, to]); return true }
    return send('move', { uci: from + to + promotion })
  }

  return (
    <main className="club-table">
      <div className="board-col">
        {player(top)}
        <Board
          pieces={G.pieces}
          orientation={bottom}
          movableColor={online && !pending && !waiting && !over && s.me !== 'watch' && (canMove || settings.get('premove', true)) ? s.me : null}
          onPremove={(a, b) => queue([a, b])}
          premove={queued}
          onCancelPremove={() => queue(null)}
          sideToMove={g.turn()}
          dests={G.dests}
          onMove={push}
          lastMove={G.last ? [G.last.from, G.last.to] : null}
          checkSq={G.checkSq}
          fx={G.fx}
          fxKey={G.fxKey}
          moveFxEvent={G.moveFxEvent}
          capFxEvent={G.capFxEvent}
          paperMoveEvent={G.paperMoveEvent}
        />
        {player(bottom)}
        {queued && <button type="button" onClick={() => queue(null)}>{queued.join(' → ')} · {l('ยกเลิก', 'Cancel')} ×</button>}
      </div>
      <aside className="panel club-panel">
        <div className="club-caption">
          <span>{watching ? l('กำลังชม', 'Watching') : s.listed ? l('เกมสาธารณะ', 'Public game') : l('ห้องส่วนตัว', 'Private room')}</span>
          <span>{s.watchers} {l('ผู้ชม', 'watching')}</span>
        </div>
        <h2 key={title} role="status" style={{ fontFamily: 'var(--font-display)', margin: 0 }}>{title}</h2>
        {waiting && (
          <div className="club-wait">
            <InkPair />
            {s.listed ? (
              <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '.88rem' }}>
                {l('เปิดหน้านี้ไว้ ระบบจะเริ่มเมื่อพบผู้เล่นจริงที่เลือกเวลาเดียวกัน', 'Keep this page open. Play starts when a real opponent joins at this pace.')}
              </p>
            ) : (
              <>
                <b className="room-id">{s.code}</b>
                <input readOnly aria-label={l('ลิงก์ห้อง', 'Room link')} value={link} onFocus={(e) => e.target.select()} />
                <button
                  type="button"
                  className="on"
                  style={{ width: '100%' }}
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) }
                    catch { document.querySelector<HTMLInputElement>('.club-wait input')?.select() }
                  }}
                >
                  <CopyIcon size={16} /> {copied ? l('คัดลอกแล้ว', 'Copied') : l('คัดลอกลิงก์ชวนเพื่อน', 'Copy invite link')}
                </button>
                <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '.84rem' }}>
                  {l('เปิดหน้านี้ไว้ เพื่อนคนแรกที่เปิดลิงก์จะเล่นฝั่งดำ คนถัดไปเข้าชมได้', 'Stay here. The first friend to open this link plays Black. Later guests can watch.')}
                </p>
              </>
            )}
            <small style={{ color: 'var(--ink-soft)' }}>{l('ห้องรอมีอายุ 15 นาที', 'Waiting rooms expire in 15 minutes.')}</small>
            <button type="button" style={{ width: '100%' }} onClick={() => { if (online) { send('cancel'); try { localStorage.removeItem(recent) } catch {} } exit() }}>
              {l('ยกเลิก', 'Cancel')}
            </button>
          </div>
        )}
        {!waiting && (
          <>
            <div className="club-caption"><b>{s.code}</b><span>{l('เกมที่', 'Game')} {s.round}</span></div>
            {over && <strong className="club-result">{outcome} · {s.winner === 'w' ? '1 – 0' : s.winner === 'b' ? '0 – 1' : '½ – ½'} · {reason[s.reason || '']}</strong>}
            {error && <p role="alert" style={{ color: 'var(--danger)', margin: 0 }}>{l('ตานี้ไม่ถูกต้อง โปรดลองใหม่', 'Move not accepted. Try again.')}</p>}
            <div className="club-log" ref={log}>
              {s.moves.length === 0 ? (
                <small>{l('ยังไม่มีตาเดิน', 'No moves yet')}</small>
              ) : (
                s.moves.map((san, i) => (i % 2 ? null : (
                  <div key={i}><small>{i / 2 + 1}.</small><b>{san}</b><b key={s.moves[i + 1] || '-'}>{s.moves[i + 1]}</b></div>
                )))
              )}
            </div>
            {!watching && online && !over && (
              <>
                {s.offer && s.offer !== s.me ? (
                  <div className="row">
                    <button type="button" className="on" onClick={() => send('draw')}>{l('รับผลเสมอ', 'Accept draw')}</button>
                    <button type="button" onClick={() => send('decline')}>{l('ปฏิเสธ', 'Decline')}</button>
                  </div>
                ) : (
                  <div className="row">
                    <button type="button" onClick={() => send(s.offer ? 'decline' : 'draw')}>{s.offer ? l('ถอนข้อเสนอ', 'Withdraw draw') : l('ขอเสมอ', 'Offer draw')}</button>
                    <button type="button" onClick={() => setConfirm(true)}><FlagIcon size={14} /> {l('ยอมแพ้', 'Resign')}</button>
                  </div>
                )}
                {confirm && (
                  <div className="row">
                    <button type="button" className="on" onClick={() => send('resign')}>{l('ยืนยันยอมแพ้', 'Confirm resignation')}</button>
                    <button type="button" onClick={() => setConfirm(false)}>{l('ยกเลิก', 'Cancel')}</button>
                  </div>
                )}
              </>
            )}
            {over && (
              <>
                {!watching && (
                  <button type="button" className="on" disabled={!online || s.again === s.me} onClick={() => send('again')}>
                    {s.again === s.me ? l('รออีกฝ่ายตอบรับ', 'Rematch requested') : s.again ? l('ตอบรับการแข่งอีกครั้ง', 'Accept rematch') : l('แข่งอีกครั้ง สลับสี', 'Rematch & swap sides')}
                  </button>
                )}
                {!watching && <button type="button" onClick={() => go('analysis', `id=room-${s.code}-${s.round}`)}>{l('วิเคราะห์เกม', 'Review game')}</button>}
                <button type="button" onClick={() => exportScore(g.pgn())}>{l('บันทึก PGN', 'Save PGN')}</button>
              </>
            )}
            {!watching && online && (
              <div className="club-signals">
                {notes.map((text, index) => (
                  <button key={text} type="button" disabled={quiet} onClick={() => { send('signal', { index }); setQuiet(true); setTimeout(() => setQuiet(false), 2050) }}>
                    {text}
                  </button>
                ))}
              </div>
            )}
            {signal && <div className="club-note" role="status">{side(signal.by)} · {notes[signal.index]}</div>}
            {back}
            {!over && !watching && (
              <small style={{ color: 'var(--ink-soft)' }}>
                {l('กลับเข้าห้องเดิมได้ในเบราว์เซอร์นี้ เวลาเดินต่อเมื่อออกจากหน้า', 'Return from this browser. Leaving does not pause the clock.')}
              </small>
            )}
          </>
        )}
        {!waiting && (
          <section className="match-chat">
            <header>
              {watching ? l('แชตผู้ชม', 'Spectator chat') : l('แชตกับคู่แข่ง', 'Player chat')}
              <button type="button" onClick={() => setMute(!mute)}>{mute ? l('แสดง', 'Show') : l('ซ่อน', 'Hide')}</button>
            </header>
            {!mute && (
              <>
                <div ref={chatLog} role="log">
                  {chat.filter((m) => m.round === s.round).map((m, i) => (
                    <p key={i}><b>{m.by === 'watch' ? l('ผู้ชม', 'Guest') : side(m.by)}</b> {m.text}</p>
                  ))}
                </div>
                <form onSubmit={(e) => { e.preventDefault(); if (!cool && draft.trim() && send('chat', { text: draft.trim() })) { write(''); wait(true); setTimeout(() => wait(false), 1700) } }}>
                  <input maxLength={140} value={draft} onChange={(e) => write(e.target.value)} placeholder={l('พิมพ์ข้อความ', 'Message')} aria-label="Chat" />
                  <button type="submit" disabled={cool || !online || pending || !draft.trim() || /https?:|www\.|@/i.test(draft)}>{l('ส่ง', 'Send')}</button>
                </form>
              </>
            )}
          </section>
        )}
      </aside>
      {promo && canMove && <PromotionPicker color={s.turn} onCancel={() => setPromo(null)} onPick={(p) => { push(promo[0], promo[1], p); setPromo(null) }} />}
    </main>
  )
}

export default function Online({ query }: { query: URLSearchParams }) {
  const room = (query.get('room') || '').toUpperCase()
  const mode = query.get('mode')
  if (!room && mode !== 'quick' && mode !== 'create') return <Lobby query={query} />
  return (
    <Match
      key={query.toString()}
      mode={room ? (query.has('watch') ? 'watch' : 'join') : mode === 'quick' ? 'quick' : 'create'}
      room={room}
      min={Number(query.get('min') || 5)}
    />
  )
}
