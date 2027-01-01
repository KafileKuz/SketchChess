import { useEffect, useState } from 'react'
import { Board } from '../components/Board'
import { useBoardGame } from '../game/useBoardGame'
import { go, type Route } from '../router'
import { Piece, type PieceCode } from '../chess/pieces'
import { useLang, type Key } from '../i18n'
import { useAuth, craftHref } from '../store/auth'
import { useElo } from '../store/elo'
import { useTheme, THEMES } from '../store/theme'
import { applyPalette } from '../store/shop'
import { records } from '../game/records'
import { BotIcon, ChartIcon, GhostIcon, GlobeIcon, PlayIcon, UserIcon, BoltIcon } from '../components/Icons'
import atelierDesk from '../assets/art/atelier-desk.jpg'

const DEMO = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#'.split(' ')

const MODE_CARDS: { r: Route; piece: PieceCode; t: Key; d: Key }[] = [
  { r: 'bot', piece: 'wn', t: 'card_bot_t', d: 'card_bot_d' },
  { r: 'online', piece: 'wk', t: 'card_online_t', d: 'card_online_d' },
  { r: 'local', piece: 'wr', t: 'card_local_t', d: 'card_local_d' },
  { r: 'puzzle', piece: 'wq', t: 'card_puzzle_t', d: 'card_puzzle_d' },
  { r: 'learn', piece: 'wp', t: 'card_learn_t', d: 'card_learn_d' },
  { r: 'shop', piece: 'bp', t: 'card_shop_t', d: 'card_shop_d' },
]

export default function Home() {
  const G = useBoardGame()
  const { t, lang } = useLang()
  const isTh = lang === 'th'
  const l = (th: string, en: string) => (isTh ? th : en)
  const { user, continueAsGuest } = useAuth()
  const elo = useElo()
  const { theme, setTheme } = useTheme()

  const [minutes, setMinutes] = useState(5)
  const [liveCount, setLiveCount] = useState<number | null>(null)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const ply = G.hist.length
  const recentGames = records().slice(0, 4)
  const isMember = user && !user.isGuest

  useEffect(() => {
    const ac = new AbortController()
    fetch('/api/chess/live', { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (Array.isArray(data)) setLiveCount(data.length) })
      .catch(() => {})
    return () => ac.abort()
  }, [])

  const stepNext = () => {
    const i = G.hist.length
    if (i >= DEMO.length) G.load()
    else if (!G.play(DEMO[i], { silent: true })) G.load()
  }

  const stepPrev = () => {
    setPlaying(false)
    const target = Math.max(0, G.hist.length - 1)
    G.load()
    for (const m of DEMO.slice(0, target)) G.g.move(m)
    G.sync()
  }

  useEffect(() => {
    if (!playing) return
    const delay = ply >= DEMO.length ? 3000 : ply === 0 ? 1500 : 1350
    const tm = window.setTimeout(stepNext, delay)
    return () => clearTimeout(tm)
  }, [ply, playing])

  const lastSan = DEMO[ply - 1]
  const moveLabel = lastSan
    ? `${Math.ceil(ply / 2)}${ply % 2 ? '. ' : '… '}${lastSan}`
    : l('เริ่มเกม', 'Start')

  const isProd = typeof location !== 'undefined' && location.hostname === 'sketchchess.crafticalstudio.com'

  return (
    <div className="home-atelier">
      <div className="home-topbar">
        <div className="home-status-pill">
          <span className="turn-dot on" aria-hidden="true" />
          {isMember ? (
            <span><b>{user.name}</b> · {l('ซิงก์กับ CraftID แล้ว', 'Synced with CraftID')}</span>
          ) : user?.isGuest ? (
            <span><b>{user.name}</b> · {l('กำลังเล่นแบบผู้เยี่ยมชม', 'Playing as Guest')}</span>
          ) : (
            <span><b>SketchChess</b> · {l('โทนครีมและขาวสไตล์ Craftical Studio', 'Craftical Studio Cream & White Atelier')}</span>
          )}
        </div>

        <div className="home-top-actions">
          <button type="button" className="home-live-btn" onClick={() => go('live')}>
            <span className="live-dot" aria-hidden="true" />
            <span>{l('ชมเกมสด', 'Watch Live')}{liveCount ? ` · ${liveCount}` : ''}</span>
          </button>
          {isMember ? (
            <button type="button" className="home-id-btn" onClick={() => go('profile')}>
              {user.avatar ? <img src={user.avatar} alt="" /> : <UserIcon size={15} />}
              <span>{user.name}</span>
            </button>
          ) : (
            <button
              type="button"
              className="home-id-btn btn-ink"
              onClick={() => {
                if (isProd) location.assign(craftHref())
                else go('login')
              }}
            >
              <UserIcon size={15} />
              <span>{l('เข้าสู่ระบบด้วย CraftID', 'Sign in with CraftID')}</span>
            </button>
          )}
          {!user && (
            <button type="button" className="home-id-btn" onClick={() => void continueAsGuest()}>
              <GhostIcon size={15} />
              <span>{t('auth_guest')}</span>
            </button>
          )}
        </div>
      </div>

      <section className="hero-card">
        <div className="hero-text">
          <div className="studio-eyebrow">Craftical Studio · Hand-Inked Chess</div>
          <h1 className="hero-title">
            {l('หมากรุกสเก็ตช์', 'Chess,')}
            <br />
            <span>{l('บนกระดาษครีม', 'Hand-Inked')}</span>
          </h1>
          <p className="hero-desc">{t('hero_desc')}</p>

          <div className="hero-cta-row">
            <button type="button" className="btn-accent big" onClick={() => go('bot')}>
              <BotIcon size={17} /> {t('hero_play')} →
            </button>
            <button type="button" className="big" onClick={() => go('puzzle')}>
              {t('hero_puzzles')}
            </button>
            <button type="button" className="big" onClick={() => go('local')}>
              {t('nav_local')}
            </button>
          </div>

          <div className="quick-online-box">
            <div className="quick-online-head">
              <span><GlobeIcon size={16} /> {l('จับคู่ออนไลน์ด่วน', 'Quick Online Match')}</span>
              <small style={{ color: 'var(--ink-soft)', fontWeight: 500 }}>
                {l('ไม่ต้องสมัครก็เล่นได้', 'Instant rooms · Unrated')}
              </small>
            </div>
            <div className="seg-control" role="group" aria-label={l('เวลาต่อฝ่าย', 'Time per side')}>
              {[3, 5, 10, 0].map((m) => (
                <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
                  {m === 0 ? '∞' : `${m}+0 ${m === 10 ? 'Rapid' : 'Blitz'}`}
                </button>
              ))}
            </div>
            <div className="quick-online-actions">
              <button type="button" className="on" onClick={() => go('online', `mode=quick&min=${minutes}`)}>
                <PlayIcon size={14} /> {l('เริ่มจับคู่', 'Find Match')}
              </button>
              <button type="button" onClick={() => go('online', `min=${minutes}&friend=1`)}>
                {l('เล่นกับเพื่อน', 'Play a Friend')}
              </button>
            </div>
          </div>
        </div>

        <div className="hero-board-col">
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
          <div className="demo-ribbon" role="group" aria-label={l('ควบคุมเกมตัวอย่าง', 'Demo controls')}>
            <button type="button" aria-label={l('เริ่มตัวอย่างใหม่', 'Restart demo')} onClick={() => { G.load(); setPlaying(true) }}>
              <svg viewBox="0 0 24 24"><path d="M4 5v6h6M4 11a8 8 0 1 1 1 6" /></svg>
            </button>
            <button type="button" aria-label={playing ? l('พักตัวอย่าง', 'Pause demo') : l('เล่นตัวอย่าง', 'Play demo')} onClick={() => setPlaying((v) => !v)}>
              <svg viewBox="0 0 24 24"><path d={playing ? 'M9 5v14M15 5v14' : 'M6 4l13 8-13 8Z'} /></svg>
            </button>
            <span className="demo-track"><i style={{ transform: `scaleX(${ply / DEMO.length})` }} /></span>
            <strong>{moveLabel}</strong>
            <button type="button" aria-label={l('ตาก่อนหน้า', 'Previous move')} disabled={!ply} onClick={stepPrev}>
              <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" aria-label={l('ตาถัดไป', 'Next move')} disabled={ply >= DEMO.length} onClick={() => { setPlaying(false); stepNext() }}>
              <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>
      </section>

      <section className="mode-grid" aria-label={l('โหมดการเล่นและฝึกฝน', 'Play and study modes')}>
        {MODE_CARDS.map((card) => (
          <button key={card.r} type="button" className="mode-card" onClick={() => go(card.r)}>
            <span className="mode-card-piece"><Piece code={card.piece} /></span>
            <span className="mode-card-copy">
              <b>{t(card.t)}</b>
              <span>{t(card.d)}</span>
            </span>
            <span className="mode-card-arrow" aria-hidden="true">›</span>
          </button>
        ))}
      </section>

      <section className="home-bottom-grid">
        <div className="home-card">
          <div className="home-card-head">
            <h2>{l('เกมล่าสุด & รีวิวเกม', 'Recent Games & Review')}</h2>
            <button type="button" onClick={() => go('analysis')}>
              <ChartIcon size={14} /> {l('เปิดหน้าวิเคราะห์เกม →', 'Open Game Review →')}
            </button>
          </div>
          {recentGames.length > 0 ? (
            <div className="recent-list">
              {recentGames.map((g) => (
                <button key={g.id} type="button" className="recent-row" onClick={() => go('analysis', `id=${encodeURIComponent(g.id)}`)}>
                  <span className="recent-row-left">
                    {g.mode === 'bot' ? <BotIcon size={16} /> : g.mode === 'online' ? <GlobeIcon size={16} /> : <UserIcon size={16} />}
                    <b>{g.mode === 'online' ? l('ออนไลน์', 'Online') : g.mode === 'bot' ? l('บอท', 'Bot') : l('สองคน', 'Pass & Play')}</b>
                    <span className="recent-row-meta">
                      {new Date(g.date).toLocaleDateString(isTh ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short' })} · {g.count} {l('ครึ่งตา', 'plies')}
                    </span>
                  </span>
                  <span className="recent-row-res">{g.result}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="recent-empty">
              <ChartIcon size={26} />
              <span>{l('เมื่อจบเกม คุณสามารถกลับมาวิเคราะห์ตาเดินด้วย Stockfish 19 ได้ที่นี่', 'Finish a match to review every move with Stockfish 19 right here.')}</span>
            </div>
          )}
        </div>

        <div className="home-card">
          <div className="home-card-head">
            <h2>{l('สถิติผู้เล่น & สีกระดาน', 'Player Stats & Board')}</h2>
            <button type="button" onClick={() => go('profile')}>{l('โปรไฟล์', 'Profile')} →</button>
          </div>
          <div className="stats-hero-row">
            <div className="stats-elo-big">
              <BoltIcon size={22} color={elo.tier.color} />
              <span>{elo.formatted}</span>
              <small>Elo</small>
            </div>
            <span className="rank-badge">
              {elo.provisional ? `${Math.min(10, elo.gamesPlayed)}/10 ${l('วัดระดับ', 'Placement')}` : (isTh ? elo.tier.nameTh : elo.tier.nameEn)}
            </span>
          </div>
          <div className="stats-wdl">
            <div className="stats-wdl-box win"><span>{l('ชนะ', 'Wins')}</span><b>{elo.wins}</b></div>
            <div className="stats-wdl-box"><span>{l('เสมอ', 'Draws')}</span><b>{elo.draws}</b></div>
            <div className="stats-wdl-box loss"><span>{l('แพ้', 'Losses')}</span><b>{elo.losses}</b></div>
          </div>
          <div className="theme-swatch-row">
            <span>{l('สีกระดานหลัก', 'Board Theme')}</span>
            <div className="theme-swatches">
              {THEMES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className="theme-dot-btn"
                  style={{ background: `linear-gradient(135deg, ${v.light} 50%, ${v.dark} 50%)` }}
                  aria-pressed={theme === v.id}
                  title={v.name[isTh ? 'th' : 'en']}
                  aria-label={v.name[isTh ? 'th' : 'en']}
                  onClick={() => { setTheme(v.id); applyPalette('classic', true) }}
                />
              ))}
            </div>
          </div>
          <div className="home-vignette">
            <img src={atelierDesk} alt="SketchChess hand-inked desk vignette" />
            <p>{l('กระดานสไตล์ครีมและขาว พร้อมเอฟเฟกต์ PaperFX v2 และ Stockfish 19 ในเบราว์เซอร์', 'Craftical cream & white canvas with PaperFX v2 ink trails and in-browser Stockfish 19.')}</p>
          </div>
        </div>
      </section>
    </div>
  )
}
