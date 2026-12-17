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
import { BoltIcon, CoinIcon, CrownIcon, GhostIcon, GlobeIcon, UserIcon } from './components/Icons'
import './store/theme'
import './App.css'

const NAV: [Route, Key][] = [
  ['home', 'nav_home'],
  ['bot', 'nav_bot'],
  ['puzzle', 'nav_puzzle'],
  ['online', 'nav_online'],
  ['live', 'nav_live'],
  ['learn', 'nav_learn'],
  ['shop', 'nav_shop'],
  ['leaderboard', 'nav_leaderboard'],
  ['premium', 'nav_premium'],
  ['settings', 'nav_settings'],
]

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
    <div className="app">
      <InkDefs />
      <nav className="topnav">
        <a className="logo" onClick={() => navTo('home')}>Sketch<span>Chess</span></a>

        <div className="nav-links">
          {NAV.map(([r, key]) => (
            <a key={r} className={route === r ? 'on' : ''} onClick={() => navTo(r)}>
              {r === 'live' && <span className="live-dot" />}
              {r === 'premium' && <CrownIcon size={13} />}
              <span>{t(key)}</span>
            </a>
          ))}
        </div>

        <div className="nav-right">
          <div className="lang-select-wrap" title="Language">
            <GlobeIcon size={13} />
            <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>
          <a className="elo-pill" onClick={() => navTo('profile')} title={t('pz_rating')}>
            <BoltIcon size={13} color={elo.tier.color} />
            <span>{id.formatted}</span>
          </a>
          <a className="coin-pill" onClick={() => navTo('shop')} title={t('ink_coins')}>
            <CoinIcon size={14} />
            <span>{coins}</span>
          </a>
          <a className="user-pill" onClick={() => navTo(user ? 'profile' : 'login')} title={t('auth_profile')}>
            {social.profile.avatarDataUrl ? (
              <img src={social.profile.avatarDataUrl} alt="" className="nav-avatar" />
            ) : user?.isGuest ? (
              <GhostIcon size={14} />
            ) : (
              <UserIcon size={14} />
            )}
            {founder.kuzActive && (
              <span className="title-badge" style={{ ...TITLE_META.DEV, padding: '0 4px', fontSize: '.66rem' }}>DEV</span>
            )}
            <span>{id.name}</span>
          </a>
        </div>
      </nav>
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
                {isTh ? 'ตอบรับ & ขึ้นกระดาน' : 'Accept & Enter Match'}
              </button>
              <button className="big" onClick={() => live.clearInvite()}>{isTh ? 'ไว้ทีหลัง' : 'Decline'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
