import { useState } from 'react'
import { useAuth } from '../store/auth'
import { useLang } from '../i18n'
import { go } from '../router'
import { Piece } from '../chess/pieces'
import { GhostIcon, SparkIcon, UserIcon } from '../components/Icons'

const RedUnderline = () => (
  <svg className="ul" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden>
    <path d="M2,6 Q50,2 100,6 T198,5" pathLength={1} />
  </svg>
)

function friendlyError(e: unknown, lang: string): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (msg.includes('invalid-email')) return lang === 'th' ? 'รูปแบบอีเมลไม่ถูกต้อง' : 'Invalid email address.'
  if (msg.includes('weak-password')) return lang === 'th' ? 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' : 'Password must be at least 6 characters.'
  if (msg.includes('email-already-in-use')) return lang === 'th' ? 'อีเมลนี้ถูกใช้งานแล้ว' : 'Email is already in use.'
  if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
    return lang === 'th' ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : 'Incorrect email or password.'
  }
  return msg
}

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { user, continueAsGuest, signIn, signUp } = useAuth()
  const { t, lang } = useLang()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const run = async (fn: () => Promise<unknown>) => {
    setErr(''); setBusy(true)
    try { await fn(); go('home') } catch (e) { setErr(friendlyError(e, lang)) }
    setBusy(false)
  }

  return (
    <div className="page auth-page">
      <div className="auth-art" style={{ position: 'relative' }}>
        <div className="tape" />
        <div className="auth-pieces">
          <Piece code="wk" size={78} />
          <Piece code="bq" size={78} />
          <Piece code="wn" size={78} />
        </div>
        <h1 className="hand" style={{ fontSize: '3.2rem', margin: '8px 0' }}>Sketch<span>Chess</span></h1>
        <p style={{ opacity: .8, lineHeight: 1.6 }}>
          {lang === 'th'
            ? 'กระดานหมากรุกวาดมือสไตล์สมุดสเก็ตช์ เล่นได้ทันทีทั้งกับเพื่อนที่โรงเรียน บอท Stockfish 19 และโหมดจับเวลา Bullet / Blitz'
            : 'Your cream-paper, hand-inked chess studio. Challenge Stockfish 19, play friends with instant 6-digit room codes, and collect 67+ ink effects.'}
        </p>
        <ul className="auth-perks">
          <li><SparkIcon size={15} /> 67+ Canvas Move, Tear & Cutscene Effects</li>
          <li><UserIcon size={15} /> 10-Game Elo Calibration & Master Tiers</li>
          <li><GhostIcon size={15} /> Instant Room Codes & Guest Mode Anytime</li>
        </ul>
      </div>

      <div className="auth-card" style={{ position: 'relative' }}>
        <div className="tape r" />
        {user ? (
          <div style={{ textAlign: 'center' }}>
            <h2 className="hand">{t('auth_profile')}</h2>
            <p>{lang === 'th' ? 'คุณเข้าสู่ระบบแล้วในชื่อ' : 'Signed in as'} <b>{user.name}</b></p>
            <div className="row" style={{ marginTop: 14 }}>
              <button className="on big" onClick={() => go('profile')}>{t('auth_profile')}</button>
              <button className="big" onClick={() => go('home')}>{t('nav_home')}</button>
            </div>
          </div>
        ) : (
          <>
            <h2 className="hand" style={{ marginTop: 0 }}>
              {mode === 'login' ? t('auth_title') : t('auth_signup_title')}
            </h2>

            {mode === 'login' ? (
              <form className="auth-form" onSubmit={(e) => { e.preventDefault(); run(() => signIn(email, password)) }}>
                <div className="field">
                  <label>{t('auth_email')}</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                  <RedUnderline />
                </div>
                <div className="field">
                  <label>{t('auth_password')}</label>
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
                  <RedUnderline />
                </div>
                <button className="on big" type="submit" disabled={busy}>{busy ? '…' : t('auth_login')}</button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={(e) => { e.preventDefault(); run(() => signUp(email, password, name)) }}>
                <div className="field">
                  <label>{t('auth_displayname')}</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="SketchMaster" maxLength={20} />
                  <RedUnderline />
                </div>
                <div className="field">
                  <label>{t('auth_email')}</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                  <RedUnderline />
                </div>
                <div className="field">
                  <label>{t('auth_password')}</label>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
                  <RedUnderline />
                </div>
                <button className="on big" type="submit" disabled={busy}>{busy ? '…' : t('auth_signup')}</button>
              </form>
            )}

            <div className="auth-divider"><span>{lang === 'th' ? 'หรือ' : 'OR'}</span></div>

            <form className="auth-form" onSubmit={(e) => { e.preventDefault(); run(() => continueAsGuest(name)) }}>
              <div className="field">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('auth_nickname')} maxLength={20} />
                <RedUnderline />
              </div>
              <button type="submit" disabled={busy}>
                <GhostIcon size={15} /> {t('auth_go_guest')} →
              </button>
            </form>

            {err && <p className="auth-err">{err}</p>}

            <p className="auth-switch">
              {mode === 'login' ? (
                <>{lang === 'th' ? 'ยังไม่มีบัญชี? ' : "Don't have an account? "}<a onClick={() => go('signup')}>{t('auth_signup')}</a></>
              ) : (
                <>{lang === 'th' ? 'มีบัญชีแล้ว? ' : 'Already have an account? '}<a onClick={() => go('login')}>{t('auth_login')}</a></>
              )}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
