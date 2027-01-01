// Hand-inked vector chess silhouettes tuned to Craftical Studio Cream & Charcoal.
// Zero live SVG turbulence filters so dragging, spring flights, and scrolling stay locked at 60–144 FPS.
import type { JSX } from 'react'

export type PieceCode = 'wp' | 'wn' | 'wb' | 'wr' | 'wq' | 'wk' | 'bp' | 'bn' | 'bb' | 'br' | 'bq' | 'bk'

export const SHAPES: Record<string, string> = {
  p: 'M50 18c-9 0-15 7-15 15 0 5 2 9 6 12-7 4-11 11-12 20h42c-1-9-5-16-12-20 4-3 6-7 6-12 0-8-6-15-15-15zM24 70c-3 0-5 3-5 6v6h62v-6c0-3-2-6-5-6z',
  r: 'M27 16v16l7 6v26l-8 6v12h48V70l-8-6V38l7-6V16h-10v7h-7v-7H44v7h-7v-7zM34 38h32',
  n: 'M30 82h48c0-18-3-34-10-46-6-10-14-17-24-19l-2 8-8 4-12 18c-2 4 0 8 4 9l7-1 10-7c-2 10-9 18-13 34z M44 34a3 3 0 1 0 0.1 0',
  b: 'M50 12a5 5 0 1 0 0.1 0M50 20c-12 8-18 20-18 30 0 7 4 12 9 14l-5 6h28l-5-6c5-2 9-7 9-14 0-10-6-22-18-30zM50 36v14M43 43h14M26 76c0-3 3-6 6-6h36c3 0 6 3 6 6v6H26z',
  q: 'M18 30a5 5 0 1 0 .1 0M34 20a5 5 0 1 0 .1 0M50 16a5 5 0 1 0 .1 0M66 20a5 5 0 1 0 .1 0M82 30a5 5 0 1 0 .1 0M20 36l10 34h40l10-34-14 16-6-24-10 22-10-22-6 24zM28 70h44l2 12H26z',
  k: 'M50 8v16M42 15h16M50 26c-8 0-12 6-12 12 0 3 1 6 3 8-10-6-26-2-26 12 0 9 8 14 15 16v8h40v-8c7-2 15-7 15-16 0-14-16-18-26-12 2-2 3-5 3-8 0-6-4-12-12-12zM30 74h40',
}

export function InkDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#f7ecda" strokeWidth="1.1" opacity=".21" />
        </pattern>
        <radialGradient id="clay" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f0e3ca" />
        </radialGradient>
        <linearGradient id="prismatic-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff5f87" />
          <stop offset="25%" stopColor="#ffd166" />
          <stop offset="50%" stopColor="#06d6a0" />
          <stop offset="75%" stopColor="#4cc9f0" />
          <stop offset="100%" stopColor="#b5179e" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function Piece({ code, size = '100%' }: { code: PieceCode; size?: string | number }): JSX.Element {
  const white = code[0] === 'w'
  const d = SHAPES[code[1]]
  const ink = '#26211c'
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block', overflow: 'visible' }}>
      <ellipse cx="50" cy="86" rx="28" ry="5" fill="#000" opacity=".12" />
      <g>
        <path d={d} fill={white ? 'url(#clay)' : '#2e2823'} stroke={ink} strokeWidth="3.7" strokeLinejoin="round" strokeLinecap="round" />
        {!white && <path d={d} fill="url(#hatch)" />}
      </g>
      {!white && (
        <g stroke="#f7ecda" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".88">
          {code === 'bn' && <circle cx="44" cy="34" r="2.6" fill="#f7ecda" />}
          {code === 'bb' && <path d="M50 36v14M43 43h14" />}
          {code === 'br' && <path d="M36 38h28" />}
          {(code === 'bq' || code === 'bk') && <path d="M33 73h34" />}
        </g>
      )}
    </svg>
  )
}
