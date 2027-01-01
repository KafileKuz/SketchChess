import { LastStroke } from '../effects/LastStroke'
import { memo, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Square } from 'chess.js'
import { Piece, type PieceCode } from '../chess/pieces'
import type { MoveClass } from '../engine/stockfish'
import { BADGE } from './badges'
import type { Fx } from '../effects/tactics'
import { FxBanner } from '../effects/FxLayer'
import { getPaperFX, getVfxSource, syncPaperAllow, type PaperFxInstance, type PaperMovePayload } from '../effects/paperBridge'
import { attachStudioVfx, type StudioVfxInstance } from '../effects/studioVfx'
import { getFxMode, settings } from '../game/useBoardGame'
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
  onCancelPremove?:()=>void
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

/* ---------- memoized static grid + coordinates ---------- */
const BoardGrid = memo(function BoardGrid({ size, orientation, showCoords }: { size: number; orientation: 'w' | 'b'; showCoords: boolean }) {
  const s = size / 8
  return (
    <>
      {Array.from({ length: 64 }, (_, i) => {
        const x = i % 8, y = Math.floor(i / 8)
        return <div key={i} className={`sq ${(x + y) % 2 ? 'dark' : 'light'}`} style={{ left: x * s, top: y * s, width: s, height: s }} />
      })}
      {showCoords && Array.from({ length: 8 }, (_, i) => (
        <span key={'f' + i} className="coord file" style={{ left: i * s + s - 12, top: size - 16 }}>{orientation === 'w' ? FILES[i] : FILES[7 - i]}</span>
      ))}
      {showCoords && Array.from({ length: 8 }, (_, i) => (
        <span key={'r' + i} className="coord rank" style={{ left: 3, top: i * s + 2 }}>{orientation === 'w' ? 8 - i : i + 1}</span>
      ))}
    </>
  )
})

/* ---------- spring-driven piece ---------- */
type Kick = { dx: number; dy: number; vx: number; vy: number; n: number }
const SpringPiece=memo(function SpringPiece({ code, x, y, size, kick, duration }: { code: PieceCode; x: number; y: number; size: number; kick?: Kick; duration?: number }) {
  const el=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(!kick||!el.current||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const kind=settings.get<string>('travel','spring')
    if(kind==='instant')return
    const at=(k:number)=>'translate3d('+kick.dx*k+'px,'+kick.dy*k+'px,0)'
    const over=Math.min(.055,size*.085/Math.max(1,Math.hypot(kick.dx,kick.dy)))
    const flight=el.current.animate(kind==='spring'?[
      {transform:at(1),offset:0,easing:'cubic-bezier(.26,.58,.26,1)'},
      {transform:at(-over)+' scale(1.045,.965)',offset:.64,easing:'ease-in-out'},
      {transform:at(over*.24)+' scale(.993,1.012)',offset:.85},
      {transform:'none'}
    ]:[{transform:at(1),easing:'cubic-bezier(.23,.55,.34,1)'},{transform:'none'}],{duration:duration??settings.get('anim',220)})
    flight.id='piece-'+kind
    return ()=>flight.cancel()
  },[kick])
  return <div className="piece" style={{left:x*size,top:y*size,width:size,height:size}}>
    <div ref={el} style={{width:'100%',height:'100%'}}><Piece code={code}/></div>
  </div>
})

function plausible(code:string,from:Square,to:Square){
 const x=Math.abs(from.charCodeAt(0)-to.charCodeAt(0)),dy=+to[1]-+from[1],y=Math.abs(dy)
 switch(code[1]){
 case 'p':return dy*(code[0]==='w'?1:-1)>0&&((y===1&&x<=1)||(y===2&&!x&&from[1]===(code[0]==='w'?'2':'7')))
 case 'n':return x*y===2
 case 'b':return x===y
 case 'r':return !x||!y
 case 'q':return !x||!y||x===y
 case 'k':return Math.max(x,y)===1||(!y&&x===2&&from===(code[0]==='w'?'e1':'e8'))
 default:return false
 }
}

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
  const [dragFrom, setDragFrom] = useState<Square | null>(null)
  const dragRef = useRef<{ from: Square; x: number; y: number } | null>(null)
  const draggingElRef = useRef<HTMLDivElement>(null)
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
    if(!settings.get('extras',false)||matchMedia('(prefers-reduced-motion: reduce)').matches)return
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
  }, [settings.get("extras",false)])

  useEffect(() => {
    paperRef.current?.setFlipped(p.orientation === 'b')
    studioRef.current?.setFlipped(p.orientation === 'b')
  }, [p.orientation])

  useEffect(() => {
    const ev = p.paperMoveEvent
    if (!ev || !paperRef.current) return
    if (!settings.get('effects', true) || ['minimal','off'].includes(getFxMode()) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (getFxMode() === 'cinema' && (p.prismatic || ev.prismatic)) return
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
    if (src.mate !== 'paper') {
      override.mate = 'none'
      override.finisher = 'off'
    }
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
    if (!settings.get('effects', true) || ['minimal','off'].includes(getFxMode()) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const prismatic = getFxMode() === 'cinema' && Boolean(p.prismatic || ev.prismatic)
    const src = getVfxSource()
    if (!prismatic && src.move !== 'studio') return
    const moveFx = ev.useDefault ? 'ink_outline' : (p.moveFx ?? getEquippedMoveFx())
    studioRef.current.playMoveFx({ from: ev.from, to: ev.to, moveFx, prismatic })
  }, [p.moveFxEvent?.key])

  useEffect(() => {
    const ev = p.capFxEvent
    if (!ev || !studioRef.current) return
    if (!settings.get('effects', true) || ['minimal','off'].includes(getFxMode()) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const prismatic = getFxMode() === 'cinema' && Boolean(p.prismatic || ev.prismatic)
    const src = getVfxSource()
    if (!prismatic && src.capture !== 'studio') return
    const captureFx = ev.useDefault ? 'cap_ink_blot' : (p.captureFx ?? getEquippedCaptureFx())
    studioRef.current.playCaptureFx({ sq: ev.sq, captureFx, capturedCode: ev.capturedCode, prismatic })
  }, [p.capFxEvent?.key])

  useEffect(() => {
    const fx = p.fx
    if (!fx || !studioRef.current) return
    if (!settings.get('effects', true) || ['minimal','off'].includes(getFxMode()) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const prismatic = getFxMode() === 'cinema' && Boolean(p.prismatic || fx.prismatic)
    const isMate = fx.kind === 'mate' || fx.kind === 'smothered' || fx.kind === 'backrank' || fx.kind === 'scholars' || fx.kind === 'fools'
    if (isMate) {
      if (fx.strike && getFxMode() !== 'cinema') return
      const src = getVfxSource()
      if (!prismatic && src.mate !== 'studio') return
      studioRef.current.playFinisherFx({
        finisher: p.finisher ?? getEquippedFinisher(),
        src: fx.strike?.square ?? fx.src,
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
  useLayoutEffect(() => {
    const before = prevPieces.current
    prevPieces.current = p.pieces
    if (handled.current) { handled.current = false; return }
    if (!p.lastMove) {setKicks({}); return}
    const [from, to] = p.lastMove
    const moved = before.find((x) => x.sq === from)
    if (!moved) return
    const A = sqXY(from, p.orientation), B = sqXY(to, p.orientation)
    setKicks(({ [to]: { dx: (A.x - B.x) * s, dy: (A.y - B.y) * s, vx: 0, vy: 0, n: Math.random() } }))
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
    if(!myTurn){
      if(p.onPremove&&plausible(pieceAt(from)?.code||'',from,to)){p.onPremove(from,to);return true}
      return false
    }
    if (!p.dests(from).includes(to)) return false
    if (drop) {
      const B = sqXY(to, p.orientation)
      handled.current = true
      setKicks(({ [to]: { dx: drop.x - (B.x + 0.5) * s, dy: drop.y - (B.y + 0.5) * s, vx: vel.current.vx * 0.4, vy: vel.current.vy * 0.4, n: Math.random() } }))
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
    setDragFrom(null)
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

  const frame=useRef(0)
  const cancel=()=>{setSel(null);setDragFrom(null);dragRef.current=null;drawingRef.current=null;setDrawing(null)}
  useEffect(()=>()=>cancelAnimationFrame(frame.current),[])
  useEffect(()=>{
    if(!p.premove)return
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){cancel();p.onCancelPremove?.()}}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[p.premove,p.onCancelPremove])
  const onDown = (e: React.PointerEvent) => {
    if(p.interactive===false||!e.isPrimary)return
    if(p.premove){p.onCancelPremove?.();if(e.button===2){cancel();return}}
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
      setDragFrom(sq)
      vel.current = { x, y, t: performance.now(), vx: 0, vy: 0 }
      ref.current?.setPointerCapture?.(e.pointerId)
    } else setSel(null)
  }
  const onMoveP = (e: React.PointerEvent) => {
    if(!e.isPrimary)return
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
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        const cur = dragRef.current
        const el = draggingElRef.current
        if (cur && el) {
          el.style.transform = `translate3d(${cur.x - s * 0.55}px, ${cur.y - s * 0.65}px, 0)`
        }
      })
    }
  }
  const onUp = (e: React.PointerEvent) => {
    const { x, y } = local(e)
    if(e.isPrimary)finishDragAt(x, y)
  }
  const springBack = (from: Square, x: number, y: number) => {
    const A = sqXY(from, p.orientation)
    setKicks(({ [from]: { dx: x - (A.x + 0.5) * s, dy: y - (A.y + 0.5) * s, vx: 0, vy: 0, n: Math.random() } }))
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
    if (getFxMode() !== 'cinema' || matchMedia('(prefers-reduced-motion: reduce)').matches || !settings.get('boardShake', false)) return
    const heavy = p.fx && ['mate', 'smothered', 'fools', 'scholars', 'backrank'].includes(p.fx.kind)
    if (!heavy) return
    setShaking(false)
    const raf = requestAnimationFrame(() => setShaking(true))
    const tm = setTimeout(() => setShaking(false), 300)
    return () => { cancelAnimationFrame(raf); clearTimeout(tm) }
  }, [p.fxKey])

  const showCoords = settings.get('coords', true)
  const highlightLast = settings.get('highlightLast', true)

  return (
    <div className={`board-wrap ${shaking ? 'shake' : ''} ${p.prismatic ? 'prismatic' : ''}`}>
      <div ref={stageRef} className="board-stage">
      <div ref={ref} className="board" onPointerDown={onDown} onPointerMove={onMoveP} onPointerCancel={cancel} onPointerUp={onUp} onDragStart={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
        {/* memoized squares & coordinates */}
        <BoardGrid size={size} orientation={p.orientation} showCoords={showCoords} />
        {highlightLast && p.lastMove && hl(p.lastMove[0], 'hl last')}
        {highlightLast && p.lastMove && hl(p.lastMove[1], 'hl last')}
        {p.badge && badgeInfo && (() => { const { x, y } = sqXY(p.badge.sq, p.orientation); return <div className="hl classed" style={{ left: x * s, top: y * s, width: s, height: s, background: badgeInfo.color+"77",boxShadow:"inset 0 0 0 3px "+badgeInfo.color }} /> })()}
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
          if (dragFrom && dragFrom === pc.sq) return null
          return <SpringPiece key={pc.sq + pc.code} code={pc.code} x={x} y={y} size={s} kick={kicks[pc.sq]} duration={p.animMs} />
        })}
        {/* arrows */}
        <svg className="arrows" width={size} height={size}>
          {[...(p.extraArrows ?? []), ...arrows, ...(drawing && drawing.from !== drawing.to ? [drawing] : [])].map((a, i) => {
            const { d, head, prev } = arrowPath(a, p.orientation, s)
            const ang = Math.atan2(head.y - prev.y, head.x - prev.x) * 180 / Math.PI
            return (
              <g key={i} opacity=".82">
                <path d={d} stroke={a.color} strokeWidth={s * 0.16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <polygon points={`0,${-s * 0.24} ${s * 0.36},0 0,${s * 0.24}`} fill={a.color} transform={`translate(${head.x - Math.cos(ang * Math.PI / 180) * s * 0.3} ${head.y - Math.sin(ang * Math.PI / 180) * s * 0.3}) rotate(${ang})`} />
              </g>
            )
          })}
        </svg>
        {p.fx?.strike && (getFxMode() !== 'cinema' || matchMedia('(prefers-reduced-motion: reduce)').matches) && <LastStroke key={p.fxKey} strike={p.fx.strike} flip={p.orientation==='b'} foil={!!p.fx.prismatic} seal={p.fx.piece==='k'} still={getFxMode()==='minimal'}/>}
        {p.moveFxEvent?.prismatic && getFxMode()==='crisp' && !p.fx?.strike && (() => {
          const { x, y }=sqXY(p.moveFxEvent.to,p.orientation)
          return <svg key={p.moveFxEvent.key} className="ink-corners" style={{left:x*s,top:y*s,width:s,height:s}} viewBox="0 0 100 100" aria-hidden="true">
            <path d="M6 29V6H29 M71 94H94V71" stroke="#28466b" strokeWidth="5" fill="none"/>
            <path d="M6 29V6H29 M71 94H94V71" stroke="#f9d681" strokeWidth="2" fill="none"/>
          </svg>
        })()}
        {p.moveFxEvent && !p.moveFxEvent.prismatic && !p.fx?.strike && (()=>{
          const {x,y}=sqXY(p.moveFxEvent.to,p.orientation)
          return <svg className="ink-impact" key={'seal'+p.moveFxEvent.key} aria-hidden="true" viewBox="0 0 100 100" style={{left:x*s,top:y*s,width:s,height:s}}>
            <path d="M18 30L9 24M28 20L24 10M76 80L79 89M84 70L95 76M20 78Q43 91 70 82"/>
            <circle cx="13" cy="15" r="3"/><circle cx="87" cy="85" r="2"/>
          </svg>
        })()}
        {/* badge */}
        {p.badge && badgeInfo && (() => {
          const { x, y } = sqXY(p.badge.sq, p.orientation)
          return <div key={p.badge.sq + p.badge.cls} className="badge" title={badgeInfo.label} style={{ left: (x + 1) * s - s * 0.39, top: y * s, width: s * 0.39, height: s * 0.39,fontSize:s*.22, background: badgeInfo.color }}>{badgeInfo.glyph}</div>
        })()}
        {/* dragged piece (zero-rerender transform via ref) */}
        {dragFrom && (() => {
          const pc = pieceAt(dragFrom)
          const x = dragRef.current?.x ?? 0
          const y = dragRef.current?.y ?? 0
          return pc ? (
            <div
              ref={draggingElRef}
              className="piece dragging"
              style={{
                left: 0,
                top: 0,
                width: s * 1.1,
                height: s * 1.1,
                transform: `translate3d(${x - s * 0.55}px, ${y - s * 0.65}px, 0)`,
                willChange: 'transform',
              }}
            >
              <Piece code={pc.code} />
            </div>
          ) : null
        })()}
      </div>
      {/* Non-occluding top-edge tactic banner outside overflow:hidden */}
      {p.fx && !p.fx.strike && <FxBanner key={'b' + p.fxKey} fx={p.fx} />}
      </div>
    </div>
  )
}

