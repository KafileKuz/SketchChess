import { useEffect, useRef, useState } from 'react'
import { useBoardGame } from '../game/useBoardGame'
import { Board } from '../components/Board'
import { MoonVale } from '../components/MoonVale'
import { SketchIcon } from '../components/SketchIcon'
import { openFirstTimeGuide } from '../components/FirstTimeGuide'
import { go } from '../router'
import { useLang } from '../i18n'
import { useAuth, craftHref } from '../store/auth'
import { useElo } from '../store/elo'
import { useTheme, THEMES } from '../store/theme'
import { applyPalette } from '../store/shop'
import { useRecords } from '../game/records'
import { BoltIcon, BotIcon, ChartIcon, GlobeIcon, PlayIcon, UserIcon } from '../components/Icons'

const DEMO = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#'.split(' ')

function Replay() {
  const G = useBoardGame()
  const { lang } = useLang()
  const isTh = lang === 'th'
  const words = (th: string, en: string) => (isTh ? th : en)

  const boardRef = useRef<HTMLDivElement>(null)
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, see] = useState(false)
  const ply = G.g.history().length
  const last = DEMO[ply - 1]

  const next = () => {
    const i = G.g.history().length
    if (i === DEMO.length) G.load()
    else if (!G.play(DEMO[i], { silent: true })) G.load()
  }

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const reduce = () => { if (media.matches) play(false) }
    media.addEventListener('change', reduce)
    let inView = false
    const check = () => see(inView && !document.hidden)
    const viewer = new IntersectionObserver(
      ([entry]) => { inView = entry.intersectionRatio >= 0.2; check() },
      { threshold: [0, 0.2] },
    )
    if (boardRef.current) viewer.observe(boardRef.current)
    document.addEventListener('visibilitychange', check)
    return () => {
      viewer.disconnect()
      document.removeEventListener('visibilitychange', check)
      media.removeEventListener('change', reduce)
    }
  }, [])

  useEffect(() => {
    if (!playing || !visible) return
    const timer = window.setTimeout(next, ply === DEMO.length ? 3000 : ply === 0 ? 1400 : 1350)
    return () => clearTimeout(timer)
  }, [ply, playing, visible])

  const moveText = last
    ? `${Math.ceil(ply / 2)}${ply % 2 ? '. ' : '… '}${last}`
    : words('เริ่มเกม', 'Start')

  return (
    <div className="hero-board-inline" ref={boardRef}>
      <Board
        pieces={G.pieces}
        orientation="w"
        movableColor={null}
        sideToMove={G.g.turn()}
        dests={() => []}
        onMove={() => false}
        lastMove={G.last ? [G.last.from, G.last.to] : null}
        checkSq={G.checkSq}
        fx={G.fx}
        fxKey={G.fxKey}
        moveFxEvent={G.moveFxEvent}
        capFxEvent={G.capFxEvent}
        paperMoveEvent={G.paperMoveEvent}
        interactive={false}
      />
      <div className="demo-ribbon" role="group" aria-label={words('ควบคุมเกมตัวอย่าง', 'Demo controls')}>
        <button type="button" aria-label={words('เริ่มตัวอย่างใหม่', 'Restart demo')} onClick={() => { G.load(); play(true) }}>
          <svg viewBox="0 0 24 24"><path d="M4 5v6h6M4 11a8 8 0 1 1 1 6" /></svg>
        </button>
        <button type="button" aria-label={playing ? words('พักตัวอย่าง', 'Pause demo') : words('เล่นตัวอย่าง', 'Play demo')} onClick={() => play((v) => !v)}>
          <svg viewBox="0 0 24 24"><path d={playing ? 'M9 5v14M15 5v14' : 'M6 4l13 8-13 8Z'} /></svg>
        </button>
        <span className="demo-track"><i style={{ transform: `scaleX(${ply / DEMO.length})` }} /></span>
        <strong key={ply}>{moveText}</strong>
        <button
          type="button"
          aria-label={words('ตาก่อนหน้า', 'Previous move')}
          disabled={!ply}
          onClick={() => {
            play(false)
            G.load()
            for (const m of DEMO.slice(0, ply - 1)) G.g.move(m)
            G.sync()
          }}
        >
          <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" aria-label={words('ตาถัดไป', 'Next move')} disabled={ply === DEMO.length} onClick={() => { play(false); next() }}>
          <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    </div>
  )
}

export default function Home() {
  const { lang } = useLang()
  const th = lang === 'th'
  const l = (a: string, b: string) => (th ? a : b)
  const { user } = useAuth()
  const elo = useElo()
  const [minutes, setMinutes] = useState(5)
  const [demo, setDemo] = useState(false)
  const { theme, setTheme } = useTheme()
  const games = useRecords().slice(0, 4)
  const member = user && !user.isGuest
  const [live, setLive] = useState<number | null>(null)
  const isProd = typeof location !== 'undefined' && location.hostname === 'sketchchess.crafticalstudio.com'

  useEffect(() => {
    const ac = new AbortController()
    fetch('/api/chess/live', { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (Array.isArray(data)) setLive(data.length) })
      .catch(() => {})
    return () => ac.abort()
  }, [])

  return (
    <div className="startbook">
      <div className="start-bar">
        <div className="start-bar-left">
          <h1>{l('หน้าหลัก', 'Home')}</h1>
          <button type="button" className="help-dot-btn" onClick={openFirstTimeGuide} aria-label={l('เปิดคู่มือ', 'Open guide')}>?</button>
        </div>
        <div className="start-bar-right">
          <button type="button" className="start-live" onClick={() => go('live')}>
            <span className="live-dot" aria-hidden="true" />
            <span>{l('ดูเกมสด', 'Watch live')}{live ? ` · ${live}` : ''}</span>
          </button>
          <button
            type="button"
            className="start-id"
            onClick={() => {
              if (member) go('profile')
              else if (isProd) location.assign(craftHref())
              else go('login')
            }}
          >
            {member && user.avatar ? <img src={user.avatar} alt="" /> : <UserIcon size={16} />}
            <span>{member ? user.name : l('เข้าสู่ระบบด้วย CraftID', 'Sign in with CraftID')}</span>
          </button>
        </div>
      </div>

      <section className="match-poster">
        <MoonVale />
        <div className="match-copy">
          <div className="open-play">
            <GlobeIcon size={16} />
            <span>{l('เกมทั่วไป · ออนไลน์', 'Casual match · Online')}</span>
          </div>
          <h2>{l('เล่นออนไลน์', 'Play online')}</h2>
          <p>{l('เลือกเวลาต่อฝ่ายเพื่อจับคู่ทันที หรือเปิดห้องส่วนตัวชวนเพื่อน', 'Choose your time per side for instant matchmaking or invite a friend.')}</p>
          <div className="start-clocks" role="group" aria-label={l('เวลาต่อฝ่าย', 'Time per player')}>
            {[3, 5, 10, 0].map((m) => (
              <button key={m} type="button" aria-pressed={m === minutes} onClick={() => setMinutes(m)}>
                <strong>{m ? `${m} + 0` : '∞'}</strong>
                <span>{m === 0 ? l('ไม่จับเวลา', 'Untimed') : m === 10 ? 'Rapid' : 'Blitz'}</span>
              </button>
            ))}
          </div>
          <div className="start-cta">
            <button type="button" className="btn-accent" onClick={() => go('online', `mode=quick&min=${minutes}`)}>
              <PlayIcon size={15} />
              <span>{l('เริ่มจับคู่', 'Find match')}</span>
            </button>
            <button type="button" className="btn-secondary-tactile" onClick={() => go('online', `min=${minutes}&friend=1`)}>
              <SketchIcon route="local" size={20} />
              <span>{l('เล่นกับเพื่อน', 'Play a friend')}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="start-paths" aria-label={l('โหมดการเล่นหลัก', 'Core play modes')}>
        <button type="button" onClick={() => go('bot')}>
          <SketchIcon route="bot" size={38} />
          <span>
            <b>{l('เล่นกับบอท', 'Play a bot')}</b>
            <small>Stockfish 19 · {l('8 ระดับ', '8 levels')}</small>
          </span>
          <i aria-hidden="true">›</i>
        </button>
        <button type="button" onClick={() => go('local')}>
          <SketchIcon route="local" size={38} />
          <span>
            <b>{l('เล่นสองคน', 'Pass & play')}</b>
            <small>{l('เล่นบนเครื่องเดียวกัน', 'Share this board')}</small>
          </span>
          <i aria-hidden="true">›</i>
        </button>
        <button type="button" onClick={() => go('puzzle')}>
          <SketchIcon route="puzzle" size={38} />
          <span>
            <b>{l('ฝึกแก้โจทย์', 'Puzzles')}</b>
            <small>{l('ฝึกมองหาตาสำคัญ', 'Practice tactics')}</small>
          </span>
          <i aria-hidden="true">›</i>
        </button>
      </section>

      <div className="book-bottom">
        <section className="recent-sheet">
          <div className="recent-head">
            <h3>{l('เกมล่าสุด', 'Recent games')}</h3>
            <button type="button" className="text-link-btn" onClick={() => go('analysis')}>
              {l('วิเคราะห์เกม', 'Game review')} →
            </button>
          </div>

          {games.length ? (
            <div className="recent-rows">
              {games.map((g) => (
                <button key={g.id} type="button" className="game-row" onClick={() => go('analysis', `id=${encodeURIComponent(g.id)}`)}>
                  <span className="game-type">
                    {g.mode === 'bot' ? <BotIcon size={17} /> : g.mode === 'online' ? <GlobeIcon size={17} /> : <UserIcon size={17} />}
                  </span>
                  <b>{g.mode === 'online' ? l('ออนไลน์', 'Online') : g.mode === 'bot' ? l('บอท', 'Bot') : l('สองคน', 'Local')}</b>
                  <span className="game-date">{new Date(g.date).toLocaleDateString(th ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short' })}</span>
                  <span className="game-plies">{g.count} {l('ครึ่งตา', 'plies')}</span>
                  <strong>{g.result}</strong>
                  <i aria-hidden="true">›</i>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-book">
              <ChartIcon size={28} />
              <span>{l('หลังจบเกม คุณจะย้อนดูและวิเคราะห์แต่ละตาได้ที่นี่', 'Your finished games will appear here for move-by-move review.')}</span>
            </div>
          )}

          <button type="button" className="open-study" aria-expanded={demo} onClick={() => setDemo((v) => !v)}>
            <span>{demo ? l('ปิดตัวอย่างการเดิน', 'Close replay') : l('ดูตัวอย่างการสละควีนเพื่อรุกฆาต', 'Replay a queen sacrifice')}</span>
            <span className="open-study-glyph">{demo ? '−' : '▶'}</span>
          </button>
          {demo && <Replay />}
        </section>

        <section className="practice-slip">
          <div className="practice-head">
            <h3>{l('สถิติฝึกกับบอท', 'Bot practice')}</h3>
            <button type="button" className="text-link-btn" onClick={() => go('profile')}>
              {l('โปรไฟล์', 'Profile')} →
            </button>
          </div>
          <p className="practice-elo-line">
            <BoltIcon size={20} color={elo.tier.color} />
            <b>{elo.formatted}</b>
            <span>Elo</span>
            <small>{elo.gamesPlayed} {l('เกม', 'games')}</small>
          </p>
          <dl className="record-split">
            <div><dt>{l('ชนะ', 'Wins')}</dt><dd className="wdl-win">{elo.wins}</dd></div>
            <div><dt>{l('เสมอ', 'Draws')}</dt><dd>{elo.draws}</dd></div>
            <div><dt>{l('แพ้', 'Losses')}</dt><dd className="wdl-loss">{elo.losses}</dd></div>
          </dl>
          <div className="practice-themes">
            <div className="practice-swatch-row">
              {THEMES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  style={{ background: `linear-gradient(135deg, ${v.light} 50%, ${v.dark} 50%)` }}
                  aria-pressed={v.id === theme}
                  title={v.name[th ? 'th' : 'en']}
                  aria-label={v.name[th ? 'th' : 'en']}
                  onClick={() => { setTheme(v.id); applyPalette('classic', true) }}
                />
              ))}
            </div>
            <span>{l('ธีมกระดาน', 'Board theme')}</span>
          </div>
        </section>
      </div>
    </div>
  )
}
