// MisChess "tactic flourishes": detects what just happened on the board so each piece
// can celebrate in its own style. Pure functions over chess.js state AFTER the move.
import type { Chess, Move, Square, Color, PieceSymbol } from 'chess.js'

export type FxKind =
  | 'mate' | 'smothered' | 'backrank' | 'scholars' | 'fools' | 'stalemate'
  | 'doublecheck' | 'discovered' | 'royalfork' | 'fork'
  | 'skewer' | 'pin' | 'sniper' | 'ram' | 'gaze'
  | 'promotion' | 'underpromotion' | 'queenfall' | 'david' | 'enpassant' | 'castle' | 'pig'
  | 'bongcloud' | 'botez' | 'kingwalk'

export interface Fx { kind: FxKind; piece: PieceSymbol; src: Square; targets: Square[]; title: string; sub: string; color: string }

const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const F = 'abcdefgh'
const at = (f: number, r: number) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? ((F[f] + (r + 1)) as Square) : null)
const fr = (s: Square) => [F.indexOf(s[0]), +s[1] - 1] as const
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const kingSq = (g: Chess, c: Color) => g.board().flat().find((x) => x && x.type === 'k' && x.color === c)!.square
const dist = (a: Square, b: Square) => { const [af, ar] = fr(a), [bf, br] = fr(b); return Math.max(Math.abs(af - bf), Math.abs(ar - br)) }

const RAYS: Record<string, [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
}
RAYS.q = [...RAYS.b, ...RAYS.r]

/** Pieces of `victim` colour attacked by the piece on `sq` (via chess.js attackers to stay rule-exact). */
function attackedBy(g: Chess, sq: Square, victim: Color) {
  const out: Square[] = []
  for (const c of g.board().flat()) if (c && c.color === victim && g.attackers(c.square, other(victim)).includes(sq)) out.push(c.square)
  return out
}

export function detectFx(g: Chess, mv: Move): Fx[] {
  const me = mv.color, op = other(me), fx: Fx[] = []
  const add = (f: Omit<Fx, 'piece' | 'src'> & { src?: Square }) => fx.push({ piece: mv.piece, src: mv.to, ...f })
  const ksq = kingSq(g, op)
  const checkers = g.inCheck() ? g.attackers(ksq, me) : []

  /* --- game enders --- */
  if (g.isCheckmate()) {
    const [kf, kr] = fr(ksq)
    const around = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => at(kf + dx, kr + dy))).filter((s): s is Square => !!s && s !== ksq)
    const boxedByOwn = around.every((s) => { const p = g.get(s); return p && p.color === op })
    const moveNum = g.moveNumber()
    if (mv.piece === 'n' && boxedByOwn) add({ kind: 'smothered', targets: [ksq], title: 'Smothered Mate', sub: 'Trapped inside his own walls', color: '#7a3fb0' })
    else if (moveNum <= 3) add({ kind: 'fools', targets: [ksq], title: "Fool's Mate!", sub: 'Fastest checkmate in chess history', color: '#8b1e10' })
    else if (moveNum <= 5 && mv.piece === 'q' && (mv.to === 'f7' || mv.to === 'f2')) add({ kind: 'scholars', targets: [ksq], title: "Scholar's Mate!", sub: 'Four-move classic strike', color: '#8b1e10' })
    else if ('rq'.includes(mv.piece) && (ksq[1] === '1' || ksq[1] === '8') && mv.to[1] === ksq[1]) add({ kind: 'backrank', targets: [ksq], title: 'Back-Rank Mate', sub: 'No escape on the back rank', color: '#8b1e10' })
    else add({ kind: 'mate', targets: [ksq], title: 'Checkmate', sub: 'Game over — King torn down', color: '#8b1e10' })
  } else if (g.isStalemate()) add({ kind: 'stalemate', targets: [ksq], title: 'Stalemate', sub: 'No legal moves remaining', color: '#6b6258' })

  /* --- checks --- */
  if (checkers.length >= 2) add({ kind: 'doublecheck', src: mv.to, targets: [ksq, ...checkers.filter((c) => c !== mv.to)], title: 'Double Check!!', sub: 'Two attackers — King must run', color: '#c8321e' })
  else if (checkers.length === 1 && checkers[0] !== mv.to) add({ kind: 'discovered', src: checkers[0], targets: [ksq], title: 'Discovered Check', sub: 'Unmasked sniper behind the line', color: '#d0612a' })
  else if (checkers[0] === mv.to && (mv.piece === 'b' ? dist(mv.from, mv.to) >= 2 : dist(mv.from, mv.to) >= 3)) {
    if (mv.piece === 'b') add({ kind: 'sniper', targets: [ksq], title: 'Sniper Bishop', sub: 'Long-range diagonal lock on the King', color: '#c8321e' })
    if (mv.piece === 'r') add({ kind: 'ram', targets: [ksq], title: 'Battering Ram', sub: 'Rook charges the royal gate', color: '#9a5a22' })
    if (mv.piece === 'q') add({ kind: 'gaze', targets: [ksq], title: "Queen's Gaze", sub: 'Across-the-board royal pressure', color: '#a0307a' })
  }

  /* --- forks: moved piece hits 2+ targets worth >= itself (or king) --- */
  const hits = attackedBy(g, mv.to, op).filter((s) => { const p = g.get(s)!; return p.type === 'k' || VAL[p.type] > VAL[mv.piece] || (VAL[p.type] >= VAL[mv.piece] && g.attackers(s, op).length === 0) })
  if (hits.length >= 2) {
    const types = hits.map((s) => g.get(s)!.type)
    const royal = types.includes('k') && types.includes('q')
    const names: Record<string, [string, string]> = {
      n: ['Knight Fork', 'Two targets caught in one jump'], p: ['Pawn Fork', 'Little pawn threatening two pieces'],
      b: ['Bishop Fork', 'Twin diagonal threat'], r: ['Rook Fork', 'Sweeping two targets at once'], q: ['Queen Fork', 'Double attack by the Queen'], k: ['King Fork', 'The King strikes two targets'],
    }
    if (royal && mv.piece === 'n') add({ kind: 'royalfork', targets: hits, title: 'Royal Fork', sub: 'King and Queen caught together!', color: '#b8862b' })
    else add({ kind: 'fork', targets: hits, title: names[mv.piece][0], sub: names[mv.piece][1], color: '#2f6f8f' })
  }

  /* --- pins & skewers along the slider's rays --- */
  if ('brq'.includes(mv.piece)) {
    for (const [dx, dy] of RAYS[mv.piece]) {
      let [f, r] = fr(mv.to), first: Square | null = null
      for (;;) {
        f += dx; r += dy
        const s = at(f, r); if (!s) break
        const p = g.get(s); if (!p) continue
        if (p.color !== op) break
        if (!first) { first = s; continue }
        const a = g.get(first)!, b = p
        if (a.type !== 'k' && (b.type === 'k' || VAL[b.type] > VAL[a.type]) && a.type !== 'p')
          add({ kind: 'pin', targets: [first, s], title: b.type === 'k' ? 'Absolute Pin' : 'Pin', sub: 'Pinned to a heavier piece behind', color: '#55606e' })
        else if (VAL[a.type] > VAL[b.type] && b.type !== 'p')
          add({ kind: 'skewer', targets: [first, s], title: 'Skewer', sub: 'Pierces straight through both pieces', color: '#7a4a1e' })
        break
      }
    }
  }

  /* --- special moves, memes & big captures --- */
  if (mv.promotion && mv.promotion !== 'q') add({ kind: 'underpromotion', targets: [mv.to], title: 'Underpromotion!', sub: `Bold promotion to ${mv.promotion.toUpperCase()}`, color: '#3b6fb6' })
  else if (mv.promotion) add({ kind: 'promotion', targets: [mv.to], title: 'Promotion', sub: 'Pawn ascends to the crown', color: '#b8862b' })
  if (mv.captured === 'q') add({ kind: 'queenfall', targets: [mv.to], title: 'The Queen Falls', sub: 'A devastating capture', color: '#8b1e10' })
  if (mv.piece === 'p' && mv.captured && VAL[mv.captured] >= 5) add({ kind: 'david', targets: [mv.to], title: 'David vs Goliath', sub: 'Pawn slays a giant', color: '#5f9a3a' })
  if (mv.isEnPassant()) add({ kind: 'enpassant', targets: [mv.to], title: 'En Passant', sub: 'Google En Passant — Holy Hell!', color: '#6b6ab0' })
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) add({ kind: 'castle', targets: [mv.to], title: 'Castle', sub: 'Fortress secured', color: '#55606e' })
  if (mv.piece === 'r' && mv.to[1] === (me === 'w' ? '7' : '2') && mv.from[1] !== mv.to[1]) add({ kind: 'pig', targets: [mv.to], title: 'Rook on the 7th', sub: 'Invading the 7th rank', color: '#9a5a22' })

  if (mv.piece === 'k' && g.moveNumber() <= 3 && (mv.to === 'e2' || mv.to === 'e7')) {
    add({ kind: 'bongcloud', targets: [mv.to], title: 'Bongcloud Attack', sub: 'Legendary GM opening', color: '#5b8c5a' })
  } else if (mv.piece === 'k' && !mv.isKingsideCastle() && !mv.isQueensideCastle() && ((me === 'w' && +mv.to[1] >= 4) || (me === 'b' && +mv.to[1] <= 5))) {
    add({ kind: 'kingwalk', targets: [mv.to], title: 'King Walk', sub: 'Fearless monarch marches forward', color: '#8b5e34' })
  }
  if (!g.isCheckmate() && !g.inCheck() && mv.piece === 'q' && (!mv.captured || VAL[mv.captured] < 5)) {
    const qAttackers = g.attackers(mv.to, op)
    const qDefenders = g.attackers(mv.to, me)
    const cheaperHits = qAttackers.some((a) => VAL[g.get(a)!.type] < VAL.q)
    if (qAttackers.length > 0 && (qDefenders.length === 0 || cheaperHits)) {
      add({ kind: 'botez', targets: [mv.to], title: 'Botez Gambit!', sub: 'Sacrificing the Queen for... vibes', color: '#d05a30' })
    }
  }

  const order: FxKind[] = ['mate', 'smothered', 'fools', 'scholars', 'backrank', 'stalemate', 'doublecheck', 'royalfork', 'discovered', 'fork', 'skewer', 'pin', 'sniper', 'ram', 'gaze', 'queenfall', 'underpromotion', 'promotion', 'botez', 'bongcloud', 'kingwalk', 'david', 'enpassant', 'castle', 'pig']
  return fx.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
}
