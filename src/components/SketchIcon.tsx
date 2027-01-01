// Hand-inked duotone navigation icons harmonized to Craftical Studio Cream, Warm Sand & Terracotta.
const marks: Record<string, [string, string, string]> = {
  home: ['#f6d5c3', 'M3 13 14 3l11 10-2 2-9-8-9 8Z M11 24v-8h6v8Z', 'M6 14v10h16V14M19 7V4h3v6'],
  bot: ['#eadcc5', 'M4 12Q4 8 8 8h13q3 0 3 4v9q0 3-4 3H8q-4 0-4-4Z', 'M14 8V5m-2-2a2 2 0 1 0 4 0 2 2 0 1 0-4 0M1.5 14v5M26 14v5M9 13v3m10-3v3m-9 3q4 3 8 0'],
  local: ['#f3d9c4', 'M15 14a4 4 0 1 0 5-7 4 4 0 0 0-5 7Zm1 3q9-2 10 7H16Z', 'M6 10a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M2 24q.5-8 8-8t8 8Z'],
  online: ['#e7d8c0', 'M3 14a11 11 0 1 0 22 0 11 11 0 1 0-22 0', 'M14 3q-10 11 0 22 10-11 0-22M4 10q10 3 20 0M4 18q10-3 20 0'],
  live: ['#f5c4b0', 'M9.5 14a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0', 'M8 8Q2 14 8 20M20 8q6 6 0 12M5 5q-9 9 0 18M23 5q9 9 0 18'],
  analysis: ['#eee1cb', 'M5 3h15v21H4z', 'M8 8h8M8 12h4M8 16h2M14 18l9-10 3 3-9 10-5 2Z M21 11l3 3'],
  puzzle: ['#ead8c3', 'M4 6h7c-3-6 8-6 5 0h7v7c-7-3-7 8 0 5v6h-7c3-6-8-6-5 0H4v-7c6 3 6-7 0-4Z', 'M7 9h2'],
  learn: ['#efe3cf', 'M14 7q5-4 11-2v17q-8-1-11 2z', 'M14 7Q9 3 3 5v17q6-1 11 2M7 10l4 1M7 14l4 1m6-4 4-1m-4 5 4-1'],
  leaderboard: ['#f2dec0', 'M7 4h14q0 13-7 13T7 4M8 24v-3h12v3Z', 'M7 7H3q0 7 6 7M21 7h4q0 7-6 7m-5 3v4m-2-13 1 3'],
  shop: ['#f4cfc0', 'M3 10l3-6h16l3 6q-2 7-7 2-4 5-8 0-5 5-7-2Z', 'M5 15v9h18v-9M9 24v-7h6v7m-5-14 1-6m7 6-1-6m1 14h2'],
  settings: ['#e6ded0', 'M10 5l1-3h6l1 3 3 2 3-.3 2 5-3 2v2l2 3-3 4-3-1-2 1-1 3h-5l-1-3-2-1-3 1-3-5 2-2v-3l-2-2 2-5 4 1Z', 'M9 14a5 5 0 1 0 10 0 5 5 0 1 0-10 0'],
}

export function SketchIcon({ route, size = 24 }: { route: string; size?: number }) {
  const [color, shape, detail] = marks[route] ?? marks.home
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 28 28"
      stroke="#29251f"
      strokeWidth="1.85"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path fill={color} d={shape} />
      <path d={detail} />
    </svg>
  )
}
