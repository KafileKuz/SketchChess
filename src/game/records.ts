import { useEffect, useState } from 'react'
import { onPlayerSync, scheduleSave, scoped } from '../store/player'
import type { Chess } from 'chess.js'

export type RecordEntry = { id: string; date: number; mode: string; result: string; san: string; count: number; pgn: string }

const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
onPlayerSync(emit)

const storageKey = () => scoped('sketch.scores')

export function records(): RecordEntry[] {
  try {
    const key = storageKey()
    let raw = localStorage.getItem(key)
    if (!raw && key === 'sketch.scores') {
      raw = localStorage.getItem('sketch.scores.practice')
    }
    return JSON.parse(raw || '[]')
  } catch {
    return []
  }
}

export function useRecords(): RecordEntry[] {
  const [list, setList] = useState<RecordEntry[]>(() => records())
  useEffect(() => {
    const sync = () => setList(records())
    subs.add(sync)
    return () => { subs.delete(sync) }
  }, [])
  return list
}

export function archive(g: Chess, mode: string, winner: 'w' | 'b' | null, id = crypto.randomUUID() as string) {
  const result = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2'
  const now = new Date(), moves = g.history()
  g.setHeader('Result', result)
  g.setHeader('Date', now.toISOString().slice(0, 10).replaceAll('-', '.'))
  g.setHeader('Event', 'SketchChess ' + mode)
  const pgn = g.pgn()
  try {
    const other = records().filter((v) => v.id !== id)
    localStorage.setItem(storageKey(), JSON.stringify([{ id, date: +now, mode, result, san: moves.at(-1) || '', count: moves.length, pgn }, ...other].slice(0, 30)))
    scheduleSave()
    emit()
  } catch { /* A full browser store must not prevent the result from opening. */ }
}

export function exportScore(pgn: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }))
  link.download = 'SketchChess-' + Date.now() + '.pgn'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
