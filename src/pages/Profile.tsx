import { useRef, useState } from 'react'
import { useAuth } from '../store/auth'
import { SHOP_ITEMS, useShop } from '../store/shop'
import { usePaperShop } from '../effects/paperBridge'
import { useElo } from '../store/elo'
import { PROFILE_FRAMES, resolveDisplayIdentity, TITLE_META, useBadges, type FrameId, type TitleCode } from '../store/badges'
import { useSocial } from '../store/social'
import { useFounder } from '../store/founder'
import { useAntiCheat } from '../store/anticheat'
import { settings } from '../game/useBoardGame'
import { ChatPanel } from '../components/ChatPanel'
import { showToast } from '../components/Toast'
import { playBuy, playEquip, playError, playWelcome } from '../game/sound'
import { useLang } from '../i18n'
import { go } from '../router'
import { BoltIcon, CheckIcon, CoinIcon, CopyIcon, CrownIcon, GhostIcon, ItemIcon, SparkIcon, TrophyIcon, UserIcon } from '../components/Icons'

const COUNTRIES = ['TH', 'US', 'GB', 'JP', 'KR', 'DE', 'FR', 'CA', 'SG', 'BR']

export default function Profile() {
  const { user, logOut, continueAsGuest, updateUserName } = useAuth()
  const { coins, finisher, captureFx, moveFx, owned } = useShop()
  const paper = usePaperShop()
  const elo = useElo()
  const badges = useBadges()
  const social = useSocial()
  const founder = useFounder(user)
  const ac = useAntiCheat()
  const { lang, t } = useLang()
  const isTh = lang === 'th'

  const fileInput = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(user?.name || '')
  const [bio, setBio] = useState(social.profile.bio)
  const [country, setCountry] = useState(social.profile.country)
  const [favOpening, setFavOpening] = useState(social.profile.favoriteOpening)

  const [friendInput, setFriendInput] = useState('')
  const [activeDm, setActiveDm] = useState<string | null>(social.friends[0]?.name ?? null)
  const [founderKey, setFounderKey] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const pzRating = settings.get('pzRating', 1200)

  const itemName = (id: string) => SHOP_ITEMS.find((x) => x.id === id)?.name[isTh ? 'th' : 'en'] ?? id

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      await social.uploadAvatar(f)
      playEquip()
      showToast(isTh ? 'อัปเดตรูปโปรไฟล์เรียบร้อย!' : 'Profile photo updated!')
    } catch {
      playError()
      showToast(isTh ? 'อัปโหลดรูปไม่สำเร็จ' : 'Failed to load image')
    }
  }

  const saveBio = (e: React.FormEvent) => {
    e.preventDefault()
    if (user && editName.trim()) updateUserName(editName)
    social.updateProfile({ bio, country, favoriteOpening: favOpening })
    setEditing(false)
    playEquip()
    showToast(isTh ? 'บันทึกข้อมูลโปรไฟล์แล้ว' : 'Profile saved!')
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

  const handleUnlockFounder = (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || user.isGuest) {
      playError()
      showToast(isTh ? 'โหมด Guest ไม่สามารถยืนยันตัวตนผู้สร้างได้!' : 'Guest accounts cannot claim Founder status!')
      return
    }
    if (founder.unlockFounder(founderKey)) {
      setFounderKey('')
      playWelcome()
      showToast(isTh ? 'ยืนยันบัญชีผู้สร้าง (Kafile Incognito) สำเร็จ! กด Unleash Kuz ได้ในแมตช์' : 'Founder verified (Kafile incognito). Trigger "Unleash Kuz" in any match!')
    } else {
      playError()
      showToast(isTh ? 'รหัสยืนยันไม่ถูกต้อง' : 'Invalid Founder Verification Key')
    }
  }

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault()
    const added = social.addFriend(friendInput)
    if (added) {
      setFriendInput('')
      setActiveDm(added.name)
      playEquip()
      showToast(isTh ? `เพิ่ม ${added.name} เป็นเพื่อนแล้ว` : `Added ${added.name} as friend`)
    } else {
      playError()
      showToast(isTh ? 'กรุณากรอกชื่อผู้ใช้หรือมีเพื่อนคนนี้อยู่แล้ว' : 'Enter a new username or friend code')
    }
  }

  const activePersona = founder.kuzActive ? 'kuz' : badges.personaMode
  const displayId = resolveDisplayIdentity(user ? user.name : 'Guest Sketcher', elo.rating, elo.formatted, activePersona)
  const effectiveTitle: TitleCode | null = founder.kuzActive
    ? 'DEV'
    : (badges.title === 'DEV' ? null : (founder.kuzSlayerUnlocked ? 'SLAYER' : badges.title))
  const titleMeta = effectiveTitle ? TITLE_META[effectiveTitle] : null
  const activeFrame: FrameId = founder.kuzActive ? 'prismatic_crown' : badges.equippedFrame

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
      {ac.pendingRefunds.map((ref) => (
        <div key={ref.id} className="preview-bar refund-banner" style={{ marginBottom: 14 }}>
          <div>
            <b><SparkIcon size={15} /> {isTh ? 'คืนคะแนนจาก Anti-Cheat' : 'Anti-Cheat Elo Refund'}</b> — +{ref.points} Elo ({ref.cheaterName})
          </div>
          <button style={{ flex: 'none' }} onClick={() => ac.dismissRefund(ref.id)}>{isTh ? 'ปิด' : 'Dismiss'}</button>
        </div>
      ))}

      <div className="shop-head">
        <div className="auth-profile" style={{ padding: '16px 20px', position: 'relative', flex: 1, minWidth: 290 }}>
          <div className="tape" />
          <input ref={fileInput} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
          <div
            className={`avatar-frame lg frame-${activeFrame}`}
            style={{ cursor: 'pointer' }}
            title={isTh ? 'คลิกเพื่อเปลี่ยนรูปโปรไฟล์' : 'Click to upload profile photo'}
            onClick={() => fileInput.current?.click()}
          >
            {social.profile.avatarDataUrl ? (
              <img src={social.profile.avatarDataUrl} alt="Avatar" className="avatar-img" />
            ) : user?.isGuest ? (
              <GhostIcon size={36} />
            ) : (
              <UserIcon size={36} />
            )}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {titleMeta && (
                <span className={`title-badge ${titleMeta.code === 'SLAYER' ? 'prismatic-pill' : ''}`} style={{ color: titleMeta.color, background: titleMeta.bg, borderColor: titleMeta.color }}>
                  {titleMeta.code}
                </span>
              )}
              <h2 className="hand" style={{ margin: 0, fontSize: '2.2rem' }}>{displayId.name}</h2>
              <span className="tag common">[{social.profile.country}]</span>
              <span className={`rank-badge ${elo.tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: elo.tier.color, background: elo.tier.bg, borderColor: elo.tier.color }}>
                <b>{elo.tier.code}</b> {isTh ? elo.tier.nameTh : elo.tier.nameEn}
              </span>
              {founder.lifetimePremium && (
                <span className="title-badge prismatic-pill">LIFETIME PREMIUM</span>
              )}
            </div>
            <p style={{ margin: '4px 0', fontSize: '.88rem', opacity: .82 }}>{social.profile.bio}</p>
            <div className="shop-cat">
              {isTh ? 'เปิดหมากถนัด:' : 'Favorite Opening:'} <b>{social.profile.favoriteOpening}</b> · Friend Code: <b>#{social.profile.friendCode}</b>
              {' · '}{user ? (user.isGuest ? t('auth_guest_badge') : user.email) : (isTh ? 'บัญชีท้องถิ่น' : 'Local Profile')}
            </div>
          </div>
        </div>

        <div className="row" style={{ flex: 'none' }}>
          <button onClick={() => fileInput.current?.click()}>{isTh ? 'อัปโหลดรูป' : 'Upload Photo'}</button>
          {social.profile.avatarDataUrl && (
            <button onClick={() => social.updateProfile({ avatarDataUrl: null })}>{isTh ? 'ลบรูป' : 'Remove Photo'}</button>
          )}
          <button onClick={() => { setEditName(user?.name || ''); setEditing((v) => !v) }}>
            {isTh ? 'แก้ไขโปรไฟล์' : 'Edit Profile'}
          </button>
          <button onClick={() => go('leaderboard')}><TrophyIcon size={15} /> {t('nav_leaderboard')}</button>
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

      {editing && (
        <form className="shop-card" style={{ marginBottom: 16 }} onSubmit={saveBio}>
          <b>{isTh ? 'แก้ไขข้อมูลโปรไฟล์' : 'Edit Profile Details'}</b>
          <div className="row">
            {user && (
              <label style={{ flex: 1 }}>
                {isTh ? 'ชื่อแสดงผล' : 'Display Name'}
                <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={24} />
              </label>
            )}
            <label style={{ flex: 'none', minWidth: 110 }}>
              {isTh ? 'ประเทศ' : 'Country'}
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label style={{ flex: 1 }}>
              {isTh ? 'สูตรเปิดหมากที่ชอบ' : 'Favorite Opening'}
              <input value={favOpening} onChange={(e) => setFavOpening(e.target.value)} maxLength={40} />
            </label>
          </div>
          <label>
            {isTh ? 'แนะนำตัว (Bio)' : 'Bio'}
            <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={120} />
          </label>
          <div className="row">
            <button className="on" type="submit">{isTh ? 'บันทึก' : 'Save Changes'}</button>
            <button type="button" onClick={() => setEditing(false)}>{isTh ? 'ยกเลิก' : 'Cancel'}</button>
          </div>
        </form>
      )}

      <div className="stats" style={{ marginBottom: 16 }}>
        <div><b><BoltIcon size={18} /> {displayId.formatted}</b>{t('pz_rating')} ({elo.wins}W / {elo.draws}D / {elo.losses}L)</div>
        <div><b>{pzRating}</b>Puzzle {t('pz_rating')} (Peak Elo: {elo.peakRating})</div>
        <div><b><CoinIcon size={18} /> {coins}</b>{t('ink_coins')}</div>
      </div>

      {/* Profile Frames Gallery */}
      <div className="shop-card" style={{ marginBottom: 16, position: 'relative' }}>
        <div className="tape r" />
        <b><CrownIcon size={16} /> {isTh ? 'กรอบโปรไฟล์ (Profile Frames)' : 'Profile Frames'}</b>
        <div className="frame-grid">
          {PROFILE_FRAMES.filter((fr) => !fr.secret || badges.ownedFrames.includes(fr.id)).map((fr) => {
            const isOwned = badges.ownedFrames.includes(fr.id)
            const eq = activeFrame === fr.id
            const name = fr.name[isTh ? 'th' : 'en']
            return (
              <div key={fr.id} className={`frame-item ${eq ? 'equipped' : ''}`}>
                <div className={`avatar-frame md frame-${fr.id}`}>
                  {social.profile.avatarDataUrl ? <img src={social.profile.avatarDataUrl} alt="" className="avatar-img" /> : <UserIcon size={24} />}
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

      {/* Friends & Direct Chat */}
      <div className="online-lobby" style={{ maxWidth: '100%', marginBottom: 16 }}>
        <div className="shop-card" style={{ position: 'relative' }}>
          <div className="tape" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b>{isTh ? `เพื่อน (${social.friends.length})` : `Friends (${social.friends.length})`}</b>
            <button style={{ flex: 'none', padding: '3px 9px', fontSize: '.76rem' }} onClick={() => { navigator.clipboard.writeText(social.profile.friendCode); showToast('Copied #' + social.profile.friendCode) }}>
              <CopyIcon size={12} /> #{social.profile.friendCode}
            </button>
          </div>
          <form className="row" onSubmit={handleAddFriend}>
            <input value={friendInput} onChange={(e) => setFriendInput(e.target.value)} placeholder={isTh ? 'เพิ่มชื่อเพื่อน หรือรหัส SK-XXXX' : 'Add friend name or #SK-XXXX'} maxLength={24} />
            <button className="on" type="submit" style={{ flex: 'none' }}>{isTh ? '+ เพิ่ม' : '+ Add'}</button>
          </form>
          <div className="friends-list">
            {social.friends.map((fr) => (
              <div key={fr.id} className={`friend-row ${activeDm === fr.name ? 'on' : ''}`}>
                <span className={`dot ${fr.status}`} />
                <div style={{ flex: 1 }}>
                  {fr.title && <span className="title-badge" style={{ marginRight: 5, ...TITLE_META[fr.title] }}>{fr.title}</span>}
                  <b>{fr.name}</b> <small style={{ opacity: .6 }}>({fr.elo})</small>
                </div>
                <button style={{ flex: 'none', padding: '3px 8px', fontSize: '.76rem' }} onClick={() => setActiveDm(fr.name)}>
                  {isTh ? 'แชต' : 'Chat'}
                </button>
                <button style={{ flex: 'none', padding: '3px 8px', fontSize: '.76rem' }} onClick={() => go('online')}>
                  {isTh ? 'ท้าเล่น' : 'Play'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="shop-card">
          <ChatPanel
            channelId={`dm-${activeDm || 'lobby'}`}
            title={activeDm ? (isTh ? `แชตกับ ${activeDm}` : `Direct Chat · ${activeDm}`) : 'Chat'}
            compact
          />
        </div>
      </div>

      <div className="online-lobby" style={{ maxWidth: '100%' }}>
        <div className="shop-card">
          <b>{isTh ? 'สถิติ Elo & ประวัติย้อนหลัง' : 'Elo Calibration & Progress'}</b>
          {elo.provisional ? (
            <>
              <p>{isTh ? `วัดระดับ ${elo.gamesPlayed}/10 เกม (เริ่มจาก 1000?)` : `Placement in progress (${elo.gamesPlayed}/10 games).`}</p>
              <div className="progress"><div style={{ width: `${Math.min(10, elo.gamesPlayed) * 10}%` }} /></div>
            </>
          ) : (
            <p>{isTh ? `ผ่าน 10 เกมวัดระดับแล้ว · ระดับปัจจุบัน: ${elo.tier.code} (${elo.tier.nameEn})` : `Calibrated · Current Class: ${elo.tier.code} (${elo.tier.nameEn})`}</p>
          )}
          {pts.length >= 2 && (
            <svg viewBox="0 0 280 70" style={{ width: '100%', height: 66, background: 'var(--paper)', borderRadius: 8, border: '1.5px solid var(--ink)' }}>
              <polyline fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
            </svg>
          )}
        </div>

        <div className="shop-card">
          <b><SparkIcon size={15} /> {isTh ? 'เอฟเฟกต์ส่วนตัวของคุณ' : 'Personal Move & Finisher Effects'} ({owned.length + paper.owned.length})</b>
          <div className="equipped-list">
            <div><ItemIcon id={finisher} size={18} /> <b>Cutscene:</b> {itemName(finisher)}</div>
            <div><ItemIcon id={captureFx} size={18} /> <b>SVG Capture:</b> {itemName(captureFx)}</div>
            <div><ItemIcon id={moveFx} size={18} /> <b>SVG Outline:</b> {itemName(moveFx)}</div>
            <div><b>PaperFX:</b> {paper.loadout.trail} · {paper.loadout.land} · {paper.loadout.capture} · {paper.loadout.mate}</div>
          </div>
          <button onClick={() => go('shop')}>{t('nav_shop')} →</button>
        </div>

        <div className="shop-card">
          <b>{isTh ? 'เข้าห้องเพื่อนด้วยรหัส' : 'Join Friend by Room Code'}</b>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (roomCode.trim()) go('online', 'room=' + roomCode.trim().toUpperCase()) }}>
            <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} placeholder="A7K2PQ" maxLength={8} />
            <button className="on" type="submit">{t('on_enter')}</button>
          </form>
          <button style={{ marginTop: 6 }} onClick={() => go('online')}>+ {t('on_create')}</button>
        </div>

        {/* Non-Guest Verified Founder Vault (invisible to Guest accounts!) */}
        {user && !user.isGuest && (
          <div className="shop-card">
            <b><CrownIcon size={15} /> Craftical Studio · Account Verification</b>
            {founder.verified ? (
              <>
                <p style={{ color: '#3f7d4e', fontWeight: 600 }}>
                  {isTh
                    ? 'ยืนยันบัญชีผู้สร้างสำเร็จ (สถานะปกติ: ซ่อนตัวตนแบบผู้เล่นทั่วไป) — สามารถกด "Unleash Kuz" ในแมตช์เพื่อปลดปล่อยร่าง Kuz + Prismatic VFX และใช้ระบบจับคู่ท็อปเซิร์ฟเวอร์ได้'
                    : 'Verified Founder (Incognito by default). Trigger "Unleash Kuz" inside any match to transform with Prismatic VFX, or queue Top-Server lobbies in Online.'}
                </p>
                <label>
                  <input type="checkbox" checked={founder.adminTopQueue} onChange={(e) => founder.setAdminTopQueue(e.target.checked)} />
                  {isTh ? 'เปิด Admin Matchmaking (เข้าล็อบบี้ท็อปเซิร์ฟเวอร์ 2200+ ได้ตลอด)' : 'Enable Admin Top-Lobby Matchmaking (2200+ Tier Queue)'}
                </label>
              </>
            ) : (
              <form className="row" onSubmit={handleUnlockFounder}>
                <input type="password" value={founderKey} onChange={(e) => setFounderKey(e.target.value)} placeholder="Founder Studio Key" />
                <button className="on" type="submit" style={{ flex: 'none' }}>Verify</button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
