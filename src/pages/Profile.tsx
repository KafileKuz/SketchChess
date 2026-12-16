import { useState } from 'react'
import { useAuth } from '../store/auth'
import { SHOP_ITEMS, useShop } from '../store/shop'
import { settings } from '../game/useBoardGame'
import { useLang } from '../i18n'
import { go } from '../router'
import { BoltIcon, CoinIcon, GhostIcon, ItemIcon, UserIcon } from '../components/Icons'

export default function Profile() {
  const { user, logOut, continueAsGuest } = useAuth()
  const { coins, finisher, captureFx, moveFx, owned } = useShop()
  const { lang, t } = useLang()
  const [roomCode, setRoomCode] = useState('')
  const rating = settings.get('rating', 1200)
  const pzRating = settings.get('pzRating', 1200)

  const itemName = (id: string) => SHOP_ITEMS.find((x) => x.id === id)?.name[lang === 'th' ? 'th' : 'en'] ?? id

  const joinRoom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!roomCode.trim()) return
    go('online', 'room=' + roomCode.trim().toUpperCase())
  }

  if (!user) {
    return (
      <div className="page center">
        <h2 className="hand">{t('auth_profile')}</h2>
        <p>{lang === 'th' ? 'เข้าสู่ระบบหรือเล่นแบบ Guest เพื่อดูโปรไฟล์และรหัสห้องเล่นกับเพื่อน' : 'Sign in or continue as Guest to view your profile and join room codes.'}</p>
        <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
          <button className="on big" onClick={() => go('login')}>{t('auth_login')}</button>
          <button className="big" onClick={() => go('signup')}>{t('auth_signup')}</button>
          <button className="big" onClick={() => continueAsGuest()}><GhostIcon size={16} /> {t('auth_guest')}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="shop-head">
        <div className="auth-profile" style={{ padding: '14px 18px' }}>
          <div className="auth-avatar">{user.isGuest ? <GhostIcon size={34} /> : <UserIcon size={34} />}</div>
          <div>
            <h2 className="hand" style={{ margin: 0, fontSize: '2.2rem' }}>{user.name}</h2>
            <div className="shop-cat">{user.isGuest ? t('auth_guest_badge') : user.email} · UID: {user.uid.slice(0, 8)}</div>
          </div>
        </div>
        <button onClick={() => logOut().then(() => go('home'))}>{t('auth_signout')}</button>
      </div>

      <div className="stats" style={{ marginBottom: 18 }}>
        <div><b><BoltIcon size={18} /> {rating}</b>{t('pz_rating')}</div>
        <div><b>{pzRating}</b>Puzzle {t('pz_rating')}</div>
        <div><b><CoinIcon size={18} /> {coins}</b>{t('ink_coins')}</div>
      </div>

      <div className="online-lobby" style={{ maxWidth: '100%' }}>
        <div className="shop-card">
          <b>{lang === 'th' ? 'เข้าห้องเพื่อนด้วยรหัส (เล่นที่โรงเรียน / กับเพื่อน)' : 'Join Friend by Room Code'}</b>
          <p>{lang === 'th' ? 'กรอกรหัส 6 หลักจากเพื่อนเพื่อเข้ากระดานเดียวกันทันที หรือไปสร้างห้องใหม่' : 'Enter a 6-character code shared by a friend (even as Guest) to play immediately.'}</p>
          <form className="row" onSubmit={joinRoom}>
            <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} placeholder="A7K2PQ" maxLength={8} />
            <button className="on" type="submit">{t('on_enter')}</button>
          </form>
          <button style={{ marginTop: 6 }} onClick={() => go('online')}>+ {t('on_create')}</button>
        </div>

        <div className="shop-card">
          <b>{lang === 'th' ? 'เอฟเฟกต์ที่สวมใส่อยู่' : 'Equipped Ink Effects'} ({owned.length} {lang === 'th' ? 'ชิ้น' : 'owned'})</b>
          <div className="equipped-list">
            <div><ItemIcon id={finisher} size={18} /> <b>Checkmate:</b> {itemName(finisher)}</div>
            <div><ItemIcon id={captureFx} size={18} /> <b>Capture:</b> {itemName(captureFx)}</div>
            <div><ItemIcon id={moveFx} size={18} /> <b>Move Outline:</b> {itemName(moveFx)}</div>
          </div>
          <button onClick={() => go('shop')}>{t('nav_shop')} →</button>
        </div>
      </div>
    </div>
  )
}
