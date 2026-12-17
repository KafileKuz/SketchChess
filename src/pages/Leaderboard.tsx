import { useState } from 'react'
import { useAuth } from '../store/auth'
import { useElo, getRankTier } from '../store/elo'
import { getRankedLeaderboard, resolveDisplayIdentity, TITLE_META, useBadges } from '../store/badges'
import { useAntiCheat, type ReportReason } from '../store/anticheat'
import { useSocial } from '../store/social'
import { useFounder } from '../store/founder'
import { showToast } from '../components/Toast'
import { playClick, playEquip } from '../game/sound'
import { useLang } from '../i18n'
import { go } from '../router'
import { CloseIcon, CrownIcon, FlagIcon, SparkIcon, TrophyIcon, UserIcon } from '../components/Icons'

type Filter = 'all' | 'titled' | 'creator'

export default function Leaderboard() {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const { user } = useAuth()
  const elo = useElo()
  const badges = useBadges()
  const social = useSocial()
  const founder = useFounder(user)
  const ac = useAntiCheat()
  const [filter, setFilter] = useState<Filter>('all')
  const [reportTarget, setReportTarget] = useState<string | null>(null)
  const [reason, setReason] = useState<ReportReason>('engine')
  const [details, setDetails] = useState('')

  const totalGames = Math.max(1, elo.wins + elo.losses + elo.draws)
  const winRate = Math.round((elo.wins / totalGames) * 100)
  const activePersona = founder.kuzActive ? 'kuz' : badges.personaMode
  const displayId = resolveDisplayIdentity(user ? user.name : 'You (Guest)', elo.rating, elo.formatted, activePersona)
  const visibleTitle = founder.kuzActive ? 'DEV' : (badges.personaMode === 'kafile' ? null : badges.title)

  const rows = getRankedLeaderboard({
    name: displayId.name,
    elo: displayId.elo,
    peak: Math.max(displayId.elo, elo.peakRating),
    winRate,
    games: elo.gamesPlayed,
    title: visibleTitle,
    frame: founder.kuzActive ? 'prismatic_crown' : badges.equippedFrame,
    country: social.profile.country,
    bannedNames: ac.bannedNames,
  })

  const filtered = rows.filter((r) => {
    if (filter === 'titled') return !!r.title && !['CT', 'DEV', 'SLAYER'].includes(r.title)
    if (filter === 'creator') return r.title === 'CT'
    return true
  })

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reportTarget) return
    const res = ac.submitReport(reportTarget, reason, details)
    setReportTarget(null)
    setDetails('')
    if (res.status === 'confirmed_ban') {
      playEquip()
      showToast(
        isTh
          ? `ตรวจพบการโกงของ ${res.targetName}! แบนบัญชีแล้ว & คืน +${res.refundElo} Elo ให้คุณ`
          : `Confirmed violation for ${res.targetName}! Account banned & +${res.refundElo} Elo refunded.`
      )
    } else {
      playClick()
      showToast(isTh ? `ส่งรายงาน ${res.targetName} เข้าสู่ระบบตรวจสอบแล้ว` : `Report submitted for ${res.targetName} (Suspicion ${res.suspicionScore}%)`)
    }
  }

  const tabs: [Filter, string][] = [
    ['all', isTh ? `ทั้งหมด (${rows.length})` : `All Players (${rows.length})`],
    ['titled', isTh ? 'ผู้มีตำแหน่ง (GM / IM / FM / NM / CM)' : 'Titled (GM / IM / FM / NM / CM)'],
    ['creator', isTh ? 'ครีเอเตอร์ (CT)' : 'Creators (CT)'],
  ]

  return (
    <div className="page">
      <div className="shop-head">
        <div>
          <h2 className="hand" style={{ marginTop: 0 }}><TrophyIcon size={28} /> {isTh ? 'อันดับท็อปเซิร์ฟเวอร์' : 'Server Leaderboard & Titled Ladder'}</h2>
          <p className="hint" style={{ fontSize: '.95rem', opacity: .8 }}>
            {isTh
              ? 'จัดอันดับผู้เล่นท็อปเซิร์ฟเวอร์ แยกกลุ่ม GM / IM / FM / NM / CM / CT พร้อมระบบรายงานตรวจจับโปรแกรมโกงและคืนคะแนน Elo'
              : 'Craftical Studio top-server ladder with standard FIDE titles, Creators (CT), and automated Anti-Cheat enforcement + Elo refunds.'}
          </p>
        </div>
        <button className="on" onClick={() => go('profile')}>
          {isTh ? 'โปรไฟล์ & กรอบของฉัน' : 'My Profile & Frames'} →
        </button>
      </div>

      {ac.pendingRefunds.map((ref) => (
        <div key={ref.id} className="preview-bar refund-banner" style={{ marginBottom: 14 }}>
          <div>
            <b><SparkIcon size={15} /> {isTh ? 'คืนคะแนนจากระบบป้องกันโกง (Anti-Cheat Refund)' : 'Anti-Cheat Elo Refund'}</b> —{' '}
            {isTh
              ? `ตรวจพบ ${ref.cheaterName} ใช้โปรแกรมช่วยเล่นและแบนแล้ว · คืน +${ref.points} Elo เข้าบัญชีคุณ`
              : `Banned ${ref.cheaterName} for fair-play violation · +${ref.points} Elo refunded to your rating.`}
          </div>
          <button style={{ flex: 'none' }} onClick={() => ac.dismissRefund(ref.id)}>
            {isTh ? 'รับทราบ' : 'Dismiss'}
          </button>
        </div>
      ))}

      <div className="row" style={{ marginBottom: 14 }}>
        {tabs.map(([k, lbl]) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{lbl}</button>
        ))}
      </div>

      <div className="shop-card" style={{ padding: '18px 16px', overflowX: 'auto' }}>
        <div className="tape" />
        <table className="summary lb-table">
          <thead>
            <tr>
              <th>#</th>
              <th>{isTh ? 'ผู้เล่น & ตำแหน่ง' : 'Player & Title'}</th>
              <th>{isTh ? 'ระดับมาตรฐาน' : 'Class / Tier'}</th>
              <th>Elo</th>
              <th>Peak</th>
              <th>Win %</th>
              <th>{isTh ? 'แจ้งโกง / รายงาน' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const tier = getRankTier(r.elo)
              const tMeta = r.title ? TITLE_META[r.title] : null
              return (
                <tr key={r.id} className={r.isMe ? 'lb-me' : ''}>
                  <td>
                    <span className={`lb-rank ${r.rank <= 3 ? `top${r.rank}` : ''}`}>
                      {r.rank === 1 && <CrownIcon size={13} />} #{r.rank}
                    </span>
                  </td>
                  <td>
                    <div className="lb-player">
                      <span className={`avatar-frame sm frame-${r.frame}`}>
                        {r.isMe && social.profile.avatarDataUrl ? (
                          <img src={social.profile.avatarDataUrl} alt="" className="avatar-img" />
                        ) : (
                          <UserIcon size={16} />
                        )}
                      </span>
                      {tMeta && (
                        <span className={`title-badge ${tMeta.code === 'SLAYER' ? 'prismatic-pill' : ''}`} style={{ color: tMeta.color, background: tMeta.bg, borderColor: tMeta.color }} title={tMeta.label[isTh ? 'th' : 'en']}>
                          {tMeta.code}
                        </span>
                      )}
                      <b>{r.name}</b>
                      <small style={{ opacity: .55 }}>[{r.country}]</small>
                    </div>
                  </td>
                  <td>
                    <span className={`rank-badge mini ${tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: tier.color, background: tier.bg, borderColor: tier.color }}>
                      {tier.code} · {tier.nameEn}
                    </span>
                  </td>
                  <td><b>{r.isMe ? displayId.formatted : r.elo}</b></td>
                  <td style={{ opacity: .75 }}>{r.peak}</td>
                  <td>{r.winRate}% <small style={{ opacity: .55 }}>({r.games})</small></td>
                  <td>
                    {!r.isMe && (
                      <button
                        style={{ flex: 'none', padding: '3px 9px', fontSize: '.78rem' }}
                        onClick={() => { setReportTarget(r.name); setReason('engine') }}
                      >
                        <FlagIcon size={12} /> {isTh ? 'รายงาน' : 'Report'}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {reportTarget && (
        <div className="modal" onClick={() => setReportTarget(null)}>
          <div className="authbox" style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <div className="tape" />
            <button className="torn-close" onClick={() => setReportTarget(null)}><CloseIcon size={16} /></button>
            <h3 className="hand" style={{ marginTop: 0, fontSize: '2rem' }}>
              <FlagIcon size={20} /> {isTh ? `รายงานผู้เล่น: ${reportTarget}` : `Report Player: ${reportTarget}`}
            </h3>
            <p className="hint" style={{ fontSize: '.85rem', opacity: .8 }}>
              {isTh
                ? 'ระบบ Anti-Cheat จะวิเคราะห์ความแม่นยำและจังหวะเวลาการเดิน หากพบว่าโกงจริงจะแบนและคืนคะแนน Elo อัตโนมัติ'
                : 'Craftical Anti-Cheat audits engine correlation & move-time telemetry. Confirmed violations auto-ban & refund Elo.'}
            </p>
            <form className="auth-form" onSubmit={handleReportSubmit}>
              <label>
                {isTh ? 'สาเหตุการรายงาน' : 'Reason'}
                <select value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
                  <option value="engine">{isTh ? 'ใช้โปรแกรมโกง / บอทช่วยเดิน (Engine Assistance)' : 'Engine Assistance / Cheating'}</option>
                  <option value="sandbagging">{isTh ? 'จงใจลดคะแนน / แกล้งแพ้ (Sandbagging)' : 'Sandbagging / Rating Manipulation'}</option>
                  <option value="chat">{isTh ? 'พูดจาไม่สุภาพในแชต (Abusive Chat)' : 'Abusive Chat / Harassment'}</option>
                </select>
              </label>
              <label>
                {isTh ? 'รายละเอียดเพิ่มเติม (ไม่บังคับ)' : 'Notes (optional)'}
                <textarea rows={2} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={isTh ? 'ระบุเหตุการณ์หรือแมตช์ที่พบ...' : 'Describe suspicious moves or behavior...'} />
              </label>
              <button className="on big" type="submit">{isTh ? 'ส่งรายงานให้ Anti-Cheat ตรวจสอบ' : 'Submit to Anti-Cheat Audit'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
