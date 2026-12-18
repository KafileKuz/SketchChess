import type { Square } from 'chess.js'
import type { PieceCode } from '../chess/pieces'
import { getKingCode, getPieceSprite } from '../chess/pieceSprites'
import type { CaptureFxId, FinisherId, MoveFxId } from '../store/shop'
import type { Fx } from './tactics'

export interface StudioVfxInstance {
  setFlipped: (v: boolean) => void
  playMoveFx: (opts: { from: Square; to: Square; moveFx: MoveFxId; prismatic?: boolean }) => void
  playCaptureFx: (opts: { sq: Square; captureFx: CaptureFxId; capturedCode?: PieceCode; prismatic?: boolean }) => void
  playFinisherFx: (opts: { finisher: FinisherId; src?: Square; targetKing: Square; winner: 'w' | 'b'; kingCode?: PieceCode; prismatic?: boolean }) => void
  playTacticFx: (opts: { fx: Fx; prismatic?: boolean }) => void
  clear: () => void
  destroy: () => void
}

type Pt = { x: number; y: number }
type ParticleKind = 'scrap' | 'ember' | 'ink' | 'shard' | 'prism' | 'dust'

interface Particle {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  tilt: number
  vt: number
  size: number
  age: number
  life: number
  color: string
  color2?: string
  gravity: number
  drag: number
  hue?: number
}

interface EffectAnim {
  dur: number
  t0: number
  draw: (c: CanvasRenderingContext2D, t: number, dt: number) => void
}

const TAU = Math.PI * 2
const FILES = 'abcdefgh'

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeBack = (t: number) => {
  const c = 1.70158
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}
const fade = (t: number, at = 0.72) => (t < at ? 1 : clamp(1 - (t - at) / (1 - at)))
const hash = (seed: number, i: number) => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

function drawTornHalf(
  c: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  cx: number,
  cy: number,
  size: number,
  angle: number,
  side: -1 | 1,
  dx: number,
  dy: number,
  rot: number,
  alpha: number,
  tearSeed: number,
  prismatic = false
) {
  c.save()
  c.globalAlpha = alpha
  c.translate(cx + dx, cy + dy)
  c.rotate(rot)

  const h = size * 0.56
  const nx = Math.cos(angle), ny = Math.sin(angle)
  const px = -ny, py = nx

  // Build jagged tear seam across [-h, h] along tangent, closing around side (-1 or +1)
  const pts: Pt[] = []
  const steps = 10
  for (let i = 0; i <= steps; i++) {
    const f = -1 + (2 * i) / steps
    const jag = hash(tearSeed, i) * size * 0.085
    pts.push({ x: nx * f * h + px * jag, y: ny * f * h + py * jag })
  }

  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  // Close polygon on requested half
  c.lineTo(pts[pts.length - 1].x + px * side * h * 1.4, pts[pts.length - 1].y + py * side * h * 1.4)
  c.lineTo(pts[0].x + px * side * h * 1.4, pts[0].y + py * side * h * 1.4)
  c.closePath()

  // Drop shadow for torn half separation depth
  c.save()
  c.shadowColor = 'rgba(42,36,32,0.35)'
  c.shadowBlur = 8
  c.shadowOffsetX = side * 3
  c.shadowOffsetY = 4
  c.fillStyle = prismatic ? 'rgba(255,250,240,0.9)' : '#f8f1e1'
  c.fill()
  c.restore()

  c.save()
  c.clip()
  c.drawImage(sprite, -size * 0.5, -size * 0.5, size, size)
  c.restore()

  // White fibrous torn paper edge along the seam
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  c.strokeStyle = '#fffdf8'
  c.lineWidth = 3.2
  c.lineJoin = 'round'
  c.stroke()
  c.strokeStyle = prismatic ? '#4cc9f0' : '#2a2420'
  c.lineWidth = 1.2
  c.stroke()
  c.restore()
}

function makeBoltPoints(x1: number, y1: number, x2: number, y2: number, displace: number, seed: number): Pt[] {
  let pts: Pt[] = [{ x: x1, y: y1 }, { x: x2, y: y2 }]
  let disp = displace
  for (let iter = 0; iter < 4; iter++) {
    const next: Pt[] = []
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
      const dx = b.x - a.x, dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      const offset = hash(seed + iter * 17, i) * disp
      next.push(a, { x: mx - (dy / len) * offset, y: my + (dx / len) * offset })
    }
    next.push(pts[pts.length - 1])
    pts = next
    disp *= 0.52
  }
  return pts
}

function drawBolt(c: CanvasRenderingContext2D, pts: Pt[], color: string, width: number, alpha: number, prog = 1) {
  const count = Math.max(2, Math.floor(pts.length * clamp(prog)))
  c.save()
  c.globalAlpha = alpha
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.globalCompositeOperation = 'lighter'
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < count; i++) c.lineTo(pts[i].x, pts[i].y)
  c.strokeStyle = color
  c.lineWidth = width * 2.4
  c.stroke()
  c.globalCompositeOperation = 'source-over'
  c.strokeStyle = '#fff9d6'
  c.lineWidth = width * 0.85
  c.stroke()
  c.restore()
}

function drawTaperedCurve(
  c: CanvasRenderingContext2D,
  ax: number, ay: number, bx: number, by: number,
  bend: number, maxWidth: number, color: string, alpha: number, prog = 1
) {
  const steps = 22
  const len = Math.hypot(bx - ax, by - ay) || 1
  const nx = -(by - ay) / len, ny = (bx - ax) / len
  const maxStep = Math.max(2, Math.floor(steps * clamp(prog)))
  c.save()
  c.globalAlpha = alpha
  c.strokeStyle = color
  c.lineCap = 'round'
  for (let i = 0; i < maxStep; i++) {
    const f0 = i / steps, f1 = (i + 1) / steps
    const p0x = lerp(ax, bx, f0) + nx * Math.sin(Math.PI * f0) * bend
    const p0y = lerp(ay, by, f0) + ny * Math.sin(Math.PI * f0) * bend
    const p1x = lerp(ax, bx, f1) + nx * Math.sin(Math.PI * f1) * bend
    const p1y = lerp(ay, by, f1) + ny * Math.sin(Math.PI * f1) * bend
    c.beginPath()
    c.moveTo(p0x, p0y)
    c.lineTo(p1x, p1y)
    c.lineWidth = Math.max(1.2, Math.sin(Math.PI * ((f0 + f1) * 0.5)) * maxWidth)
    c.stroke()
  }
  c.restore()
}

function drawHandStar(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number, rot = 0) {
  c.save()
  c.globalAlpha = alpha
  c.translate(x, y)
  c.rotate(rot)
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.28
    const a = (i * Math.PI) / 4
    if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
    else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
  }
  c.closePath()
  c.fillStyle = color
  c.fill()
  c.restore()
}

export function attachStudioVfx(stageEl: HTMLElement, initialFlipped = false): StudioVfxInstance {
  const cv = document.createElement('canvas')
  cv.className = 'studiovfx-canvas'
  cv.style.cssText = 'position:absolute;pointer-events:none;z-index:62;'
  if (getComputedStyle(stageEl).position === 'static') stageEl.style.position = 'relative'
  stageEl.appendChild(cv)

  const ctx = cv.getContext('2d')!
  let flipped = initialFlipped
  let S = 56
  let pad = 84
  let dpr = 1
  let raf = 0
  let lastFrame = 0
  let anims: EffectAnim[] = []
  let particles: Particle[] = []

  const layout = () => {
    const w = stageEl.clientWidth || 448
    const h = stageEl.clientHeight || w
    dpr = Math.min(2, window.devicePixelRatio || 1)
    S = Math.min(w, h) / 8
    pad = Math.max(72, Math.round(S * 1.5))
    const cw = w + pad * 2
    const ch = h + pad * 2
    cv.style.left = -pad + 'px'
    cv.style.top = -pad + 'px'
    cv.style.width = cw + 'px'
    cv.style.height = ch + 'px'
    cv.width = Math.round(cw * dpr)
    cv.height = Math.round(ch * dpr)
  }

  layout()
  const ro = new ResizeObserver(layout)
  ro.observe(stageEl)

  const sqXY = (sq: Square): Pt => {
    const f = FILES.indexOf(sq[0])
    const r = +sq[1] - 1
    const gx = flipped ? 7 - f : f
    const gy = flipped ? r : 7 - r
    return { x: (gx + 0.5) * S, y: (gy + 0.5) * S }
  }

  const spawn = (p: Omit<Particle, 'age'>) => {
    if (particles.length > 320) particles.shift()
    particles.push({ ...p, age: 0 })
  }

  const spawnBurst = (
    cx: number, cy: number, count: number,
    kind: ParticleKind, opts?: { speed?: number; size?: number; color?: string; colors?: string[]; gravity?: number; life?: number }
  ) => {
    const spd = (opts?.speed ?? S * 3.4)
    const sz = opts?.size ?? S * 0.1
    const palette = opts?.colors ?? (opts?.color ? [opts.color] : ['#fbf6ea', '#efe5cf', '#b8452f'])
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * TAU + (Math.random() - 0.5) * 0.7
      const v = spd * (0.35 + Math.random() * 0.85)
      spawn({
        kind,
        x: cx + (Math.random() - 0.5) * S * 0.25,
        y: cy + (Math.random() - 0.5) * S * 0.25,
        vx: Math.cos(ang) * v,
        vy: Math.sin(ang) * v - (kind === 'ember' ? S * 0.9 : S * 0.4),
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 14,
        tilt: Math.random() * TAU,
        vt: (Math.random() - 0.5) * 10,
        size: sz * (0.65 + Math.random() * 0.8),
        life: (opts?.life ?? 0.68) * (0.75 + Math.random() * 0.5),
        color: palette[i % palette.length],
        color2: '#d9c9a6',
        gravity: opts?.gravity ?? (kind === 'ember' ? -S * 1.4 : kind === 'scrap' ? S * 3.8 : S * 2.2),
        drag: kind === 'scrap' ? 0.94 : 0.96,
        hue: (i * (360 / Math.max(1, count))) % 360,
      })
    }
  }

  const drawParticle = (c: CanvasRenderingContext2D, p: Particle) => {
    const k = clamp(p.age / p.life)
    const a = k < 0.1 ? k * 10 : fade(k, 0.55)
    c.save()
    c.globalAlpha = a
    c.translate(p.x, p.y)

    if (p.kind === 'prism') {
      c.globalCompositeOperation = 'lighter'
      c.rotate(p.rot)
      const h = ((p.hue ?? 0) + p.age * 280) % 360
      const sz = p.size * (1 - k * 0.35)
      c.beginPath()
      c.moveTo(0, -sz)
      c.lineTo(sz * 0.7, 0)
      c.lineTo(0, sz)
      c.lineTo(-sz * 0.7, 0)
      c.closePath()
      c.fillStyle = `hsl(${h}, 95%, 64%)`
      c.fill()
      c.strokeStyle = '#ffffff'
      c.lineWidth = 1
      c.stroke()
    } else if (p.kind === 'ember') {
      c.globalCompositeOperation = 'lighter'
      const r = p.size * (1 - k * 0.65)
      c.fillStyle = p.color
      c.beginPath()
      c.arc(0, 0, Math.max(1, r), 0, TAU)
      c.fill()
      c.fillStyle = '#fff9d6'
      c.beginPath()
      c.arc(0, 0, Math.max(0.5, r * 0.45), 0, TAU)
      c.fill()
    } else if (p.kind === 'scrap') {
      c.rotate(p.rot)
      const sy = Math.cos(p.tilt)
      c.scale(1, Math.abs(sy) < 0.2 ? 0.2 : sy)
      c.beginPath()
      c.moveTo(-p.size, -p.size * 0.6)
      c.lineTo(p.size * 0.9, -p.size * 0.4)
      c.lineTo(p.size * 0.6, p.size * 0.8)
      c.lineTo(-p.size * 0.8, p.size * 0.5)
      c.closePath()
      c.fillStyle = sy >= 0 ? p.color : (p.color2 ?? '#d9c9a6')
      c.fill()
      c.strokeStyle = '#2a2420'
      c.lineWidth = 1
      c.stroke()
    } else if (p.kind === 'shard') {
      c.rotate(p.rot)
      c.beginPath()
      c.moveTo(0, -p.size)
      c.lineTo(p.size * 0.85, p.size * 0.7)
      c.lineTo(-p.size * 0.75, p.size * 0.6)
      c.closePath()
      c.fillStyle = p.color
      c.fill()
      c.strokeStyle = '#2a2420'
      c.lineWidth = 1.1
      c.stroke()
    } else if (p.kind === 'ink') {
      const ang = Math.atan2(p.vy, p.vx)
      c.rotate(ang)
      const stretch = Math.min(2.4, 1 + Math.hypot(p.vx, p.vy) / (S * 4))
      c.scale(stretch, 1 / Math.sqrt(stretch))
      c.fillStyle = p.color
      c.beginPath()
      c.arc(0, 0, Math.max(1.2, p.size * (1 - k * 0.4)), 0, TAU)
      c.fill()
    } else {
      c.fillStyle = p.color
      c.beginPath()
      c.arc(0, 0, Math.max(1, p.size * (1 - k * 0.3)), 0, TAU)
      c.fill()
    }
    c.restore()
  }

  const startLoop = () => {
    if (raf) return
    lastFrame = performance.now()
    raf = requestAnimationFrame(tick)
  }

  const tick = (now: number) => {
    raf = 0
    const dt = Math.min(0.035, Math.max(0.001, (now - lastFrame) / 1000))
    lastFrame = now

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)

    // Render active animations
    const aliveAnims: EffectAnim[] = []
    for (const a of anims) {
      const t = (now - a.t0) / a.dur
      if (t < 0) { aliveAnims.push(a); continue }
      if (t >= 1) continue
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr)
      try { a.draw(ctx, t, dt) } catch { /* safe guard */ }
      ctx.restore()
      aliveAnims.push(a)
    }
    anims = aliveAnims

    // Update & render particles
    const alivePts: Particle[] = []
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr)
    for (const p of particles) {
      p.age += dt
      if (p.age >= p.life) continue
      const dragFactor = Math.pow(p.drag, dt * 60)
      p.vx *= dragFactor
      p.vy = p.vy * dragFactor + p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rot += p.vr * dt
      p.tilt += p.vt * dt
      drawParticle(ctx, p)
      alivePts.push(p)
    }
    ctx.restore()
    particles = alivePts

    if (anims.length || particles.length) raf = requestAnimationFrame(tick)
  }

  const addAnim = (dur: number, draw: EffectAnim['draw'], delay = 0) => {
    anims.push({ dur, t0: performance.now() + delay, draw })
    startLoop()
  }

  /* ==================== 16 MOVE / TRAIL FX ==================== */
  const playMoveFx: StudioVfxInstance['playMoveFx'] = ({ from, to, moveFx, prismatic }) => {
    const A = sqXY(from)
    const B = sqXY(to)
    const dist = Math.hypot(B.x - A.x, B.y - A.y)
    const ang = Math.atan2(B.y - A.y, B.x - A.x)
    const h = S * 0.46

    if (prismatic) {
      spawnBurst(B.x, B.y, 12, 'prism', { speed: S * 2.2, size: S * 0.085, life: 0.55, gravity: 0 })
      addAnim(640, (c, t) => {
        const a = fade(t, 0.55)
        const grad = c.createLinearGradient(A.x, A.y, B.x, B.y)
        grad.addColorStop(0, '#ff5f87')
        grad.addColorStop(0.35, '#ffd166')
        grad.addColorStop(0.7, '#06d6a0')
        grad.addColorStop(1, '#4cc9f0')
        if (dist > 4) {
          c.save()
          c.globalCompositeOperation = 'lighter'
          drawTaperedCurve(c, A.x, A.y, B.x, B.y, S * 0.2, S * 0.16, '#4cc9f0', a * 0.8, easeOut(seg(t, 0, 0.4)))
          c.restore()
        }
        const sc = easeOut(seg(t, 0, 0.35))
        c.save()
        c.translate(B.x, B.y)
        c.globalAlpha = a
        c.strokeStyle = grad
        c.lineWidth = 3.2
        c.strokeRect(-h * sc, -h * sc, h * 2 * sc, h * 2 * sc)
        drawHandStar(c, h * 0.72, -h * 0.72, S * 0.18 * (1 - seg(t, 0.4, 1) * 0.5), '#ffd166', a, t * 4)
        c.restore()
      })
      return
    }

    if (moveFx === 'gold_leaf') spawnBurst(B.x, B.y, 10, 'ember', { speed: S * 1.9, size: S * 0.06, colors: ['#ffd166', '#e8c35a'], life: 0.5, gravity: -S * 0.8 })
    else if (moveFx === 'chalk_dust') spawnBurst(B.x, B.y, 12, 'dust', { speed: S * 1.6, size: S * 0.065, colors: ['#fffaf0', '#efe5cf'], life: 0.45, gravity: 0 })
    else if (moveFx === 'crimson_ink' || moveFx === 'wax_seal') spawnBurst(B.x, B.y, 6, 'ink', { speed: S * 1.8, size: S * 0.055, colors: ['#c8321e'], life: 0.4, gravity: S })

    addAnim(580, (c, t) => {
      const a = fade(t, 0.52)
      const p = easeOut(seg(t, 0, 0.45))

      switch (moveFx) {
        case 'calligraphy_trail':
        case 'charcoal_smudge': {
          const col = moveFx === 'charcoal_smudge' ? 'rgba(60,52,46,0.65)' : '#2a2420'
          const w = moveFx === 'charcoal_smudge' ? S * 0.24 : S * 0.16
          drawTaperedCurve(c, A.x, A.y, B.x, B.y, S * 0.22, w, col, a * 0.72, p)
          c.save(); c.globalAlpha = a * 0.8; c.strokeStyle = col; c.lineWidth = 2.2
          c.beginPath(); c.arc(B.x, B.y, S * 0.36 * p, 0, TAU); c.stroke(); c.restore()
          break
        }
        case 'speed_lines': {
          c.save()
          c.translate(B.x, B.y)
          c.rotate(ang)
          c.globalAlpha = a
          c.strokeStyle = '#2a2420'
          c.lineCap = 'round'
          for (let i = -2; i <= 2; i++) {
            const len = S * (0.65 + (i % 2 ? 0.35 : 0)) * p
            c.lineWidth = i === 0 ? 3.2 : 1.8
            c.beginPath()
            c.moveTo(-S * 0.25 - len, i * S * 0.17)
            c.lineTo(-S * 0.22, i * S * 0.17)
            c.stroke()
          }
          c.restore()
          break
        }
        case 'dotted_path': {
          c.save()
          c.globalAlpha = a
          c.strokeStyle = '#2f5d9a'
          c.lineWidth = 2.5
          c.setLineDash([5, 6])
          c.beginPath()
          c.moveTo(A.x, A.y)
          c.lineTo(lerp(A.x, B.x, p), lerp(A.y, B.y, p))
          c.stroke()
          c.setLineDash([])
          c.beginPath()
          c.arc(B.x, B.y, h * 0.85 * p, 0, TAU)
          c.stroke()
          c.restore()
          break
        }
        case 'ink_ripple': {
          c.save()
          c.strokeStyle = '#2a2420'
          for (let i = 0; i < 3; i++) {
            const rt = seg(t, i * 0.1, 0.85 + i * 0.05)
            c.globalAlpha = (1 - rt) * 0.8
            c.lineWidth = 2.8 * (1 - rt * 0.5)
            c.beginPath()
            c.arc(B.x, B.y, S * (0.18 + rt * 0.58), 0, TAU)
            c.stroke()
          }
          c.restore()
          break
        }
        case 'compass_arc': {
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a
          c.strokeStyle = '#2f5d9a'
          c.lineWidth = 2
          c.beginPath()
          c.arc(0, 0, h * 0.92, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * 0.88 * p)
          c.stroke()
          for (let d = 0; d < 8; d++) {
            const ra = (d * Math.PI) / 4
            c.beginPath()
            c.moveTo(Math.cos(ra) * h * 0.8, Math.sin(ra) * h * 0.8)
            c.lineTo(Math.cos(ra) * h * 0.98, Math.sin(ra) * h * 0.98)
            c.stroke()
          }
          c.restore()
          break
        }
        case 'gold_leaf': {
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a
          c.strokeStyle = '#c89b2b'
          c.lineWidth = 3.2
          c.strokeRect(-h * p, -h * p, h * 2 * p, h * 2 * p)
          drawHandStar(c, -h * 0.72, -h * 0.72, S * 0.16, '#ffd166', a, t * 5)
          drawHandStar(c, h * 0.75, h * 0.7, S * 0.12, '#e8c35a', a, -t * 4)
          c.restore()
          break
        }
        case 'wax_seal':
        case 'crimson_ink': {
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a
          c.strokeStyle = '#c0452f'
          c.lineWidth = 3.4
          c.beginPath()
          c.arc(0, 0, h * 0.88 * easeBack(seg(t, 0, 0.35)), 0, TAU)
          c.stroke()
          c.lineWidth = 1.6
          c.beginPath()
          c.arc(0, 0, h * 0.72 * easeBack(seg(t, 0, 0.35)), 0, TAU)
          c.stroke()
          c.restore()
          break
        }
        case 'quill_feather': {
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a
          c.strokeStyle = '#4a392c'
          c.lineWidth = 2.8
          c.beginPath()
          c.moveTo(-h * 0.75, h * 0.5)
          c.bezierCurveTo(-h * 0.85, -h, h * 0.9, -h, h * 0.75, h * 0.45)
          c.stroke()
          c.restore()
          break
        }
        case 'paper_fold': {
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a
          c.fillStyle = '#e8dbbd'
          c.strokeStyle = '#2a2420'
          c.lineWidth = 2
          const f = S * 0.24 * p
          c.beginPath(); c.moveTo(h, -h); c.lineTo(h - f, -h); c.lineTo(h, -h + f); c.closePath(); c.fill(); c.stroke()
          c.beginPath(); c.moveTo(-h, h); c.lineTo(-h + f, h); c.lineTo(-h, h - f); c.closePath(); c.fill(); c.stroke()
          c.restore()
          break
        }
        case 'pencil_scribble':
        case 'crosshatch_glow': {
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a * 0.85
          c.strokeStyle = '#3b3530'
          c.lineWidth = 2
          c.strokeRect(-h, -h, h * 2, h * 2)
          for (let i = -2; i <= 2; i++) {
            c.beginPath()
            c.moveTo(-h * 0.8, i * S * 0.16)
            c.lineTo(lerp(-h * 0.8, h * 0.8, p), i * S * 0.16 - S * 0.1)
            c.stroke()
          }
          c.restore()
          break
        }
        default: {
          // Double ink outline + subtle corner ticks
          c.save()
          c.translate(B.x, B.y)
          c.globalAlpha = a
          const sc = lerp(0.82, 1, p)
          c.strokeStyle = '#2a2420'
          c.lineWidth = 2.8
          c.strokeRect(-h * sc, -h * sc, h * 2 * sc, h * 2 * sc)
          c.strokeStyle = '#b8452f'
          c.lineWidth = 1.6
          c.setLineDash([5, 4])
          c.strokeRect(-h * 0.84 * sc, -h * 0.84 * sc, h * 1.68 * sc, h * 1.68 * sc)
          c.restore()
          break
        }
      }
    })
  }

  /* ==================== 10 CAPTURE FX (USING REAL PIECE SPRITES!) ==================== */
  const playCaptureFx: StudioVfxInstance['playCaptureFx'] = ({ sq, captureFx, capturedCode, prismatic }) => {
    const P = sqXY(sq)
    const sprite = getPieceSprite(capturedCode ?? 'bq')
    const pSize = S * 0.94

    if (prismatic) {
      spawnBurst(P.x, P.y, 34, 'prism', { speed: S * 4.6, size: S * 0.12, life: 0.85, gravity: S * 1.4 })
      addAnim(850, (c, t) => {
        const split = easeOut(seg(t, 0.05, 0.5)) * S * 0.42
        const a = fade(t, 0.55)
        drawTornHalf(c, sprite, P.x, P.y, pSize, Math.PI * 0.25, -1, -split * 0.8, -split * 0.3, -t * 0.6, a, 91, true)
        drawTornHalf(c, sprite, P.x, P.y, pSize, Math.PI * 0.25, 1, split * 0.8, split * 0.3, t * 0.6, a, 91, true)
        // Chromatic RGB impact rings + 4-point lens flare
        c.save()
        c.globalCompositeOperation = 'lighter'
        const rt = seg(t, 0, 0.6)
        if (rt < 1) {
          c.globalAlpha = (1 - rt) * 0.85
          c.strokeStyle = '#4cc9f0'; c.lineWidth = 4; c.beginPath(); c.arc(P.x, P.y, S * (0.25 + rt * 0.95), 0, TAU); c.stroke()
          c.strokeStyle = '#ff5f87'; c.lineWidth = 3; c.beginPath(); c.arc(P.x, P.y, S * (0.18 + rt * 0.78), 0, TAU); c.stroke()
        }
        drawHandStar(c, P.x, P.y, S * 0.7 * (1 - seg(t, 0.15, 0.7)), '#ffffff', (1 - seg(t, 0.1, 0.5)) * 0.95, t * 2)
        c.restore()
      })
      return
    }

    if (captureFx === 'cap_paper_rip' || captureFx === 'cap_scissors') {
      spawnBurst(P.x, P.y, 20, 'scrap', { speed: S * 3.8, size: S * 0.1, colors: ['#fbf6ea', '#efe5cf', '#b8452f'], life: 0.78 })
    } else if (captureFx === 'cap_confetti_scrap') {
      spawnBurst(P.x, P.y, 28, 'scrap', { speed: S * 4.4, size: S * 0.11, colors: ['#c0452f', '#f2c94c', '#2f5d9a', '#5a7d4f', '#fbf6ea'], life: 0.9 })
    } else if (captureFx === 'cap_ink_blot' || captureFx === 'cap_ink_slash') {
      spawnBurst(P.x, P.y, 18, 'ink', { speed: S * 4.2, size: S * 0.08, colors: captureFx === 'cap_ink_slash' ? ['#c0452f', '#2a2420'] : ['#2a2420'], life: 0.65 })
    } else if (captureFx === 'cap_eraser') {
      spawnBurst(P.x, P.y, 16, 'dust', { speed: S * 2.2, size: S * 0.07, colors: ['#f2c2bd', '#fbf6ea'], life: 0.6 })
    } else if (captureFx === 'cap_stamp_out' || captureFx === 'cap_cross_out') {
      spawnBurst(P.x, P.y, 10, 'ink', { speed: S * 2.8, size: S * 0.06, colors: ['#c8321e'], life: 0.5 })
    }

    addAnim(820, (c, t) => {
      const a = fade(t, 0.6)

      switch (captureFx) {
        case 'cap_ink_slash': {
          const split = easeOut(seg(t, 0.12, 0.6)) * S * 0.48
          drawTornHalf(c, sprite, P.x, P.y, pSize, -Math.PI * 0.25, -1, -split * 0.7, -split * 0.5, -t * 0.45, a, 12)
          drawTornHalf(c, sprite, P.x, P.y, pSize, -Math.PI * 0.25, 1, split * 0.7, split * 0.5, t * 0.45, a, 12)
          const sp = seg(t, 0, 0.24)
          if (sp < 1) {
            drawTaperedCurve(c, P.x - S * 0.8, P.y + S * 0.8, P.x + S * 0.8, P.y - S * 0.8, 0, S * 0.16, '#c8321e', 1 - sp, sp)
            drawTaperedCurve(c, P.x - S * 0.8, P.y + S * 0.8, P.x + S * 0.8, P.y - S * 0.8, 0, S * 0.06, '#fffaf0', 1 - sp, sp)
          }
          break
        }
        case 'cap_scissors': {
          const split = easeOut(seg(t, 0.25, 0.75)) * S * 0.46
          drawTornHalf(c, sprite, P.x, P.y, pSize, 0, -1, -split * 0.2, -split, -t * 0.4, a, 7)
          drawTornHalf(c, sprite, P.x, P.y, pSize, 0, 1, split * 0.2, split, t * 0.4, a, 7)
          const cutX = lerp(P.x - S * 0.75, P.x + S * 0.75, easeOut(seg(t, 0, 0.42)))
          const open = Math.abs(Math.sin(t * Math.PI * 5)) * 0.35 + 0.05
          c.save()
          c.translate(cutX, P.y)
          c.globalAlpha = fade(t, 0.5)
          c.strokeStyle = '#2a2420'; c.lineWidth = 3
          c.beginPath(); c.moveTo(-S * 0.2, -S * open); c.lineTo(S * 0.35, S * open * 0.4); c.stroke()
          c.beginPath(); c.moveTo(-S * 0.2, S * open); c.lineTo(S * 0.35, -S * open * 0.4); c.stroke()
          c.restore()
          break
        }
        case 'cap_eraser': {
          const eraseProg = easeOut(seg(t, 0.05, 0.75))
          c.save()
          c.globalAlpha = (1 - eraseProg * 0.85) * a
          c.drawImage(sprite, P.x - pSize * 0.5, P.y - pSize * 0.5, pSize, pSize)
          c.restore()
          const sx = P.x + Math.sin(t * 20) * S * 0.26
          const sy = P.y + lerp(-S * 0.32, S * 0.32, eraseProg)
          c.save()
          c.translate(sx, sy); c.rotate(-0.35); c.globalAlpha = fade(t, 0.65)
          c.fillStyle = '#e89b90'; c.strokeStyle = '#2a2420'; c.lineWidth = 2.2
          c.fillRect(-S * 0.24, -S * 0.14, S * 0.48, S * 0.28)
          c.strokeRect(-S * 0.24, -S * 0.14, S * 0.48, S * 0.28)
          c.restore()
          break
        }
        case 'cap_stamp_out': {
          const smash = easeOut(seg(t, 0, 0.22))
          const sc = lerp(2.6, 1, smash)
          c.save()
          c.globalAlpha = (1 - smash * 0.55) * a
          c.drawImage(sprite, P.x - pSize * 0.5, P.y - pSize * 0.5, pSize, pSize)
          c.restore()
          c.save()
          c.translate(P.x, P.y); c.rotate(-0.22); c.scale(sc, sc); c.globalAlpha = a
          c.fillStyle = 'rgba(192,69,47,0.18)'; c.strokeStyle = '#c0452f'; c.lineWidth = 3.5
          c.fillRect(-S * 0.44, -S * 0.2, S * 0.88, S * 0.4)
          c.strokeRect(-S * 0.44, -S * 0.2, S * 0.88, S * 0.4)
          c.fillStyle = '#c0452f'; c.font = `800 ${Math.round(S * 0.24)}px "Kanit", sans-serif`
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VOID', 0, 1)
          c.restore()
          break
        }
        case 'cap_crumple': {
          const sqz = easeBack(seg(t, 0, 0.45))
          c.save()
          c.translate(P.x, P.y); c.rotate(t * 6); c.scale(1 - sqz * 0.55, 1 - sqz * 0.55); c.globalAlpha = a
          c.drawImage(sprite, -pSize * 0.5, -pSize * 0.5, pSize, pSize)
          c.fillStyle = 'rgba(239,229,207,0.85)'; c.strokeStyle = '#2a2420'; c.lineWidth = 2.6
          c.beginPath()
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * TAU
            const rad = S * (0.42 + hash(33, i) * 0.14)
            if (i === 0) c.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad)
            else c.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad)
          }
          c.closePath(); c.fill(); c.stroke()
          c.restore()
          break
        }
        case 'cap_spiral_void': {
          c.save()
          c.translate(P.x, P.y); c.rotate(t * 11); c.scale(1 - t * 0.88, 1 - t * 0.88); c.globalAlpha = 1 - t
          c.drawImage(sprite, -pSize * 0.5, -pSize * 0.5, pSize, pSize)
          c.restore()
          c.save()
          c.translate(P.x, P.y); c.rotate(-t * 8); c.globalAlpha = a
          c.strokeStyle = '#2a2420'; c.lineWidth = 3.5; c.setLineDash([8, 6])
          c.beginPath(); c.arc(0, 0, S * 0.44 * (1 - t * 0.3), 0, TAU); c.stroke()
          c.strokeStyle = '#b8452f'; c.lineWidth = 2.2
          c.beginPath(); c.arc(0, 0, S * 0.25, 0, TAU); c.stroke()
          c.restore()
          break
        }
        case 'cap_cross_out': {
          c.save(); c.globalAlpha = a * (1 - t * 0.65); c.drawImage(sprite, P.x - pSize * 0.5, P.y - pSize * 0.5, pSize, pSize); c.restore()
          drawTaperedCurve(c, P.x - S * 0.38, P.y - S * 0.38, P.x + S * 0.38, P.y + S * 0.38, S * 0.05, 6, '#c8321e', a, seg(t, 0, 0.3))
          drawTaperedCurve(c, P.x + S * 0.38, P.y - S * 0.38, P.x - S * 0.38, P.y + S * 0.38, -S * 0.05, 6, '#c8321e', a, seg(t, 0.15, 0.45))
          break
        }
        case 'cap_ink_blot': {
          c.save(); c.globalAlpha = a * (1 - t * 0.7); c.drawImage(sprite, P.x - pSize * 0.5, P.y - pSize * 0.5, pSize, pSize); c.restore()
          const r = S * 0.5 * easeBack(seg(t, 0, 0.35))
          c.save(); c.translate(P.x, P.y); c.globalAlpha = a * 0.9; c.fillStyle = '#2a2420'
          for (let i = 0; i < 9; i++) {
            const ang = (i / 9) * TAU
            const d = r * (0.35 + (i % 3) * 0.22)
            c.beginPath(); c.arc(Math.cos(ang) * d, Math.sin(ang) * d, S * 0.16, 0, TAU); c.fill()
          }
          c.restore()
          break
        }
        default: {
          // Real two-half Paper Rip of the captured hand-inked piece!
          const split = easeOut(seg(t, 0.05, 0.65)) * S * 0.46
          drawTornHalf(c, sprite, P.x, P.y, pSize, Math.PI * 0.48, -1, -split, split * 0.2, -t * 0.42, a, 19)
          drawTornHalf(c, sprite, P.x, P.y, pSize, Math.PI * 0.48, 1, split, -split * 0.2, t * 0.42, a, 19)
          break
        }
      }
    })
  }

  /* ==================== 10 CHECKMATE FINISHERS + PRISMATIC SUPERNOVA ==================== */
  const playFinisherFx: StudioVfxInstance['playFinisherFx'] = ({ finisher, src, targetKing, winner, kingCode, prismatic }) => {
    const T = sqXY(targetKing)
    const A = src ? sqXY(src) : { x: T.x - S * 2, y: T.y - S * 2 }
    const kCode = kingCode ?? getKingCode(winner === 'w' ? 'b' : 'w')
    const sprite = getPieceSprite(kCode)
    const kSize = S * 1.05

    if (prismatic) {
      spawnBurst(T.x, T.y, 56, 'prism', { speed: S * 5.8, size: S * 0.14, life: 1.5, gravity: S * 0.9 })
      addAnim(2100, (c, t) => {
        const a = fade(t, 0.72)
        const split = easeOut(seg(t, 0.1, 0.6)) * S * 0.68
        drawTornHalf(c, sprite, T.x, T.y, kSize, Math.PI * 0.25, -1, -split, -split * 0.35, -t * 0.9, a, 77, true)
        drawTornHalf(c, sprite, T.x, T.y, kSize, Math.PI * 0.25, 1, split, split * 0.35, t * 0.9, a, 77, true)
        c.save()
        c.globalCompositeOperation = 'lighter'
        // Dimensional fracture rays + orbiting chromatic shockwaves
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * TAU + t * 0.5
          const len = S * (1.2 + Math.sin(i * 3) * 0.6) * easeOut(seg(t, 0, 0.4))
          c.strokeStyle = `hsl(${(i * 36 + t * 300) % 360}, 95%, 65%)`
          c.globalAlpha = a * 0.75
          c.lineWidth = 3.2
          c.beginPath(); c.moveTo(T.x, T.y); c.lineTo(T.x + Math.cos(ang) * len, T.y + Math.sin(ang) * len); c.stroke()
        }
        const rt = seg(t, 0.05, 0.75)
        if (rt < 1) {
          c.globalAlpha = (1 - rt) * 0.9
          c.strokeStyle = '#4cc9f0'; c.lineWidth = 5; c.beginPath(); c.arc(T.x, T.y, S * (0.3 + rt * 2.2), 0, TAU); c.stroke()
          c.strokeStyle = '#ff5f87'; c.lineWidth = 3.5; c.beginPath(); c.arc(T.x, T.y, S * (0.2 + rt * 1.7), 0, TAU); c.stroke()
        }
        drawHandStar(c, T.x, T.y, S * 1.15 * (1 - seg(t, 0.15, 0.85)), '#ffffff', a, t * 3)
        c.restore()
      })
      return
    }

    switch (finisher) {
      case 'meteor_mate': {
        setTimeout(() => spawnBurst(T.x, T.y, 38, 'ember', { speed: S * 5.2, size: S * 0.12, colors: ['#ff6b2c', '#ffd166', '#c8321e'], life: 1.25 }), 360)
        addAnim(2000, (c, t) => {
          const hit = seg(t, 0, 0.24)
          const mx = lerp(T.x - S * 3.2, T.x, easeOut(hit))
          const my = lerp(T.y - S * 4.2, T.y, easeOut(hit))
          if (hit < 1) {
            c.save()
            c.globalCompositeOperation = 'lighter'
            drawTaperedCurve(c, mx - S * 1.4, my - S * 1.8, mx, my, 0, S * 0.45, '#ff7b29', 0.9, 1)
            c.fillStyle = '#ffd166'; c.beginPath(); c.arc(mx, my, S * 0.28, 0, TAU); c.fill()
            c.restore()
          } else {
            const rt = seg(t, 0.24, 0.88)
            const a = fade(t, 0.72)
            drawTornHalf(c, sprite, T.x, T.y, kSize, 0.7, -1, -rt * S * 0.5, rt * S * 0.2, -rt, a, 5)
            drawTornHalf(c, sprite, T.x, T.y, kSize, 0.7, 1, rt * S * 0.5, -rt * S * 0.2, rt, a, 5)
            c.save()
            c.globalCompositeOperation = 'lighter'
            c.globalAlpha = (1 - rt) * 0.9
            c.strokeStyle = '#ff6b2c'; c.lineWidth = 6; c.beginPath(); c.arc(T.x, T.y, S * (0.3 + rt * 1.9), 0, TAU); c.stroke()
            c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.beginPath(); c.arc(T.x, T.y, S * (0.2 + rt * 1.4), 0, TAU); c.stroke()
            c.restore()
          }
        })
        break
      }
      case 'sniper_mate': {
        setTimeout(() => spawnBurst(T.x, T.y, 26, 'shard', { speed: S * 5.2, size: S * 0.095, colors: ['#c8321e', '#ffd166', '#2a2420'], life: 1.0 }), 700)
        addAnim(2100, (c, t) => {
          const a = fade(t, 0.75)
          const lock = seg(t, 0, 0.35)
          const fired = t >= 0.38
          // Sniper rifle + laser sight on source
          const ang = Math.atan2(T.y - A.y, T.x - A.x)
          c.save()
          c.translate(A.x, A.y); c.rotate(ang); c.globalAlpha = a
          c.strokeStyle = '#c8321e'; c.lineWidth = fired ? 3.5 : 1.6; c.setLineDash(fired ? [] : [6, 5])
          c.beginPath(); c.moveTo(S * 0.65, 0); c.lineTo(Math.hypot(T.x - A.x, T.y - A.y), 0); c.stroke()
          c.setLineDash([])
          // Rifle silhouette + recoil kick after 0.38
          const rec = fired ? Math.max(0, 1 - seg(t, 0.38, 0.52)) * S * 0.16 : 0
          c.translate(-rec, 0)
          c.fillStyle = '#4a392c'; c.strokeStyle = '#2a2420'; c.lineWidth = 2.2
          c.fillRect(-S * 0.25, -S * 0.05, S * 0.42, S * 0.12); c.strokeRect(-S * 0.25, -S * 0.05, S * 0.42, S * 0.12)
          c.lineWidth = 4.2; c.beginPath(); c.moveTo(S * 0.15, 0); c.lineTo(S * 0.75, 0); c.stroke()
          c.fillStyle = '#2a2420'; c.fillRect(0, -S * 0.17, S * 0.3, S * 0.08)
          c.restore()

          // Scope crosshair on target King
          c.save()
          c.translate(T.x, T.y); c.globalAlpha = a
          const sr = lerp(S * 1.4, S * 0.64, easeOut(lock))
          c.rotate(lerp(-1.2, 0, easeOut(lock)))
          c.strokeStyle = '#c8321e'; c.lineWidth = 3.2
          c.beginPath(); c.arc(0, 0, sr, 0, TAU); c.stroke()
          c.lineWidth = 1.6
          c.beginPath(); c.arc(0, 0, sr * 0.52, 0, TAU); c.stroke()
          c.beginPath(); c.moveTo(-sr * 1.25, 0); c.lineTo(sr * 1.25, 0); c.moveTo(0, -sr * 1.25); c.lineTo(0, sr * 1.25); c.stroke()
          c.restore()

          if (fired) {
            const rt = seg(t, 0.38, 0.9)
            drawTornHalf(c, sprite, T.x, T.y, kSize, Math.PI * 0.15, -1, -rt * S * 0.55, rt * S * 0.15, -rt * 0.9, a, 21)
            drawTornHalf(c, sprite, T.x, T.y, kSize, Math.PI * 0.15, 1, rt * S * 0.55, -rt * S * 0.15, rt * 0.9, a, 21)
          }
        })
        break
      }
      case 'lightning_mate': {
        const bolt1 = makeBoltPoints(T.x + S * 0.4, -S * 1.2, T.x, T.y, S * 0.75, 11)
        const bolt2 = makeBoltPoints(T.x - S * 0.35, -S * 1.2, T.x, T.y, S * 0.6, 29)
        spawnBurst(T.x, T.y, 24, 'ember', { speed: S * 4.5, size: S * 0.09, colors: ['#ffd166', '#ffffff', '#4cc9f0'], life: 0.9, gravity: S * 0.6 })
        addAnim(1800, (c, t) => {
          const a = fade(t, 0.65)
          const flash = seg(t, 0, 0.45)
          drawBolt(c, bolt1, '#f2c94c', 5.5, (1 - flash * 0.75) * a, seg(t, 0, 0.14))
          drawBolt(c, bolt2, '#4cc9f0', 3.2, (1 - flash * 0.75) * a * 0.85, seg(t, 0.04, 0.2))
          const sp = easeOut(seg(t, 0.08, 0.65))
          drawTornHalf(c, sprite, T.x, T.y, kSize, -0.5, -1, -sp * S * 0.5, sp * S * 0.2, -sp * 0.8, a, 4)
          drawTornHalf(c, sprite, T.x, T.y, kSize, -0.5, 1, sp * S * 0.5, -sp * S * 0.2, sp * 0.8, a, 4)
          c.save(); c.globalAlpha = (1 - sp) * 0.85; c.strokeStyle = '#ffd166'; c.lineWidth = 4.5; c.beginPath(); c.arc(T.x, T.y, S * (0.3 + sp * 1.4), 0, TAU); c.stroke(); c.restore()
        })
        break
      }
      case 'guillotine_paper': {
        setTimeout(() => spawnBurst(T.x, T.y, 22, 'scrap', { speed: S * 4.0, size: S * 0.1, colors: ['#fbf6ea', '#c8321e'], life: 0.9 }), 320)
        addAnim(1900, (c, t) => {
          const drop = easeOut(seg(t, 0, 0.22))
          const by = lerp(T.y - S * 2.5, T.y, drop)
          const a = fade(t, 0.7)
          if (t >= 0.22) {
            const sp = easeOut(seg(t, 0.22, 0.72))
            drawTornHalf(c, sprite, T.x, T.y, kSize, 0, -1, -sp * S * 0.18, -sp * S * 0.55, -sp * 0.5, a, 88)
            drawTornHalf(c, sprite, T.x, T.y, kSize, 0, 1, sp * S * 0.18, sp * S * 0.55, sp * 0.5, a, 88)
          } else {
            c.save(); c.drawImage(sprite, T.x - kSize * 0.5, T.y - kSize * 0.5, kSize, kSize); c.restore()
          }
          c.save()
          c.translate(T.x, by); c.globalAlpha = fade(t, 0.55)
          c.fillStyle = '#e4ddd0'; c.strokeStyle = '#2a2420'; c.lineWidth = 3
          c.beginPath(); c.moveTo(-S * 0.9, -S * 0.45); c.lineTo(S * 0.9, -S * 0.15); c.lineTo(S * 0.9, S * 0.12); c.lineTo(-S * 0.9, S * 0.12); c.closePath(); c.fill(); c.stroke()
          c.strokeStyle = '#c8321e'; c.lineWidth = 3; c.beginPath(); c.moveTo(-S * 0.95, 0); c.lineTo(S * 0.95, 0); c.stroke()
          c.restore()
        })
        break
      }
      case 'burn_edge': {
        spawnBurst(T.x, T.y, 40, 'ember', { speed: S * 2.5, size: S * 0.1, colors: ['#ff5a1f', '#ffa62b', '#ffd166'], life: 1.45, gravity: -S * 1.8 })
        addAnim(2000, (c, t) => {
          const a = fade(t, 0.72)
          const r = S * 0.75 * easeOut(seg(t, 0, 0.5))
          c.save()
          c.globalAlpha = (1 - t * 0.85) * a
          c.drawImage(sprite, T.x - kSize * 0.5, T.y - kSize * 0.5, kSize, kSize)
          c.restore()
          c.save()
          c.translate(T.x, T.y); c.globalAlpha = a
          c.strokeStyle = '#3b1e0d'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke()
          c.globalCompositeOperation = 'lighter'
          c.strokeStyle = '#ff6b2c'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r * 0.96, 0, TAU); c.stroke()
          c.restore()
        })
        break
      }
      case 'black_hole_ink': {
        spawnBurst(T.x, T.y, 26, 'ink', { speed: -S * 2.2, size: S * 0.08, colors: ['#2a2420', '#7a3380'], life: 1.1, gravity: 0 })
        addAnim(1900, (c, t) => {
          const a = fade(t, 0.7)
          const suck = seg(t, 0, 0.75)
          c.save()
          c.translate(T.x, T.y); c.rotate(suck * 12); c.scale(1 - suck * 0.92, 1 - suck * 0.92); c.globalAlpha = 1 - suck
          c.drawImage(sprite, -kSize * 0.5, -kSize * 0.5, kSize, kSize)
          c.restore()
          c.save()
          c.translate(T.x, T.y); c.rotate(-t * 9); c.globalAlpha = a
          c.fillStyle = '#2a2420'; c.beginPath(); c.arc(0, 0, S * 0.35 * (1 - seg(t, 0.7, 1)), 0, TAU); c.fill()
          c.strokeStyle = '#fbf6ea'; c.lineWidth = 3; c.setLineDash([10, 6])
          c.beginPath(); c.arc(0, 0, S * 0.72, 0, TAU); c.stroke()
          c.restore()
        })
        break
      }
      case 'crown_shatter':
      case 'origami_crush':
      case 'ink_splat': {
        const isCrown = finisher === 'crown_shatter'
        spawnBurst(T.x, T.y, 32, isCrown ? 'shard' : 'ink', {
          speed: S * 4.5,
          size: S * 0.11,
          colors: isCrown ? ['#ffd166', '#b8862b', '#2a2420'] : ['#2a2420', '#b8452f'],
          life: 1.1,
        })
        addAnim(1850, (c, t) => {
          const a = fade(t, 0.68)
          const rt = easeOut(seg(t, 0.05, 0.65))
          drawTornHalf(c, sprite, T.x, T.y, kSize, 0.4, -1, -rt * S * 0.5, rt * S * 0.25, -rt, a, 53)
          drawTornHalf(c, sprite, T.x, T.y, kSize, 0.4, 1, rt * S * 0.5, -rt * S * 0.25, rt, a, 53)
          c.save(); c.globalAlpha = (1 - rt) * 0.9; c.strokeStyle = isCrown ? '#ffd166' : '#c0452f'; c.lineWidth = 4.5
          c.beginPath(); c.arc(T.x, T.y, S * (0.3 + rt * 1.4), 0, TAU); c.stroke(); c.restore()
        })
        break
      }
      case 'paper_rip':
      default: {
        spawnBurst(T.x, T.y, 30, 'scrap', { speed: S * 4.8, size: S * 0.12, colors: ['#fbf6ea', '#efe5cf', '#c8321e'], life: 1.25 })
        addAnim(1950, (c, t) => {
          const a = fade(t, 0.72)
          const sp = easeOut(seg(t, 0.06, 0.62)) * S * 0.65
          drawTornHalf(c, sprite, T.x, T.y, kSize, Math.PI * 0.46, -1, -sp, sp * 0.15, -sp / S * 0.45, a, 101)
          drawTornHalf(c, sprite, T.x, T.y, kSize, Math.PI * 0.46, 1, sp, -sp * 0.15, sp / S * 0.45, a, 101)
        })
        break
      }
    }
  }

  /* ==================== REFINED TACTIC FLOURISHES ==================== */
  const playTacticFx: StudioVfxInstance['playTacticFx'] = ({ fx, prismatic }) => {
    // Checkmate uses playFinisherFx separately so don't duplicate
    if (['mate', 'smothered', 'backrank', 'scholars', 'fools'].includes(fx.kind)) return
    const src = sqXY(fx.src)
    const T = fx.targets.map(sqXY)
    const col = prismatic ? '#4cc9f0' : fx.color

    if (fx.kind === 'promotion' || fx.kind === 'underpromotion') {
      spawnBurst(T[0].x, T[0].y, 18, 'ember', { speed: S * 3.0, size: S * 0.08, colors: ['#ffd166', '#ffffff'], life: 0.9, gravity: -S * 1.4 })
    } else if (fx.kind === 'queenfall' || fx.kind === 'david') {
      spawnBurst(T[0].x, T[0].y, 16, 'shard', { speed: S * 3.5, size: S * 0.09, colors: [col, '#ffd166'], life: 0.75 })
    }

    addAnim(1500, (c, t) => {
      const a = fade(t, 0.68)
      const p = easeOut(seg(t, 0, 0.35))

      switch (fx.kind) {
        case 'sniper': {
          const ang = Math.atan2(T[0].y - src.y, T[0].x - src.x)
          c.save(); c.translate(src.x, src.y); c.rotate(ang); c.globalAlpha = a
          c.strokeStyle = col; c.lineWidth = 2.2; c.setLineDash([7, 5])
          c.beginPath(); c.moveTo(S * 0.65, 0); c.lineTo(Math.hypot(T[0].x - src.x, T[0].y - src.y) * p, 0); c.stroke()
          c.setLineDash([])
          c.fillStyle = '#4a392c'; c.strokeStyle = '#2a2420'; c.lineWidth = 2
          c.fillRect(-S * 0.2, -S * 0.05, S * 0.38, S * 0.11); c.strokeRect(-S * 0.2, -S * 0.05, S * 0.38, S * 0.11)
          c.lineWidth = 3.8; c.beginPath(); c.moveTo(S * 0.16, 0); c.lineTo(S * 0.72, 0); c.stroke()
          c.restore()

          c.save(); c.translate(T[0].x, T[0].y); c.globalAlpha = a
          const sr = lerp(S * 1.1, S * 0.56, p)
          c.strokeStyle = col; c.lineWidth = 2.8
          c.beginPath(); c.arc(0, 0, sr, 0, TAU); c.stroke()
          c.beginPath(); c.moveTo(-sr * 1.2, 0); c.lineTo(sr * 1.2, 0); c.moveTo(0, -sr * 1.2); c.lineTo(0, sr * 1.2); c.stroke()
          c.restore()
          break
        }
        case 'fork':
        case 'royalfork': {
          T.forEach((tg, i) => {
            drawTaperedCurve(c, src.x, src.y, tg.x, tg.y, (i % 2 ? 1 : -1) * S * 0.26, 4.5, fx.kind === 'royalfork' ? '#b8862b' : col, a, p)
            c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 3.2
            c.beginPath(); c.arc(tg.x, tg.y, S * 0.44 * p, 0, TAU); c.stroke(); c.restore()
          })
          break
        }
        case 'pin':
        case 'skewer': {
          const end = T[1] ?? T[0]
          drawTaperedCurve(c, src.x, src.y, end.x, end.y, 0, 4.2, col, a, p)
          T.forEach((tg) => {
            c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 3
            c.beginPath(); c.arc(tg.x, tg.y, S * 0.42 * p, 0, TAU); c.stroke(); c.restore()
          })
          break
        }
        case 'discovered':
        case 'doublecheck': {
          const origins = fx.kind === 'doublecheck' ? [src, ...T.slice(1)] : [src]
          origins.forEach((o) => {
            drawTaperedCurve(c, o.x, o.y, T[0].x, T[0].y, 0, 6.5, col, a * 0.9, p)
          })
          c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 3.5
          c.beginPath(); c.arc(T[0].x, T[0].y, S * 0.56 * p, 0, TAU); c.stroke(); c.restore()
          break
        }
        case 'promotion':
        case 'underpromotion': {
          c.save()
          c.globalCompositeOperation = 'lighter'
          c.globalAlpha = a * 0.55
          const grad = c.createLinearGradient(0, T[0].y - S * 1.4, 0, T[0].y + S * 0.4)
          grad.addColorStop(0, 'transparent')
          grad.addColorStop(0.5, '#ffd166')
          grad.addColorStop(1, 'transparent')
          c.fillStyle = grad
          c.fillRect(T[0].x - S * 0.35, T[0].y - S * 1.4, S * 0.7, S * 1.8)
          c.restore()
          break
        }
        default: {
          c.save()
          c.globalAlpha = a
          c.strokeStyle = col
          c.lineWidth = 3.4
          c.beginPath()
          c.arc(T[0].x, T[0].y, S * (0.38 + p * 0.25), 0, TAU)
          c.stroke()
          c.restore()
          break
        }
      }
    })
  }

  return {
    setFlipped: (v) => { flipped = v },
    playMoveFx,
    playCaptureFx,
    playFinisherFx,
    playTacticFx,
    clear: () => {
      anims = []
      particles = []
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cv.width, cv.height)
    },
    destroy: () => {
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      cv.remove()
    },
  }
}
