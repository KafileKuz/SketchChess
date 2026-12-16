import { useMemo, useRef, useState } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import type { PieceCode } from '../chess/pieces'
import { detectFx, type Fx } from '../effects/tactics'
import { sfx } from './sound'

export const settings = {
  get: <T,>(k: string, d: T): T => { try { const v = localStorage.getItem('mis.' + k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set: (k: string, v: unknown) => localStorage.setItem('mis.' + k, JSON.stringify(v)),
}

/** Shared chess state + move/capture/tactic flourish detection used by every board page. */
export function useBoardGame(startFen?: string) {
  const game = useRef(new Chess(startFen))
  const [fen, setFen] = useState(game.current.fen())
  const [fx, setFx] = useState<Fx | null>(null)
  const [fxKey, setFxKey] = useState(0)
  const [moveFxEvent, setMoveFxEvent] = useState<{ from: Square; to: Square; key: number } | null>(null)
  const [capFxEvent, setCapFxEvent] = useState<{ sq: Square; key: number } | null>(null)
  const fxTimer = useRef(0)
  const moveTimer = useRef(0)
  const capTimer = useRef(0)
  const g = game.current

  const pieces = useMemo(() => {
    const out: { sq: Square; code: PieceCode }[] = []
    for (const row of g.board()) for (const c of row) if (c) out.push({ sq: c.square, code: (c.color + c.type) as PieceCode })
    return out
  }, [fen])
  const hist = g.history({ verbose: true }) as Move[]
  const last = hist[hist.length - 1]
  const checkSq = g.inCheck() ? (pieces.find((p) => p.code === g.turn() + 'k')?.sq ?? null) : null

  const needsPromo = (from: Square, to: Square) => g.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion)

  const play = (m: { from: string; to: string; promotion?: string } | string): Move | null => {
    try {
      const mv = g.move(m as never)
      setFen(g.fen())
      const list = detectFx(g, mv)
      sfx(mv, g, list[0]?.kind)

      if (settings.get('effects', true)) {
        const k = Date.now() + Math.random()
        clearTimeout(moveTimer.current)
        setMoveFxEvent({ from: mv.from, to: mv.to, key: k })
        moveTimer.current = window.setTimeout(() => setMoveFxEvent(null), 900)

        if (mv.captured && !g.isCheckmate()) {
          clearTimeout(capTimer.current)
          setCapFxEvent({ sq: mv.to, key: k })
          capTimer.current = window.setTimeout(() => setCapFxEvent(null), 1300)
        }
        if (list.length) {
          clearTimeout(fxTimer.current)
          setFx(list[0]); setFxKey((n) => n + 1)
          fxTimer.current = window.setTimeout(() => setFx(null), list[0].kind.includes('mate') ? 4000 : 2200)
        }
      }
      return mv
    } catch { return null }
  }
  const load = (f?: string) => {
    f ? g.load(f) : g.reset()
    setFen(g.fen()); setFx(null); setMoveFxEvent(null); setCapFxEvent(null)
  }
  const sync = () => setFen(g.fen())

  return {
    g, fen, pieces, last, hist, checkSq, fx, fxKey, moveFxEvent, capFxEvent, play, load, sync, needsPromo,
    dests: (f: Square) => g.moves({ square: f, verbose: true }).map((m) => m.to as Square),
  }
}
