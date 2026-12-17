import { BADGE } from './badges'
import type { MoveClass } from '../engine/stockfish'
import { getRankTier } from '../store/elo'
import { useLang } from '../i18n'
import { BoltIcon, CloseIcon, CoinIcon, RefreshIcon, SparkIcon, TrophyIcon } from './Icons'

interface Props {
  title: string
  reason: string
  coinsEarned: number
  rating: number
  provisional?: boolean
  gamesPlayed?: number
  ratingDelta: number
  kuzSlayerBanner?: boolean
  classes: (MoveClass | undefined)[]
  onAnalyze: () => void
  onRematch: () => void
  onNewGame: () => void
  onClose: () => void
}

const HIGHLIGHTS: MoveClass[] = ['great', 'brilliant', 'best']

export function GameOverModal({
  title, reason, coinsEarned, rating, provisional = false, gamesPlayed = 10,
  ratingDelta, kuzSlayerBanner = false, classes, onAnalyze, onRematch, onNewGame, onClose,
}: Props) {
  const { t, lang } = useLang()
  const isTh = lang === 'th'
  const deltaStr = ratingDelta >= 0 ? `+${ratingDelta}` : `${ratingDelta}`
  const tier = getRankTier(rating, provisional)
  const isWin = /win|ชนะ|victory/i.test(title)
  const isDraw = /draw|เสมอ/i.test(title)
  const stampText = isWin ? 'VICTORY' : isDraw ? 'DRAW' : 'DEFEAT'

  return (
    <div className="modal" onClick={onClose}>
      <div className="torn-card" onClick={(e) => e.stopPropagation()}>
        <div className="tape" />
        <svg className="torn-edge top" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden>
          <polygon points="0,16 0,8 16,2 34,11 52,3 72,12 94,4 114,10 136,2 158,12 182,4 204,11 226,2 248,10 270,3 292,12 314,4 336,11 358,3 380,10 400,5 400,16" fill="#fbf6ea" />
          <polyline points="0,8 16,2 34,11 52,3 72,12 94,4 114,10 136,2 158,12 182,4 204,11 226,2 248,10 270,3 292,12 314,4 336,11 358,3 380,10 400,5" fill="none" stroke="#2a2420" strokeWidth="2.2" />
        </svg>

        <div className="torn-body">
          <button className="torn-close" onClick={onClose} aria-label={t('auth_close')}><CloseIcon size={16} /></button>
          <div className={`go-stamp ${isWin ? 'win' : isDraw ? 'draw' : 'loss'}`}>{stampText}</div>

          <div className="go-head">
            <h2 className="hand go-title"><TrophyIcon size={28} /> {title}</h2>
            <span className="go-reason">{reason}</span>
          </div>

          <div className="go-tier-row">
            <span className={`rank-badge ${tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: tier.color, background: tier.bg, borderColor: tier.color }}>
              <b>{tier.code}</b> {isTh ? tier.nameTh : tier.nameEn}
            </span>
          </div>

          {kuzSlayerBanner && (
            <div className="preview-bar prismatic-card" style={{ margin: '8px 0', padding: '8px 12px', textAlign: 'left' }}>
              <div>
                <span className="title-badge prismatic-pill" style={{ marginRight: 6 }}>KUZ SLAYER</span>
                <b>{isTh ? 'คุณโค่นบอส Kuz สำเร็จ!' : 'You Defeated Boss Kuz!'}</b>
                <div style={{ fontSize: '.78rem' }}>
                  {isTh ? 'ปลดล็อก Lifetime Premium ฟรี + กรอบ Prismatic + 1,000 เหรียญหมึก!' : 'Unlocked Lifetime Premium + Prismatic Frame + 1,000 Ink Coins!'}
                </div>
              </div>
            </div>
          )}

          {provisional && (
            <div className="go-calib">
              <div className="go-calib-head">
                <span>{isTh ? `วัดระดับ Elo (10 เกมแรก): ${Math.min(10, gamesPlayed)}/10` : `Placement Calibration: ${Math.min(10, gamesPlayed)}/10`}</span>
              </div>
              <div className="progress"><div style={{ width: `${Math.min(10, gamesPlayed) * 10}%` }} /></div>
            </div>
          )}

          <div className="go-stats">
            <div className="go-stat">
              <BoltIcon size={24} />
              <div>
                <div className="go-num">
                  {rating}{provisional ? '?' : ''} <span className={ratingDelta >= 0 ? 'pos' : 'neg'}>{deltaStr}</span>
                </div>
                <div className="go-lbl">{t('pz_rating')}</div>
              </div>
            </div>
            <div className="go-stat">
              <CoinIcon size={24} />
              <div>
                <div className="go-num">+{coinsEarned}</div>
                <div className="go-lbl">{t('ink_coins')}</div>
              </div>
            </div>
          </div>

          <div className="go-badges-3">
            {HIGHLIGHTS.map((k) => {
              const count = classes.filter((c) => c === k).length
              return (
                <div key={k} className="go-bcard">
                  <span className="pill" style={{ background: BADGE[k].color }}>{BADGE[k].glyph}</span>
                  <b>{count}</b>
                </div>
              )
            })}
          </div>

          <button className="on big go-review-btn" onClick={onAnalyze}>
            <SparkIcon size={18} /> {t('analyze_detail')}
          </button>

          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={onNewGame}>{t('new_game')}</button>
            <button onClick={onRematch}><RefreshIcon size={14} /> {t('rematch')}</button>
          </div>
        </div>

        <svg className="torn-edge bot" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden>
          <polygon points="0,0 400,0 400,9 382,4 360,13 338,5 316,12 294,4 272,13 250,5 228,12 206,3 184,11 162,4 140,13 118,5 96,12 74,3 52,11 30,4 12,12 0,7" fill="#fbf6ea" />
          <polyline points="0,7 12,12 30,4 52,11 74,3 96,12 118,5 140,13 162,4 184,11 206,3 228,12 250,5 272,13 294,4 316,12 338,5 360,13 382,4 400,9" fill="none" stroke="#2a2420" strokeWidth="2.2" />
        </svg>
      </div>
    </div>
  )
}
