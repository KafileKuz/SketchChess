import { useState } from 'react'
import { useAuth, craftHref, accountUrl } from '../store/auth'
import { useLang } from '../i18n'
import { go } from '../router'
import { GhostIcon, UserIcon } from '../components/Icons'
import studioCrest from '../assets/art/studio-crest.jpg'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { user, continueAsGuest, logOut } = useAuth()
  const { lang } = useLang()
  const l = (th: string, en: string) => (lang === 'th' ? th : en)
  const signup = mode === 'signup'
  const manage = user && !user.isGuest
  const isProd = typeof location !== 'undefined' && location.hostname === 'sketchchess.crafticalstudio.com'
  const [notice, setNotice] = useState('')

  const handleCraftAuth = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isProd) {
      e.preventDefault()
      setNotice(
        l(
          'การเข้าสู่ระบบด้วย CraftID ใช้ได้บน sketchchess.crafticalstudio.com — ในเครื่องพัฒนาคุณสามารถเล่นแบบผู้เยี่ยมชมได้ทันที',
          'CraftID sign-in is available on sketchchess.crafticalstudio.com. On localhost, continue as Guest to explore.',
        ),
      )
    }
  }

  return (
    <main className="identity-desk">
      <article className="identity-card">
        <a href="#/home" className="identity-back" onClick={(e) => { e.preventDefault(); go('home') }}>
          ← SketchChess
        </a>
        <img className="identity-seal" src={user?.avatar || studioCrest} alt="SketchChess" />
        <h1>
          {manage
            ? user.name
            : signup
              ? l('สร้างบัญชี CraftID', 'Create a player profile')
              : l('เข้าสู่ระบบ SketchChess', 'Welcome back')}
        </h1>
        <p>
          {manage
            ? '@' + (user.username || 'player')
            : l(
                'ใช้บัญชี CraftID เดียวกับ Craftical Studio เพื่อซิงก์เหรียญ คะแนน Elo และประวัติการเล่นข้ามอุปกรณ์',
                'Sign in with your Craftical Studio CraftID to sync Ink coins, Elo rating, and game history across devices.',
              )}
        </p>

        {notice && <div className="identity-notice" role="status">{notice}</div>}

        {manage ? (
          <div className="identity-actions">
            <a className="identity-action btn-accent" href={accountUrl}>
              <UserIcon size={17} /> {l('แก้ไขโปรไฟล์ CraftID', 'Edit CraftID profile')}
            </a>
            <button type="button" className="identity-secondary" onClick={() => void logOut()}>
              {l('ออกจากระบบ', 'Sign out')}
            </button>
          </div>
        ) : (
          <div className="identity-actions">
            <a className="identity-action btn-accent" href={craftHref(signup)} onClick={handleCraftAuth}>
              <UserIcon size={17} /> {signup ? l('สร้าง CraftID', 'Create CraftID') : l('เข้าสู่ระบบด้วย CraftID', 'Sign in with CraftID')}
            </a>
            <button
              type="button"
              className="identity-secondary"
              onClick={() => {
                if (!user) void continueAsGuest()
                go('home')
              }}
            >
              <GhostIcon size={16} /> {l('เล่นต่อในฐานะผู้เยี่ยมชม', 'Continue as Guest')}
            </button>
            <div className="identity-switch">
              <a href={signup ? '#/login' : '#/signup'}>
                {signup ? l('มีบัญชีแล้ว? เข้าสู่ระบบ', 'Already have an account? Sign in') : l('ยังไม่มีบัญชี? สร้างบัญชีใหม่', 'New here? Create an account')}
              </a>
            </div>
          </div>
        )}
      </article>
    </main>
  )
}
