import { Piece, type PieceCode } from '../chess/pieces'

export function CheckmateCutscene({ winner, piece }: { winner: 'w' | 'b'; piece: string }) {
  const code = (winner + (piece || 'q')) as PieceCode
  return (
    <div className="cutscene" aria-hidden>
      <div className="cut-band">
        <div className="cut-piece"><Piece code={code} size={90} /></div>
        <div className="cut-text">
          <div className="cut-big">CHECKMATE!</div>
          <div className="cut-sub">{winner === 'w' ? 'WHITE CLAIMS VICTORY' : 'BLACK CLAIMS VICTORY'}</div>
        </div>
      </div>
    </div>
  )
}
