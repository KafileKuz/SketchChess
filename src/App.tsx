import { useEffect, useState } from 'react'
import { InkDefs } from './chess/pieces'
import { useRoute, go, type Route } from './router'
import Home from './pages/Home'
import Play from './pages/Play'
import Puzzle from './pages/Puzzle'
import Analysis from './pages/Analysis'
import Online from './pages/Online'
import LiveChess from './pages/LiveChess'
import Learn from './pages/Learn'
import Shop from './pages/Shop'
import Leaderboard from './pages/Leaderboard'
import AuthPage from './pages/AuthPage'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import { ToastHost } from './components/Toast'
import { FirstTimeGuide } from './components/FirstTimeGuide'
import { useShop } from './store/shop'
import { useAuth } from './store/auth'
import { useElo } from './store/elo'
import { useSaveStatus, backupSave } from './store/player'
import { resolveDisplayIdentity, TITLE_META, useBadges } from './store/badges'
import { useFounder } from './store/founder'
import { useSocial } from './store/social'
import { LANGS, useLang, type Key, type Lang } from './i18n'
import { playClick } from './game/sound'
import {
  BoltIcon,
  BookIcon,
  BotIcon,
  ChartIcon,
  CoinIcon,
  GhostIcon,
  GlobeIcon,
  HomeIcon,
  RadioIcon,
  ShopIcon,
  SlidersIcon,
  TargetIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from './components/Icons'
import studioCrest from './assets/art/studio-crest.jpg'
import './store/theme'
import './App.css'
import './craftical-ui.css'

const NAV_GROUPS: { labelEn: string; labelTh: string; items: [Route, Key][] }[] = [
  {
    labelEn: 'Play',
    labelTh: 'กระดานเล่น',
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
    labelTh: 'ฝึกฝน & อันดับ',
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

function NavIcon({ route }: { route: Route }) {
  switch (route) {
    case 'home': return <HomeIcon size={16} />
    case 'bot': return <BotIcon size={16} />
    case 'local': return <UsersIcon size={16} />
    case 'online': return <GlobeIcon size={16} />
    case 'live': return <RadioIcon size={16} />
    case 'analysis': return <ChartIcon size={16} />
    case 'puzzle': return <TargetIcon size={16} />
    case 'learn': return <BookIcon size={16} />
    case 'leaderboard': return <TrophyIcon size={16} />
    case 'shop': return <ShopIcon size={16} />
    case 'settings': return <SlidersIcon size={16} />
    default: return <HomeIcon size={16} />
  }
}

export default function App() {
  const [route, q] = useRoute()
  const [menuOpen, setMenuOpen] = useState(false)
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
  }, [route])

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

  if (route === 'login' || route === 'signup') {
    return (
      <>
        <InkDefs />
        <AuthPage key={route} mode={route} />
        <ToastHost />
      </>
    )
  }

  return (
    <div className="atelier-shell" data-route={route}>
      <InkDefs />
      <aside className={`sidebar-rail ${menuOpen ? 'open' : ''}`}>
        <div className="rail-topbar">
          <a href="#/home" className="brand-head" onClick={(e) => { e.preventDefault(); navTo('home') }}>
            <img src={studioCrest} alt="SketchChess crest" className="brand-crest" />
            <div className="brand-copy">
              <span className="brand-title">Sketch<span>Chess</span></span>
              <span className="brand-sub">Craftical Studio</span>
            </div>
          </a>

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
                      className={`rail-link ${isOn ? 'on' : ''}`}
                      onClick={(e) => { e.preventDefault(); navTo(r) }}
                    >
                      <span className="rail-ico"><NavIcon route={r} /></span>
                      <span className="rail-label">{t(key)}</span>
                      {r === 'live' && <span className="live-dot rail-live-dot" aria-hidden="true" />}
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
                {user?.isGuest ? (isTh ? 'ผู้เยี่ยมชม' : 'Guest') : user ? 'CraftID' : (isTh ? 'ซิงก์ข้ามอุปกรณ์' : 'Sync with CraftID')}
              </span>
            </span>
            {founder.kuzActive && (
              <span className="title-badge" style={{ ...TITLE_META.DEV, padding: '1px 5px', fontSize: '.62rem' }}>DEV</span>
            )}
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
            <label className="lang-select-wrap" title="Language">
              <GlobeIcon size={12} />
              <select className="lang-select" aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
                {LANGS.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
              </select>
            </label>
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
        <footer>{t('footer')}</footer>
      </div>

      <ToastHost />
      {route !== 'online' && route !== 'live' && <FirstTimeGuide />}
    </div>
  )
}
