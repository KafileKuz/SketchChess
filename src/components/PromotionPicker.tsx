import { Piece, type PieceCode } from '../chess/pieces'

export function PromotionPicker({ color, onPick, onCancel }: { color: 'w' | 'b'; onPick: (p: string) => void; onCancel: () => void }) {
  return (
    <div className="modal" onClick={onCancel}>
      <div className="promo" onClick={(e) => e.stopPropagation()}>
        <p>เลื่อนขั้นเป็น…</p>
        <div className="row">
          {['q', 'r', 'b', 'n'].map((t) => (
            <button key={t} onClick={() => onPick(t)} style={{ width: 72, height: 72, padding: 4 }}><Piece code={(color + t) as PieceCode} /></button>
          ))}
        </div>
      </div>
    </div>
  )
}
