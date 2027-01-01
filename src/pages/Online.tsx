import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { Chess, Square } from 'chess.js'
import { Board } from '../components/Board'
import { PromotionPicker } from '../components/PromotionPicker'
import { MoonVale } from '../components/MoonVale'
import {
  BookIcon,
  BotIcon,
  CopyIcon,
  FlagIcon,
  FlipIcon,
  GlobeIcon,
  MuteIcon,
  PlayIcon,
  ShuffleIcon,
  UsersIcon,
  VolumeIcon,
} from '../components/Icons'
import { Piece } from '../chess/pieces'
import { go } from '../router'
import { useAuth } from '../store/auth'
import { useLang } from '../i18n'
import { settings, useBoardGame } from '../game/useBoardGame'
import { setSoundEnabled } from '../game/sound'
import { archive, exportScore } from '../game/records'
import { matchOpening } from '../engine/openingBook'
import {
  useClub,
  codePattern,
  recent,
  type Snapshot,
  type Color,
  type RequestMode,
  type SideChoice,
} from '../online/club'

type LobbyWaiting = { code: string; minutes: number; hostName?: string; since?: number }
type LobbyLive = { code: string; minutes: number; fen?: string; ply: number; last?: string; turn: string; names?: Record<Color, string> }
type LobbyData = { waiting: LobbyWaiting[]; live: LobbyLive[] }

const TIME_CHOICES = [1, 3, 5, 10, 15, 0] as const
const START_COUNTS: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }
const PIECE_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const GLYPHS: Record<Color, Record<string, string>> = {
  w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕' },
  b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' },
}

function paceLabel(m: number, th: boolean) {
  if (!m) return th ? 'ไม่จับเวลา' : 'Untimed'
  if (m === 1) return 'Bullet'
  if (m <= 5) return 'Blitz'
  return 'Rapid'
}

function extractCode(raw: string): string {
  const s = raw.trim()
  const match = s.match(/room=([A-Za-z0-9]{8})/i)
  if (match) return match[1].toUpperCase()
  return s.toUpperCase().replace(/[\s-]/g, '').slice(0, 8)
}

function computeMaterial(g: Chess) {
  const alive: Record<Color, Record<string, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  }
  let valW = 0, valB = 0
  for (const row of g.board()) {
    for (const c of row) {
      if (!c || c.type === 'k') continue
      alive[c.color][c.type]++
      if (c.color === 'w') valW += PIECE_VAL[c.type]
      else valB += PIECE_VAL[c.type]
    }
  }
  const takenBy = (side: Color) => {
    const opp: Color = side === 'w' ? 'b' : 'w'
    let out = ''
    for (const t of ['q', 'r', 'b', 'n', 'p']) {
      const n = Math.max(0, START_COUNTS[t] - alive[opp][t])
      out += GLYPHS[opp][t].repeat(n)
    }
    return out
  }
  return {
    w: { taken: takenBy('w'), adv: Math.max(0, valW - valB) },
    b: { taken: takenBy('b'), adv: Math.max(0, valB - valW) },
  }
}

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

function MiniPreview({ fen }: { fen?: string }) {
  const pieces = 'KQRBNPkqrbnp'
  const cells = (fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR')
    .replaceAll('/', '')
    .replace(/[1-8]/g, (n) => ' '.repeat(+n))
  return (
    <span className="mini-position" aria-hidden="true">
      {[...cells].map((x, i) => (
        <i key={i}>{x === ' ' ? '' : String.fromCharCode(9812 + pieces.indexOf(x))}</i>
      ))}
    </span>
  )
}

function Lobby({ query }: { query: URLSearchParams }) {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const l = useWords()
  const preset = Number(query.get('min') ?? 5)
  const friend = query.has('friend')

  useLayoutEffect(() => {
    if (friend && innerWidth < 760) {
      document.querySelector('.club-spread section+section')?.scrollIntoView({ block: 'center' })
    }
  }, [friend])

  const [time, setTime] = useState<number>(TIME_CHOICES.includes(preset as (typeof TIME_CHOICES)[number]) ? preset : 5)
  const [hostSide, setHostSide] = useState<SideChoice>('w')
  const [id, setId] = useState('')
  const [bad, setBad] = useState(false)
  const [resume, setResume] = useState(() => { try { return localStorage.getItem(recent) || '' } catch { return '' } })
  const [lobby, setLobby] = useState<LobbyData>({ waiting: [], live: [] })
  const [lobbyLoaded, setLobbyLoaded] = useState(false)

  useEffect(() => {
    let dead = false
    let timer = 0
    async function poll() {
      try {
        const res = await fetch('/api/chess/lobby', { signal: AbortSignal.timeout(6000) })
        if (!res.ok) throw Error()
        const data = await res.json()
        if (!dead && data && Array.isArray(data.waiting) && Array.isArray(data.live)) {
          setLobby(data)
          setLobbyLoaded(true)
        }
      } catch {
        if (!dead) setLobbyLoaded(true)
      }
      if (!dead) timer = window.setTimeout(poll, 6000)
    }
    void poll()
    return () => { dead = true; clearTimeout(timer) }
  }, [])

  const waitingByMin = useMemo(() => {
    const map = new Map<number, number>()
    for (const w of lobby.waiting) map.set(w.minutes, (map.get(w.minutes) ?? 0) + 1)
    return map
  }, [lobby.waiting])

  const pasteCode = async () => {
    try {
      const text = await navigator.clipboard.readText()
      const parsed = extractCode(text)
      setBad(false)
      setId(parsed)
    } catch {
      document.getElementById('room-code')?.focus()
    }
  }

  return (
    <section className="club-lobby">
      <header className="club-head">
        <MoonVale />
        <div className="club-head-copy">
          <div className="open-play">
            <GlobeIcon size={15} />
            <span>{l('ห้องสดผ่าน Cloudflare · ไม่จัดอันดับ', 'Live Cloudflare rooms · Unrated')}</span>
          </div>
          <h1>{l('เล่นออนไลน์', 'Play online')}</h1>
          <p>{l('จับคู่อัตโนมัติ เลือกฝั่งเล่นกับเพื่อน หรือตอบรับคำท้าสาธารณะได้ทันที', 'Instant matchmaking, custom friend rooms, or jump into open public challenges.')}</p>
          <div className="club-head-pills">
            <button type="button" className="club-pill-btn" onClick={() => go('live')}>
              <span className="live-dot" aria-hidden="true" />
              <span>{l('กำลังเล่นสด', 'Live games')} · {lobby.live.length}</span>
            </button>
            <span className="club-pill-static">
              {l('คำท้าที่รออยู่', 'Open challenges')} · {lobby.waiting.length}
            </span>
          </div>
        </div>
      </header>

      {codePattern.test(resume) && (
        <div className="club-resume-bar">
          <button type="button" className="club-resume" onClick={() => go('online', `room=${resume}`)}>
            ↩ {l('กลับเข้าห้องล่าสุด', 'Reopen last room')} · <b>{resume}</b>
          </button>
          <button
            type="button"
            className="club-resume-clear"
            aria-label={l('ซ่อนแถบกลับเข้าห้อง', 'Dismiss')}
            onClick={() => { try { localStorage.removeItem(recent) } catch {}; setResume('') }}
          >
            ×
          </button>
        </div>
      )}

      <div className={friend ? 'club-spread for-friend' : 'club-spread'}>
        <section>
          <div className="club-card-top">
            <h2>{l('จับคู่ด่วน', 'Quick match')}</h2>
            <span className="rank-badge">{l('สาธารณะ', 'Public')}</span>
          </div>
          <p>{l('เลือกเวลาต่อฝ่ายเพื่อจับคู่ เกมสาธารณะเปิดให้ผู้ชมติดตามได้ในหน้าไลฟ์สด', 'Pick your pace to match. Public matches appear on the live feed for spectators.')}</p>
          <div className="club-times club-times-six">
            {TIME_CHOICES.map((n) => {
              const waitCount = waitingByMin.get(n) ?? 0
              return (
                <button key={n} type="button" aria-pressed={time === n} onClick={() => setTime(n)}>
                  {waitCount > 0 && <em className="wait-badge">{waitCount}</em>}
                  <b>{n ? `${n}+0` : '∞'}</b>
                  <span>{paceLabel(n, isTh)}</span>
                </button>
              )
            })}
          </div>
          <button type="button" className="btn-accent club-primary" onClick={() => go('online', `mode=quick&min=${time}`)}>
            <PlayIcon size={15} /> {l('เริ่มจับคู่', 'Find opponent')} · {time ? `${time}+0` : '∞'}
          </button>
          <button type="button" className="club-link" onClick={() => go('live')}>
            {l('ดูเกมที่กำลังเล่นสดทั้งหมด', 'Browse all live matches')} →
          </button>
        </section>

        <section>
          <div className="club-card-top">
            <h2>{l('เล่นกับเพื่อน', 'Play a friend')}</h2>
            <span className="rank-badge">{l('ส่วนตัว', 'Private')}</span>
          </div>
          <p>{l('เลือกสีฝั่งของคุณ สร้างห้องส่วนตัว แล้วส่งลิงก์หรือรหัส 8 ตัวให้เพื่อน', 'Choose your color, create a private room, and share the link or 8-character code.')}</p>

          <div className="setup-section">
            <span className="setup-lbl">{l('ฝั่งหมากของคุณ', 'Your side')}</span>
            <div className="seg-control side-choice-seg" role="group" aria-label={l('เลือกฝั่งหมาก', 'Choose your side')}>
              <button type="button" aria-pressed={hostSide === 'w'} onClick={() => setHostSide('w')}>
                <i className="side-dot white" aria-hidden="true" /> {l('ขาว', 'White')}
              </button>
              <button type="button" aria-pressed={hostSide === 'r'} onClick={() => setHostSide('r')}>
                <ShuffleIcon size={12} /> {l('สุ่ม', 'Random')}
              </button>
              <button type="button" aria-pressed={hostSide === 'b'} onClick={() => setHostSide('b')}>
                <i className="side-dot black" aria-hidden="true" /> {l('ดำ', 'Black')}
              </button>
            </div>
          </div>

          <button type="button" className="on club-primary" onClick={() => go('online', `mode=create&min=${time}&side=${hostSide}`)}>
            <UsersIcon size={17} /> {l('สร้างห้องส่วนตัว', 'Create private room')} · {time ? `${time}+0` : '∞'}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              const code = extractCode(id)
              if (!codePattern.test(code)) return setBad(true)
              go('online', `room=${code}`)
            }}
          >
            <label htmlFor="room-code">{l('มีรหัสห้องหรือลิงก์เชิญแล้วใช่ไหม', 'Have a room code or invite link?')}</label>
            <div className="club-entry">
              <input
                id="room-code"
                autoComplete="off"
                value={id}
                maxLength={80}
                placeholder="ABCD 2345"
                onChange={(e) => { setBad(false); setId(extractCode(e.target.value)) }}
              />
              <button type="button" className="club-paste-btn" onClick={() => void pasteCode()}>
                {l('วาง', 'Paste')}
              </button>
              <button type="submit" className="on">{l('เข้าห้อง', 'Join')}</button>
            </div>
            {bad && <p role="alert" style={{ color: 'var(--danger)' }}>{l('กรุณาตรวจรหัส 8 ตัวอีกครั้ง', 'Please check the 8-character code.')}</p>}
          </form>
        </section>
      </div>

      <section className="club-open-board" aria-label={l('คำท้าและโต๊ะสด', 'Open challenges and live tables')}>
        <div className="club-open-col">
          <div className="club-open-head">
            <h3>{l('คำท้าสาธารณะที่รอคู่แข่ง', 'Open public challenges')}</h3>
            <span>{lobby.waiting.length}</span>
          </div>
          {!lobbyLoaded ? (
            <div className="club-open-empty">{l('กำลังตรวจสอบคำท้า…', 'Checking open challenges…')}</div>
          ) : lobby.waiting.length === 0 ? (
            <div className="club-open-empty">
              <span>{l('ยังไม่มีผู้รอจับคู่ในตอนนี้ — เปิดเกมแรกได้เลย', 'No open challenges right now — start one above.')}</span>
              <button type="button" className="mini-chip" onClick={() => go('online', `mode=quick&min=${time}`)}>
                {l('สร้างคำท้า', 'Post challenge')}
              </button>
            </div>
          ) : (
            <div className="club-open-list">
              {lobby.waiting.map((w) => (
                <button key={w.code} type="button" className="club-challenge-row" onClick={() => go('online', `room=${w.code}`)}>
                  <span className="challenge-time">{w.minutes ? `${w.minutes}+0` : '∞'}</span>
                  <span className="challenge-meta">
                    <b>{w.hostName || l('ผู้เล่นออนไลน์', 'Online player')}</b>
                    <small>{paceLabel(w.minutes, isTh)} · {w.code}</small>
                  </span>
                  <span className="challenge-go">{l('ตอบรับ →', 'Join →')}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="club-open-col">
          <div className="club-open-head">
            <h3><span className="live-dot" aria-hidden="true" /> {l('โต๊ะที่กำลังเล่นสด', 'Active public tables')}</h3>
            <button type="button" className="text-link-btn" onClick={() => go('live')}>{l('ดูทั้งหมด →', 'See all →')}</button>
          </div>
          {lobby.live.length === 0 ? (
            <div className="club-open-empty">{l('ยังไม่มีเกมสาธารณะที่กำลังเดินหมาก', 'No public matches currently in progress.')}</div>
          ) : (
            <div className="club-open-list">
              {lobby.live.slice(0, 4).map((g) => (
                <button key={g.code} type="button" className="club-live-mini" onClick={() => go('online', `room=${g.code}&watch=1`)}>
                  <MiniPreview fen={g.fen} />
                  <span className="challenge-meta">
                    <b>
                      {g.names?.w || l('ขาว', 'White')} vs {g.names?.b || l('ดำ', 'Black')}
                    </b>
                    <small>
                      {g.minutes ? `${g.minutes}+0` : '∞'} · {l(`ตาที่ ${g.ply}`, `Ply ${g.ply}`)}{g.last ? ` (${g.last})` : ''}
                    </small>
                  </span>
                  <span className="challenge-go">{l('ชมสด →', 'Watch →')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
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

function Match({ mode, room, min, sidePref }: { mode: RequestMode; room: string; min: number; sidePref?: SideChoice }) {
  const l = useWords()
  const { user } = useAuth()
  const myName = user?.name || ''
  const { state: s, online, pending, send, error, signal, fatal, offset, chat } = useClub(
    mode,
    room,
    min,
    { side: sidePref, name: myName },
  )
  const G = useBoardGame()
  const { g } = G

  const [confirm, setConfirm] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [promo, setPromo] = useState<[Square, Square] | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [soundOn, setSoundOn] = useState(() => settings.get('sound', true))
  const [premoveOn, setPremoveOn] = useState(() => settings.get('premove', true))
  const [waitSec, setWaitSec] = useState(0)
  const [mute, setMute] = useState(false)
  const [cool, wait] = useState(false)
  const [draft, write] = useState('')
  const [quiet, setQuiet] = useState(false)
  const [queued, queue] = useState<[Square, Square] | null>(null)
  const chatLog = useRef<HTMLDivElement>(null)
  const synced = useRef({ round: 0, ply: 0 })
  const scored = useRef(0)
  const log = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const syncSound = () => setSoundOn(settings.get('sound', true))
    window.addEventListener('sketch-settings', syncSound)
    return () => window.removeEventListener('sketch-settings', syncSound)
  }, [])

  useLayoutEffect(() => { if (chatLog.current) chatLog.current.scrollTop = chatLog.current.scrollHeight }, [chat, mute])

  useEffect(() => {
    if (s?.status !== 'waiting') { setWaitSec(0); return }
    const tm = window.setInterval(() => setWaitSec((v) => v + 1), 1000)
    return () => clearInterval(tm)
  }, [s?.status])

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

  const material = useMemo(() => computeMaterial(g), [G.fen, g])
  const opening = useMemo(() => (s?.moves.length ? matchOpening(s.moves) : { isBook: false, name: null }), [s?.moves.length])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    settings.set('sound', next)
    setSoundEnabled(next)
    window.dispatchEvent(new Event('sketch-settings'))
  }

  const togglePremove = () => {
    const next = !premoveOn
    setPremoveOn(next)
    settings.set('premove', next)
    if (!next) queue(null)
  }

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
        {!fatal && <p>{l('ต้องเปิดใช้คุกกี้ของเว็บไซต์นี้เพื่อรักษาที่นั่งของคุณ', 'Allow cookies for this site to keep your seat.')}</p>}
        {back}
      </div>
    )
  }

  const baseBottom: Color = s.me === 'b' ? 'b' : 'w'
  const bottom: Color = flipped ? (baseBottom === 'w' ? 'b' : 'w') : baseBottom
  const top: Color = bottom === 'b' ? 'w' : 'b'
  const watching = s.me === 'watch'
  const waiting = s.status === 'waiting'
  const over = s.status === 'over'
  const canMove = online && !pending && !watching && !waiting && !over && s.me === s.turn
  const link = `${location.origin}/#/online?room=${s.code}`
  const side = (c: Color) => (c === 'w' ? l('ขาว', 'White') : l('ดำ', 'Black'))
  const displayName = (c: Color) => {
    const named = s.names?.[c]
    if (named) return named
    if (s.me === c) return user?.name || l('คุณ', 'You')
    return waiting ? l('รอผู้เล่น', 'Open seat') : side(c)
  }

  const player = (c: Color) => {
    const mat = material[c]
    return (
      <div className="seat">
        <span className={`presence${s.present[c] && online ? ' here' : ''}`} />
        {s.me === c && user?.avatar && <img src={user.avatar} width="26" height="26" alt="" style={{ borderRadius: '50%' }} />}
        <div className="seat-info">
          <div className="seat-top-line">
            <b className="seat-label">{displayName(c)}</b>
            <span className={`seat-color-tag ${c}`}>{side(c)}</span>
            {!s.present[c] && !over && !waiting && <small className="seat-offline">{l('ออฟไลน์', 'Offline')}</small>}
          </div>
          {(mat.taken || mat.adv > 0) && (
            <div className="seat-material" aria-label={l('หมากที่กินได้', 'Captured pieces')}>
              <span>{mat.taken}</span>
              {mat.adv > 0 && <em>+{mat.adv}</em>}
            </div>
          )}
        </div>
        <Clock s={s} side={c} offset={offset} />
      </div>
    )
  }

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
  const waitClock = `${Math.floor(waitSec / 60)}:${String(waitSec % 60).padStart(2, '0')}`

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
          movableColor={online && !pending && !waiting && !over && s.me !== 'watch' && (canMove || premoveOn) ? s.me : null}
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
          <span>
            {watching ? l('กำลังชม', 'Watching') : s.listed ? l('เกมสาธารณะ', 'Public game') : l('ห้องส่วนตัว', 'Private room')}
            {' · '}
            {s.minutes ? `${s.minutes}+0` : '∞'}
          </span>
          <span>{s.watchers} {l('ผู้ชม', 'watching')}</span>
        </div>

        <h2 key={title} role="status" className="club-status-h2">{title}</h2>

        {opening.name && (
          <div className="opening-tag">
            <BookIcon size={13} />
            <span>{opening.name}</span>
          </div>
        )}

        <div className="club-util-bar">
          <button type="button" className="mini-chip" onClick={() => setFlipped((v) => !v)}>
            <FlipIcon size={12} /> {l('พลิก', 'Flip')}
          </button>
          <button type="button" className={`mini-chip${soundOn ? ' on' : ''}`} onClick={toggleSound}>
            {soundOn ? <VolumeIcon size={12} /> : <MuteIcon size={12} />} {l('เสียง', 'Sound')}
          </button>
          {!watching && (
            <button type="button" className={`mini-chip${premoveOn ? ' on' : ''}`} onClick={togglePremove}>
              ⚡ {l('เดินล่วงหน้า', 'Premove')}
            </button>
          )}
        </div>

        {waiting && (
          <div className="club-wait">
            <InkPair />
            {s.listed ? (
              <>
                <div className="wait-timer">{waitClock}</div>
                <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '.88rem' }}>
                  {l('เปิดหน้านี้ไว้ ระบบจะเริ่มเกมทันทีเมื่อพบคู่แข่งที่เลือกเวลาเดียวกัน', 'Keep this page open. Your match starts as soon as an opponent joins this time control.')}
                </p>
                <button type="button" style={{ width: '100%' }} onClick={() => go('bot')}>
                  <BotIcon size={15} /> {l('เล่นกับบอทระหว่างรอ →', 'Practice vs bot meanwhile →')}
                </button>
              </>
            ) : (
              <>
                <span className="rank-badge">
                  {l('คุณเล่นฝั่ง', 'You play')}: {s.me === 'b' ? l('ดำ', 'Black') : l('ขาว', 'White')}
                </span>
                <b className="room-id">{s.code}</b>
                <input readOnly aria-label={l('ลิงก์ห้อง', 'Room link')} value={link} onFocus={(e) => e.target.select()} />
                <div className="club-copy-row">
                  <button
                    type="button"
                    className="btn-accent"
                    onClick={async () => {
                      try { await navigator.clipboard.writeText(link); setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2000) }
                      catch { document.querySelector<HTMLInputElement>('.club-wait input')?.select() }
                    }}
                  >
                    <CopyIcon size={15} /> {copiedLink ? l('คัดลอกลิงก์แล้ว', 'Link copied') : l('คัดลอกลิงก์', 'Copy link')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try { await navigator.clipboard.writeText(s.code); setCopiedCode(true); setTimeout(() => setCopiedCode(false), 2000) }
                      catch {}
                    }}
                  >
                    {copiedCode ? l('คัดลอกรหัสแล้ว', 'Code copied') : l('คัดลอกรหัส', 'Copy code')}
                  </button>
                </div>
                <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '.84rem' }}>
                  {l('เปิดหน้านี้ไว้ เพื่อนคนแรกที่เปิดลิงก์จะได้ฝั่งที่ว่าง คนถัดไปเข้าชมได้', 'Stay here. The first friend to open this link takes the open seat. Later guests can watch.')}
                </p>
              </>
            )}
            <small style={{ color: 'var(--ink-soft)' }}>{l('ห้องรอมีอายุ 15 นาที', 'Waiting rooms expire in 15 minutes.')}</small>
            <button type="button" style={{ width: '100%' }} onClick={() => { if (online) { send('cancel'); try { localStorage.removeItem(recent) } catch {} } exit() }}>
              {l('ยกเลิกห้อง', 'Cancel room')}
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
                    <button type="button" className="btn-accent" onClick={() => send('resign')}>{l('ยืนยันยอมแพ้', 'Confirm resign')}</button>
                    <button type="button" onClick={() => setConfirm(false)}>{l('ยกเลิก', 'Cancel')}</button>
                  </div>
                )}
              </>
            )}
            {over && (
              <>
                {!watching && (
                  <button type="button" className="btn-accent" disabled={!online || s.again === s.me} onClick={() => send('again')}>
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
            {signal && <div className="club-note" role="status">{displayName(signal.by)} · {notes[signal.index]}</div>}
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
                    <p key={i}><b>{m.by === 'watch' ? l('ผู้ชม', 'Guest') : displayName(m.by)}</b> {m.text}</p>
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
  const rawSide = query.get('side')
  const sidePref: SideChoice | undefined = rawSide === 'b' ? 'b' : rawSide === 'r' ? 'r' : rawSide === 'w' ? 'w' : undefined
  if (!room && mode !== 'quick' && mode !== 'create') return <Lobby query={query} />
  return (
    <Match
      key={query.toString()}
      mode={room ? (query.has('watch') ? 'watch' : 'join') : mode === 'quick' ? 'quick' : 'create'}
      room={room}
      min={Number(query.get('min') ?? 5)}
      sidePref={sidePref}
    />
  )
}
