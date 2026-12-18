import { Piece, type PieceCode } from '../chess/pieces'
import type { FinisherId } from '../store/shop'
import { useLang } from '../i18n'

const FINISH_TAG: Record<FinisherId, { en: string; th: string }> = {
  paper_rip: { en: 'TORN OFF THE PAGE', th: 'ฉีกขาดกลางหน้ากระดาษ' },
  ink_splat: { en: 'INK SPLATTERED', th: 'น้ำหมึกสาดกระเซ็น' },
  meteor_mate: { en: 'METEOR IMPACT', th: 'อุกกาบาตถล่มกระดาน' },
  sniper_mate: { en: 'SNIPER LOCKED', th: 'สไนเปอร์ลั่นไกปิดฉาก' },
  lightning_mate: { en: 'INK STRIKE', th: 'สายฟ้าฟาดกลางกระดาน' },
  crown_shatter: { en: 'CROWN SHATTERED', th: 'มงกุฎราชันแตกสลาย' },
  guillotine_paper: { en: 'PAPER GUILLOTINE', th: 'ใบมีดตัดกระดาษ' },
  black_hole_ink: { en: 'INKWELL VORTEX', th: 'ดูดกลืนลงบ่อหมึก' },
  burn_edge: { en: 'SCORCHED PARCHMENT', th: 'เปลวไฟเผากระดาษ' },
  origami_crush: { en: 'ORIGAMI CRUSH', th: 'พับกระดาษปิดฉาก' },
}

export function CheckmateCutscene({
  winner,
  piece,
  finisher = 'paper_rip',
  prismatic = false,
}: {
  winner: 'w' | 'b'
  piece: string
  finisher?: FinisherId
  prismatic?: boolean
}) {
  const { lang } = useLang()
  const code = (winner + (piece || 'q')) as PieceCode
  const tag = FINISH_TAG[finisher]?.[lang === 'th' ? 'th' : 'en'] ?? 'CHECKMATE!'

  return (
    <div className={`cutscene ${prismatic ? 'prismatic' : ''}`} aria-hidden>
      <div className="cut-halftone" />
      <div className="cut-speedlines" />
      <div className="cut-flash" />
      <div className="cut-band">
        <div className="cut-piece-wrap">
          <div className="cut-piece"><Piece code={code} size={98} /></div>
        </div>
        <div className="cut-text">
          <div className="cut-eyebrow">
            {prismatic ? 'PRISMATIC FINISHER · CRAFTICAL STUDIO' : 'CRAFTICAL STUDIO FINISHER'}
          </div>
          <div className="cut-big">CHECKMATE!</div>
          <div className="cut-sub">{winner === 'w' ? 'WHITE CLAIMS VICTORY' : 'BLACK CLAIMS VICTORY'} · {tag}</div>
        </div>
        <div className="cut-stamp">K.O.</div>
      </div>
    </div>
  )
}
