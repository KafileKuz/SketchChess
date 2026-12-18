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
import Premium from './pages/Premium'
import Settings from './pages/Settings'
import { ToastHost } from './components/Toast'
import { FirstTimeGuide } from './components/FirstTimeGuide'
import { useShop } from './store/shop'
import { useAuth } from './store/auth'
import { useElo } from './store/elo'
import { resolveDisplayIdentity, TITLE_META, useBadges } from './store/badges'
import { useFounder } from './store/founder'
import { useSocial } from './store/social'
import { useLiveChess } from './store/live'
import { LANGS, useLang, type Key, type Lang } from './i18n'
import { playClick } from './game/sound'
import {
  BoltIcon,
  BookIcon,
  BotIcon,
  CoinIcon,
  CrownIcon,
  GhostIcon,
  GlobeIcon,
  PenIcon,
  PlayIcon,
  ShopIcon,
  SparkIcon,
  TargetIcon,
  TrophyIcon,
  UserIcon,
} from './components/Icons'
import studioCrest from './assets/art/studio-crest.jpg'
import './store/theme'
import './App.css'

const NAV_GROUPS: { labelEn: string; labelTh: string; items: [Route, Key][] }[] = [
  {
    labelEn: 'Play',
    labelTh: 'กระดานเล่น',
    items: [
      ['home', 'nav_home'],
      ['bot', 'nav_bot'],
      ['online', 'nav_online'],
      ['live', 'nav_live'],
    ],
  },
  {
    labelEn: 'Study',
    labelTh: 'ฝึกฝน & อันดับ',
    items: [
      ['puzzle', 'nav_puzzle'],
      ['learn', 'nav_learn'],
      ['leaderboard', 'nav_leaderboard'],
    ],
  },
  {
    labelEn: 'Atelier',
    labelTh: 'คลังสตูดิโอ',
    items: [
      ['shop', 'nav_shop'],
      ['premium', 'nav_premium'],
      ['settings', 'nav_settings'],
    ],
  },
]

function NavIcon({ route }: { route: Route }) {
  switch (route) {
    case 'home': return <PenIcon size={15} />
    case 'bot': return <BotIcon size={15} />
    case 'online': return <GlobeIcon size={15} />
    case 'live': return <span className="live-dot" />
    case 'puzzle': return <TargetIcon size={15} />
    case 'learn': return <BookIcon size={15} />
    case 'leaderboard': return <TrophyIcon size={15} />
    case 'shop': return <ShopIcon size={15} />
    case 'premium': return <CrownIcon size={15} />
    case 'settings': return <SparkIcon size={15} />
    default: return <PlayIcon size={15} />
  }
}

export default function App() {
  const [route, q] = useRoute()
  const { coins } = useShop()
  const { user } = useAuth()
  const elo = useElo()
  const badges = useBadges()
  const founder = useFounder(user)
  const social = useSocial()
  const live = useLiveChess()
  const { lang, setLang, t } = useLang()
  const isTh = lang === 'th'

  const activePersona = founder.kuzActive ? 'kuz' : badges.personaMode
  const id = resolveDisplayIdentity(user ? user.name : t('signin_guest'), elo.rating, elo.formatted, activePersona)

  const navTo = (r: Route) => {
    playClick()
    go(r)
  }

  return (
    <div className="atelier-shell">
      <InkDefs />
      <aside className="sidebar-rail">
        <a className="brand-head" onClick={() => navTo('home')}>
          <img src={studioCrest} alt="SketchChess emblem" className="brand-crest" />
          <div className="brand-copy">
            <span className="brand-title">Sketch<span>Chess</span></span>
            <span className="brand-sub">Craftical Studio</span>
          </div>
        </a>

        <nav className="rail-nav" aria-label="Primary Navigation">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.labelEn} className="rail-group">
              <div className="rail-group-lbl">{isTh ? grp.labelTh : grp.labelEn}</div>
              <div className="rail-group-list">
                {grp.items.map(([r, key]) => (
                  <a key={r} className={`rail-link ${route === r ? 'on' : ''}`} onClick={() => navTo(r)}>
                    <span className="rail-ico"><NavIcon route={r} /></span>
                    <span>{t(key)}</span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="player-dock">
          <a className="dock-user" onClick={() => navTo(user ? 'profile' : 'login')} title={t('auth_profile')}>
            {social.profile.avatarDataUrl ? (
              <img src={social.profile.avatarDataUrl} alt="" className="nav-avatar" />
            ) : user?.isGuest ? (
              <GhostIcon size={15} />
            ) : (
              <UserIcon size={15} />
            )}
            <span className="dock-name">{id.name}</span>
            {founder.kuzActive && (
              <span className="title-badge" style={{ ...TITLE_META.DEV, padding: '0 4px', fontSize: '.62rem' }}>DEV</span>
            )}
          </a>
          <div className="dock-stats">
            <a className="elo-pill" onClick={() => navTo('profile')} title={t('pz_rating')}>
              <BoltIcon size={12} color={elo.tier.color} />
              <span>{id.formatted}</span>
            </a>
            <a className="coin-pill" onClick={() => navTo('shop')} title={t('ink_coins')}>
              <CoinIcon size={13} />
              <span>{coins}</span>
            </a>
            <div className="lang-select-wrap" title="Language">
              <GlobeIcon size={12} />
              <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
                {LANGS.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
              </select>
            </div>
          </div>
        </div>
      </aside>

      <div className="atelier-main">
        {route === 'home' && <Home />}
        {route === 'bot' && <Play key="bot" mode="bot" />}
        {route === 'local' && <Play key="local" mode="local" />}
        {route === 'puzzle' && <Puzzle />}
        {route === 'analysis' && <Analysis />}
        {route === 'online' && <Online room={q.get('room')} onOpenAuth={() => navTo('login')} />}
        {route === 'live' && <LiveChess />}
        {route === 'learn' && <Learn />}
        {route === 'shop' && <Shop />}
        {route === 'leaderboard' && <Leaderboard />}
        {route === 'login' && <AuthPage mode="login" />}
        {route === 'signup' && <AuthPage mode="signup" />}
        {route === 'profile' && <Profile />}
        {route === 'premium' && <Premium />}
        {route === 'settings' && <Settings />}
        <footer>{t('footer')}</footer>
      </div>

      <ToastHost />
      <FirstTimeGuide />

      {live.activeInvite && (
        <div className="modal" onClick={() => live.clearInvite()}>
          <div className="authbox" style={{ position: 'relative', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="tape" />
            <h3 className="hand" style={{ fontSize: '2.2rem', margin: '4px 0' }}>
              <span className="live-dot" /> {isTh ? 'คำเชิญขึ้นสนาม Live Stage!' : 'Live Stage Board Invitation!'}
            </h3>
            <p style={{ margin: '6px 0 14px' }}>
              <b>{live.activeInvite.fromTitle ? `[${live.activeInvite.fromTitle}] ` : ''}{live.activeInvite.fromName}</b>{' '}
              {isTh ? `เชิญ ${live.activeInvite.toName} ขึ้นกระดานแข่งขันสด (ห้อง ${live.activeInvite.roomCode})` : `invited ${live.activeInvite.toName} to a live match (Room ${live.activeInvite.roomCode})`}
            </p>
            <div className="row">
              <button className="on big" onClick={() => { const r = live.activeInvite!.roomCode; live.clearInvite(); go('online', 'room=' + r) }}>
                {isTh ? 'ตอบรับ & ขึ้นกระดาษ' : 'Accept & Enter Match'}
              </button>
              <button className="big" onClick={() => live.clearInvite()}>{isTh ? 'ไว้ทีหลัง' : 'Decline'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
