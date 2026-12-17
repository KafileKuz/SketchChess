import { InkDefs } from './chess/pieces'
import { useRoute, go, type Route } from './router'
import Home from './pages/Home'
import Play from './pages/Play'
import Puzzle from './pages/Puzzle'
import Analysis from './pages/Analysis'
import Online from './pages/Online'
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
import { resolveDisplayIdentity, useBadges } from './store/badges'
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
  const { lang, setLang, t } = useLang()
  const id = resolveDisplayIdentity(user ? user.name : t('signin_guest'), elo.rating, elo.formatted, badges.personaMode)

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
              {r === 'premium' && <CrownIcon size={14} />}
              <span>{t(key)}</span>
            </a>
          ))}
        </div>

        <div className="nav-right">
          <div className="lang-select-wrap" title="Language">
            <GlobeIcon size={14} />
            <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>
          <a className="elo-pill" onClick={() => navTo('profile')} title={t('pz_rating')}>
            <BoltIcon size={14} color={elo.tier.color} />
            <span>{id.formatted}</span>
          </a>
          <a className="coin-pill" onClick={() => navTo('shop')} title={t('ink_coins')}>
            <CoinIcon size={15} />
            <span>{coins}</span>
          </a>
          <a className="user-pill" onClick={() => navTo(user ? 'profile' : 'login')} title={t('auth_profile')}>
            {user ? (user.isGuest ? <GhostIcon size={15} /> : <UserIcon size={15} />) : <UserIcon size={15} />}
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
    </div>
  )
}
