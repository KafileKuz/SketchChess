import { Piece, type PieceCode } from '../chess/pieces'
import type { SpecialCaptureEvent } from '../game/useBoardGame'
import { useLang } from '../i18n'

const CAP_COPY: Record<SpecialCaptureEvent['kind'], { en: string; th: string; subEn: string; subTh: string; color: string }> = {
  queen: {
    en: 'QUEEN TORN!',
    th: 'ควีนถูกฉีก!',
    subEn: 'Royal piece ripped right off the sketchbook',
    subTh: 'หมากควีนโดนปลิดชีพกลางกระดาน',
    color: '#c0452f',
  },
  enpassant: {
    en: 'EN PASSANT!',
    th: 'กินผ่าน (EN PASSANT)!',
    subEn: 'Phantom pawn strike',
    subTh: 'จู่โจมตัดผ่านสุดคลาสสิก',
    color: '#2f5d9a',
  },
  sniper: {
    en: 'SNIPER TAKE!',
    th: 'สไนเปอร์ลั่นไก!',
    subEn: 'Long-diagonal ambush shot',
    subTh: 'ซุ่มยิงข้ามแนวทแยง',
    color: '#b8452f',
  },
  promo_cap: {
    en: 'PROMOTION SLASH!',
    th: 'เลื่อนยศสังหาร!',
    subEn: 'Promoted through enemy lines',
    subTh: 'บุกถึงแนวหลังพร้อมเลื่อนชั้น',
    color: '#9c7008',
  },
}

export function CaptureCutscene({ event, prismatic = false }: { event: SpecialCaptureEvent | null; prismatic?: boolean }) {
  const { lang } = useLang()
  if (!event) return null
  const c = CAP_COPY[event.kind]
  const code = (event.color + (event.piece || 'q')) as PieceCode
  const isTh = lang === 'th'

  return (
    <div
      key={event.key}
      className={`cap-cutscene ${prismatic ? 'prismatic' : ''}`}
      aria-hidden
      style={{ '--cap-color': prismatic ? '#4cc9f0' : c.color } as React.CSSProperties}
    >
      <div className="cap-cut-ribbon">
        <span className="cap-cut-slash" />
        <div className="cap-cut-piece"><Piece code={code} size={46} /></div>
        <div>
          <div className="cap-cut-title">{isTh ? c.th : c.en}</div>
          <div className="cap-cut-sub">{isTh ? c.subTh : c.subEn}</div>
        </div>
      </div>
    </div>
  )
}
