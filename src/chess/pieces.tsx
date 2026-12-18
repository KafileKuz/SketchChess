// MisChess hand-inked piece set. Drawn on a 100x100 grid.
// The "sketchy" look comes from an SVG turbulence filter (see InkDefs) applied to strokes,
// a double outline (offset pencil line) and cross-hatching on the dark side.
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
        <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="2.6" />
        </filter>
        <filter id="ink2" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="21" />
          <feDisplacementMap in="SourceGraphic" scale="3.4" />
        </filter>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#f3e9d2" strokeWidth="1.1" opacity=".35" />
        </pattern>
        <radialGradient id="clay" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#efe2c4" />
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
  const ink = '#2a2420'
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block', overflow: 'visible' }}>
      {/* soft shadow like a clay piece sitting on paper */}
      <ellipse cx="50" cy="86" rx="28" ry="5" fill="#000" opacity=".12" />
      <g filter="url(#ink)">
        <path d={d} fill={white ? 'url(#clay)' : '#2f2925'} stroke={ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
        {!white && <path d={d} fill="url(#hatch)" />}
      </g>
      {/* second, looser pencil pass */}
      <g filter="url(#ink2)" opacity=".45">
        <path d={d} fill="none" stroke={ink} strokeWidth="1.3" transform="translate(1.2 -0.8)" strokeLinecap="round" />
      </g>
    </svg>
  )
}
