import { useState } from 'react'
import { useAuth } from '../store/auth'
import { useElo, getRankTier } from '../store/elo'
import { getRankedLeaderboard, resolveDisplayIdentity, TITLE_META, useBadges } from '../store/badges'
import { useLang } from '../i18n'
import { go } from '../router'
import { CheckIcon, CrownIcon, TrophyIcon, UserIcon } from '../components/Icons'

type Filter = 'all' | 'titled' | 'creator' | 'fair'

export default function Leaderboard() {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const { user } = useAuth()
  const elo = useElo()
  const badges = useBadges()
  const [filter, setFilter] = useState<Filter>('all')

  const totalGames = Math.max(1, elo.wins + elo.losses + elo.draws)
  const winRate = Math.round((elo.wins / totalGames) * 100)
  const displayId = resolveDisplayIdentity(user ? user.name : 'You (Guest)', elo.rating, elo.formatted, badges.personaMode)

  const rows = getRankedLeaderboard({
    name: displayId.name,
    elo: displayId.elo,
    peak: Math.max(displayId.elo, elo.peakRating),
    winRate,
    games: elo.gamesPlayed,
    title: badges.title,
    fairPlay: badges.fairPlayVerified,
    frame: badges.equippedFrame,
  })

  const filtered = rows.filter((r) => {
    if (filter === 'titled') return !!r.title && r.title !== 'CT' && r.title !== 'DEV'
    if (filter === 'creator') return r.title === 'CT'
    if (filter === 'fair') return r.fairPlay
    return true
  })

  const tabs: [Filter, string][] = [
    ['all', isTh ? `ทั้งหมด (${rows.length})` : `All Players (${rows.length})`],
    ['titled', isTh ? 'ผู้มีตำแหน่ง (GM / IM / FM / NM)' : 'Titled (GM / IM / FM / NM)'],
    ['creator', isTh ? 'ครีเอเตอร์ (CT)' : 'Creators (CT)'],
    ['fair', isTh ? 'ผ่านตรวจเล่นยุติธรรม (Fair-Play)' : 'Fair-Play Verified'],
  ]

  return (
    <div className="page">
      <div className="shop-head">
        <div>
          <h2 className="hand" style={{ marginTop: 0 }}><TrophyIcon size={28} /> {isTh ? 'อันดับท็อปเซิร์ฟเวอร์ & ป้ายผู้เล่น' : 'Server Leaderboard & Titled Ladder'}</h2>
          <p className="hint" style={{ fontSize: '.95rem', opacity: .8 }}>
            {isTh
              ? 'จัดอันดับผู้เล่นท็อปเซิร์ฟเวอร์ แยกกลุ่มผู้มีตำแหน่ง (GM/IM/FM/NM), ครีเอเตอร์ (CT) และผู้เล่นสะอาดไม่ใช้โปรแกรมช่วย'
              : 'Top SketchChess competitors, verified content creators (CT), titled masters (GM/IM/FM/NM), and Fair-Play verified players.'}
          </p>
        </div>
        <button className="on" onClick={() => go('profile')}>
          {isTh ? 'ดูโปรไฟล์ & กรอบของฉัน' : 'My Profile & Frames'} →
        </button>
      </div>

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
              <th>{isTh ? 'ผู้เล่น & ป้าย' : 'Player & Title'}</th>
              <th>{isTh ? 'ระดับ' : 'Tier'}</th>
              <th>Elo</th>
              <th>Peak</th>
              <th>Win %</th>
              <th>{isTh ? 'สถานะ Fair-Play' : 'Fair-Play'}</th>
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
                        <UserIcon size={16} />
                      </span>
                      {tMeta && (
                        <span className="title-badge" style={{ color: tMeta.color, background: tMeta.bg, borderColor: tMeta.color }} title={tMeta.label[isTh ? 'th' : 'en']}>
                          {tMeta.code}
                        </span>
                      )}
                      <b>{r.name}</b>
                      <small style={{ opacity: .55 }}>[{r.country}]</small>
                    </div>
                  </td>
                  <td>
                    <span className={`rank-badge mini ${tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: tier.color, background: tier.bg, borderColor: tier.color }}>
                      {tier.code}
                    </span>
                  </td>
                  <td><b>{r.isMe ? displayId.formatted : r.elo}</b></td>
                  <td style={{ opacity: .75 }}>{r.peak}</td>
                  <td>{r.winRate}% <small style={{ opacity: .55 }}>({r.games})</small></td>
                  <td>
                    {r.fairPlay && (
                      <span className="fair-badge" title={isTh ? 'ยืนยันการเล่นสะอาด ไม่ใช้โปรแกรมโกง' : 'Verified human play — anti-cheat clean'}>
                        <CheckIcon size={12} /> {isTh ? 'Clean Human' : 'Fair-Play'}
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
