import { useMemo, useRef, useState } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import type { PieceCode } from '../chess/pieces'
import { getKingCode, getPieceSprite } from '../chess/pieceSprites'
import { detectFx, type Fx } from '../effects/tactics'
import type { PaperMovePayload, PaperSlot } from '../effects/paperBridge'
import { sfx } from './sound'

export const settings = {
  get: <T,>(k: string, d: T): T => { try { const v = localStorage.getItem('mis.' + k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set: (k: string, v: unknown) => localStorage.setItem('mis.' + k, JSON.stringify(v)),
}

export type FxMode = 'crisp' | 'cinema' | 'minimal' | 'off'

export function getFxMode(): FxMode {
  const raw = settings.get<string>('fxMode', 'crisp')
  if (raw === 'full') return 'crisp'
  if (raw === 'crisp' || raw === 'cinema' || raw === 'minimal' || raw === 'off') return raw
  return 'crisp'
}

export interface SpecialCaptureEvent {
  kind: 'queen' | 'enpassant' | 'sniper' | 'promo_cap'
  piece: string
  color: 'w' | 'b'
  captured: string
  key: number
}

export interface ActorFxOptions {
  isLocalPlayer?: boolean
  paperLoadout?: Partial<Record<PaperSlot, string>>
  prismatic?: boolean
}

const DEFAULT_OPPONENT_PAPER: Partial<Record<PaperSlot, string>> = {
  trail: 'proTrail',
  land: 'proLand',
  capture: 'proLift',
  mate: 'mateCalm',
  finisher: 'finPro',
}

const FILES = 'abcdefgh'
function sqToRC(sq: Square) {
  return { c: FILES.indexOf(sq[0]), r: +sq[1] - 1 }
}

/** Pure geometric ray/attack check to detect discovered checkmate without depending on chess.js version extras. */
function squareAttacks(board: ReturnType<Chess['board']>, from: Square, to: Square, color: 'w' | 'b', piece: string): boolean {
  const a = sqToRC(from), b = sqToRC(to)
  const dc = b.c - a.c, dr = b.r - a.r
  const ac = Math.abs(dc), ar = Math.abs(dr)
  if (dc === 0 && dr === 0) return false
  if (piece === 'n') return (ac === 1 && ar === 2) || (ac === 2 && ar === 1)
  if (piece === 'p') return ac === 1 && dr === (color === 'w' ? 1 : -1)
  if (piece === 'k') return ac <= 1 && ar <= 1
  const isOrtho = dc === 0 || dr === 0
  const isDiag = ac === ar
  if (piece === 'r' && !isOrtho) return false
  if (piece === 'b' && !isDiag) return false
  if (piece === 'q' && !isOrtho && !isDiag) return false
  const sc = Math.sign(dc), sr = Math.sign(dr)
  let c = a.c + sc, r = a.r + sr
  while (c !== b.c || r !== b.r) {
    if (board[7 - r]?.[c]) return false
    c += sc; r += sr
  }
  return true
}

function findDiscoveredAttacker(g: Chess, movedTo: Square, kingSq: Square, color: 'w' | 'b', movedPiece: string): { sq: Square; type: string } | null {
  const board = g.board()
  if (squareAttacks(board, movedTo, kingSq, color, movedPiece)) return null
  for (const row of board) {
    for (const cell of row) {
      if (!cell || cell.color !== color || cell.square === movedTo) continue
      if (cell.type === 'q' || cell.type === 'r' || cell.type === 'b') {
        if (squareAttacks(board, cell.square, kingSq, color, cell.type)) {
          return { sq: cell.square, type: cell.type }
        }
      }
    }
  }
  return null
}

/** Shared chess state + move/capture/tactic flourish detection used by every board page. */
export function useBoardGame(startFen?: string) {
  const game = useRef(new Chess(startFen))
  const [fen, setFen] = useState(game.current.fen())
  const [fx, setFx] = useState<(Fx & { prismatic?: boolean; winner?: 'w' | 'b'; kingCode?: PieceCode }) | null>(null)
  const [fxKey, setFxKey] = useState(0)
  const [moveFxEvent, setMoveFxEvent] = useState<{ from: Square; to: Square; key: number; useDefault?: boolean; prismatic?: boolean } | null>(null)
  const [capFxEvent, setCapFxEvent] = useState<{ sq: Square; capturedCode?: PieceCode; key: number; useDefault?: boolean; prismatic?: boolean } | null>(null)
  const [paperMoveEvent, setPaperMoveEvent] = useState<PaperMovePayload | null>(null)
  const [specialCapture, setSpecialCapture] = useState<SpecialCaptureEvent | null>(null)
  const fxTimer = useRef(0)
  const moveTimer = useRef(0)
  const capTimer = useRef(0)
  const specCapTimer = useRef(0)
  const lastPlayTs = useRef(0)
  const g = game.current

  const pieces = useMemo(() => {
    const out: { sq: Square; code: PieceCode }[] = []
    for (const row of g.board()) for (const c of row) if (c) out.push({ sq: c.square, code: (c.color + c.type) as PieceCode })
    return out
  }, [fen])
  const hist = g.history({ verbose: true }) as Move[]
  const last = hist[hist.length - 1]
  const enemyKingSq = pieces.find((p) => p.code === g.turn() + 'k')?.sq ?? null
  const checkSq = g.inCheck() ? enemyKingSq : null

  const needsPromo = (from: Square, to: Square) => g.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion)

  const play = (m: { from: string; to: string; promotion?: string } | string, actorOpts?: ActorFxOptions): Move | null => {
    try {
      const mv = g.move(m as never)
      const nextPieces: { sq: Square; code: PieceCode }[] = []
      for (const row of g.board()) for (const c of row) if (c) nextPieces.push({ sq: c.square, code: (c.color + c.type) as PieceCode })
      const kSq = nextPieces.find((p) => p.code === g.turn() + 'k')?.sq ?? null

      setFen(g.fen())
      const list = detectFx(g, mv)
      const isLocal = actorOpts?.isLocalPlayer !== false
      sfx(mv, g, list[0]?.kind)

      const fxMode = getFxMode()
      const fxEnabled = settings.get('effects', true) && fxMode !== 'off'
      const fxMinimal = fxMode === 'minimal'
      const now = performance.now()
      const isRapid = now - lastPlayTs.current < 680
      lastPlayTs.current = now

      if (fxEnabled) {
        const k = Date.now() + Math.random()

        let castle: { rook: { from: Square; to: Square } } | undefined
        if (mv.isKingsideCastle()) {
          const r = mv.color === 'w' ? '1' : '8'
          castle = { rook: { from: ('h' + r) as Square, to: ('f' + r) as Square } }
        } else if (mv.isQueensideCastle()) {
          const r = mv.color === 'w' ? '1' : '8'
          castle = { rook: { from: ('a' + r) as Square, to: ('d' + r) as Square } }
        }

        const loadoutOverride = actorOpts?.paperLoadout ?? (!isLocal ? DEFAULT_OPPONENT_PAPER : undefined)

        const capturedCode = mv.captured ? ((mv.color === 'w' ? 'b' : 'w') + mv.captured) as PieceCode : undefined
        const kingCode = g.isCheckmate() ? getKingCode(mv.color === 'w' ? 'b' : 'w') : undefined
        const moverCode = (mv.color + (mv.promotion || mv.piece)) as PieceCode
        const disc = (g.isCheckmate() && kSq)
          ? findDiscoveredAttacker(g, mv.to, kSq, mv.color, mv.promotion || mv.piece)
          : null

        if (!fxMinimal) {
          setPaperMoveEvent({
            from: mv.from,
            to: mv.to,
            color: mv.color,
            piece: mv.piece,
            captured: mv.captured,
            capturedColor: mv.captured ? (mv.color === 'w' ? 'b' : 'w') : undefined,
            check: g.inCheck(),
            king: kSq,
            mate: g.isCheckmate(),
            winner: g.isCheckmate() ? mv.color : undefined,
            castle,
            promotion: !!mv.promotion,
            promotedTo: mv.promotion,
            enPassant: mv.isEnPassant(),
            passed: mv.isEnPassant() ? ((mv.to[0] + mv.from[1]) as Square) : undefined,
            discovered: !!disc,
            attacker: disc?.sq,
            attackerType: disc?.type,
            sprite: capturedCode ? getPieceSprite(capturedCode) : (kingCode ? getPieceSprite(kingCode) : undefined),
            kingSprite: kingCode ? getPieceSprite(kingCode) : undefined,
            pieceSprite: getPieceSprite(moverCode),
            prismatic: actorOpts?.prismatic,
            loadoutOverride,
            key: k,
          })
        }

        clearTimeout(moveTimer.current)
        setMoveFxEvent({ from: mv.from, to: mv.to, key: k, useDefault: !isLocal, prismatic: actorOpts?.prismatic })
        moveTimer.current = window.setTimeout(() => setMoveFxEvent(null), 460)

        if (mv.captured && !g.isCheckmate()) {
          clearTimeout(capTimer.current)
          setCapFxEvent({ sq: mv.to, capturedCode, key: k, useDefault: !isLocal, prismatic: actorOpts?.prismatic })
          capTimer.current = window.setTimeout(() => setCapFxEvent(null), 680)

          const specKind: SpecialCaptureEvent['kind'] | null =
            mv.captured === 'q' ? 'queen'
            : mv.isEnPassant() ? 'enpassant'
            : mv.promotion ? 'promo_cap'
            : list.some((x) => x.kind === 'sniper') ? 'sniper'
            : null

          if (specKind && fxMode === 'cinema' && !isRapid && settings.get('cutscenes', true)) {
            clearTimeout(specCapTimer.current)
            setSpecialCapture({ kind: specKind, piece: mv.piece, color: mv.color, captured: mv.captured, key: k })
            specCapTimer.current = window.setTimeout(() => setSpecialCapture(null), 950)
          }
        }

        const isMate = g.isCheckmate() || (list[0]?.kind.includes('mate') ?? false)
        if (list.length && (isMate || (!isRapid && !fxMinimal))) {
          clearTimeout(fxTimer.current)
          setFx({ ...list[0], prismatic: actorOpts?.prismatic, winner: g.isCheckmate() ? mv.color : undefined, kingCode }); setFxKey((n) => n + 1)
          fxTimer.current = window.setTimeout(() => setFx(null), isMate ? 1750 : 1200)
        }
      }
      return mv
    } catch { return null }
  }

  const load = (f?: string) => {
    f ? g.load(f) : g.reset()
    setFen(g.fen()); setFx(null); setMoveFxEvent(null); setCapFxEvent(null); setPaperMoveEvent(null); setSpecialCapture(null)
  }
  const sync = () => setFen(g.fen())

  return {
    g, fen, pieces, last, hist, checkSq, fx, fxKey, moveFxEvent, capFxEvent, paperMoveEvent, specialCapture, play, load, sync, needsPromo,
    dests: (f: Square) => g.moves({ square: f, verbose: true }).map((m) => m.to as Square),
  }
}
