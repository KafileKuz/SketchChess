import { InkDefs } from './chess/pieces'
import { useRoute, go, type Route } from './router'
import Home from './pages/Home'
import Play from './pages/Play'
import Puzzle from './pages/Puzzle'
import Analysis from './pages/Analysis'
import Online from './pages/Online'
import Learn from './pages/Learn'
import Shop from './pages/Shop'
import AuthPage from './pages/AuthPage'
import Profile from './pages/Profile'
import Premium from './pages/Premium'
import Settings from './pages/Settings'
import { useShop } from './store/shop'
import { useAuth } from './store/auth'
import { LANGS, useLang, type Key, type Lang } from './i18n'
import { CoinIcon, CrownIcon, GhostIcon, GlobeIcon, UserIcon } from './components/Icons'
import './store/theme'
import './App.css'

const NAV: [Route, Key][] = [
  ['home', 'nav_home'],
  ['bot', 'nav_bot'],
  ['puzzle', 'nav_puzzle'],
  ['online', 'nav_online'],
  ['learn', 'nav_learn'],
  ['shop', 'nav_shop'],
  ['premium', 'nav_premium'],
  ['settings', 'nav_settings'],
]

export default function App() {
  const [route, q] = useRoute()
  const { coins } = useShop()
  const { user } = useAuth()
  const { lang, setLang, t } = useLang()

  return (
    <div className="app">
      <InkDefs />
      <nav className="topnav">
        <a className="logo" onClick={() => go('home')}>Sketch<span>Chess</span></a>
        <div className="links">
          {NAV.map(([r, key]) => (
            <a key={r} className={route === r ? 'on' : ''} onClick={() => go(r)}>
              {r === 'premium' && <CrownIcon size={14} />} {t(key)}
            </a>
          ))}
          <label className="lang-select-wrap" title="Language">
            <GlobeIcon size={14} />
            <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <a className="coin-pill" onClick={() => go('shop')} title={t('ink_coins')}>
            <CoinIcon size={16} /> {coins}
          </a>
          <a className="user-pill" onClick={() => go(user ? 'profile' : 'login')} title={t('auth_profile')}>
            {user ? (user.isGuest ? <GhostIcon size={16} /> : <UserIcon size={16} />) : <UserIcon size={16} />}
            {user ? user.name : t('signin_guest')}
          </a>
        </div>
      </nav>
      {route === 'home' && <Home />}
      {route === 'bot' && <Play key="bot" mode="bot" />}
      {route === 'local' && <Play key="local" mode="local" />}
      {route === 'puzzle' && <Puzzle />}
      {route === 'analysis' && <Analysis />}
      {route === 'online' && <Online room={q.get('room')} onOpenAuth={() => go('login')} />}
      {route === 'learn' && <Learn />}
      {route === 'shop' && <Shop />}
      {route === 'login' && <AuthPage mode="login" />}
      {route === 'signup' && <AuthPage mode="signup" />}
      {route === 'profile' && <Profile />}
      {route === 'premium' && <Premium />}
      {route === 'settings' && <Settings />}
      <footer>{t('footer')}</footer>
    </div>
  )
}
