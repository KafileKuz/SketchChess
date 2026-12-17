import { useState } from 'react'
import { useAuth } from '../store/auth'
import { SHOP_ITEMS, useShop } from '../store/shop'
import { usePaperShop } from '../effects/paperBridge'
import { useElo } from '../store/elo'
import { PROFILE_FRAMES, resolveDisplayIdentity, TITLE_META, useBadges, type FrameId, type PersonaMode, type TitleCode } from '../store/badges'
import { settings } from '../game/useBoardGame'
import { showToast } from '../components/Toast'
import { playBuy, playEquip, playError } from '../game/sound'
import { useLang } from '../i18n'
import { go } from '../router'
import { BoltIcon, CheckIcon, CoinIcon, CrownIcon, GhostIcon, ItemIcon, RefreshIcon, SparkIcon, TrophyIcon, UserIcon } from '../components/Icons'

const TITLES: (TitleCode | null)[] = [null, 'DEV', 'CT', 'NM', 'FM', 'IM', 'GM']

export default function Profile() {
  const { user, logOut, continueAsGuest } = useAuth()
  const { coins, finisher, captureFx, moveFx, owned } = useShop()
  const paper = usePaperShop()
  const elo = useElo()
  const badges = useBadges()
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

  const handleFrame = (id: FrameId, name: string, price: number) => {
    if (badges.ownedFrames.includes(id)) {
      badges.equipFrame(id)
      playEquip()
      showToast(isTh ? `สวมใส่กรอบ "${name}" แล้ว` : `Equipped frame "${name}"`)
    } else if (badges.buyFrame(id)) {
      playBuy()
      showToast(isTh ? `ปลดล็อกและใส่กรอบ "${name}" แล้ว!` : `Unlocked & equipped "${name}"!`)
    } else {
      playError()
      showToast(isTh ? `เหรียญหมึกไม่พอ (ต้องการ ${price})` : `Not enough Ink Coins (need ${price})`)
    }
  }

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

  const titleMeta = badges.title ? TITLE_META[badges.title] : null
  const displayId = resolveDisplayIdentity(user ? user.name : 'Guest Sketcher', elo.rating, elo.formatted, badges.personaMode)

  const switchPersona = (mode: PersonaMode) => {
    badges.setPersonaMode(mode)
    playEquip()
    if (mode === 'kafile') showToast(isTh ? 'สลับเป็น Kafile — 300 Elo (บัญชีหลัก 2 ปี 😂)' : 'Switched to Kafile — 300 Elo (2-Year Main!)')
    else if (mode === 'kuz') showToast(isTh ? `สลับเป็น Kuz — ${elo.formatted} Elo จริง` : `Switched to Kuz — ${elo.formatted} Real Elo`)
    else showToast(isTh ? 'กลับเป็นชื่อบัญชีปกติแล้ว' : 'Returned to standard account name')
  }

  return (
    <div className="page">
      <div className="shop-head">
        <div className="auth-profile" style={{ padding: '16px 20px', position: 'relative' }}>
          <div className="tape" />
          <div className={`avatar-frame lg frame-${badges.equippedFrame}`}>
            {user?.isGuest ? <GhostIcon size={36} /> : <UserIcon size={36} />}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {titleMeta && (
                <span className="title-badge" style={{ color: titleMeta.color, background: titleMeta.bg, borderColor: titleMeta.color }}>
                  {titleMeta.code}
                </span>
              )}
              <h2 className="hand" style={{ margin: 0, fontSize: '2.2rem' }}>{displayId.name}</h2>
              {displayId.tagEn && (
                <span className="tag rare">{isTh ? displayId.tagTh : displayId.tagEn}</span>
              )}
              <span className={`rank-badge ${elo.tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: elo.tier.color, background: elo.tier.bg, borderColor: elo.tier.color }}>
                <b>{elo.tier.code}</b> {isTh ? elo.tier.nameTh : elo.tier.nameEn}
              </span>
              {badges.fairPlayVerified && (
                <span className="fair-badge">
                  <CheckIcon size={12} /> {isTh ? 'Fair-Play Verified' : 'Fair-Play Verified'}
                </span>
              )}
            </div>
            <div className="shop-cat" style={{ marginTop: 4 }}>
              {user ? (user.isGuest ? t('auth_guest_badge') : user.email) + ` · UID: ${user.uid.slice(0, 8)}` : (isTh ? 'บัญชีท้องถิ่น (ยังไม่ล็อกอิน)' : 'Local Profile (Not signed in)')}
            </div>
          </div>
        </div>
        <div className="row" style={{ flex: 'none' }}>
          <button onClick={() => go('leaderboard')}><TrophyIcon size={15} /> {isTh ? 'อันดับเซิร์ฟเวอร์' : 'Leaderboard'}</button>
          {user ? (
            <button onClick={() => logOut().then(() => go('home'))}>{t('auth_signout')}</button>
          ) : (
            <>
              <button className="on" onClick={() => go('login')}>{t('auth_login')}</button>
              <button onClick={() => continueAsGuest()}><GhostIcon size={15} /> {t('auth_guest')}</button>
            </>
          )}
        </div>
      </div>

      <div className="stats" style={{ marginBottom: 16 }}>
        <div><b><BoltIcon size={18} /> {displayId.formatted}</b>{t('pz_rating')} ({elo.wins}W / {elo.draws}D / {elo.losses}L)</div>
        <div><b>{pzRating}</b>Puzzle {t('pz_rating')} (Peak Elo: {elo.peakRating})</div>
        <div><b><CoinIcon size={18} /> {coins}</b>{t('ink_coins')}</div>
      </div>

      {/* Founder Persona Switcher: Kafile (300 Meme Elo) <-> Kuz (Real Elo) */}
      <div className="preview-bar" style={{ marginBottom: 16 }}>
        <div>
          <b><RefreshIcon size={15} /> {isTh ? 'สลับชื่อ & Elo ปลอม/จริง (Kafile 300 ↔ Kuz)' : 'Founder Persona Toggle (Kafile 300 ↔ Kuz Real Elo)'}</b>
          <div style={{ fontSize: '.82rem', opacity: .78 }}>
            {isTh
              ? 'บัญชีหลักเล่นมา 2 ปีอยู่ที่ 300 (Kafile) vs บัญชีใหม่ไต่ Elo จริง (Kuz) — ใช้ป้าย DEV แทน GM'
              : '2-Year Main Meme Account (Kafile · 300 Elo) vs Fresh Real-Elo Account (Kuz) — paired with DEV badge'}
          </div>
        </div>
        <div className="row" style={{ flex: 'none' }}>
          <button className={badges.personaMode === 'kafile' ? 'on' : ''} onClick={() => switchPersona('kafile')}>
            Kafile (300)
          </button>
          <button className={badges.personaMode === 'kuz' ? 'on' : ''} onClick={() => switchPersona('kuz')}>
            Kuz ({elo.formatted})
          </button>
          <button className={badges.personaMode === 'off' ? 'on' : ''} onClick={() => switchPersona('off')}>
            {isTh ? 'ปกติ' : 'Default'}
          </button>
        </div>
      </div>

      {/* Title Badges & Profile Frames Showcase */}
      <div className="shop-card" style={{ marginBottom: 16, position: 'relative' }}>
        <div className="tape r" />
        <b><CrownIcon size={16} /> {isTh ? 'กรอบโปรไฟล์ & ป้ายตำแหน่ง (Profile Frames & Titles)' : 'Profile Frames & Server Title Badges'}</b>
        <p style={{ marginBottom: 8 }}>
          {isTh
            ? 'เลือกกรอบโปรไฟล์สุดยูนีก และทดลองป้ายตำแหน่งระดับมาสเตอร์ (GM, IM, FM, NM) หรือป้ายครีเอเตอร์ (CT)'
            : 'Equip sketchbook profile frames and preview official server title badges (GM, IM, FM, NM, CT Creator).'}
        </p>
        <div className="row" style={{ marginBottom: 10 }}>
          {TITLES.map((code) => {
            const tm = code ? TITLE_META[code] : null
            const active = badges.title === code
            return (
              <button
                key={code || 'none'}
                className={active ? 'on' : ''}
                style={{ flex: 'none', padding: '5px 12px', fontSize: '.84rem' }}
                onClick={() => {
                  badges.setTitleBadge(code)
                  playEquip()
                  showToast(tm ? `Badge: ${tm.code} (${tm.label[isTh ? 'th' : 'en']})` : (isTh ? 'นำป้ายออกแล้ว' : 'Title badge cleared'))
                }}
              >
                {tm ? `${tm.code} · ${tm.label[isTh ? 'th' : 'en']}` : (isTh ? 'ไม่ใส่ป้าย' : 'No Title')}
              </button>
            )
          })}
        </div>
        <div className="frame-grid">
          {PROFILE_FRAMES.map((fr) => {
            const isOwned = badges.ownedFrames.includes(fr.id)
            const eq = badges.equippedFrame === fr.id
            const name = fr.name[isTh ? 'th' : 'en']
            return (
              <div key={fr.id} className={`frame-item ${eq ? 'equipped' : ''}`}>
                <div className={`avatar-frame md frame-${fr.id}`}>
                  <UserIcon size={24} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <b>{name}</b>
                    <span className={`tag ${fr.rarity}`}>{fr.rarity}</span>
                  </div>
                  <div style={{ fontSize: '.8rem', opacity: .75 }}>{fr.desc[isTh ? 'th' : 'en']}</div>
                </div>
                <button
                  className={eq ? 'on' : isOwned ? '' : 'on'}
                  disabled={eq}
                  style={{ flex: 'none' }}
                  onClick={() => handleFrame(fr.id, name, fr.price)}
                >
                  {eq ? <><CheckIcon size={13} /> {t('shop_btn_equipped')}</>
                    : isOwned ? t('shop_btn_equip')
                    : <><CoinIcon size={13} /> {fr.price}</>}
                </button>
              </div>
            )
          })}
        </div>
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
          <b><SparkIcon size={15} /> {isTh ? 'ชุดเอฟเฟกต์ส่วนตัวของคุณ (เห็นเฉพาะฝั่งคุณเดิน)' : 'Your Personal Move Effects'} ({owned.length + paper.owned.length})</b>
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
