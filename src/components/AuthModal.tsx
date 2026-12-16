import { useState } from 'react'
import { useAuth } from '../store/auth'
import { useLang } from '../i18n'
import { CloseIcon, GhostIcon, UserIcon } from './Icons'

type Tab = 'guest' | 'login' | 'signup'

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

export function AuthModal({ onClose }: { onClose: () => void }) {
  const { user, continueAsGuest, signIn, signUp, logOut } = useAuth()
  const { t, lang } = useLang()
  const [tab, setTab] = useState<Tab>('guest')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const run = async (fn: () => Promise<unknown>) => {
    setErr(''); setBusy(true)
    try { await fn(); onClose() } catch (e) { setErr(friendlyError(e, lang)) }
    setBusy(false)
  }

  return (
    <div className="modal" onClick={onClose}>
      <div className="authbox" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ alignItems: 'center', marginBottom: 8 }}>
          <h2 className="hand" style={{ margin: 0, flex: 1 }}>{user ? t('auth_profile') : t('auth_title')}</h2>
          <button style={{ flex: 'none', padding: '4px 8px' }} onClick={onClose} aria-label={t('auth_close')}><CloseIcon size={16} /></button>
        </div>

        {user ? (
          <>
            <div className="auth-profile">
              <div className="auth-avatar">{user.isGuest ? <GhostIcon size={28} /> : <UserIcon size={28} />}</div>
              <div>
                <b>{user.name}</b>
                <div className="shop-cat">{user.isGuest ? t('auth_guest_badge') : user.email}</div>
              </div>
            </div>
            {user.isGuest && <p className="hint" style={{ fontSize: '.85rem', margin: '10px 0' }}>{t('auth_guest_tip')}</p>}
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={() => logOut().then(onClose)}>{t('auth_signout')}</button>
              <button className="on" onClick={onClose}>{t('auth_close')}</button>
            </div>
          </>
        ) : (
          <>
            <div className="row" style={{ marginBottom: 12 }}>
              <button className={tab === 'guest' ? 'on' : ''} onClick={() => { setTab('guest'); setErr('') }}><GhostIcon size={15} /> {t('auth_guest')}</button>
              <button className={tab === 'login' ? 'on' : ''} onClick={() => { setTab('login'); setErr('') }}>{t('auth_login')}</button>
              <button className={tab === 'signup' ? 'on' : ''} onClick={() => { setTab('signup'); setErr('') }}>{t('auth_signup')}</button>
            </div>

            {tab === 'guest' && (
              <form className="auth-form" onSubmit={(e) => { e.preventDefault(); run(() => continueAsGuest(name)) }}>
                <label>{t('auth_nickname')}
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="InkKnight" maxLength={20} />
                </label>
                <button className="on big" type="submit" disabled={busy}>
                  {busy ? '…' : `${t('auth_go_guest')} →`}
                </button>
              </form>
            )}

            {tab === 'login' && (
              <form className="auth-form" onSubmit={(e) => { e.preventDefault(); run(() => signIn(email, password)) }}>
                <label>{t('auth_email')}
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                </label>
                <label>{t('auth_password')}
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
                </label>
                <button className="on big" type="submit" disabled={busy}>{busy ? '…' : t('auth_login')}</button>
              </form>
            )}

            {tab === 'signup' && (
              <form className="auth-form" onSubmit={(e) => { e.preventDefault(); run(() => signUp(email, password, name)) }}>
                <label>{t('auth_displayname')}
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="GrandMasterInk" maxLength={20} />
                </label>
                <label>{t('auth_email')}
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                </label>
                <label>{t('auth_password')}
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
                </label>
                <button className="on big" type="submit" disabled={busy}>{busy ? '…' : t('auth_signup')}</button>
              </form>
            )}

            {err && <p className="auth-err">{err}</p>}
          </>
        )}
      </div>
    </div>
  )
}
