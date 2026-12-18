import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Square } from 'chess.js'
import { Piece, type PieceCode } from '../chess/pieces'
import type { MoveClass } from '../engine/stockfish'
import { BADGE } from './badges'
import type { Fx } from '../effects/tactics'
import { FxBanner } from '../effects/FxLayer'
import { getPaperFX, getVfxSource, syncPaperAllow, type PaperFxInstance, type PaperMovePayload } from '../effects/paperBridge'
import { attachStudioVfx, type StudioVfxInstance } from '../effects/studioVfx'
import { settings } from '../game/useBoardGame'
import { getEquippedCaptureFx, getEquippedFinisher, getEquippedMoveFx, type CaptureFxId, type FinisherId, type MoveFxId } from '../store/shop'

export type Arrow = { from: Square; to: Square; color: string }
type Placed = { sq: Square; code: PieceCode }

export interface BoardProps {
  pieces: Placed[]
  orientation: 'w' | 'b'
  movableColor: 'w' | 'b' | null          // whose pieces the user may touch
  sideToMove: 'w' | 'b'
  dests: (from: Square) => Square[]          // legal targets (only used on user's turn)
  onMove: (from: Square, to: Square) => boolean
  onPremove?: (from: Square, to: Square) => void
  premove?: [Square, Square] | null
  lastMove?: [Square, Square] | null
  checkSq?: Square | null
  badge?: { sq: Square; cls: MoveClass } | null
  fx?: (Fx & { prismatic?: boolean; winner?: 'w' | 'b'; kingCode?: PieceCode }) | null
  fxKey?: number
  finisher?: FinisherId
  moveFxEvent?: { from: Square; to: Square; key: number; useDefault?: boolean; prismatic?: boolean } | null
  capFxEvent?: { sq: Square; key: number; useDefault?: boolean; capturedCode?: PieceCode; prismatic?: boolean } | null
  moveFx?: MoveFxId
  captureFx?: CaptureFxId
  paperMoveEvent?: PaperMovePayload | null
  paperFxRef?: MutableRefObject<PaperFxInstance | null>
  studioFxRef?: MutableRefObject<StudioVfxInstance | null>
  prismatic?: boolean
  animMs?: number
  interactive?: boolean
  extraArrows?: Arrow[]
}

const FILES = 'abcdefgh'
const sqXY = (sq: Square, o: 'w' | 'b') => {
  const f = FILES.indexOf(sq[0]), r = +sq[1] - 1
  return o === 'w' ? { x: f, y: 7 - r } : { x: 7 - f, y: r }
}
const xySq = (x: number, y: number, o: 'w' | 'b'): Square | null => {
  if (x < 0 || y < 0 || x > 7 || y > 7) return null
  return (o === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1)) as Square
}

/* ---------- spring-driven piece ---------- */
type Kick = { dx: number; dy: number; vx: number; vy: number; n: number }
function SpringPiece({ code, x, y, size, kick, stiffness }: { code: PieceCode; x: number; y: number; size: number; kick?: Kick; stiffness: number }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!kick || !el.current) return
    let px = kick.dx, py = kick.dy, vx = kick.vx, vy = kick.vy, last = performance.now(), raf = 0
    const k = stiffness, c = 2 * Math.sqrt(k) * 0.62 // under-damped => a little overshoot "boing"
    const step = (t: number) => {
      const dt = Math.min(0.032, (t - last) / 1000); last = t
      vx += (-k * px - c * vx) * dt; vy += (-k * py - c * vy) * dt
      px += vx * dt; py += vy * dt
      const speed = Math.hypot(vx, vy)
      const squash = Math.min(0.12, speed / 9000)
      if (el.current) el.current.style.transform = `translate(${px}px,${py}px) scale(${1 + squash},${1 - squash})`
      if (Math.abs(px) + Math.abs(py) > 0.3 || speed > 5) raf = requestAnimationFrame(step)
      else if (el.current) el.current.style.transform = ''
    }
    el.current.style.transform = `translate(${px}px,${py}px)`
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [kick?.n])
  return (
    <div className="piece" style={{ left: x * size, top: y * size, width: size, height: size }}>
      <div ref={el} style={{ width: '100%', height: '100%', willChange: 'transform' }}><Piece code={code} /></div>
    </div>
  )
}

/* ---------- arrow geometry (knight moves are drawn as an L) ---------- */
function arrowPath(a: Arrow, o: 'w' | 'b', s: number) {
  const A = sqXY(a.from, o), B = sqXY(a.to, o)
  const c = (p: { x: number; y: number }) => ({ x: (p.x + 0.5) * s, y: (p.y + 0.5) * s })
  const p1 = c(A), p2 = c(B)
  const dx = B.x - A.x, dy = B.y - A.y
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1)
  const pts = knight
    ? (Math.abs(dy) === 2 ? [p1, { x: p1.x, y: p2.y }, p2] : [p1, { x: p2.x, y: p1.y }, p2])
    : [p1, p2]
  // shorten the start a bit, end before arrow-head
  const n = pts.length
  const back = (p: { x: number; y: number }, q: { x: number; y: number }, d: number) => {
    const L = Math.hypot(q.x - p.x, q.y - p.y) || 1
    return { x: q.x - ((q.x - p.x) / L) * d, y: q.y - ((q.y - p.y) / L) * d }
  }
  pts[0] = back(pts[1], pts[0], -s * 0.2)
  const end = pts[n - 1]
  pts[n - 1] = back(pts[n - 2], end, s * 0.28)
  return { d: 'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L'), head: end, prev: pts[n - 2] }
}

export function Board(p: BoardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const paperRef = useRef<PaperFxInstance | null>(null)
  const studioRef = useRef<StudioVfxInstance | null>(null)
  const [size, setSize] = useState(480)
  const s = size / 8
  const [sel, setSel] = useState<Square | null>(null)
  const [drag, setDrag] = useState<{ from: Square; x: number; y: number } | null>(null)
  const dragRef = useRef<{ from: Square; x: number; y: number } | null>(null)
  const vel = useRef({ x: 0, y: 0, t: 0, vx: 0, vy: 0 })
  const [kicks, setKicks] = useState<Record<string, Kick>>({})
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [marks, setMarks] = useState<Square[]>([])
  const [drawing, setDrawing] = useState<{ from: Square; to: Square; color: string } | null>(null)
  const drawingRef = useRef<{ from: Square; to: Square; color: string } | null>(null)
  const prevPieces = useRef<Placed[]>(p.pieces)
  const handled = useRef(false)

  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width > 0) setSize(e.contentRect.width) })
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])

  // Attach PaperFX & StudioVfx 2D Canvas Engines onto the outer overflow-visible board stage
  useEffect(() => {
    const fx = getPaperFX()
    const stage = stageRef.current
    if (!stage) return
    const studioInst = attachStudioVfx(stage, p.orientation === 'b')
    studioRef.current = studioInst
    if (p.studioFxRef) p.studioFxRef.current = studioInst

    let paperInst: PaperFxInstance | null = null
    if (fx) {
      syncPaperAllow()
      paperInst = fx.attach(stage, { flipped: p.orientation === 'b', sound: false })
      paperRef.current = paperInst
      if (p.paperFxRef) p.paperFxRef.current = paperInst
    }
    return () => {
      studioInst.destroy()
      studioRef.current = null
      if (p.studioFxRef) p.studioFxRef.current = null
      if (paperInst) {
        paperInst.destroy()
        paperRef.current = null
        if (p.paperFxRef) p.paperFxRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    paperRef.current?.setFlipped(p.orientation === 'b')
    studioRef.current?.setFlipped(p.orientation === 'b')
  }, [p.orientation])

  useEffect(() => {
    const ev = p.paperMoveEvent
    if (!ev || !paperRef.current) return
    if (!settings.get('effects', true) || settings.get<'full' | 'minimal' | 'off'>('fxMode', 'full') === 'off') return
    if (p.prismatic || ev.prismatic) return
    const fx = getPaperFX()
    if (!fx) return
    if (ev.loadoutOverride) {
      const prev = { ...fx.loadout }
      Object.assign(fx.loadout, ev.loadoutOverride)
      try { paperRef.current.move(ev) } finally { Object.assign(fx.loadout, prev) }
      return
    }
    const src = getVfxSource()
    const override: Record<string, string> = {}
    if (src.capture !== 'paper') override.capture = 'none'
    if (src.move !== 'paper') {
      override.trail = 'none'
      override.land = 'none'
    }
    if (src.mate !== 'paper') override.mate = 'none'
    const needsPaper =
      (ev.mate && src.mate === 'paper') ||
      (ev.captured && src.capture === 'paper') ||
      src.move === 'paper'
    if (!needsPaper) return
    const prev = { ...fx.loadout }
    Object.assign(fx.loadout, override)
    try { paperRef.current.move(ev) } finally { Object.assign(fx.loadout, prev) }
  }, [p.paperMoveEvent?.key])

  useEffect(() => {
    const ev = p.moveFxEvent
    if (!ev || !studioRef.current) return
    if (!settings.get('effects', true) || settings.get<'full' | 'minimal' | 'off'>('fxMode', 'full') === 'off') return
    const prismatic = Boolean(p.prismatic || ev.prismatic)
    const src = getVfxSource()
    if (!prismatic && src.move !== 'studio') return
    const moveFx = ev.useDefault ? 'ink_outline' : (p.moveFx ?? getEquippedMoveFx())
    studioRef.current.playMoveFx({ from: ev.from, to: ev.to, moveFx, prismatic })
  }, [p.moveFxEvent?.key])

  useEffect(() => {
    const ev = p.capFxEvent
    if (!ev || !studioRef.current) return
    if (!settings.get('effects', true) || settings.get<'full' | 'minimal' | 'off'>('fxMode', 'full') === 'off') return
    const prismatic = Boolean(p.prismatic || ev.prismatic)
    const src = getVfxSource()
    if (!prismatic && src.capture !== 'studio') return
    const captureFx = ev.useDefault ? 'cap_ink_blot' : (p.captureFx ?? getEquippedCaptureFx())
    studioRef.current.playCaptureFx({ sq: ev.sq, captureFx, capturedCode: ev.capturedCode, prismatic })
  }, [p.capFxEvent?.key])

  useEffect(() => {
    const fx = p.fx
    if (!fx || !studioRef.current) return
    if (!settings.get('effects', true) || settings.get<'full' | 'minimal' | 'off'>('fxMode', 'full') === 'off') return
    const prismatic = Boolean(p.prismatic || fx.prismatic)
    const isMate = fx.kind === 'mate' || fx.kind === 'smothered' || fx.kind === 'backrank' || fx.kind === 'scholars' || fx.kind === 'fools'
    if (isMate) {
      const src = getVfxSource()
      if (!prismatic && src.mate !== 'studio') return
      studioRef.current.playFinisherFx({
        finisher: p.finisher ?? getEquippedFinisher(),
        src: fx.src,
        targetKing: fx.targets[0] ?? fx.src,
        winner: fx.winner ?? 'w',
        kingCode: fx.kingCode,
        prismatic,
      })
    } else {
      studioRef.current.playTacticFx({ fx, prismatic })
    }
  }, [p.fxKey])

  // Clear drawn arrows/marks whenever the board pieces change (any move or new puzzle)
  useEffect(() => {
    setArrows([]); setMarks([]); setDrawing(null)
  }, [p.pieces])

  // Animate moves that did not originate from a drag (engine, opponent, click-move, premove)
  useEffect(() => {
    const before = prevPieces.current
    prevPieces.current = p.pieces
    if (handled.current) { handled.current = false; return }
    if (!p.lastMove) return
    const [from, to] = p.lastMove
    const moved = before.find((x) => x.sq === from)
    if (!moved) return
    const A = sqXY(from, p.orientation), B = sqXY(to, p.orientation)
    setKicks((k) => ({ ...k, [to]: { dx: (A.x - B.x) * s, dy: (A.y - B.y) * s, vx: 0, vy: 0, n: Math.random() } }))
    // castling: animate rook too
    if (moved.code[1] === 'k' && Math.abs(FILES.indexOf(from[0]) - FILES.indexOf(to[0])) === 2) {
      const r = to[1], ks = to[0] === 'g'
      const rf = ((ks ? 'h' : 'a') + r) as Square, rt = ((ks ? 'f' : 'd') + r) as Square
      const RA = sqXY(rf, p.orientation), RB = sqXY(rt, p.orientation)
      setKicks((k) => ({ ...k, [rt]: { dx: (RA.x - RB.x) * s, dy: (RA.y - RB.y) * s, vx: 0, vy: 0, n: Math.random() } }))
    }
  }, [p.pieces])

  const local = (e: React.PointerEvent | PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const sqAt = (x: number, y: number) => xySq(Math.floor(x / s), Math.floor(y / s), p.orientation)
  const pieceAt = (sq: Square | null) => p.pieces.find((x) => x.sq === sq)
  const myTurn = p.movableColor === p.sideToMove

  const tryMove = (from: Square, to: Square, drop?: { x: number; y: number }) => {
    if (from === to) return false
    if (!myTurn) { p.onPremove?.(from, to); return false }
    if (!p.dests(from).includes(to)) return false
    if (drop) {
      const B = sqXY(to, p.orientation)
      handled.current = true
      setKicks((k) => ({ ...k, [to]: { dx: drop.x - (B.x + 0.5) * s, dy: drop.y - (B.y + 0.5) * s, vx: vel.current.vx * 0.4, vy: vel.current.vy * 0.4, n: Math.random() } }))
    }
    return p.onMove(from, to)
  }

  const finishDragAt = (x: number, y: number) => {
    const curDraw = drawingRef.current
    if (curDraw) {
      drawingRef.current = null
      setDrawing(null)
      if (curDraw.from === curDraw.to) setMarks((m) => (m.includes(curDraw.from) ? m.filter((q) => q !== curDraw.from) : [...m, curDraw.from]))
      else setArrows((a) => (a.some((q) => q.from === curDraw.from && q.to === curDraw.to) ? a.filter((q) => !(q.from === curDraw.from && q.to === curDraw.to)) : [...a, { from: curDraw.from, to: curDraw.to, color: curDraw.color }]))
      return
    }
    const cur = dragRef.current
    if (!cur) return
    dragRef.current = null
    setDrag(null)
    const to = sqAt(x, y)
    const from = cur.from
    if (to && to !== from) {
      const ok = tryMove(from, to, { x, y })
      setSel(null)
      if (!ok) springBack(from, x, y)
    } else {
      springBack(from, Math.max(0, Math.min(size, x)), Math.max(0, Math.min(size, y)))
    }
  }

  useEffect(() => {
    if (!drag && !drawing) return
    const handleMove = (e: PointerEvent) => {
      if (!ref.current) return
      const r = ref.current.getBoundingClientRect()
      const x = e.clientX - r.left, y = e.clientY - r.top
      if (drawingRef.current) {
        const sq = xySq(Math.floor(x / s), Math.floor(y / s), p.orientation)
        if (sq && sq !== drawingRef.current.to) {
          const next = { ...drawingRef.current, to: sq }
          drawingRef.current = next
          setDrawing(next)
        }
        return
      }
      if (!dragRef.current) return
      const now = performance.now(), v = vel.current, dt = Math.max(1, now - v.t) / 1000
      vel.current = { x, y, t: now, vx: ((x - v.x) / dt) * 0.5 + v.vx * 0.5, vy: ((y - v.y) / dt) * 0.5 + v.vy * 0.5 }
      const next = { from: dragRef.current.from, x, y }
      dragRef.current = next
      setDrag(next)
    }
    const handleUp = (e: PointerEvent) => {
      if (!ref.current) return
      const r = ref.current.getBoundingClientRect()
      finishDragAt(e.clientX - r.left, e.clientY - r.top)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [!!drag, !!drawing, s, p.orientation, size])

  const onDown = (e: React.PointerEvent) => {
    if (p.interactive === false) return
    const { x, y } = local(e)
    const sq = sqAt(x, y)
    if (!sq) return
    if (e.button === 2) {
      const d = { from: sq, to: sq, color: e.shiftKey ? '#3f7d4e' : e.altKey ? '#2f5d9a' : e.ctrlKey ? '#c79a2b' : '#b8452f' }
      drawingRef.current = d
      setDrawing(d)
      ref.current?.setPointerCapture?.(e.pointerId)
      return
    }
    if (e.button !== 0) return
    setArrows([]); setMarks([])
    const pc = pieceAt(sq)
    if (sel && sel !== sq && !(pc && pc.code[0] === p.movableColor)) {
      tryMove(sel, sq); setSel(null); return
    }
    if (pc && pc.code[0] === p.movableColor) {
      setSel(sq)
      const d = { from: sq, x, y }
      dragRef.current = d
      setDrag(d)
      vel.current = { x, y, t: performance.now(), vx: 0, vy: 0 }
      ref.current?.setPointerCapture?.(e.pointerId)
    } else setSel(null)
  }
  const onMoveP = (e: React.PointerEvent) => {
    // Handled reliably by window pointermove when dragging/drawing; keep fast local update
    if (!dragRef.current && !drawingRef.current) return
    const { x, y } = local(e)
    if (drawingRef.current) {
      const sq = sqAt(x, y)
      if (sq && sq !== drawingRef.current.to) {
        const next = { ...drawingRef.current, to: sq }
        drawingRef.current = next
        setDrawing(next)
      }
      return
    }
    if (!dragRef.current) return
    const now = performance.now(), v = vel.current, dt = Math.max(1, now - v.t) / 1000
    vel.current = { x, y, t: now, vx: (x - v.x) / dt * 0.5 + v.vx * 0.5, vy: (y - v.y) / dt * 0.5 + v.vy * 0.5 }
    const next = { from: dragRef.current.from, x, y }
    dragRef.current = next
    setDrag(next)
  }
  const onUp = (e: React.PointerEvent) => {
    const { x, y } = local(e)
    finishDragAt(x, y)
  }
  const springBack = (from: Square, x: number, y: number) => {
    const A = sqXY(from, p.orientation)
    setKicks((k) => ({ ...k, [from]: { dx: x - (A.x + 0.5) * s, dy: y - (A.y + 0.5) * s, vx: 0, vy: 0, n: Math.random() } }))
  }

  const dests = sel && myTurn ? p.dests(sel) : []
  const hl = (sq: Square | null | undefined, cls: string) => {
    if (!sq) return null
    const { x, y } = sqXY(sq, p.orientation)
    return <div key={cls + sq} className={cls} style={{ left: x * s, top: y * s, width: s, height: s }} />
  }
  const badgeInfo = p.badge ? BADGE[p.badge.cls] : null
  const [shaking, setShaking] = useState(false)

  useEffect(() => {
    if (!settings.get('boardShake', true)) return
    const heavy = p.fx && ['mate', 'smothered', 'fools', 'scholars', 'backrank', 'doublecheck', 'royalfork', 'queenfall'].includes(p.fx.kind)
    if (!heavy && !p.capFxEvent) return
    setShaking(false)
    const raf = requestAnimationFrame(() => setShaking(true))
    const tm = setTimeout(() => setShaking(false), 320)
    return () => { cancelAnimationFrame(raf); clearTimeout(tm) }
  }, [p.fxKey, p.capFxEvent?.key])

  const showCoords = settings.get('coords', true)
  const highlightLast = settings.get('highlightLast', true)

  return (
    <div className={`board-wrap ${shaking ? 'shake' : ''} ${p.prismatic ? 'prismatic' : ''}`}>
      <div ref={stageRef} className="board-stage">
      <div ref={ref} className="board" onPointerDown={onDown} onPointerMove={onMoveP} onPointerUp={onUp} onDragStart={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
        {/* squares */}
        {Array.from({ length: 64 }, (_, i) => {
          const x = i % 8, y = Math.floor(i / 8)
          return <div key={i} className={`sq ${(x + y) % 2 ? 'dark' : 'light'}`} style={{ left: x * s, top: y * s, width: s, height: s }} />
        })}
        {/* coordinates */}
        {showCoords && Array.from({ length: 8 }, (_, i) => (
          <span key={'f' + i} className="coord file" style={{ left: i * s + s - 12, top: size - 16 }}>{p.orientation === 'w' ? FILES[i] : FILES[7 - i]}</span>
        ))}
        {showCoords && Array.from({ length: 8 }, (_, i) => (
          <span key={'r' + i} className="coord rank" style={{ left: 3, top: i * s + 2 }}>{p.orientation === 'w' ? 8 - i : i + 1}</span>
        ))}
        {highlightLast && p.lastMove && hl(p.lastMove[0], 'hl last')}
        {highlightLast && p.lastMove && hl(p.lastMove[1], 'hl last')}
        {p.badge && badgeInfo && (() => { const { x, y } = sqXY(p.badge.sq, p.orientation); return <div className="hl classed" style={{ left: x * s, top: y * s, width: s, height: s, background: badgeInfo.tint }} /> })()}
        {p.premove && hl(p.premove[0], 'hl pre')}
        {p.premove && hl(p.premove[1], 'hl pre')}
        {hl(sel, 'hl sel')}
        {hl(p.checkSq, 'hl check')}
        {marks.map((m) => hl(m, 'hl mark'))}
        {dests.map((d) => {
          const { x, y } = sqXY(d, p.orientation)
          return <div key={'d' + d} className={pieceAt(d) ? 'dest cap' : 'dest'} style={{ left: x * s, top: y * s, width: s, height: s }} />
        })}
        {/* pieces */}
        {p.pieces.map((pc) => {
          const { x, y } = sqXY(pc.sq, p.orientation)
          if (drag && drag.from === pc.sq) return null
          return <SpringPiece key={pc.sq + pc.code} code={pc.code} x={x} y={y} size={s} kick={kicks[pc.sq]} stiffness={p.animMs ? Math.max(120, 260000 / (p.animMs * p.animMs) * 4) : 380} />
        })}
        {/* StudioVfx tactic banner */}
        {p.fx && <FxBanner key={'b' + p.fxKey} fx={p.fx} />}
        {/* arrows */}
        <svg className="arrows" width={size} height={size}>
          {[...(p.extraArrows ?? []), ...arrows, ...(drawing && drawing.from !== drawing.to ? [drawing] : [])].map((a, i) => {
            const { d, head, prev } = arrowPath(a, p.orientation, s)
            const ang = Math.atan2(head.y - prev.y, head.x - prev.x) * 180 / Math.PI
            return (
              <g key={i} opacity=".82" filter="url(#ink)">
                <path d={d} stroke={a.color} strokeWidth={s * 0.16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <polygon points={`0,${-s * 0.24} ${s * 0.36},0 0,${s * 0.24}`} fill={a.color} transform={`translate(${head.x - Math.cos(ang * Math.PI / 180) * s * 0.3} ${head.y - Math.sin(ang * Math.PI / 180) * s * 0.3}) rotate(${ang})`} />
              </g>
            )
          })}
        </svg>
        {/* badge */}
        {p.badge && badgeInfo && (() => {
          const { x, y } = sqXY(p.badge.sq, p.orientation)
          return <div key={p.badge.sq + p.badge.cls} className="badge" title={badgeInfo.label} style={{ left: (x + 1) * s - s * 0.38, top: y * s - s * 0.12, width: s * 0.5, height: s * 0.5, background: badgeInfo.color }}>{badgeInfo.glyph}</div>
        })()}
        {/* dragged piece */}
        {drag && (() => { const pc = pieceAt(drag.from); return pc ? <div className="piece dragging" style={{ left: drag.x - s * 0.55, top: drag.y - s * 0.65, width: s * 1.1, height: s * 1.1 }}><Piece code={pc.code} /></div> : null })()}
      </div>
      </div>
    </div>
  )
}

