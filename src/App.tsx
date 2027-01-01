import { lazy, Suspense, useEffect, useState } from 'react'
import { InkDefs } from './chess/pieces'
import { useRoute, go, type Route } from './router'
import Home from './pages/Home'
import { ToastHost } from './components/Toast'
import { FirstTimeGuide } from './components/FirstTimeGuide'
import { SketchIcon } from './components/SketchIcon'
import { useShop } from './store/shop'
import { useAuth } from './store/auth'
import { useElo } from './store/elo'
import { useSaveStatus, backupSave } from './store/player'
import { resolveDisplayIdentity, TITLE_META, useBadges } from './store/badges'
import { useFounder } from './store/founder'
import { useSocial } from './store/social'
import { useLang, type Key, type Lang } from './i18n'
import { playClick, setSoundEnabled } from './game/sound'
import { settings } from './game/useBoardGame'
import { codePattern, recent as lastRoomKey } from './online/club'
import {
  BoltIcon,
  CoinIcon,
  GhostIcon,
  MuteIcon,
  UserIcon,
  VolumeIcon,
} from './components/Icons'
import './store/theme'
import './App.css'
import './craftical-ui.css'

const Play = lazy(() => import('./pages/Play'))
const Puzzle = lazy(() => import('./pages/Puzzle'))
const Analysis = lazy(() => import('./pages/Analysis'))
const Online = lazy(() => import('./pages/Online'))
const LiveChess = lazy(() => import('./pages/LiveChess'))
const Learn = lazy(() => import('./pages/Learn'))
const Shop = lazy(() => import('./pages/Shop'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))

const NAV_GROUPS: { labelEn: string; labelTh: string; items: [Route, Key][] }[] = [
  {
    labelEn: 'Play',
    labelTh: 'เล่นหมากรุก',
    items: [
      ['home', 'nav_home'],
      ['bot', 'nav_bot'],
      ['local', 'nav_local'],
      ['online', 'nav_online'],
      ['live', 'nav_live'],
    ],
  },
  {
    labelEn: 'Study',
    labelTh: 'ฝึกฝนและอันดับ',
    items: [
      ['analysis', 'nav_analysis'],
      ['puzzle', 'nav_puzzle'],
      ['learn', 'nav_learn'],
      ['leaderboard', 'nav_leaderboard'],
    ],
  },
  {
    labelEn: 'Studio',
    labelTh: 'สตูดิโอ',
    items: [
      ['shop', 'nav_shop'],
      ['settings', 'nav_settings'],
    ],
  },
]

const RAIL_COLLAPSE_KEY = 'sketch.railCollapsed'

function readLastRoom(): boolean {
  try {
    return codePattern.test(localStorage.getItem(lastRoomKey) || '')
  } catch {
    return false
  }
}

export default function App() {
  const [route, q] = useRoute()
  const [menuOpen, setMenuOpen] = useState(false)
  const [railCollapsed, setRailCollapsed] = useState(() => {
    try { return localStorage.getItem(RAIL_COLLAPSE_KEY) === '1' } catch { return false }
  })
  const [soundOn, setSoundOn] = useState(() => settings.get('sound', true))
  const [liveCount, setLiveCount] = useState(0)
  const [hasRoom, setHasRoom] = useState(readLastRoom)

  const { coins } = useShop()
  const { user } = useAuth()
  const elo = useElo()
  const badges = useBadges()
  const founder = useFounder(user)
  const social = useSocial()
  const sync = useSaveStatus()
  const { lang, setLang, t } = useLang()
  const isTh = lang === 'th'

  useEffect(() => {
    setMenuOpen(false)
    setHasRoom(readLastRoom())
  }, [route])

  useEffect(() => {
    setSoundEnabled(soundOn)
  }, [soundOn])

  useEffect(() => {
    const syncSound = () => setSoundOn(settings.get('sound', true))
    window.addEventListener('sketch-settings', syncSound)
    return () => window.removeEventListener('sketch-settings', syncSound)
  }, [])

  useEffect(() => {
    let alive = true
    const poll = () => {
      fetch('/api/chess/live', { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (alive && Array.isArray(data)) setLiveCount(data.length) })
        .catch(() => {})
    }
    poll()
    const tm = window.setInterval(poll, 30000)
    return () => { alive = false; clearInterval(tm) }
  }, [])

  const toggleCollapse = () => {
    setRailCollapsed((prev) => {
      const next = !prev
      try { localStorage.setItem(RAIL_COLLAPSE_KEY, next ? '1' : '0') } catch {}
      return next
    })
  }

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    settings.set('sound', next)
    setSoundEnabled(next)
    window.dispatchEvent(new Event('sketch-settings'))
    if (next) playClick()
  }

  const toggleLang = () => {
    const next: Lang = lang === 'th' ? 'en' : 'th'
    setLang(next)
    playClick()
  }

  const activePersona = founder.kuzActive ? 'kuz' : badges.personaMode
  const displayId = resolveDisplayIdentity(
    user ? user.name : (isTh ? 'เข้าสู่ระบบ' : 'Sign In'),
    elo.rating,
    elo.formatted,
    activePersona,
  )
  const avatar = user && !user.isGuest ? user.avatar : social.profile.avatarDataUrl

  const navTo = (r: Route) => {
    playClick()
    setMenuOpen(false)
    go(r)
  }

  const loadingFallback = (
    <div className="route-loading" role="status">
      <img src="/favicon.svg" alt="" width="36" height="36" />
      <span>{isTh ? 'กำลังโหลดกระดาน…' : 'Loading board…'}</span>
    </div>
  )

  if (route === 'login' || route === 'signup') {
    return (
      <>
        <InkDefs />
        <Suspense fallback={loadingFallback}>
          <AuthPage key={route} mode={route} />
        </Suspense>
        <ToastHost />
      </>
    )
  }

  return (
    <div className={`atelier-shell${railCollapsed ? ' rail-collapsed' : ''}`} data-route={route}>
      <InkDefs />
      <aside className={`sidebar-rail ${menuOpen ? 'open' : ''}`}>
        <div className="rail-topbar">
          <a
            href="#/home"
            className="brand-head"
            title="SketchChess · Craftical Studio"
            onClick={(e) => { e.preventDefault(); navTo('home') }}
          >
            <img src="/favicon.svg" alt="SketchChess" className="brand-crest" />
            <div className="brand-copy">
              <span className="brand-title">Sketch<span>Chess</span></span>
              <span className="brand-sub">Craftical Studio</span>
            </div>
          </a>

          <button
            type="button"
            className="rail-collapse-btn"
            aria-label={railCollapsed ? (isTh ? 'ขยายแถบเมนู' : 'Expand sidebar') : (isTh ? 'ย่อแถบเมนู' : 'Collapse sidebar')}
            title={railCollapsed ? (isTh ? 'ขยายแถบเมนู' : 'Expand sidebar') : (isTh ? 'ย่อแถบเมนู' : 'Collapse sidebar')}
            onClick={toggleCollapse}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={railCollapsed ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'} />
            </svg>
          </button>

          <button
            type="button"
            className="rail-toggle"
            aria-expanded={menuOpen}
            aria-controls="rail-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <path d={menuOpen ? 'M2 1L16 15M16 1L2 15' : 'M1 2.5H17M1 8H17M1 13.5H17'} />
            </svg>
            <span>{isTh ? 'เมนู' : 'Menu'}</span>
          </button>
        </div>

        <nav id="rail-nav" className="rail-nav" aria-label="Primary Navigation">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.labelEn} className="rail-group">
              <div className="rail-group-lbl">{isTh ? grp.labelTh : grp.labelEn}</div>
              <div className="rail-group-list">
                {grp.items.map(([r, key]) => {
                  const isOn = route === r || (r === 'shop' && route === 'premium')
                  return (
                    <a
                      key={r}
                      href={`#/${r}`}
                      aria-current={isOn ? 'page' : undefined}
                      title={t(key)}
                      className={`rail-link ${isOn ? 'on' : ''}`}
                      onClick={(e) => { e.preventDefault(); navTo(r) }}
                    >
                      <span className="rail-ico"><SketchIcon route={r} size={22} /></span>
                      <span className="rail-label">{t(key)}</span>
                      {r === 'online' && hasRoom && !isOn && (
                        <span className="rail-badge-room" title={isTh ? 'มีห้องล่าสุดที่กลับเข้าไปได้' : 'Active room available'}>1</span>
                      )}
                      {r === 'live' && (
                        <span className="rail-live-wrap">
                          {liveCount > 0 && <span className="rail-badge-live">{liveCount}</span>}
                          <span className="live-dot" aria-hidden="true" />
                        </span>
                      )}
                      {isOn && <span className="rail-chev" aria-hidden="true">›</span>}
                    </a>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="player-dock">
          <a
            href={user ? '#/profile' : '#/login'}
            className="dock-user"
            onClick={(e) => { e.preventDefault(); navTo(user ? 'profile' : 'login') }}
            title={user ? t('auth_profile') : t('auth_login')}
          >
            <span className="dock-avatar-wrap">
              {avatar ? (
                <img src={avatar} alt="" className="nav-avatar" />
              ) : user?.isGuest ? (
                <GhostIcon size={15} />
              ) : (
                <UserIcon size={15} />
              )}
            </span>
            <span className="dock-meta">
              <span className="dock-name">{displayId.name}</span>
              <span className="dock-sub">
                {user?.isGuest
                  ? (isTh ? 'ผู้เยี่ยมชม' : 'Guest')
                  : user
                    ? (sync === 'saved' ? (isTh ? 'CraftID · ซิงก์แล้ว' : 'CraftID · Synced') : 'CraftID')
                    : (isTh ? 'ซิงก์กับ CraftID' : 'Sync with CraftID')}
              </span>
            </span>
            {founder.kuzActive && (
              <span className="title-badge" style={{ ...TITLE_META.DEV, padding: '1px 5px', fontSize: '.62rem' }}>DEV</span>
            )}
            <span className="dock-chev" aria-hidden="true">›</span>
          </a>

          <div className="dock-stats">
            <a className="elo-pill" href="#/profile" onClick={(e) => { e.preventDefault(); navTo('profile') }} title={t('pz_rating')}>
              <BoltIcon size={12} color={elo.tier.color} />
              <span>{displayId.formatted}</span>
            </a>
            <a className="coin-pill" href="#/shop" onClick={(e) => { e.preventDefault(); navTo('shop') }} title={t('ink_coins')}>
              <CoinIcon size={13} />
              <span>{coins}</span>
            </a>
            <button
              type="button"
              className={`dock-util-btn${soundOn ? '' : ' muted'}`}
              onClick={toggleSound}
              aria-label={soundOn ? (isTh ? 'ปิดเสียง' : 'Mute sound') : (isTh ? 'เปิดเสียง' : 'Unmute sound')}
              title={soundOn ? (isTh ? 'ปิดเสียง' : 'Mute sound') : (isTh ? 'เปิดเสียง' : 'Unmute sound')}
            >
              {soundOn ? <VolumeIcon size={13} /> : <MuteIcon size={13} />}
            </button>
            <button
              type="button"
              className="dock-lang-btn"
              onClick={toggleLang}
              aria-label={isTh ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
              title={isTh ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
            >
              {lang === 'th' ? 'TH' : 'EN'}
            </button>
          </div>
        </div>
      </aside>

      <div className="atelier-main">
        {(sync === 'offline' || sync === 'conflict') && (
          <div role="alert" className="save-warning">
            <span>
              {sync === 'conflict'
                ? (isTh ? 'พบข้อมูลใหม่กว่าจากอุปกรณ์อื่น หยุดซิงก์ชั่วคราวเพื่อป้องกันการเขียนทับ' : 'Newer save found on another device. Sync paused.')
                : (isTh ? 'ไม่สามารถซิงก์ได้ชั่วคราว กำลังใช้ข้อมูลบนเครื่อง' : 'Sync unavailable. Using local progress.')}
            </span>
            <button type="button" onClick={backupSave}>{isTh ? 'ดาวน์โหลดสำเนา' : 'Download backup'}</button>
          </div>
        )}
        <Suspense fallback={loadingFallback}>
          {route === 'home' && <Home />}
          {route === 'bot' && <Play key="bot" mode="bot" />}
          {route === 'local' && <Play key="local" mode="local" />}
          {route === 'puzzle' && <Puzzle />}
          {route === 'analysis' && <Analysis />}
          {route === 'online' && <Online query={q} />}
          {route === 'live' && <LiveChess />}
          {route === 'learn' && <Learn />}
          {route === 'shop' && <Shop />}
          {route === 'premium' && <Shop />}
          {route === 'leaderboard' && <Leaderboard />}
          {route === 'profile' && <Profile />}
          {route === 'settings' && <Settings />}
        </Suspense>
        <footer>{t('footer')}</footer>
      </div>

      <ToastHost />
      {route !== 'online' && route !== 'live' && <FirstTimeGuide />}
    </div>
  )
}
