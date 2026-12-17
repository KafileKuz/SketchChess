import { useState } from 'react'
import { useAuth } from '../store/auth'
import { SHOP_ITEMS, useShop } from '../store/shop'
import { usePaperShop } from '../effects/paperBridge'
import { useElo } from '../store/elo'
import { settings } from '../game/useBoardGame'
import { useLang } from '../i18n'
import { go } from '../router'
import { BoltIcon, CoinIcon, CrownIcon, GhostIcon, ItemIcon, SparkIcon, UserIcon } from '../components/Icons'

export default function Profile() {
  const { user, logOut, continueAsGuest } = useAuth()
  const { coins, finisher, captureFx, moveFx, owned } = useShop()
  const paper = usePaperShop()
  const elo = useElo()
  const { lang, t } = useLang()
  const isTh = lang === 'th'
  const [roomCode, setRoomCode] = useState('')
  const pzRating = settings.get('pzRating', 1200)

  const itemName = (id: string) => SHOP_ITEMS.find((x) => x.id === id)?.name[isTh ? 'th' : 'en'] ?? id

  const joinRoom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!roomCode.trim()) return
    go('online', 'room=' + roomCode.trim().toUpperCase())
  }

  // Mini SVG trend chart points for recent Elo history
  const pts = elo.history.map((h) => h.rating)
  const minR = pts.length ? Math.min(100, ...pts) : 800
  const maxR = pts.length ? Math.max(1200, ...pts) : 1400
  const span = Math.max(200, maxR - minR)
  const polyline = pts
    .map((r, i) => {
      const x = pts.length === 1 ? 140 : (i / (pts.length - 1)) * 280
      const y = 62 - ((r - minR) / span) * 52
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className="page">
      <div className="shop-head">
        <div className="auth-profile" style={{ padding: '14px 18px', position: 'relative' }}>
          <div className="tape" />
          <div className="auth-avatar">{user?.isGuest ? <GhostIcon size={34} /> : <UserIcon size={34} />}</div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 className="hand" style={{ margin: 0, fontSize: '2.2rem' }}>{user ? user.name : 'Guest Sketcher'}</h2>
              <span className={`rank-badge ${elo.tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: elo.tier.color, background: elo.tier.bg, borderColor: elo.tier.color }}>
                <b>{elo.tier.code}</b> {isTh ? elo.tier.nameTh : elo.tier.nameEn}
              </span>
            </div>
            <div className="shop-cat">
              {user ? (user.isGuest ? t('auth_guest_badge') : user.email) + ` · UID: ${user.uid.slice(0, 8)}` : (isTh ? 'บัญชีท้องถิ่น (ยังไม่ล็อกอิน)' : 'Local Profile (Not signed in)')}
            </div>
          </div>
        </div>
        {user ? (
          <button onClick={() => logOut().then(() => go('home'))}>{t('auth_signout')}</button>
        ) : (
          <div className="row" style={{ flex: 'none' }}>
            <button className="on" onClick={() => go('login')}>{t('auth_login')}</button>
            <button onClick={() => continueAsGuest()}><GhostIcon size={15} /> {t('auth_guest')}</button>
          </div>
        )}
      </div>

      <div className="stats" style={{ marginBottom: 16 }}>
        <div><b><BoltIcon size={18} /> {elo.formatted}</b>{t('pz_rating')} ({elo.wins}W / {elo.draws}D / {elo.losses}L)</div>
        <div><b>{pzRating}</b>Puzzle {t('pz_rating')} (Peak Elo: {elo.peakRating})</div>
        <div><b><CoinIcon size={18} /> {coins}</b>{t('ink_coins')}</div>
      </div>

      <div className="online-lobby" style={{ maxWidth: '100%' }}>
        <div className="shop-card" style={{ position: 'relative' }}>
          <div className="tape" />
          <b>{isTh ? 'ระบบวัดระดับ Elo (10 เกมแรก) & แรงก์ High Elo' : '10-Game Elo Calibration & High-Elo Ladder'}</b>
          {elo.provisional ? (
            <>
              <p>
                {isTh
                  ? `เล่นครบ 10 เกมเพื่อยืนยันแรงก์ (ตอนนี้ ${elo.gamesPlayed}/10) — เล่นแม่นขึ้นไว พลาดบ่อยแพ้รวดอาจตกลงไปถึง 100`
                  : `Placement in progress (${elo.gamesPlayed}/10 games). Strong wins climb fast; heavy blunders + losses drop toward 100.`}
              </p>
              <div className="progress"><div style={{ width: `${Math.min(10, elo.gamesPlayed) * 10}%` }} /></div>
            </>
          ) : (
            <p>
              {isTh
                ? 'ผ่านการวัดระดับแล้ว! ระบบปรับขึ้น-ลง ±8 ถึง ±10 ต่อเกมอย่างสมดุลตามผลลัพธ์และความแม่นยำ'
                : 'Calibrated! Ratings now adjust steadily by ±8 to ±10 points per match based on result & accuracy.'}
            </p>
          )}
          <div className="high-elo-tiers">
            <span className="rank-badge" style={{ color: '#a85f10', background: '#faeccf', borderColor: '#a85f10' }}>MS 1800+</span>
            <span className="rank-badge" style={{ color: '#c0452f', background: '#fae0db', borderColor: '#c0452f' }}>GIM 2100+</span>
            <span className="rank-badge high-elo-glow" style={{ color: '#9c7008', background: '#fdf2c5', borderColor: '#9c7008' }}><CrownIcon size={12} /> LL 2400+</span>
          </div>
          {pts.length >= 2 && (
            <svg viewBox="0 0 280 70" style={{ width: '100%', height: 66, background: 'var(--paper)', borderRadius: 8, border: '1.5px solid var(--ink)' }}>
              <polyline fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
            </svg>
          )}
        </div>

        <div className="shop-card" style={{ position: 'relative' }}>
          <div className="tape r" />
          <b>{isTh ? 'เข้าห้องเพื่อนด้วยรหัส (เล่นที่โรงเรียน / กับเพื่อน)' : 'Join Friend by Room Code'}</b>
          <p>{isTh ? 'กรอกรหัส 6 หลักจากเพื่อนเพื่อเข้ากระดานเดียวกันทันที หรือไปสร้างห้องใหม่' : 'Enter a 6-character code shared by a friend (even as Guest) to play immediately.'}</p>
          <form className="row" onSubmit={joinRoom}>
            <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} placeholder="A7K2PQ" maxLength={8} />
            <button className="on" type="submit">{t('on_enter')}</button>
          </form>
          <button style={{ marginTop: 6 }} onClick={() => go('online')}>+ {t('on_create')}</button>
        </div>

        <div className="shop-card">
          <b><SparkIcon size={15} /> {isTh ? 'ชุดเอฟเฟกต์ที่สวมใส่อยู่' : 'Equipped Ink & Canvas Effects'} ({owned.length + paper.owned.length})</b>
          <div className="equipped-list">
            <div><ItemIcon id={finisher} size={18} /> <b>Cutscene:</b> {itemName(finisher)}</div>
            <div><ItemIcon id={captureFx} size={18} /> <b>SVG Capture:</b> {itemName(captureFx)}</div>
            <div><ItemIcon id={moveFx} size={18} /> <b>SVG Outline:</b> {itemName(moveFx)}</div>
            <div><b>PaperFX:</b> {paper.loadout.trail} · {paper.loadout.land} · {paper.loadout.capture} · {paper.loadout.mate}</div>
          </div>
          <button onClick={() => go('shop')}>{t('nav_shop')} →</button>
        </div>
      </div>
    </div>
  )
}
