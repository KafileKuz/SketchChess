import type { MoveClass } from '../engine/stockfish'

// Badge glyph + colour + square tint.
export const BADGE: Record<MoveClass, { glyph: string; color: string; tint: string; label: string }> = {
  book:       { glyph: 'B',  color: '#a8763e', tint: 'rgba(168,118,62,.34)',  label: 'Book — Opening theory' },
  brilliant:  { glyph: '!!', color: '#1fa7a0', tint: 'rgba(31,167,160,.45)',  label: 'Brilliant — Sound sacrifice' },
  great:      { glyph: '!',  color: '#3b6fb6', tint: 'rgba(59,111,182,.40)',  label: 'Great — Only winning move' },
  best:       { glyph: '★',  color: '#5f9a3a', tint: 'rgba(95,154,58,.40)',   label: 'Best — Top engine move' },
  good:       { glyph: '✓',  color: '#8aa66a', tint: 'rgba(138,166,106,.32)', label: 'Good — Solid move' },
  inaccuracy: { glyph: '?!', color: '#d9a62e', tint: 'rgba(217,166,46,.40)',  label: 'Inaccuracy — Slight slip' },
  mistake:    { glyph: '?',  color: '#e07b2c', tint: 'rgba(224,123,44,.42)',  label: 'Mistake — Loses advantage' },
  blunder:    { glyph: '??', color: '#c8321e', tint: 'rgba(200,50,30,.45)',   label: 'Blunder — Critical error' },
}
