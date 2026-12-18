import { SHAPES, type PieceCode } from './pieces'

const CACHE = new Map<PieceCode, HTMLCanvasElement>()
const SIZE = 160

/**
 * Renders a cached 160x160 offscreen canvas of any hand-inked SketchChess piece.
 * Used by both StudioVfx & PaperFX so captures, paper-rips, slices, and crystal shatters
 * act on the exact hand-drawn artwork rather than generic Unicode symbols.
 */
export function getPieceSprite(code: PieceCode): HTMLCanvasElement {
  const cached = CACHE.get(code)
  if (cached) return cached

  const cv = document.createElement('canvas')
  cv.width = SIZE
  cv.height = SIZE
  const c = cv.getContext('2d')!
  const scale = SIZE / 100
  c.scale(scale, scale)

  const white = code[0] === 'w'
  const d = SHAPES[code[1]]
  const p = new Path2D(d)
  const ink = '#2a2420'

  // Clay shadow at piece base
  c.save()
  c.globalAlpha = 0.14
  c.fillStyle = '#000'
  c.beginPath()
  c.ellipse(50, 86, 28, 5, 0, 0, Math.PI * 2)
  c.fill()
  c.restore()

  // Primary body fill + bold ink outline
  c.save()
  if (white) {
    const grad = c.createRadialGradient(38, 32, 4, 50, 50, 52)
    grad.addColorStop(0, '#fffaf0')
    grad.addColorStop(1, '#efe2c4')
    c.fillStyle = grad
  } else {
    c.fillStyle = '#2f2925'
  }
  c.fill(p)

  // Cross-hatch highlights inside Black pieces matching SVG #hatch
  if (!white) {
    c.save()
    c.clip(p)
    c.strokeStyle = 'rgba(243,233,210,0.34)'
    c.lineWidth = 1.1
    c.rotate((35 * Math.PI) / 180)
    c.beginPath()
    for (let x = -80; x < 180; x += 6) {
      c.moveTo(x, -60)
      c.lineTo(x, 160)
    }
    c.stroke()
    c.restore()
  }

  c.strokeStyle = ink
  c.lineWidth = 3.6
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.stroke(p)
  c.restore()

  // Looser offset pencil contour pass
  c.save()
  c.globalAlpha = 0.45
  c.translate(1.2, -0.8)
  c.strokeStyle = ink
  c.lineWidth = 1.4
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.stroke(p)
  c.restore()

  CACHE.set(code, cv)
  return cv
}

export const getKingCode = (color: 'w' | 'b'): PieceCode => (color === 'w' ? 'wk' : 'bk')
